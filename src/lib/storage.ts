import { createClient } from '@/lib/supabase/client';

async function compressToBlob(
  file: File,
  maxEdge = 2048,
  quality = 0.92
): Promise<{ blob: Blob; mime: string; ext: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const longest = Math.max(img.width, img.height);
      const scale = Math.min(1, maxEdge / longest);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      canvas.toBlob(
        (webpBlob) => {
          if (webpBlob && webpBlob.type === 'image/webp') {
            resolve({ blob: webpBlob, mime: 'image/webp', ext: 'webp' });
            return;
          }
          canvas.toBlob(
            (jpgBlob) => {
              if (jpgBlob) resolve({ blob: jpgBlob, mime: 'image/jpeg', ext: 'jpg' });
              else reject(new Error('Blob compression failed'));
            },
            'image/jpeg',
            quality
          );
        },
        'image/webp',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image load failed'));
    };
    img.src = url;
  });
}

export async function uploadPhotoToStorage(
  file: File,
  userId: string,
  maxEdge = 2048
): Promise<string> {
  const { blob, mime, ext } = await compressToBlob(file, maxEdge, 0.92);
  const filename = `${userId}/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();

  const { error } = await supabase.storage
    .from('photos')
    .upload(filename, blob, { contentType: mime, upsert: false });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from('photos').getPublicUrl(filename);
  return data.publicUrl;
}

export async function deletePhotoFromStorage(publicUrl?: string | null): Promise<void> {
  if (!publicUrl) return;
  const marker = '/storage/v1/object/public/photos/';
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;
  const path = decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
  if (!path) return;
  const supabase = createClient();
  await supabase.storage.from('photos').remove([path]);
}

function toLocalISODate(ts: number): string | null {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  if (y < 1990 || y > 2100) return null;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function readAscii(view: DataView, start: number, len: number): string {
  let out = '';
  for (let i = 0; i < len && start + i < view.byteLength; i++) {
    const code = view.getUint8(start + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function parseExifDateFromBuffer(buf: ArrayBuffer): string | null {
  const view = new DataView(buf);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return null;

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      if (readAscii(view, offset + 2, 4) !== 'Exif') return null;
      const tiff = offset + 8;
      const little = view.getUint16(tiff, false) === 0x4949;
      const ifd0 = tiff + view.getUint32(tiff + 4, little);

      const scanIfd = (ifdStart: number): { date: string | null; exifPtr: number | null } => {
        if (ifdStart + 2 > view.byteLength) return { date: null, exifPtr: null };
        const count = view.getUint16(ifdStart, little);
        let date: string | null = null;
        let exifPtr: number | null = null;
        for (let i = 0; i < count; i++) {
          const entry = ifdStart + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, little);
          if (tag === 0x8769) {
            exifPtr = tiff + view.getUint32(entry + 8, little);
          } else if (tag === 0x9003 || tag === 0x0132) {
            const valOffset = tiff + view.getUint32(entry + 8, little);
            const raw = readAscii(view, valOffset, 19);
            const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})/);
            if (m) {
              const iso = `${m[1]}-${m[2]}-${m[3]}`;
              if (tag === 0x9003) return { date: iso, exifPtr };
              date = iso;
            }
          }
        }
        return { date, exifPtr };
      };

      const first = scanIfd(ifd0);
      if (first.exifPtr) {
        const exif = scanIfd(first.exifPtr);
        if (exif.date) return exif.date;
      }
      return first.date;
    }
    if ((marker & 0xff00) !== 0xff00) break;
    offset += view.getUint16(offset, false);
  }
  return null;
}

/** 优先读取照片 EXIF 拍摄日期，兜底使用文件修改日期 */
export async function extractPhotoDate(file: File): Promise<string | null> {
  try {
    const slice = await file.slice(0, 131072).arrayBuffer();
    const exifDate = parseExifDateFromBuffer(slice);
    if (exifDate) return exifDate;
  } catch {
    // Fallback to lastModified
  }
  return file.lastModified ? toLocalISODate(file.lastModified) : null;
}

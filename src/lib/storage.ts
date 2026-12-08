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
    .from('photo')
    .upload(filename, blob, { contentType: mime, upsert: false });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from('photo').getPublicUrl(filename);
  return data.publicUrl;
}

export async function deletePhotoFromStorage(publicUrl?: string | null): Promise<void> {
  if (!publicUrl) return;
  const marker = '/storage/v1/object/public/photo/';
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;
  const path = decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
  if (!path) return;
  const supabase = createClient();
  await supabase.storage.from('photo').remove([path]);
}

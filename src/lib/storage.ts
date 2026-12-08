import { createClient } from '@/lib/supabase/client';

async function compressToBlob(file: File, maxWidth = 1440, quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Blob compression failed'));
        },
        'image/jpeg',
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
  maxWidth = 1440
): Promise<string> {
  const blob = await compressToBlob(file, maxWidth, 0.85);
  const filename = `${userId}/${crypto.randomUUID()}.jpg`;
  const supabase = createClient();

  const { error } = await supabase.storage
    .from('photo')
    .upload(filename, blob, { contentType: 'image/jpeg', upsert: false });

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

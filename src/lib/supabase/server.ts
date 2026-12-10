import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { extractStoragePath } from '@/lib/storage';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignored when called from a Server Component
          }
        },
      },
    }
  );
}

/**
 * 仅用于服务端对已授权的公开分享记录（get_shared_content 返回结果）签发私有 photos 桶短期 Signed URL。
 * 优先使用 SUPABASE_SERVICE_ROLE_KEY（支持匿名访客）；未配置时降级用当前会话客户端（支持已登录作者本地预览）。
 */
export async function resolveSharedSignedUrls<
  T extends { cover_url: string | null },
>(records: T[], expiresIn = 3600): Promise<T[]> {
  if (records.length === 0) return records;

  const pathSet = new Set<string>();
  for (const r of records) {
    const path = extractStoragePath(r.cover_url);
    if (path) pathSet.add(path);
  }
  const paths = Array.from(pathSet);
  if (paths.length === 0) return records;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const storageClient =
    serviceRoleKey && supabaseUrl
      ? createSupabaseClient(supabaseUrl, serviceRoleKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : await createClient();

  const signedMap = new Map<string, string>();
  const chunkSize = 100;
  for (let i = 0; i < paths.length; i += chunkSize) {
    const chunk = paths.slice(i, i + chunkSize);
    const { data, error } = await storageClient.storage
      .from('photos')
      .createSignedUrls(chunk, expiresIn);
    if (!error && data) {
      for (const item of data) {
        if (item.path && item.signedUrl) {
          signedMap.set(item.path, item.signedUrl);
        }
      }
    }
  }

  if (signedMap.size === 0) return records;

  return records.map((r) => {
    const path = extractStoragePath(r.cover_url);
    if (!path) return r;
    const signedUrl = signedMap.get(path);
    return signedUrl ? { ...r, cover_url: signedUrl } : r;
  });
}

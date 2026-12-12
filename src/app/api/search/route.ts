import { NextRequest, NextResponse } from 'next/server';
import type { BuiltinRecordType, SearchCandidate } from '@/lib/types';

function upgradeItunesArtwork(url?: string): string | null {
  if (!url) return null;
  return url.replace(/\d+x\d+bb/, '600x600bb');
}

function normalizeReleaseDate(raw?: string | number | null): string | undefined {
  if (raw == null) return undefined;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-01`;
  if (/^\d{4}$/.test(s)) return `${s}-01-01`;
  return undefined;
}

async function searchItunes(
  q: string,
  entity: string,
  type: BuiltinRecordType,
  options?: { country?: string; lang?: string; limit?: number }
): Promise<SearchCandidate[]> {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', q);
  url.searchParams.set('entity', entity);
  url.searchParams.set('limit', String(options?.limit ?? 8));
  if (options?.country) url.searchParams.set('country', options.country);
  url.searchParams.set('lang', options?.lang ?? 'zh_cn');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.results ?? []).map((r: {
    trackId?: number;
    collectionId?: number;
    trackName?: string;
    collectionName?: string;
    artistName?: string;
    releaseDate?: string;
    artworkUrl100?: string;
    kind?: string;
  }) => {
    const title =
      type === 'music'
        ? entity === 'song'
          ? r.trackName || r.collectionName || '未命名'
          : r.collectionName || r.trackName || '未命名'
        : r.trackName || r.collectionName || '未命名';
    const year = r.releaseDate ? Number(r.releaseDate.slice(0, 4)) : undefined;
    return {
      external_id: `itunes:${type}:${r.collectionId || r.trackId || title}`,
      type,
      title,
      subtitle: [r.artistName, Number.isFinite(year) ? year : null]
        .filter(Boolean)
        .join(' · '),
      media_kind:
        type === 'music'
          ? entity === 'song'
            ? 'track'
            : 'album'
          : r.kind === 'tv-episode'
            ? 'tv'
            : 'movie',
      release_year: Number.isFinite(year) ? year : undefined,
      release_date: normalizeReleaseDate(r.releaseDate),
      cover_url: upgradeItunesArtwork(r.artworkUrl100),
      creators: r.artistName ? [r.artistName] : undefined,
    };
  });
}

async function searchMusic(q: string): Promise<SearchCandidate[]> {
  const hasKana = /[\u3040-\u30ff]/.test(q);
  const [jpAlbums, jpSongs, usAlbums] = await Promise.all([
    searchItunes(q, 'album', 'music', { country: 'jp', lang: 'ja_jp', limit: 6 }).catch(() => []),
    searchItunes(q, 'song', 'music', { country: 'jp', lang: 'ja_jp', limit: 6 }).catch(() => []),
    searchItunes(q, 'album', 'music', { country: 'us', lang: 'zh_cn', limit: 6 }).catch(() => []),
  ]);

  const ordered = hasKana
    ? [...jpAlbums, ...jpSongs, ...usAlbums]
    : [...usAlbums, ...jpAlbums, ...jpSongs];

  const seen = new Set<string>();
  const deduped: SearchCandidate[] = [];
  for (const item of ordered) {
    const key = `${item.title.trim().toLowerCase()}::${(item.creators?.[0] ?? '').trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 10) break;
  }
  return deduped;
}

async function searchTmdb(q: string, apiKey: string): Promise<SearchCandidate[]> {
  const url = new URL('https://api.themoviedb.org/3/search/multi');
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('query', q);
  url.searchParams.set('language', 'zh-CN');
  url.searchParams.set('include_adult', 'false');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.results ?? [])
    .filter((r: { media_type?: string }) => r.media_type === 'movie' || r.media_type === 'tv')
    .slice(0, 8)
    .map((r: {
      id: number;
      media_type: 'movie' | 'tv';
      title?: string;
      name?: string;
      release_date?: string;
      first_air_date?: string;
      poster_path?: string | null;
    }) => {
      const dateStr = r.release_date || r.first_air_date || '';
      const year = dateStr ? Number(dateStr.slice(0, 4)) : undefined;
      return {
        external_id: `tmdb:${r.media_type}:${r.id}`,
        type: 'movie_tv',
        title: r.title || r.name || '未命名',
        subtitle: [r.media_type === 'tv' ? '剧集' : '电影', Number.isFinite(year) ? year : null]
          .filter(Boolean)
          .join(' · '),
        media_kind: r.media_type,
        release_year: Number.isFinite(year) ? year : undefined,
        release_date: normalizeReleaseDate(dateStr),
        cover_url: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : null,
      };
    });
}

async function searchGoogleBooks(q: string): Promise<SearchCandidate[]> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', q);
  url.searchParams.set('maxResults', '8');
  url.searchParams.set('printType', 'books');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.items ?? []).map(
    (item: {
      id: string;
      volumeInfo?: {
        title?: string;
        authors?: string[];
        publishedDate?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
      };
    }) => {
      const info = item.volumeInfo ?? {};
      const year = info.publishedDate
        ? Number(info.publishedDate.slice(0, 4))
        : undefined;
      const rawCover =
        info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || null;
      const cover = rawCover
        ? rawCover.replace(/^http:\/\//, 'https://').replace(/&edge=curl/g, '')
        : null;
      return {
        external_id: `gbooks:${item.id}`,
        type: 'book' as const,
        title: info.title || q,
        subtitle: [info.authors?.[0], year].filter(Boolean).join(' · '),
        media_kind: 'book' as const,
        release_year: year && !Number.isNaN(year) ? year : undefined,
        release_date: normalizeReleaseDate(info.publishedDate),
        cover_url: cover,
        creators: info.authors?.slice(0, 2),
      };
    }
  );
}

async function searchBangumiBooks(q: string): Promise<SearchCandidate[]> {
  const res = await fetch('https://api.bgm.tv/v0/search/subjects?limit=6', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'memo-line/1.0 (https://github.com/goozyshi/memo-line)',
    },
    body: JSON.stringify({
      keyword: q,
      filter: { type: [1] },
    }),
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.data ?? []).map(
    (item: {
      id: number;
      name: string;
      name_cn?: string;
      date?: string;
      images?: { common?: string; large?: string; medium?: string };
    }) => {
      const year = item.date ? Number(item.date.slice(0, 4)) : undefined;
      return {
        external_id: `bgm-book:${item.id}`,
        type: 'book' as const,
        title: item.name_cn || item.name,
        subtitle: [item.name_cn ? item.name : null, year]
          .filter(Boolean)
          .join(' · '),
        media_kind: 'book' as const,
        release_year: year && !Number.isNaN(year) ? year : undefined,
        release_date: normalizeReleaseDate(item.date),
        cover_url:
          item.images?.common ||
          item.images?.large ||
          item.images?.medium ||
          null,
      };
    }
  );
}

async function searchAppleBooks(q: string): Promise<SearchCandidate[]> {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', q);
  url.searchParams.set('entity', 'ebook');
  url.searchParams.set('limit', '8');
  url.searchParams.set('country', 'tw');
  url.searchParams.set('lang', 'zh_cn');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.results ?? []).map(
    (item: {
      trackId: number;
      trackName?: string;
      artistName?: string;
      releaseDate?: string;
      artworkUrl100?: string;
    }) => {
      const year = item.releaseDate
        ? Number(item.releaseDate.slice(0, 4))
        : undefined;
      return {
        external_id: `apple-book:${item.trackId}`,
        type: 'book' as const,
        title: item.trackName || q,
        subtitle: [item.artistName, year].filter(Boolean).join(' · '),
        media_kind: 'book' as const,
        release_year: year && !Number.isNaN(year) ? year : undefined,
        release_date: normalizeReleaseDate(item.releaseDate),
        cover_url: item.artworkUrl100
          ? item.artworkUrl100.replace('100x100bb', '600x600bb')
          : null,
        creators: item.artistName ? [item.artistName] : undefined,
      };
    }
  );
}

async function searchBooks(q: string): Promise<SearchCandidate[]> {
  const [apple, gbooks, bgm] = await Promise.all([
    searchAppleBooks(q).catch(() => []),
    searchGoogleBooks(q).catch(() => []),
    searchBangumiBooks(q).catch(() => []),
  ]);

  let combined = [...apple, ...gbooks, ...bgm];
  if (combined.length < 3) {
    const ol = await searchOpenLibrary(q).catch(() => []);
    combined = [...combined, ...ol];
  }

  // 优先展示有封面的结果，按标题去重
  combined.sort((a, b) => Number(Boolean(b.cover_url)) - Number(Boolean(a.cover_url)));
  const seen = new Set<string>();
  const deduped: SearchCandidate[] = [];
  for (const item of combined) {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 10) break;
  }
  return deduped;
}

async function searchOpenLibrary(q: string): Promise<SearchCandidate[]> {
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', q);
  url.searchParams.set('limit', '8');
  url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.docs ?? []).map((doc: {
    key: string;
    title: string;
    author_name?: string[];
    first_publish_year?: number;
    cover_i?: number;
  }) => ({
    external_id: `openlibrary:${doc.key}`,
    type: 'book',
    title: doc.title,
    subtitle: [doc.author_name?.[0], doc.first_publish_year].filter(Boolean).join(' · '),
    media_kind: 'book',
    release_year: doc.first_publish_year,
    release_date: normalizeReleaseDate(doc.first_publish_year),
    cover_url: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null,
    creators: doc.author_name?.slice(0, 2),
  }));
}

async function searchSteam(q: string): Promise<SearchCandidate[]> {
  const url = new URL('https://store.steampowered.com/api/storesearch/');
  url.searchParams.set('term', q);
  url.searchParams.set('l', 'schinese');
  url.searchParams.set('cc', 'CN');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.items ?? []).slice(0, 8).map((item: {
    id: number;
    name: string;
    tiny_image?: string;
  }) => ({
    external_id: `steam:game:${item.id}`,
    type: 'game',
    title: item.name,
    subtitle: 'Steam 游戏',
    media_kind: 'game',
    cover_url: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_600x900.jpg`,
  }));
}

async function searchBangumiGames(q: string): Promise<SearchCandidate[]> {
  const res = await fetch('https://api.bgm.tv/v0/search/subjects?limit=8', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'MemoLine/1.0 (https://github.com/goozyshi/memo-line)',
    },
    body: JSON.stringify({
      keyword: q,
      filter: { type: [4] },
    }),
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.data ?? []).map((item: {
    id: number;
    name?: string;
    name_cn?: string;
    date?: string;
    images?: { large?: string; common?: string; medium?: string };
  }) => {
    const year = item.date ? Number(item.date.slice(0, 4)) : undefined;
    return {
      external_id: `bgm:game:${item.id}`,
      type: 'game',
      title: item.name_cn || item.name || '未命名',
      subtitle: ['主机/全平台', Number.isFinite(year) ? year : null]
        .filter(Boolean)
        .join(' · '),
      media_kind: 'game',
      release_year: Number.isFinite(year) ? year : undefined,
      release_date: normalizeReleaseDate(item.date),
      cover_url: item.images?.common || item.images?.large || item.images?.medium || null,
    };
  });
}

async function searchGames(q: string): Promise<SearchCandidate[]> {
  const [bgm, steam] = await Promise.allSettled([
    searchBangumiGames(q),
    searchSteam(q),
  ]);
  const merged: SearchCandidate[] = [];
  const seen = new Set<string>();
  for (const res of [bgm, steam]) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      const key = item.title.toLowerCase().replace(/\s+/g, '');
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged.slice(0, 10);
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  const type = (req.nextUrl.searchParams.get('type') as BuiltinRecordType) || 'movie_tv';

  if (!q || type === 'event') {
    return NextResponse.json({ results: [] });
  }

  try {
    if (type === 'music') {
      const results = await searchMusic(q);
      return NextResponse.json({ results });
    }
    if (type === 'book') {
      const results = await searchBooks(q);
      return NextResponse.json({ results });
    }
    if (type === 'game') {
      const results = await searchGames(q);
      return NextResponse.json({ results });
    }

    const tmdbKey = process.env.TMDB_API_KEY?.trim();
    if (tmdbKey) {
      const results = await searchTmdb(q, tmdbKey);
      if (results.length > 0) return NextResponse.json({ results });
    }
    const fallback = await searchItunes(q, 'movie', 'movie_tv');
    return NextResponse.json({ results: fallback });
  } catch {
    return NextResponse.json({ results: [] });
  }
}

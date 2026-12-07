import { NextRequest, NextResponse } from 'next/server';
import type { RecordType, SearchCandidate } from '@/lib/types';

function upgradeItunesArtwork(url?: string): string | null {
  if (!url) return null;
  return url.replace(/\d+x\d+bb/, '600x600bb');
}

async function searchItunes(q: string, entity: string, type: RecordType): Promise<SearchCandidate[]> {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', q);
  url.searchParams.set('entity', entity);
  url.searchParams.set('limit', '8');
  url.searchParams.set('lang', 'zh_cn');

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
        ? r.collectionName || r.trackName || '未命名'
        : r.trackName || r.collectionName || '未命名';
    const year = r.releaseDate ? Number(r.releaseDate.slice(0, 4)) : undefined;
    return {
      external_id: `itunes:${type}:${r.collectionId || r.trackId || title}`,
      type,
      title,
      subtitle: [r.artistName, Number.isFinite(year) ? year : null]
        .filter(Boolean)
        .join(' · '),
      media_kind: type === 'music' ? 'album' : r.kind === 'tv-episode' ? 'tv' : 'movie',
      release_year: Number.isFinite(year) ? year : undefined,
      cover_url: upgradeItunesArtwork(r.artworkUrl100),
      creators: r.artistName ? [r.artistName] : undefined,
    };
  });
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
        cover_url: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : null,
      };
    });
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
    cover_url: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null,
    creators: doc.author_name?.slice(0, 2),
  }));
}

async function searchRawg(q: string, apiKey: string): Promise<SearchCandidate[]> {
  const url = new URL('https://api.rawg.io/api/games');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('search', q);
  url.searchParams.set('page_size', '8');

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();

  return (data.results ?? []).map((g: {
    id: number;
    name: string;
    released?: string;
    background_image?: string | null;
  }) => {
    const year = g.released ? Number(g.released.slice(0, 4)) : undefined;
    return {
      external_id: `rawg:game:${g.id}`,
      type: 'game',
      title: g.name,
      subtitle: Number.isFinite(year) ? `游戏 · ${year}` : '游戏',
      media_kind: 'game',
      release_year: Number.isFinite(year) ? year : undefined,
      cover_url: g.background_image ?? null,
    };
  });
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  const type = (req.nextUrl.searchParams.get('type') as RecordType) || 'movie_tv';

  if (!q || type === 'event') {
    return NextResponse.json({ results: [] });
  }

  try {
    if (type === 'music') {
      const results = await searchItunes(q, 'album', 'music');
      return NextResponse.json({ results });
    }
    if (type === 'book') {
      const results = await searchOpenLibrary(q);
      return NextResponse.json({ results });
    }
    if (type === 'game') {
      const rawgKey = process.env.RAWG_API_KEY?.trim();
      if (!rawgKey) return NextResponse.json({ results: [] });
      const results = await searchRawg(q, rawgKey);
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

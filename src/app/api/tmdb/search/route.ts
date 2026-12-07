import { NextRequest, NextResponse } from 'next/server';
import type { TmdbCandidate } from '@/lib/types';

const FALLBACK_SAMPLES: TmdbCandidate[] = [
  {
    external_id: 'sample:movie:interstellar',
    title: '星际穿越',
    original_title: 'Interstellar',
    media_kind: 'movie',
    release_year: 2014,
    cover_url: null,
  },
  {
    external_id: 'sample:movie:spirited-away',
    title: '千与千寻',
    original_title: '千と千尋の神隠し',
    media_kind: 'movie',
    release_year: 2001,
    cover_url: null,
  },
  {
    external_id: 'sample:tv:breaking-bad',
    title: '绝命毒师',
    original_title: 'Breaking Bad',
    media_kind: 'tv',
    release_year: 2008,
    cover_url: null,
  },
  {
    external_id: 'sample:movie:dune-2',
    title: '沙丘 2',
    original_title: 'Dune: Part Two',
    media_kind: 'movie',
    release_year: 2024,
    cover_url: null,
  },
];

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (!q) {
    return NextResponse.json({ results: [], source: 'empty' });
  }

  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!apiKey) {
    const lower = q.toLowerCase();
    const matched = FALLBACK_SAMPLES.filter(
      (item) =>
        item.title.toLowerCase().includes(lower) ||
        item.original_title?.toLowerCase().includes(lower)
    );
    return NextResponse.json({ results: matched, source: 'fallback' });
  }

  try {
    const url = new URL('https://api.themoviedb.org/3/search/multi');
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('query', q);
    url.searchParams.set('language', 'zh-CN');
    url.searchParams.set('include_adult', 'false');

    const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
    if (!res.ok) {
      return NextResponse.json({ results: [], source: 'tmdb_error' });
    }

    const data = await res.json();
    const results: TmdbCandidate[] = (data.results ?? [])
      .filter((r: { media_type?: string }) => r.media_type === 'movie' || r.media_type === 'tv')
      .slice(0, 8)
      .map((r: {
        id: number;
        media_type: 'movie' | 'tv';
        title?: string;
        name?: string;
        original_title?: string;
        original_name?: string;
        release_date?: string;
        first_air_date?: string;
        poster_path?: string | null;
        overview?: string;
      }) => {
        const dateStr = r.release_date || r.first_air_date || '';
        const year = dateStr ? Number(dateStr.slice(0, 4)) : undefined;
        return {
          external_id: `tmdb:${r.media_type}:${r.id}`,
          title: r.title || r.name || '未命名',
          original_title: r.original_title || r.original_name,
          media_kind: r.media_type,
          release_year: Number.isFinite(year) ? year : undefined,
          cover_url: r.poster_path
            ? `https://image.tmdb.org/t/p/w342${r.poster_path}`
            : null,
          overview: r.overview,
        };
      });

    return NextResponse.json({ results, source: 'tmdb' });
  } catch {
    return NextResponse.json({ results: [], source: 'tmdb_error' });
  }
}

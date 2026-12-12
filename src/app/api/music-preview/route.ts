import { NextRequest, NextResponse } from 'next/server';

interface ItunesTrack {
  wrapperType?: string;
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  const externalId = req.nextUrl.searchParams.get('id')?.trim() ?? '';

  try {
    // 1. 优先用 iTunes collectionId 精确查专辑内第一首带试听的音轨
    const numericId = externalId.replace(/^itunes:(?:music:)?/, '');
    if (/^\d+$/.test(numericId)) {
      for (const country of ['us', 'jp', 'cn']) {
        const lookupRes = await fetch(
          `https://itunes.apple.com/lookup?id=${numericId}&entity=song&limit=3&country=${country}`,
          { next: { revalidate: 86400 } }
        );
        if (lookupRes.ok) {
          const data = (await lookupRes.json()) as { results?: ItunesTrack[] };
          const track = data.results?.find((r) => r.wrapperType === 'track' && r.previewUrl);
          if (track?.previewUrl) {
            return NextResponse.json({
              previewUrl: track.previewUrl,
              trackName: track.trackName ?? null,
            });
          }
        }
      }
    }

    // 2. 兜底按标题 + 歌手搜索单曲试听（自动去掉 " - Single" / " - EP" 后缀）
    const cleanQ = q.replace(/\s*-\s*(Single|EP)\b/gi, '').trim();
    if (cleanQ) {
      for (const country of ['us', 'jp', 'cn']) {
        const searchRes = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(cleanQ)}&entity=song&limit=5&country=${country}`,
          { next: { revalidate: 86400 } }
        );
        if (searchRes.ok) {
          const data = (await searchRes.json()) as { results?: ItunesTrack[] };
          const track = data.results?.find((r) => r.previewUrl);
          if (track?.previewUrl) {
            return NextResponse.json({
              previewUrl: track.previewUrl,
              trackName: track.trackName ?? null,
            });
          }
        }
      }
    }
  } catch {
    // 忽略网络错误，优雅降级为无试听
  }

  return NextResponse.json({ previewUrl: null, trackName: null });
}

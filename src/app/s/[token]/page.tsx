import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient, resolveSharedSignedUrls } from '@/lib/supabase/server';
import { Cover } from '@/components/Cover';
import { SharedVinylStage } from '@/components/SharedVinylStage';
import {
  RECORD_TYPE_LABEL,
  TIER_LIST,
  getStatusLabel,
  type RecordStatus,
  type TimelineRecord,
} from '@/lib/types';

interface SharedPayload {
  target_type: 'item' | 'collection' | 'timeline';
  filter_type?: string | null;
  item?: TimelineRecord;
  collection?: { id: string; name: string; description?: string | null };
  items?: TimelineRecord[];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_shared_content', { p_token: token });
  const payload = data as SharedPayload | null;

  if (!payload) {
    return {
      title: 'Archive Unavailable · memo-line',
      description: '该藏品已设为私密或失效',
    };
  }

  if (payload.target_type === 'item' && payload.item) {
    const item = payload.item;
    const typeLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
    const year = item.completed_at?.slice(0, 4);
    const meta = [year, typeLabel, item.tier ? `TIER ${item.tier}` : null]
      .filter(Boolean)
      .join(' · ');
    const title = `${item.title} · memo-line`;
    const description = item.notes?.trim()
      ? item.notes.trim().slice(0, 140)
      : `${meta} — 个人数字档案馆`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'article',
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
      },
    };
  }

  const items = payload.items ?? [];
  const heading =
    payload.target_type === 'collection'
      ? payload.collection?.name ?? 'Collection'
      : payload.filter_type && RECORD_TYPE_LABEL[payload.filter_type]
        ? `${RECORD_TYPE_LABEL[payload.filter_type]}档案`
        : '个人档案';
  const title = `${heading} · memo-line`;
  const topTitles = items
    .slice(0, 3)
    .map((i) => i.title)
    .join(' / ');
  const description =
    payload.collection?.description?.trim() ||
    (items.length > 0
      ? `共 ${items.length} 条记录${topTitles ? ` · ${topTitles}` : ''}`
      : 'memo-line 个人数字档案馆');

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default function SharedPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F2F0EB] dark:bg-[#0B0B0C] text-xs tracking-[0.22em] uppercase text-[#767570]">
          Loading
        </div>
      }
    >
      <SharedContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SharedContent({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ token }, { view }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_shared_content', { p_token: token });
  const payload = data as SharedPayload | null;

  if (!payload) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F2F0EB] dark:bg-[#0B0B0C] px-6 text-center">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#767570]">
          Archive Unavailable
        </p>
        <h1 className="mt-2 font-serif text-2xl text-[#111111] dark:text-[#F4F3EF]">
          该藏品已设为私密或失效
        </h1>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-1.5 text-xs tracking-[0.18em] uppercase text-[#111111]/70 dark:text-white/70 hover:text-[#111111] dark:hover:text-white transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7]" />
          memo-line
        </Link>
      </div>
    );
  }

  if (payload.target_type === 'item' && payload.item) {
    const [item] = await resolveSharedSignedUrls([payload.item]);
    const year = item.completed_at?.slice(0, 4);
    const typeLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
    const statusLabel = getStatusLabel(item.type, item.status as RecordStatus);
    const metaLine = [year, typeLabel, statusLabel].filter(Boolean).join(' · ');

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#ECEAE4] dark:bg-[#080809] px-5 py-10">
        {/* 4:5 艺术展明信片 */}
        <article className="relative w-full max-w-[380px] aspect-[4/5] bg-[#F7F6F2] dark:bg-[#121214] shadow-[0_24px_60px_rgba(0,0,0,0.12)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden">
          {/* 上半部分：氛围虚化底 + 完整原比例悬浮海报（零裁切） */}
          <div className="relative h-[60%] w-full overflow-hidden bg-[#141416] flex items-center justify-center p-5">
            {item.cover_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.cover_url}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover scale-110 blur-2xl opacity-45"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-black/10 to-black/20"
            />
            {item.type === 'music' ? (
              <SharedVinylStage
                title={item.title}
                coverUrl={item.cover_url}
                categoryLabel={typeLabel}
                creator={item.metadata?.creators?.[0]}
                externalId={item.metadata?.external_id}
              />
            ) : (
              <div className="relative z-10 h-full flex items-center justify-center">
                <Cover
                  title={item.title}
                  coverUrl={item.cover_url}
                  recordType={item.type}
                  categoryLabel={typeLabel}
                  gallery
                  className="h-full aspect-[2/3] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
                />
              </div>
            )}
          </div>

          {/* 下半部分：杂志级留白排版 */}
          <div className="relative flex-1 px-7 py-6 flex flex-col justify-between overflow-hidden">
            {/* 巨大细体半透明评级水印（避开底部落款线） */}
            {item.tier && (
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute right-3 top-2 font-serif font-light text-[96px] leading-none text-black/[0.045] dark:text-white/[0.06]"
              >
                {item.tier}
              </span>
            )}

            <div className="relative z-10 space-y-2">
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#767570] dark:text-[#8E8D88]">
                {metaLine}
              </p>
              <h1 className="font-serif text-[28px] leading-[1.15] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
                {item.title}
              </h1>
              {item.notes && (
                <p className="pt-1.5 text-[13px] leading-relaxed text-[#4A4945] dark:text-[#B5B4AE] line-clamp-3">
                  {item.notes}
                </p>
              )}
            </div>

            <footer className="relative z-10 flex items-center justify-between pt-4">
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                {item.tier ? `TIER ${item.tier}` : ''}
              </span>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.06em] text-[#111111]/65 dark:text-white/65 hover:text-[#111111] dark:hover:text-white transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7] dark:bg-[#4C7DFF]" />
                memo-line
              </Link>
            </footer>
          </div>
        </article>
      </div>
    );
  }

  const items = await resolveSharedSignedUrls(payload.items ?? []);
  const isPhotoWall = payload.filter_type === 'photo';
  const isTierView = view === 'tier' && !isPhotoWall;
  const heading =
    payload.target_type === 'collection'
      ? payload.collection?.name ?? 'COLLECTION'
      : isPhotoWall
        ? 'PHOTO WALL'
        : isTierView
          ? `${payload.filter_type && RECORD_TYPE_LABEL[payload.filter_type] ? `${RECORD_TYPE_LABEL[payload.filter_type]} · ` : ''}TIER ARCHIVE`
          : payload.filter_type && RECORD_TYPE_LABEL[payload.filter_type]
            ? `${RECORD_TYPE_LABEL[payload.filter_type]} · ARCHIVE`
            : 'ARCHIVE';

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#111111] dark:bg-[#0B0B0C] dark:text-[#F4F3EF] pb-20">
      <div className="mx-auto max-w-md px-6">
        <header className="py-6 flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.10]">
          <div>
            <h1 className="text-xs font-bold tracking-[0.18em] uppercase">
              {heading}
            </h1>
            <p className="mt-0.5 text-[10px] tracking-[0.18em] uppercase text-[#767570]">
              {String(items.length).padStart(2, '0')} {isPhotoWall ? 'FRAMES' : 'ITEMS'}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.06em] text-[#111111]/65 dark:text-white/65"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7] dark:bg-[#4C7DFF]" />
            memo-line
          </Link>
        </header>

        {isPhotoWall ? (
          <main className="pt-5 columns-2 gap-3 space-y-3">
            {items
              .filter((i) => Boolean(i.cover_url))
              .map((item) => (
                <figure
                  key={item.id}
                  className="break-inside-avoid overflow-hidden bg-[#E9E7E1] dark:bg-[#171719]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.cover_url!}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-auto block object-cover"
                  />
                </figure>
              ))}
          </main>
        ) : isTierView ? (
          <main className="pt-6 space-y-10">
            {TIER_LIST.map((t) => {
              const tierItems = items.filter((i) => i.tier === t);
              if (tierItems.length === 0) return null;
              return (
                <section key={t} className="space-y-4">
                  <div className="flex items-baseline justify-between pb-2 border-b border-black/[0.08] dark:border-white/[0.10]">
                    <span
                      className={`font-serif text-3xl leading-none ${
                        t === 'S'
                          ? 'text-[#002FA7] dark:text-[#4C7DFF]'
                          : 'text-[#111111] dark:text-[#F4F3EF]'
                      }`}
                    >
                      {t}
                    </span>
                    <span className="text-[11px] tabular-nums text-[#767570]">
                      {String(tierItems.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="no-scrollbar -mx-6 px-6 pt-1 pb-4 flex items-end gap-4 overflow-x-auto">
                    {tierItems.map((item) => (
                      <div key={item.id} className="shrink-0 w-32">
                        <div className="shadow-[0_10px_22px_rgba(0,0,0,0.09)]">
                          <Cover
                            title={item.title}
                            coverUrl={item.cover_url}
                            recordType={item.type}
                            gallery
                            className={
                              item.type === 'music'
                                ? 'w-32 aspect-square'
                                : 'w-32 aspect-[2/3]'
                            }
                          />
                        </div>
                        <div className="mt-2.5 text-[13px] font-medium truncate">
                          {item.title}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </main>
        ) : (
          <main className="pt-8 grid grid-cols-2 gap-x-5 gap-y-10 items-start">
          {items.map((item, idx) => {
            const typeLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
            return (
              <article key={item.id} className={idx % 2 === 1 ? 'mt-8' : ''}>
                <Cover
                  title={item.title}
                  coverUrl={item.cover_url}
                  recordType={item.type}
                  categoryLabel={typeLabel}
                  gallery
                  className={
                    item.type === 'music' ? 'w-full aspect-square' : 'w-full aspect-[2/3]'
                  }
                />
                <div className="mt-3 space-y-0.5">
                  <h2 className="font-serif text-[17px] leading-snug truncate">
                    {item.title}
                  </h2>
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#767570] dark:text-[#8E8D88]">
                    {[item.completed_at?.slice(0, 4), typeLabel, item.tier ? `TIER ${item.tier}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </article>
            );
          })}
          </main>
        )}
      </div>
    </div>
  );
}

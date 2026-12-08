'use client';

import { useMemo, useState } from 'react';
import { Pencil, Trophy, X } from 'lucide-react';
import type { TimelineRecord } from '@/lib/types';

export interface ArchiveRecord {
  id: string;
  title: string;
  category: 'photography' | 'music' | 'book' | 'movie' | 'game';
  coverUrl: string;
  rating?: string; // 如 'S', 'A'
  creator?: string; // 歌手或导演
  platform?: string; // 如 'PS5'
  playTime?: string; // 如 '45h'
  isPlatinum?: boolean; // 白金徽记
  isPrivate?: boolean; // 私密隔离
  date?: string;
  notes?: string;
}

export type ActiveWallCategory =
  | 'all'
  | 'photography'
  | 'music'
  | 'book'
  | 'movie'
  | 'game';

export interface PhotoWallProps {
  records: (ArchiveRecord | TimelineRecord)[];
  activeCategory?: ActiveWallCategory;
  /** 兼容 MemoLineApp 现有传参 */
  typeFilter?: string;
  onSelectRecord?: (record: TimelineRecord) => void;
  onEdit?: (record: TimelineRecord) => void;
  onShare?: (record: TimelineRecord) => void;
}

interface NormalizedEntry {
  archive: ArchiveRecord;
  raw?: TimelineRecord;
}

function mapTypeToCategory(type: string): ArchiveRecord['category'] {
  if (type === 'photo') return 'photography';
  if (type === 'music') return 'music';
  if (type === 'book') return 'book';
  if (type === 'movie_tv') return 'movie';
  if (type === 'game') return 'game';
  return 'photography';
}

function mapFilterToActiveCategory(
  activeCategory?: ActiveWallCategory,
  typeFilter?: string
): ActiveWallCategory {
  if (activeCategory) return activeCategory;
  if (!typeFilter || typeFilter === 'all') return 'all';
  if (typeFilter === 'photo') return 'photography';
  if (typeFilter === 'music') return 'music';
  if (typeFilter === 'book') return 'book';
  if (typeFilter === 'movie_tv') return 'movie';
  if (typeFilter === 'game') return 'game';
  return 'all';
}

function isArchiveRecord(
  item: ArchiveRecord | TimelineRecord
): item is ArchiveRecord {
  return 'category' in item && 'coverUrl' in item;
}

function normalizeRecords(
  records: (ArchiveRecord | TimelineRecord)[]
): NormalizedEntry[] {
  const result: NormalizedEntry[] = [];
  for (const item of records) {
    if (isArchiveRecord(item)) {
      if (!item.coverUrl) continue;
      result.push({ archive: item });
    } else {
      if (!item.cover_url) continue;
      result.push({
        raw: item,
        archive: {
          id: item.id,
          title: item.title,
          category: mapTypeToCategory(item.type),
          coverUrl: item.cover_url,
          rating: item.tier ?? undefined,
          creator: item.metadata?.creators?.[0],
          platform: item.metadata?.platform?.trim() || undefined,
          playTime:
            typeof item.metadata?.play_hours === 'number' &&
            item.metadata.play_hours > 0
              ? `${item.metadata.play_hours}h`
              : undefined,
          isPlatinum: Boolean(item.metadata?.all_achievements),
          isPrivate: item.type.startsWith('custom:'),
          date: item.completed_at ?? undefined,
          notes: item.notes ?? undefined,
        },
      });
    }
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/* 1. 摄影：瀑布流 + 全屏暗房灯箱                                              */
/* -------------------------------------------------------------------------- */
function PhotographyWall({
  items,
  onOpenLightbox,
}: {
  items: NormalizedEntry[];
  onOpenLightbox: (entry: NormalizedEntry) => void;
}) {
  return (
    <section className="space-y-4 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} FRAMES
      </div>
      <div className="columns-2 gap-2.5 space-y-2.5">
        {items.map((entry) => (
          <figure
            key={entry.archive.id}
            onClick={() => onOpenLightbox(entry)}
            className="break-inside-avoid group cursor-pointer overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm transition-all duration-300 ease-out hover:shadow-md active:scale-[0.98] motion-reduce:transition-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={entry.archive.coverUrl}
              alt={entry.archive.title}
              loading="lazy"
              className="w-full h-auto block object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
            />
          </figure>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. 音乐：黑胶唱片架（VINYL RECORDS）                                        */
/* -------------------------------------------------------------------------- */
function VinylShelf({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  return (
    <section className="space-y-5 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} VINYL RECORDS
      </div>
      <div className="grid grid-cols-2 gap-x-8 gap-y-8 pr-5">
        {items.map((entry) => {
          const { archive } = entry;
          return (
            <button
              key={archive.id}
              type="button"
              onClick={() => onSelect(entry)}
              className="group text-left focus:outline-none"
            >
              <div className="relative aspect-square">
                {/* 右侧隐藏黑胶碟片，Hover 向右滑出 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[90%] aspect-square rounded-full bg-[#151517] shadow-md transition-all duration-300 ease-out translate-x-3 group-hover:translate-x-6 group-active:translate-x-6 motion-reduce:transition-none flex items-center justify-center"
                  style={{
                    backgroundImage:
                      'repeating-radial-gradient(circle at center, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)',
                  }}
                >
                  <div className="w-[32%] h-[32%] rounded-full bg-[#F7F6F2] dark:bg-[#2A2A2E] ring-2 ring-[#002FA7]/80 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#151517]" />
                  </div>
                </div>

                {/* 1:1 锐利直角封套 */}
                <div className="relative z-10 w-full h-full overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={archive.coverUrl}
                    alt={archive.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-all duration-300 ease-out group-hover:brightness-90 group-active:brightness-90 motion-reduce:transition-none"
                  />
                </div>
              </div>

              <p className="mt-2.5 text-xs font-bold truncate text-[#111111] dark:text-[#F4F3EF]">
                {archive.title}
              </p>
              <p className="mt-0.5 text-[10px] tracking-[0.08em] text-[#767570] dark:text-[#8E8D88] truncate">
                {[archive.creator, archive.rating ? `${archive.rating}级` : null]
                  .filter(Boolean)
                  .join(' · ') || archive.date?.slice(0, 4) || ''}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. 书籍：实体书架（BOOKSHELF）                                              */
/* -------------------------------------------------------------------------- */
function Bookshelf({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  const rows: NormalizedEntry[][] = [];
  for (let i = 0; i < items.length; i += 3) {
    rows.push(items.slice(i, i + 3));
  }

  return (
    <section className="space-y-5 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} BOOKSHELF
      </div>
      <div className="space-y-8">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-3 gap-3.5 items-end px-1 pb-2 border-b-4 border-[#E5E3DB] dark:border-[#242428]"
          >
            {row.map((entry) => (
              <button
                key={entry.archive.id}
                type="button"
                onClick={() => onSelect(entry)}
                aria-label={entry.archive.title}
                className="group relative aspect-[2/3] overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 active:-translate-y-1 hover:shadow-md active:shadow-md motion-reduce:transition-none focus:outline-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={entry.archive.coverUrl}
                  alt={entry.archive.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {/* 极细微实体书脊压痕 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/22 via-black/6 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-[4px] w-px bg-white/25"
                />
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. 影视：私人放映厅海报廊（CINEMA POSTERS）                                 */
/* -------------------------------------------------------------------------- */
function CinemaGallery({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  return (
    <section className="space-y-5 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} CINEMA POSTERS
      </div>
      <div className="grid grid-cols-2 gap-4">
        {items.map((entry) => {
          const { archive } = entry;
          return (
            <button
              key={archive.id}
              type="button"
              onClick={() => onSelect(entry)}
              className="group text-left bg-white dark:bg-[#141416] p-2 pb-3 rounded-none shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] motion-reduce:transition-none focus:outline-none"
            >
              <div className="aspect-[2/3] w-full overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#1D1D20]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={archive.coverUrl}
                  alt={archive.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="mt-2.5 px-0.5 flex items-baseline justify-between gap-2">
                <span className="font-serif text-[13px] truncate text-[#111111] dark:text-[#F4F3EF]">
                  {archive.title}
                </span>
                {archive.rating && (
                  <span className="shrink-0 text-[10px] font-semibold tracking-[0.08em] text-[#5C5B57] dark:text-[#A1A09A]">
                    {archive.rating}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. 游戏：玩家收藏展台（GAME COLLECTION）                                    */
/* -------------------------------------------------------------------------- */
function GameShowcase({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  return (
    <section className="space-y-5 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} GAME COLLECTION
      </div>
      <div className="grid grid-cols-2 gap-3.5">
        {items.map((entry) => {
          const { archive } = entry;
          return (
            <button
              key={archive.id}
              type="button"
              onClick={() => onSelect(entry)}
              className="group relative aspect-[3/4] overflow-hidden rounded-none bg-[#141416] shadow-sm transition-all duration-300 ease-out hover:shadow-md active:scale-[0.98] motion-reduce:transition-none focus:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={archive.coverUrl}
                alt={archive.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
              />
              <div className="absolute inset-x-2.5 bottom-2.5 text-left text-white space-y-0.5">
                <p className="text-xs font-semibold leading-snug truncate">
                  {archive.title}
                </p>
                <div className="flex items-center gap-1.5 text-[10px] tracking-[0.06em] text-white/80 truncate">
                  {archive.platform && <span>{archive.platform}</span>}
                  {archive.platform && archive.playTime && <span>·</span>}
                  {archive.playTime && <span>{archive.playTime}</span>}
                  {archive.isPlatinum && (
                    <span className="inline-flex items-center gap-0.5 text-white">
                      {(archive.platform || archive.playTime) && <span>·</span>}
                      <Trophy className="w-2.5 h-2.5 stroke-[2]" />
                      白金
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. 全部：混合封面墙（自动过滤 isPrivate）                                   */
/* -------------------------------------------------------------------------- */
function MixedCoverWall({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  const publicItems = items.filter((e) => !e.archive.isPrivate);

  return (
    <section className="space-y-4 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(publicItems.length).padStart(2, '0')} WORKS
      </div>
      <div className="columns-3 gap-1.5 space-y-1.5">
        {publicItems.map((entry) => (
          <button
            key={entry.archive.id}
            type="button"
            onClick={() => onSelect(entry)}
            aria-label={entry.archive.title}
            className="block w-full break-inside-avoid group overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm transition-all duration-300 ease-out hover:shadow-md active:scale-[0.98] motion-reduce:transition-none focus:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={entry.archive.coverUrl}
              alt={entry.archive.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          </button>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 主组件：按 activeCategory 映射渲染专属陈列墙                                */
/* -------------------------------------------------------------------------- */
export function PhotoWall({
  records,
  activeCategory,
  typeFilter,
  onSelectRecord,
  onEdit,
  onShare,
}: PhotoWallProps) {
  const [lightbox, setLightbox] = useState<NormalizedEntry | null>(null);
  const resolvedCategory = mapFilterToActiveCategory(activeCategory, typeFilter);

  const normalized = useMemo(() => normalizeRecords(records), [records]);
  const scopedItems = useMemo(() => {
    if (resolvedCategory === 'all') {
      return normalized.filter((e) => !e.archive.isPrivate);
    }
    return normalized.filter((e) => e.archive.category === resolvedCategory);
  }, [normalized, resolvedCategory]);

  const handleSelect = (entry: NormalizedEntry) => {
    if (entry.archive.category === 'photography' && resolvedCategory === 'photography') {
      setLightbox(entry);
      return;
    }
    if (entry.raw && onSelectRecord) {
      onSelectRecord(entry.raw);
      return;
    }
    setLightbox(entry);
  };

  if (scopedItems.length === 0) {
    return (
      <div className="py-28 text-center space-y-3">
        <p className="text-xs tracking-[0.22em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
          Empty Wall
        </p>
        <p className="text-sm text-[#5C5B57] dark:text-[#A1A09A]">
          暂无带封面的藏品
        </p>
      </div>
    );
  }

  const wallRenderers: Record<ActiveWallCategory, () => React.ReactNode> = {
    photography: () => (
      <PhotographyWall items={scopedItems} onOpenLightbox={setLightbox} />
    ),
    music: () => <VinylShelf items={scopedItems} onSelect={handleSelect} />,
    book: () => <Bookshelf items={scopedItems} onSelect={handleSelect} />,
    movie: () => <CinemaGallery items={scopedItems} onSelect={handleSelect} />,
    game: () => <GameShowcase items={scopedItems} onSelect={handleSelect} />,
    all: () => <MixedCoverWall items={scopedItems} onSelect={handleSelect} />,
  };

  return (
    <div className="pt-2">
      {wallRenderers[resolvedCategory]()}

      {/* 全屏暗房灯箱 */}
      {lightbox && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex flex-col justify-between p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center justify-between text-white/80">
            <span className="text-[11px] tracking-[0.2em] uppercase tabular-nums">
              {lightbox.archive.date ?? ''}
            </span>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="关闭大图"
              className="w-11 h-11 -mr-2 flex items-center justify-center text-white/80 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center my-4 min-h-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.archive.coverUrl}
              alt={lightbox.archive.title}
              className="max-h-full max-w-full object-contain shadow-2xl"
            />
          </div>

          <div className="flex items-end justify-between gap-4 text-white">
            <div className="min-w-0">
              <div className="font-serif text-xl truncate">
                {lightbox.archive.title}
              </div>
              {lightbox.archive.notes && (
                <p className="mt-1 text-xs text-white/65 line-clamp-2">
                  {lightbox.archive.notes}
                </p>
              )}
            </div>
            {lightbox.raw && (onEdit || onShare) && (
              <div className="flex items-center gap-4 shrink-0 text-[11px] tracking-[0.18em] uppercase text-white/75">
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = lightbox.raw!;
                      setLightbox(null);
                      onEdit(target);
                    }}
                    className="inline-flex items-center gap-1.5 py-2 hover:text-white"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                )}
                {onShare && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = lightbox.raw!;
                      setLightbox(null);
                      onShare(target);
                    }}
                    className="py-2 hover:text-white"
                  >
                    Share
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

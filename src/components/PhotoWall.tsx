'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Pencil, Play, Trophy, X } from 'lucide-react';
import type { TimelineRecord } from '@/lib/types';

function MasonryImage({
  src,
  alt,
  className = '',
  placeholderAspect = 'aspect-[4/5]',
}: {
  src: string;
  alt: string;
  className?: string;
  placeholderAspect?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#E9E7E1] dark:bg-[#171719] ${
        loaded ? '' : `${placeholderAspect} animate-pulse`
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`w-full block object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none ${
          loaded ? 'h-auto opacity-100' : 'h-full opacity-0'
        } ${className}`}
      />
    </div>
  );
}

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
/* 1. 摄影：瀑布流 + 流动影展（双模式）+ 全屏暗房灯箱                           */
/* -------------------------------------------------------------------------- */
function PhotoMarqueeWall({
  items,
  paused,
  onTogglePause,
  onOpenLightbox,
}: {
  items: NormalizedEntry[];
  paused: boolean;
  onTogglePause: () => void;
  onOpenLightbox: (entry: NormalizedEntry) => void;
}) {
  const [holding, setHolding] = useState(false);
  const rowCount = items.length >= 9 ? 3 : items.length >= 4 ? 2 : 1;
  const rows: NormalizedEntry[][] = Array.from({ length: rowCount }, () => []);
  items.forEach((entry, idx) => {
    rows[idx % rowCount].push(entry);
  });

  const isPaused = paused || holding;
  const rowFrameClasses = ['h-32 w-44', 'h-44 w-32', 'h-36 w-36'];

  return (
    <div className="space-y-5">
      <div
        onPointerDown={() => setHolding(true)}
        onPointerUp={() => setHolding(false)}
        onPointerCancel={() => setHolding(false)}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') setHolding(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setHolding(false);
        }}
        className="relative -mx-6 py-4 space-y-3 overflow-hidden select-none touch-pan-y"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 z-10 bg-gradient-to-r from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 z-10 bg-gradient-to-l from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
        />

        {rows.map((row, rowIdx) => {
          const padded = row.length < 4 ? [...row, ...row, ...row] : row;
          const loopItems = [...padded, ...padded];
          const isReverse = rowIdx % 2 === 1;
          const frameClass = rowFrameClasses[rowIdx % rowFrameClasses.length];
          const duration = Math.max(26, padded.length * (rowIdx === 1 ? 7.5 : 6.2));

          return (
            <div key={rowIdx} className="overflow-hidden">
              <div
                className={`flex w-max gap-3 ${
                  isReverse ? 'animate-marquee-right' : 'animate-marquee-left'
                }`}
                style={{
                  animationPlayState: isPaused ? 'paused' : 'running',
                  animationDuration: `${duration}s`,
                }}
              >
                {loopItems.map((entry, idx) => (
                  <button
                    key={`${entry.archive.id}-${idx}`}
                    type="button"
                    onClick={() => onOpenLightbox(entry)}
                    aria-label={entry.archive.notes?.trim() || entry.archive.title}
                    className={`group relative shrink-0 overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm active:scale-[0.97] transition-transform ${frameClass}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={entry.archive.coverUrl}
                      alt={entry.archive.title}
                      loading="lazy"
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] tracking-[0.18em] uppercase text-[#767570] dark:text-[#8E8D88]">
        <span>按住暂停 · 轻点看原图</span>
        <button
          type="button"
          onClick={onTogglePause}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full border border-black/12 dark:border-white/15 text-[#111111] dark:text-[#F4F3EF] hover:border-[#111111] dark:hover:border-white transition-colors"
        >
          {paused ? (
            <>
              <Play className="w-3 h-3 fill-current" />
              继续流动
            </>
          ) : (
            <>
              <Pause className="w-3 h-3" />
              暂停展墙
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function PhotographyWall({
  items,
  lightboxOpen,
  onOpenLightbox,
}: {
  items: NormalizedEntry[];
  lightboxOpen: boolean;
  onOpenLightbox: (entry: NormalizedEntry) => void;
}) {
  const [mode, setMode] = useState<'masonry' | 'marquee'>('masonry');
  const [paused, setPaused] = useState(false);

  return (
    <section className="space-y-4 pb-8">
      <div className="flex items-center justify-between">
        <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
          {String(items.length).padStart(2, '0')} FRAMES
        </span>
        <div className="inline-flex items-center gap-4 text-[11px] tracking-[0.18em] uppercase">
          <button
            type="button"
            onClick={() => setMode('masonry')}
            className={
              mode === 'masonry'
                ? 'font-bold text-[#111111] dark:text-[#F4F3EF]'
                : 'text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors'
            }
          >
            瀑布流
          </button>
          <button
            type="button"
            onClick={() => setMode('marquee')}
            className={
              mode === 'marquee'
                ? 'font-bold text-[#111111] dark:text-[#F4F3EF]'
                : 'text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors'
            }
          >
            流动展墙
          </button>
        </div>
      </div>

      {mode === 'marquee' ? (
        <PhotoMarqueeWall
          items={items}
          paused={paused || lightboxOpen}
          onTogglePause={() => setPaused((p) => !p)}
          onOpenLightbox={onOpenLightbox}
        />
      ) : (
        <div className="columns-2 md:columns-3 lg:columns-4 gap-1.5 md:gap-2.5">
          {items.map((entry) => (
            <figure
              key={entry.archive.id}
              onClick={() => onOpenLightbox(entry)}
              className="mb-1.5 md:mb-2.5 break-inside-avoid group cursor-pointer overflow-hidden rounded-none shadow-sm transition-all duration-300 ease-out hover:shadow-md active:scale-[0.98] motion-reduce:transition-none"
            >
              <MasonryImage
                src={entry.archive.coverUrl}
                alt={entry.archive.title}
                className="transition-transform duration-500 ease-out group-hover:scale-[1.025]"
              />
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. 音乐：黑胶唱片架（VINYL RECORDS）                                        */
/* -------------------------------------------------------------------------- */
const VINYL_LABEL_COLORS = [
  'bg-[#B84A39]',
  'bg-[#002FA7]',
  'bg-[#556B2F]',
  'bg-[#C28B2C]',
  'bg-[#6B3A5C]',
] as const;

function VinylCard({
  entry,
  labelColor,
  onSelect,
}: {
  entry: NormalizedEntry;
  labelColor: string;
  onSelect: (entry: NormalizedEntry) => void;
}) {
  const { archive } = entry;
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const [inFocus, setInFocus] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entryInfo]) => setInFocus(entryInfo.isIntersecting),
      { rootMargin: '-32% 0px -32% 0px', threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={() => onSelect(entry)}
      className="group flex flex-col text-left focus:outline-none"
    >
      {/* 预留右侧 24px 滑出轨道，彻底防止穿模与屏幕边缘裁切 */}
      <div className="w-full pr-6 overflow-hidden">
        <div className="relative aspect-square">
          {/* 黑胶碟片（z-0 位于封套下方，滚动入焦点或 Hover 时平滑滑出） */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 z-0 w-[92%] aspect-square rounded-full bg-[#141416] shadow-[0_6px_16px_rgba(0,0,0,0.28)] transition-transform duration-500 ease-out group-hover:translate-x-5 group-active:translate-x-5 motion-reduce:transition-none flex items-center justify-center ${
              inFocus ? 'translate-x-5' : 'translate-x-3'
            }`}
            style={{
              backgroundImage:
                'repeating-radial-gradient(circle at center, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 1px, transparent 1px, transparent 3.5px)',
            }}
          >
            <div
              className={`w-[34%] h-[34%] rounded-full ${labelColor} ring-1 ring-black/25 flex items-center justify-center shadow-inner`}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-[#F7F6F2] dark:bg-[#141416]" />
            </div>
          </div>

          {/* 1:1 锐利直角封套（z-10 盖在黑胶上方） */}
          <div className="relative z-10 w-full h-full overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={archive.coverUrl}
              alt={archive.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-all duration-300 ease-out group-hover:brightness-95 group-active:brightness-95 motion-reduce:transition-none"
            />
          </div>
        </div>
      </div>

      <div className="mt-2.5 pr-2">
        <p className="h-9 text-xs font-bold leading-[1.45] line-clamp-2 text-[#111111] dark:text-[#F4F3EF]">
          {archive.title}
        </p>
        <p className="mt-0.5 text-[10px] tracking-[0.08em] text-[#767570] dark:text-[#8E8D88] truncate">
          {[archive.creator, archive.rating ? `${archive.rating}级` : null]
            .filter(Boolean)
            .join(' · ') || archive.date?.slice(0, 4) || ''}
        </p>
      </div>
    </button>
  );
}

function VinylShelf({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  return (
    <section className="space-y-5 pb-40">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} VINYL RECORDS
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 md:gap-x-8 gap-y-8 md:gap-y-10">
        {items.map((entry, idx) => (
          <VinylCard
            key={entry.archive.id}
            entry={entry}
            labelColor={VINYL_LABEL_COLORS[idx % VINYL_LABEL_COLORS.length]}
            onSelect={onSelect}
          />
        ))}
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
  return (
    <section className="space-y-5 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} BOOKSHELF
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-3.5 md:gap-x-5 gap-y-8 items-end px-1">
        {items.map((entry) => {
          const isUnopened = entry.raw?.status === 'planned';
          const isSealed =
            isUnopened || entry.raw?.status === 'completed';
          const tier = entry.raw?.tier;
          const isTopTier = tier === 'S' || tier === 'A';
          return (
            <div
              key={entry.archive.id}
              className="pb-2.5 border-b border-[#E6E3DA] dark:border-white/[0.08]"
            >
              <button
                type="button"
                onClick={() => onSelect(entry)}
                aria-label={entry.archive.title}
                className="group relative block w-full aspect-[2/3] overflow-hidden rounded-[2px] bg-[#E9E7E1] dark:bg-[#171719] shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none focus:outline-none"
              >
                {/* 100% 原始清晰书封 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={entry.archive.coverUrl}
                  alt={entry.archive.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />

                {/* 左侧极淡书脊立体感（纸质书架基础质感） */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/15 to-transparent"
                />

                {/* “想读”（新书）与“读完”（典藏入袋）带极窄斜向塑封高光；在读/重读为纯纸面 */}
                {isSealed && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-1/4 left-[12%] w-[16%] h-[150%] rotate-[24deg] bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-150 ease-out group-active:translate-x-2 motion-reduce:transition-none"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[2px] border-t border-l border-white/50"
                    />
                    {isUnopened && (
                      <span
                        aria-label="未拆封"
                        className="pointer-events-none absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-white/85 text-[#111111] text-[8px] font-semibold tracking-[0.08em] leading-none shadow-xs"
                      >
                        NEW
                      </span>
                    )}
                  </>
                )}

                {/* 极简锐利纯黑 S/A 角标 */}
                {isTopTier && (
                  <span
                    aria-label={`${tier}级`}
                    className="pointer-events-none absolute top-1.5 left-1.5 bg-black text-white text-[10px] font-semibold leading-none px-1.5 py-0.5 rounded-sm"
                  >
                    {tier}
                  </span>
                )}
              </button>
            </div>
          );
        })}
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
    <section className="pb-24">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
        {items.map((entry) => {
          const { archive, raw } = entry;
          const statusBadge =
            raw?.status === 'in_progress'
              ? '在看'
              : raw?.status === 'planned'
                ? '想看'
                : null;
          return (
            <button
              key={archive.id}
              type="button"
              onClick={() => onSelect(entry)}
              aria-label={archive.title}
              className="group relative aspect-[2/3] w-full overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#1D1D20] shadow-sm focus:outline-none active:opacity-85 transition-opacity"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={archive.coverUrl}
                alt={archive.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-all duration-300 ease-out group-hover:scale-[1.03] group-hover:brightness-105 motion-reduce:transition-none"
              />
              {statusBadge && (
                <span className="pointer-events-none absolute top-2 left-2 z-10 px-2 py-0.5 rounded-sm bg-black/45 backdrop-blur-sm text-white text-[10px] leading-tight tracking-[0.04em]">
                  {statusBadge}
                </span>
              )}
              {archive.rating && (
                <span
                  className={`pointer-events-none absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded-sm backdrop-blur-sm text-[10px] tracking-[0.06em] leading-none ${
                    archive.rating === 'S'
                      ? 'bg-black/70 text-white font-bold'
                      : 'bg-black/45 text-white/90 font-semibold'
                  }`}
                >
                  {archive.rating}
                </span>
              )}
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
    <section className="space-y-5 pb-32">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(items.length).padStart(2, '0')} GAME COLLECTION
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
        {items.map((entry) => {
          const { archive } = entry;
          const badgeParts = [
            archive.platform ? archive.platform.toUpperCase() : null,
            archive.playTime,
          ].filter(Boolean);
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
              {(badgeParts.length > 0 || archive.isPlatinum) && (
                <span className="pointer-events-none absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-black/50 backdrop-blur-sm text-white text-[9px] font-medium tracking-[0.06em] tabular-nums">
                  {archive.isPlatinum && <Trophy className="w-2.5 h-2.5 stroke-[2]" />}
                  {badgeParts.join(' · ') || '白金'}
                </span>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/95 via-black/55 to-transparent"
              />
              <div className="absolute inset-x-3 bottom-3 z-10 text-left text-white">
                <p className="text-[13px] font-semibold leading-snug truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                  {archive.title}
                </p>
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
const MIXED_CATEGORY_LABELS: Record<ArchiveRecord['category'], string> = {
  photography: '摄影',
  music: '音乐',
  book: '书籍',
  movie: '电影',
  game: '游戏',
};

function formatShortDate(date?: string): string {
  if (!date) return '';
  if (date.length >= 7) return date.slice(0, 7).replace('-', '.');
  return date;
}

function MixedCoverWall({
  items,
  onSelect,
}: {
  items: NormalizedEntry[];
  onSelect: (entry: NormalizedEntry) => void;
}) {
  const publicItems = items.filter((e) => !e.archive.isPrivate);

  // 最短列优先分配（按品类估算高度权重，保证三列底部尽量齐平且不跳列）
  const columns: NormalizedEntry[][] = [[], [], []];
  const colHeights = [0, 0, 0];
  for (const entry of publicItems) {
    const cat = entry.archive.category;
    const weight =
      cat === 'music'
        ? 1
        : cat === 'game'
          ? 1.33
          : cat === 'book' || cat === 'movie'
            ? 1.5
            : 1.15;
    let shortest = 0;
    if (colHeights[1] < colHeights[shortest]) shortest = 1;
    if (colHeights[2] < colHeights[shortest]) shortest = 2;
    columns[shortest].push(entry);
    colHeights[shortest] += weight;
  }

  return (
    <section className="space-y-4 pb-8">
      <div className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
        {String(publicItems.length).padStart(2, '0')} WORKS
      </div>
      <div className="columns-3 sm:columns-4 md:columns-5 lg:columns-6 gap-2.5 md:gap-4">
        {publicItems.map((entry) => {
          const { archive } = entry;
          const cat = archive.category;
          const aspect =
            cat === 'music'
              ? 'aspect-square'
              : cat === 'game'
                ? 'aspect-[3/4]'
                : cat === 'book' || cat === 'movie'
                  ? 'aspect-[2/3]'
                  : 'aspect-[4/5]';
          const titleIsDate = /^\d{4}[.-]\d{2}([.-]\d{2})?$/.test(archive.title.trim());
          const metaText = [
            MIXED_CATEGORY_LABELS[cat],
            titleIsDate ? '' : formatShortDate(archive.date),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <button
              key={archive.id}
              type="button"
              onClick={() => onSelect(entry)}
              aria-label={archive.title}
              className="block w-full mb-3.5 md:mb-5 break-inside-avoid text-left group focus:outline-none"
            >
              <div className="overflow-hidden rounded-none shadow-sm transition-all duration-300 ease-out group-hover:shadow-md group-active:scale-[0.98] motion-reduce:transition-none">
                <MasonryImage
                  src={archive.coverUrl}
                  alt={archive.title}
                  placeholderAspect={aspect}
                  className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <p className="mt-1.5 text-[11px] font-medium leading-tight truncate text-[#111111] dark:text-[#F4F3EF]">
                {archive.title}
              </p>
              <p className="mt-0.5 text-[10px] leading-tight truncate text-[#767570] dark:text-[#8E8D88]">
                {metaText}
              </p>
            </button>
          );
        })}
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
      <PhotographyWall
        items={scopedItems}
        lightboxOpen={Boolean(lightbox)}
        onOpenLightbox={setLightbox}
      />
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

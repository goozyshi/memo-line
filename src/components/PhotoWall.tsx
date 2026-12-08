'use client';

import { useMemo, useState } from 'react';
import { Pause, Pencil, Play, X } from 'lucide-react';
import type { TimelineRecord } from '@/lib/types';

interface PhotoWallProps {
  records: TimelineRecord[];
  typeFilter?: string;
  onSelectRecord?: (record: TimelineRecord) => void;
  onEdit: (record: TimelineRecord) => void;
  onShare: (record: TimelineRecord) => void;
}

function formatPhotoDay(dateStr: string | null): string {
  if (!dateStr) return '';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length === 3) {
    return `${parts[1]}.${parts[2]}`;
  }
  return dateStr.slice(0, 10);
}

function PhotoMarqueeWall({
  photos,
  paused,
  onTogglePause,
  onSelect,
}: {
  photos: TimelineRecord[];
  paused: boolean;
  onTogglePause: () => void;
  onSelect: (record: TimelineRecord) => void;
}) {
  const [holding, setHolding] = useState(false);
  const rowCount = photos.length >= 9 ? 3 : photos.length >= 4 ? 2 : 1;
  const rows: TimelineRecord[][] = Array.from({ length: rowCount }, () => []);
  photos.forEach((item, idx) => {
    rows[idx % rowCount].push(item);
  });

  const isPaused = paused || holding;

  // 三行采用不同画幅比例（横幅 / 竖幅 / 方幅），营造影展纵深感
  const rowFrameClasses = ['h-32 w-44', 'h-44 w-32', 'h-36 w-36'];

  return (
    <div className="pt-2 space-y-5">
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
        {/* 左右柔和渐隐遮罩 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 z-10 bg-gradient-to-r from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 z-10 bg-gradient-to-l from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
        />

        {rows.map((row, rowIdx) => {
          const padded =
            row.length < 4 ? [...row, ...row, ...row] : row;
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
                {loopItems.map((item, idx) => {
                  const day = formatPhotoDay(item.completed_at);
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => onSelect(item)}
                      aria-label={item.notes?.trim() || item.title}
                      className={`group relative shrink-0 overflow-hidden bg-[#E9E7E1] dark:bg-[#171719] shadow-[0_10px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] active:scale-[0.97] transition-transform ${frameClass}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.cover_url!}
                        alt={item.title}
                        loading="lazy"
                        draggable={false}
                        className="w-full h-full object-cover pointer-events-none transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                      {day && (
                        <span className="pointer-events-none absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-black/45 text-white/90 backdrop-blur-sm text-[9px] tracking-[0.12em] tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                          {day}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 展墙底部极简控制条 */}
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

export function PhotoWall({
  records,
  typeFilter = 'photo',
  onSelectRecord,
  onEdit,
  onShare,
}: PhotoWallProps) {
  const [layout, setLayout] = useState<'masonry' | 'wall'>('masonry');
  const [wallPaused, setWallPaused] = useState(false);
  const [lightbox, setLightbox] = useState<TimelineRecord | null>(null);
  const photos = useMemo(
    () => records.filter((r) => Boolean(r.cover_url)),
    [records]
  );

  const isPhotoOnly = typeFilter === 'photo';
  const isMusic = typeFilter === 'music';
  const isGame = typeFilter === 'game';
  const isPoster = typeFilter === 'movie_tv' || typeFilter === 'book';

  const groupedByMonth = useMemo(() => {
    const map = new Map<
      string,
      { year: string; month: string; items: TimelineRecord[] }
    >();
    for (const item of photos) {
      const dateStr = item.completed_at || item.created_at?.slice(0, 10) || '';
      const year = dateStr ? dateStr.slice(0, 4) : 'ARCHIVE';
      const month = dateStr ? dateStr.slice(5, 7) : '00';
      const key = `${year}-${month}`;
      const existing = map.get(key) ?? { year, month, items: [] };
      existing.items.push(item);
      map.set(key, existing);
    }
    return Array.from(map.entries());
  }, [photos]);

  if (photos.length === 0) {
    return (
      <div className="py-28 text-center space-y-3">
        <p className="text-xs tracking-[0.22em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
          {isPhotoOnly ? 'Empty Film Roll' : 'Empty Wall'}
        </p>
        <p className="text-sm text-[#5C5B57] dark:text-[#A1A09A]">
          {isPhotoOnly ? '点击下方 + 上传第一张高清照片' : '暂无带封面的藏品'}
        </p>
      </div>
    );
  }

  // 非摄影分类：为每个预设分类提供专属陈列风格
  if (!isPhotoOnly) {
    const unitLabel = isMusic
      ? 'VINYL RECORDS'
      : isGame
        ? 'GAME COLLECTION'
        : typeFilter === 'book'
          ? 'BOOKSHELF'
          : typeFilter === 'movie_tv'
            ? 'CINEMA POSTERS'
            : 'WORKS';

    const handleCardClick = (item: TimelineRecord) => {
      if (onSelectRecord) {
        onSelectRecord(item);
      }
    };

    // 1. 音乐：黑胶唱片墙（1:1 封套 + 右侧微探出的黑胶碟片）
    if (isMusic) {
      return (
        <>
          <div className="pt-2 pb-5 flex items-center justify-between">
            <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
              {String(photos.length).padStart(2, '0')} {unitLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 pb-8 pr-3">
            {photos.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleCardClick(item)}
                aria-label={item.title}
                className="group text-left focus:outline-none"
              >
                <div className="relative aspect-square">
                  {/* 右侧探出的黑胶唱片 */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[6%] bottom-[6%] right-[-14%] aspect-square rounded-full bg-[#161618] shadow-md transition-transform duration-500 ease-out group-hover:translate-x-2 flex items-center justify-center"
                    style={{
                      backgroundImage:
                        'repeating-radial-gradient(circle at center, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 5px)',
                    }}
                  >
                    <div className="w-[30%] h-[30%] rounded-full bg-[#F7F6F2] dark:bg-[#2A2A2E] ring-2 ring-[#002FA7]/70 flex items-center justify-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#161618]" />
                    </div>
                  </div>
                  {/* 方形唱片封套 */}
                  <div className="relative z-10 w-full h-full overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.cover_url!}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <p className="mt-2.5 text-xs font-medium truncate text-[#111111] dark:text-[#F4F3EF]">
                  {item.title}
                </p>
                <p className="text-[10px] tracking-[0.1em] text-[#767570] dark:text-[#8E8D88] truncate">
                  {[
                    item.metadata?.creators?.[0] || null,
                    item.tier ? `${item.tier}级` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || item.completed_at?.slice(0, 4) || ''}
                </p>
              </button>
            ))}
          </div>
        </>
      );
    }

    // 2. 书籍：实体书架（每排 3 本立于极简隔板之上，带微弱书脊压痕）
    if (typeFilter === 'book') {
      const shelves: TimelineRecord[][] = [];
      for (let i = 0; i < photos.length; i += 3) {
        shelves.push(photos.slice(i, i + 3));
      }

      return (
        <>
          <div className="pt-2 pb-5 flex items-center justify-between">
            <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
              {String(photos.length).padStart(2, '0')} {unitLabel}
            </span>
          </div>
          <div className="space-y-9 pb-8">
            {shelves.map((row, rowIdx) => (
              <div key={rowIdx}>
                <div className="grid grid-cols-3 gap-3.5 items-end px-1">
                  {row.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleCardClick(item)}
                      aria-label={item.title}
                      className="group relative aspect-[2/3] overflow-hidden rounded-r-[2px] bg-[#E9E7E1] dark:bg-[#171719] shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] transition-transform duration-300 ease-out hover:-translate-y-1 focus:outline-none"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.cover_url!}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {/* 极细实体书脊压痕 */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/25 to-transparent"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-[4px] w-px bg-white/30"
                      />
                    </button>
                  ))}
                </div>
                {/* 极简书架隔板 */}
                <div className="h-[6px] w-full bg-gradient-to-b from-[#E3DFD6] to-[#D4CFC4] dark:from-[#262629] dark:to-[#1A1A1D] shadow-[0_4px_10px_rgba(0,0,0,0.08)]" />
              </div>
            ))}
          </div>
        </>
      );
    }

    // 3. 影视：私人放映厅海报廊（留白卡纸画框 + 极简片名）
    if (typeFilter === 'movie_tv') {
      return (
        <>
          <div className="pt-2 pb-5 flex items-center justify-between">
            <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
              {String(photos.length).padStart(2, '0')} {unitLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 pb-8">
            {photos.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleCardClick(item)}
                aria-label={item.title}
                className="group text-left bg-white dark:bg-[#141416] p-2 pb-3 shadow-sm transition-transform duration-300 hover:-translate-y-0.5 focus:outline-none"
              >
                <div className="aspect-[2/3] w-full overflow-hidden bg-[#E9E7E1] dark:bg-[#1D1D20]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.cover_url!}
                    alt={item.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="mt-2.5 px-0.5 flex items-baseline justify-between gap-2">
                  <span className="font-serif text-[13px] truncate text-[#111111] dark:text-[#F4F3EF]">
                    {item.title}
                  </span>
                  {item.tier && (
                    <span className="shrink-0 text-[10px] font-semibold tracking-[0.08em] text-[#5C5B57] dark:text-[#A1A09A]">
                      {item.tier}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </>
      );
    }

    // 4. 游戏：玩家收藏展台（3:4 封面 + 底部极简平台/时长/白金徽记）
    if (isGame) {
      return (
        <>
          <div className="pt-2 pb-5 flex items-center justify-between">
            <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
              {String(photos.length).padStart(2, '0')} {unitLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3.5 pb-8">
            {photos.map((item) => {
              const meta = [
                item.metadata?.platform?.trim() || null,
                item.metadata?.play_hours ? `${item.metadata.play_hours}h` : null,
                item.metadata?.all_achievements ? '白金' : null,
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCardClick(item)}
                  aria-label={item.title}
                  className="group relative aspect-[3/4] overflow-hidden rounded-none bg-[#141416] shadow-sm focus:outline-none"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.cover_url!}
                    alt={item.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                  />
                  <div className="absolute inset-x-2.5 bottom-2.5 text-left text-white">
                    <p className="text-xs font-semibold leading-snug truncate">
                      {item.title}
                    </p>
                    {(meta || item.tier) && (
                      <p className="mt-0.5 text-[10px] tracking-[0.08em] text-white/75 truncate">
                        {[meta || null, item.tier ? `TIER ${item.tier}` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      );
    }

    // 5. 全部 / 其他：3 列原比例混合封面墙
    return (
      <>
        <div className="pt-2 pb-4 flex items-center justify-between">
          <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
            {String(photos.length).padStart(2, '0')} {unitLabel}
          </span>
        </div>
        <div className="columns-3 gap-1.5 space-y-1.5 pb-6">
          {photos.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleCardClick(item)}
              aria-label={item.title}
              className="block w-full break-inside-avoid group overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#002FA7]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.cover_url!}
                alt={item.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-auto block object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
            </button>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      {/* 顶部模式切换栏 */}
      <div className="pt-2 pb-4 flex items-center justify-between">
        <span className="text-[10px] tracking-[0.2em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
          {String(photos.length).padStart(2, '0')} FRAMES
        </span>
        <div className="inline-flex items-center gap-4 text-[11px] tracking-[0.18em] uppercase">
          <button
            type="button"
            onClick={() => setLayout('masonry')}
            className={
              layout === 'masonry'
                ? 'font-bold text-[#002FA7] dark:text-[#4C7DFF]'
                : 'text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors'
            }
          >
            瀑布流
          </button>
          <button
            type="button"
            onClick={() => setLayout('wall')}
            className={
              layout === 'wall'
                ? 'font-bold text-[#002FA7] dark:text-[#4C7DFF]'
                : 'text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors'
            }
          >
            展示墙
          </button>
        </div>
      </div>

      {layout === 'wall' ? (
        <PhotoMarqueeWall
          photos={photos}
          paused={wallPaused || Boolean(lightbox)}
          onTogglePause={() => setWallPaused((p) => !p)}
          onSelect={setLightbox}
        />
      ) : (
        /* 瀑布流：双列独立垂直堆叠（彻底消除行对齐空白），保留原图比例 + 杂志短句与日期 */
        <div className="pt-1 space-y-10">
          {groupedByMonth.map(([key, group]) => {
            const leftCol: TimelineRecord[] = [];
            const rightCol: TimelineRecord[] = [];
            group.items.forEach((item, idx) => {
              if (idx % 2 === 0) leftCol.push(item);
              else rightCol.push(item);
            });

            const renderCard = (item: TimelineRecord) => {
              const note = item.notes?.trim() || '';
              const day = formatPhotoDay(item.completed_at);

              return (
                <figure
                  key={item.id}
                  onClick={() => setLightbox(item)}
                  className="group cursor-pointer"
                >
                  <div className="overflow-hidden bg-[#E9E7E1] dark:bg-[#171719]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.cover_url!}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                    />
                  </div>
                  {(note || day) && (
                    <figcaption className="mt-1.5 px-0.5 flex items-baseline justify-between gap-2">
                      {note ? (
                        <p className="font-serif text-[12px] leading-snug text-[#1D1D1F] dark:text-[#F4F3EF] line-clamp-2 min-w-0">
                          {note}
                        </p>
                      ) : (
                        <span />
                      )}
                      {day && (
                        <span className="shrink-0 text-[10px] tracking-[0.12em] tabular-nums text-[#767570] dark:text-[#8E8D88]">
                          {day}
                        </span>
                      )}
                    </figcaption>
                  )}
                </figure>
              );
            };

            return (
              <section key={key} className="space-y-3.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.045] dark:bg-white/[0.07] text-[10px] tracking-[0.18em] uppercase tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
                  <span className="font-semibold text-[#111111] dark:text-[#F4F3EF]">
                    {group.month === '00' ? group.year : `${group.year}.${group.month}`}
                  </span>
                  <span className="opacity-40">/</span>
                  <span>{String(group.items.length).padStart(2, '0')}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 items-start">
                  <div className="flex flex-col gap-3.5">
                    {leftCol.map(renderCard)}
                  </div>
                  <div className="flex flex-col gap-3.5">
                    {rightCol.map(renderCard)}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* 全屏暗房看原图 */}
      {lightbox && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex flex-col justify-between p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center justify-between text-white/80">
            <span className="text-[11px] tracking-[0.2em] uppercase tabular-nums">
              {lightbox.completed_at ?? ''}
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
              src={lightbox.cover_url!}
              alt={lightbox.title}
              className="max-h-full max-w-full object-contain shadow-2xl"
            />
          </div>

          <div className="flex items-end justify-between gap-4 text-white">
            <div className="min-w-0">
              <div className="font-serif text-xl truncate">{lightbox.title}</div>
              {lightbox.notes && (
                <p className="mt-1 text-xs text-white/65 line-clamp-2">
                  {lightbox.notes}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4 shrink-0 text-[11px] tracking-[0.18em] uppercase text-white/75">
              <button
                type="button"
                onClick={() => {
                  const target = lightbox;
                  setLightbox(null);
                  onEdit(target);
                }}
                className="inline-flex items-center gap-1.5 py-2 hover:text-white"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = lightbox;
                  setLightbox(null);
                  onShare(target);
                }}
                className="py-2 hover:text-white"
              >
                Share
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

'use client';

import { useState } from 'react';
import { Pencil, X } from 'lucide-react';
import type { TimelineRecord } from '@/lib/types';

interface PhotoWallProps {
  records: TimelineRecord[];
  onEdit: (record: TimelineRecord) => void;
  onShare: (record: TimelineRecord) => void;
}

function PhotoMarqueeWall({
  photos,
  paused,
  onSelect,
}: {
  photos: TimelineRecord[];
  paused: boolean;
  onSelect: (record: TimelineRecord) => void;
}) {
  const rowCount = photos.length >= 9 ? 3 : photos.length >= 4 ? 2 : 1;
  const rows: TimelineRecord[][] = Array.from({ length: rowCount }, () => []);
  photos.forEach((item, idx) => {
    rows[idx % rowCount].push(item);
  });

  return (
    <div className="relative -mx-6 pt-6 pb-4 space-y-3.5 overflow-hidden select-none">
      {/* 左右柔和渐隐遮罩 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-8 z-10 bg-gradient-to-r from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-8 z-10 bg-gradient-to-l from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
      />

      {rows.map((row, rowIdx) => {
        const padded = row.length < 4 ? [...row, ...row, ...row] : row;
        const loopItems = [...padded, ...padded];
        const isReverse = rowIdx % 2 === 1;
        const heightClass =
          rowIdx === 1 ? 'h-40 w-32' : 'h-36 w-36';

        return (
          <div key={rowIdx} className="overflow-hidden">
            <div
              className={`flex w-max gap-3 ${
                isReverse ? 'animate-marquee-right' : 'animate-marquee-left'
              }`}
              style={{
                animationPlayState: paused ? 'paused' : 'running',
                animationDuration: `${Math.max(24, padded.length * 6.5)}s`,
              }}
            >
              {loopItems.map((item, idx) => (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  onClick={() => onSelect(item)}
                  className={`relative shrink-0 overflow-hidden bg-[#E9E7E1] dark:bg-[#171719] shadow-[0_8px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] active:scale-[0.97] transition-transform ${heightClass}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.cover_url!}
                    alt={item.title}
                    loading="lazy"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PhotoWall({ records, onEdit, onShare }: PhotoWallProps) {
  const [layout, setLayout] = useState<'masonry' | 'wall'>('masonry');
  const [lightbox, setLightbox] = useState<TimelineRecord | null>(null);
  const photos = records.filter((r) => Boolean(r.cover_url));

  if (photos.length === 0) {
    return (
      <div className="py-28 text-center space-y-3">
        <p className="text-xs tracking-[0.22em] uppercase text-[#767570]">
          Empty Film Roll
        </p>
        <p className="text-sm text-[#767570] dark:text-[#8E8D88]">
          点击下方 + 上传第一张高清照片
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="pt-2 pb-4 flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.10]">
        <span className="text-[10px] tracking-[0.2em] uppercase text-[#767570]">
          {String(photos.length).padStart(2, '0')} FRAMES
        </span>
        <div className="inline-flex items-center gap-4 text-[11px] tracking-[0.18em] uppercase">
          <button
            type="button"
            onClick={() => setLayout('masonry')}
            className={
              layout === 'masonry'
                ? 'font-bold text-[#002FA7] dark:text-[#4C7DFF]'
                : 'text-[#767570] dark:text-[#8E8D88]'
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
                : 'text-[#767570] dark:text-[#8E8D88]'
            }
          >
            展示墙
          </button>
        </div>
      </div>

      {layout === 'wall' ? (
        <PhotoMarqueeWall
          photos={photos}
          paused={Boolean(lightbox)}
          onSelect={setLightbox}
        />
      ) : (
        <div className="pt-4 columns-2 gap-3 space-y-3">
          {photos.map((item) => (
            <figure
              key={item.id}
              onClick={() => setLightbox(item)}
              className="break-inside-avoid group cursor-pointer overflow-hidden bg-[#E9E7E1] dark:bg-[#171719]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.cover_url!}
                alt={item.title}
                loading="lazy"
                className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </figure>
          ))}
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
            <span className="text-[11px] tracking-[0.2em] uppercase">
              {lightbox.completed_at ?? ''}
            </span>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="关闭大图"
              className="w-10 h-10 -mr-2 flex items-center justify-center text-white/80 hover:text-white"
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

'use client';

import { useState } from 'react';
import { Pencil, X } from 'lucide-react';
import type { TimelineRecord } from '@/lib/types';

interface PhotoWallProps {
  records: TimelineRecord[];
  onEdit: (record: TimelineRecord) => void;
  onShare: (record: TimelineRecord) => void;
}

export function PhotoWall({ records, onEdit, onShare }: PhotoWallProps) {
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

      {/* 全屏暗房看原图 */}
      {lightbox && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col justify-between p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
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

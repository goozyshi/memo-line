'use client';

import { useEffect, useRef, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import type { TimelineRecord } from '@/lib/types';

interface PhotoWallProps {
  records: TimelineRecord[];
  onEdit: (record: TimelineRecord) => void;
  onShare: (record: TimelineRecord) => void;
}

interface SpherePoint {
  item: TimelineRecord;
  x: number;
  y: number;
  z: number;
}

function buildFibonacciSphere(items: TimelineRecord[]): SpherePoint[] {
  const n = items.length;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  return items.map((item, i) => {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    return {
      item,
      x: Math.cos(theta) * radiusAtY,
      y,
      z: Math.sin(theta) * radiusAtY,
    };
  });
}

function PhotoSphere({
  photos,
  paused,
  onSelect,
}: {
  photos: TimelineRecord[];
  paused: boolean;
  onSelect: (record: TimelineRecord) => void;
}) {
  const [rot, setRot] = useState({ rx: -0.18, ry: 0 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    lastX: number;
    lastY: number;
    vx: number;
    vy: number;
  }>({ active: false, moved: false, lastX: 0, lastY: 0, vx: 0.004, vy: 0 });

  useEffect(() => {
    if (paused) return;
    let raf = 0;
    const tick = () => {
      const d = dragRef.current;
      if (!d.active) {
        d.vx = d.vx * 0.96 + 0.0032 * 0.04;
        d.vy = d.vy * 0.94;
        setRot((prev) => ({
          rx: Math.max(-1.1, Math.min(1.1, prev.rx + d.vy)),
          ry: prev.ry + d.vx,
        }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  const points = buildFibonacciSphere(photos);
  const radius = 148;
  const perspective = 520;
  const cosX = Math.cos(rot.rx);
  const sinX = Math.sin(rot.rx);
  const cosY = Math.cos(rot.ry);
  const sinY = Math.sin(rot.ry);

  const projected = points
    .map((p) => {
      // Rotate around Y then X
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = p.y * sinX + z1 * cosX;

      const depth = z2 * radius;
      const scale = perspective / (perspective - depth);
      return {
        item: p.item,
        screenX: x1 * radius * scale,
        screenY: y2 * radius * scale,
        scale,
        z: z2,
      };
    })
    .sort((a, b) => a.z - b.z);

  return (
    <div
      onPointerDown={(e) => {
        dragRef.current.active = true;
        dragRef.current.moved = false;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = dragRef.current;
        if (!d.active) return;
        const dx = e.clientX - d.lastX;
        const dy = e.clientY - d.lastY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true;
        d.lastX = e.clientX;
        d.lastY = e.clientY;
        d.vx = dx * 0.0065;
        d.vy = -dy * 0.0065;
        setRot((prev) => ({
          rx: Math.max(-1.15, Math.min(1.15, prev.rx + d.vy)),
          ry: prev.ry + d.vx,
        }));
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
      }}
      className="relative isolate z-0 w-full h-[460px] flex items-center justify-center overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
    >
      {projected.map(({ item, screenX, screenY, scale, z }) => {
        const opacity = Math.max(0.22, Math.min(1, (z + 1.35) / 2.1));
        const size = Math.round(78 * scale);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (!dragRef.current.moved) onSelect(item);
            }}
            style={{
              width: `${size}px`,
              height: `${size}px`,
              opacity,
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
              zIndex: Math.round((z + 2) * 100),
            }}
            className="absolute left-1/2 top-1/2 -ml-[39px] -mt-[39px] overflow-hidden bg-[#E9E7E1] dark:bg-[#171719] shadow-[0_12px_28px_rgba(0,0,0,0.18)] focus:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.cover_url!}
              alt={item.title}
              draggable={false}
              className="w-full h-full object-cover pointer-events-none"
            />
          </button>
        );
      })}
    </div>
  );
}

export function PhotoWall({ records, onEdit, onShare }: PhotoWallProps) {
  const [layout, setLayout] = useState<'masonry' | 'sphere'>('masonry');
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
            onClick={() => setLayout('sphere')}
            className={
              layout === 'sphere'
                ? 'font-bold text-[#002FA7] dark:text-[#4C7DFF]'
                : 'text-[#767570] dark:text-[#8E8D88]'
            }
          >
            星球
          </button>
        </div>
      </div>

      {layout === 'sphere' ? (
        <PhotoSphere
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

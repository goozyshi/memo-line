'use client';

import { useState } from 'react';
import { getTitleGradient } from '@/lib/types';

interface CoverProps {
  title: string;
  coverUrl?: string | null;
  className?: string;
  recordType?: string;
  categoryLabel?: string;
  gallery?: boolean;
}

export function Cover({
  title,
  coverUrl,
  className = 'w-14 h-20',
  recordType,
  categoryLabel,
  gallery = false,
}: CoverProps) {
  const [failed, setFailed] = useState(false);
  const [from, to] = getTitleGradient(title || 'M');
  const initial = (title.trim()[0] || 'M').toUpperCase();
  const isGameCase = recordType === 'game' && gallery;

  const inner =
    coverUrl && !failed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={coverUrl}
        alt={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover select-none pointer-events-none ${
          gallery
            ? 'transition-transform duration-700 ease-out group-hover:scale-[1.04]'
            : ''
        }`}
      />
    ) : gallery ? (
      <div
        className="h-full w-full flex flex-col justify-between p-4 bg-gradient-to-br from-[#1C1C1F] to-[#0E0E10] text-[#F7F6F2] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        aria-label={title}
      >
        <span className="text-[10px] tracking-[0.22em] uppercase text-white/40">
          {categoryLabel || 'ARCHIVE'}
        </span>
        <span className="text-3xl font-bold tracking-tighter leading-none text-white/90">
          {title.trim().slice(0, 2) || 'M'}
        </span>
      </div>
    ) : (
      <div
        className="h-full w-full flex items-center justify-center select-none"
        style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
        aria-label={title}
      >
        <span className="text-xl font-bold text-white/90 drop-shadow-sm">
          {initial}
        </span>
      </div>
    );

  if (isGameCase) {
    return (
      <div
        className={`relative overflow-hidden bg-[#141416] shadow-[0_12px_28px_rgba(0,0,0,0.12)] ring-1 ring-black/10 dark:ring-white/10 shrink-0 ${className}`}
      >
        {inner}
        {/* 数字藏馆式实体盒脊折痕：克制左侧暗影 + 1px 高光压痕 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 via-black/10 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[5px] w-px bg-white/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.02] to-white/[0.08]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${
        gallery ? 'bg-[#E9E7E1] dark:bg-[#171719]' : 'rounded-lg bg-[#E9E7E1] dark:bg-[#171719]'
      } shrink-0 ${className}`}
    >
      {inner}
    </div>
  );
}

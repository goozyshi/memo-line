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
        className={`relative overflow-hidden rounded-[6px] bg-[#141416] shadow-[0_10px_28px_rgba(0,0,0,0.16)] ring-1 ring-black/15 dark:ring-white/15 shrink-0 flex flex-col ${className}`}
      >
        <div className="h-5 px-2.5 bg-[#111113] border-b border-white/10 flex items-center justify-between shrink-0 z-10 overflow-hidden">
          <span className="text-[8px] font-semibold tracking-[0.22em] text-white/75 uppercase whitespace-nowrap leading-none">
            GAME
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7] shrink-0" />
        </div>
        <div className="relative flex-1 overflow-hidden">
          {inner}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/35 via-white/12 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.04] to-white/[0.12]"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${
        gallery ? 'bg-[#E9E7E1] dark:bg-[#171719]' : 'rounded-lg bg-zinc-200 dark:bg-zinc-800'
      } shrink-0 ${className}`}
    >
      {inner}
    </div>
  );
}

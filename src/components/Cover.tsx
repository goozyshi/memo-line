'use client';

import { useState } from 'react';
import { getTitleGradient } from '@/lib/types';

interface CoverProps {
  title: string;
  coverUrl?: string | null;
  className?: string;
}

export function Cover({ title, coverUrl, className = 'w-14 h-20' }: CoverProps) {
  const [failed, setFailed] = useState(false);
  const [from, to] = getTitleGradient(title || 'M');
  const initial = (title.trim()[0] || 'M').toUpperCase();

  if (coverUrl && !failed) {
    return (
      <div
        className={`relative overflow-hidden rounded-lg bg-zinc-200 dark:bg-zinc-800 shrink-0 ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover select-none pointer-events-none"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-lg shrink-0 select-none ${className}`}
      style={{
        background: `linear-gradient(135deg, ${from}, ${to})`,
      }}
      aria-label={title}
    >
      <span className="text-xl font-bold text-white/90 drop-shadow-sm">
        {initial}
      </span>
    </div>
  );
}

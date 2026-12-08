'use client';

import { useState } from 'react';
import { Cover } from './Cover';
import {
  TIER_LIST,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

interface TierBoardProps {
  records: TimelineRecord[];
  onChangeTier: (id: string, tier: Tier | null) => Promise<void>;
  onSelectRecord: (record: TimelineRecord) => void;
}

export function TierBoard({
  records,
  onChangeTier,
  onSelectRecord,
}: TierBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overBucket, setOverBucket] = useState<string | null>(null);
  const [quickPickId, setQuickPickId] = useState<string | null>(null);

  const buckets: {
    key: Tier | 'unranked';
    title: string;
    subtitle: string;
    items: TimelineRecord[];
  }[] = [
    ...TIER_LIST.map((t) => ({
      key: t,
      title: t,
      subtitle:
        t === 'S'
          ? 'ESSENTIAL'
          : t === 'A'
            ? 'REMARKABLE'
            : t === 'B'
              ? 'NOTABLE'
              : t === 'C'
                ? 'PASSING'
                : 'ARCHIVE',
      items: records.filter((r) => r.tier === t),
    })),
    {
      key: 'unranked',
      title: '—',
      subtitle: 'UNCURATED',
      items: records.filter((r) => !r.tier),
    },
  ];

  async function handleDrop(bucketKey: Tier | 'unranked') {
    const id = draggingId;
    setDraggingId(null);
    setOverBucket(null);
    if (!id) return;
    const nextTier = bucketKey === 'unranked' ? null : bucketKey;
    await onChangeTier(id, nextTier);
  }

  return (
    <div className="pt-4 space-y-10">
      {buckets.map((bucket) => {
        const isOver = overBucket === bucket.key;
        const isEmpty = bucket.items.length === 0;
        const isS = bucket.key === 'S';

        return (
          <section
            key={bucket.key}
            onDragOver={(e) => {
              e.preventDefault();
              setOverBucket(bucket.key);
            }}
            onDragLeave={() => setOverBucket(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDrop(bucket.key);
            }}
            className={`transition-colors ${
              isEmpty ? 'py-1' : 'space-y-4'
            }`}
          >
            {/* 极简策展级标题 + 1px 发丝线 */}
            <div
              className={`flex items-baseline justify-between pb-2 border-b transition-colors ${
                isOver
                  ? 'border-[#002FA7] dark:border-[#4C7DFF]'
                  : 'border-black/[0.08] dark:border-white/[0.10]'
              }`}
            >
              <div className="flex items-baseline gap-3">
                <span
                  className={`font-serif text-3xl leading-none tracking-tight ${
                    isS
                      ? 'text-[#002FA7] dark:text-[#4C7DFF]'
                      : isEmpty
                        ? 'text-black/25 dark:text-white/25'
                        : 'text-[#111111] dark:text-[#F4F3EF]'
                  }`}
                >
                  {bucket.title}
                </span>
                <span className="text-[10px] tracking-[0.22em] uppercase text-[#767570] dark:text-[#8E8D88]">
                  {bucket.subtitle}
                </span>
              </div>
              {!isEmpty && (
                <span className="text-[11px] tabular-nums text-[#767570] dark:text-[#8E8D88]">
                  {String(bucket.items.length).padStart(2, '0')}
                </span>
              )}
            </div>

            {/* 横向滑动作品陈列架 */}
            {!isEmpty && (
              <div className="no-scrollbar -mx-6 px-6 pt-1 pb-4 flex items-end gap-4 overflow-x-auto snap-x snap-mandatory">
                {bucket.items.map((item) => {
                  const isPicked = quickPickId === item.id;
                  const cardWidth =
                    item.type === 'music' ? 'w-[144px]' : 'w-[96px]';
                  const aspectClass =
                    item.type === 'music' ? 'w-[144px] h-[144px]' : 'w-[96px] h-[144px]';

                  return (
                    <div
                      key={item.id}
                      className={`relative shrink-0 snap-start ${cardWidth}`}
                    >
                      <button
                        type="button"
                        draggable
                        onDragStart={() => setDraggingId(item.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setOverBucket(null);
                        }}
                        onClick={() => setQuickPickId(isPicked ? null : item.id)}
                        onDoubleClick={() => onSelectRecord(item)}
                        className={`group block w-full text-left focus:outline-none transition ${
                          draggingId === item.id ? 'opacity-35 scale-95' : ''
                        }`}
                      >
                        <div className="shadow-[0_10px_22px_rgba(0,0,0,0.09)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.45)]">
                          <Cover
                            title={item.title}
                            coverUrl={item.cover_url}
                            recordType={item.type}
                            gallery
                            className={aspectClass}
                          />
                        </div>
                        <div className="mt-2.5 text-[13px] font-medium tracking-[-0.01em] truncate text-[#111111] dark:text-[#F4F3EF]">
                          {item.title}
                        </div>
                      </button>

                      {isPicked && (
                        <div className="absolute left-0 top-2 z-30 flex items-center gap-0.5 p-1 bg-[#111111]/92 dark:bg-[#F4F3EF]/95 text-[#F7F6F2] dark:text-[#0B0B0C] backdrop-blur-md shadow-xl">
                          {TIER_LIST.map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={async () => {
                                setQuickPickId(null);
                                await onChangeTier(item.id, t);
                              }}
                              className={`w-7 h-7 text-[11px] font-semibold transition-colors ${
                                item.tier === t
                                  ? 'bg-[#002FA7] text-white'
                                  : 'hover:bg-white/15 dark:hover:bg-black/10'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setQuickPickId(null);
                              onSelectRecord(item);
                            }}
                            className="px-2 h-7 text-[10px] tracking-[0.14em] uppercase opacity-75 hover:opacity-100"
                          >
                            ···
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

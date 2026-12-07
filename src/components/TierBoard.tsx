'use client';

import { useState } from 'react';
import { Cover } from './Cover';
import {
  TIER_LIST,
  TIER_META,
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

  const buckets: { key: Tier | 'unranked'; label: string; items: TimelineRecord[] }[] = [
    ...TIER_LIST.map((t) => ({
      key: t,
      label: t,
      items: records.filter((r) => r.tier === t),
    })),
    {
      key: 'unranked',
      label: '未评级',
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
    <div className="space-y-3">
      {buckets.map((bucket) => {
        const isTier = bucket.key !== 'unranked';
        const isOver = overBucket === bucket.key;
        const tierMeta = isTier ? TIER_META[bucket.key as Tier] : null;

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
            className={`rounded-2xl border transition overflow-hidden ${
              isOver
                ? 'border-[#0071e3] dark:border-[#0a84ff] ring-2 ring-[#0071e3]/20'
                : 'border-black/6 dark:border-white/10'
            } ${
              isTier
                ? 'bg-white dark:bg-[#1c1c1e]'
                : 'bg-white/60 dark:bg-[#1c1c1e]/60 border-dashed'
            }`}
          >
            <div className="flex items-stretch min-h-[88px]">
              <div
                className={`w-14 sm:w-16 shrink-0 flex flex-col items-center justify-center font-bold select-none ${
                  tierMeta
                    ? `${tierMeta.rowTint}`
                    : 'bg-black/[0.03] dark:bg-white/[0.04]'
                }`}
              >
                {tierMeta ? (
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-base font-bold ${tierMeta.pillClass}`}
                  >
                    {tierMeta.label}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-[#6e6e73] dark:text-[#98989d] text-center px-1">
                    待定
                  </span>
                )}
              </div>

              <div className="flex-1 p-2.5 flex flex-wrap items-start gap-2.5">
                {bucket.items.length === 0 ? (
                  <div className="h-[68px] flex items-center text-xs text-[#6e6e73]/70 dark:text-[#98989d]/70 px-1">
                    {isTier ? '拖拽封面到此档位，或点击条目快速评级' : '暂无未评级条目'}
                  </div>
                ) : (
                  bucket.items.map((item) => {
                    const isPicked = quickPickId === item.id;
                    return (
                      <div key={item.id} className="relative">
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
                          title={`${item.title}（拖动改档 / 单击快选 / 双击编辑）`}
                          className={`group flex flex-col items-center w-[58px] rounded-xl p-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                            draggingId === item.id ? 'opacity-40 scale-95' : 'hover:bg-black/5 dark:hover:bg-white/10'
                          }`}
                        >
                          <Cover
                            title={item.title}
                            coverUrl={item.cover_url}
                            className={
                              item.type === 'music'
                                ? 'w-12 h-12 rounded-lg'
                                : 'w-12 h-16 rounded-lg'
                            }
                          />
                          <span className="mt-1 w-full text-[11px] leading-tight text-center truncate text-[#1d1d1f] dark:text-[#f5f5f7]">
                            {item.title}
                          </span>
                        </button>

                        {isPicked && (
                          <div className="absolute left-0 top-full mt-1 z-30 flex items-center gap-1 p-1.5 rounded-xl bg-white/95 dark:bg-[#2c2c2e]/95 backdrop-blur-xl shadow-lg border border-black/10 dark:border-white/15">
                            {TIER_LIST.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={async () => {
                                  setQuickPickId(null);
                                  await onChangeTier(item.id, t);
                                }}
                                className={`w-8 h-8 rounded-lg text-xs font-bold ${
                                  item.tier === t
                                    ? TIER_META[t].pillClass
                                    : 'bg-black/5 dark:bg-white/10 text-[#1d1d1f] dark:text-[#f5f5f7]'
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
                              className="px-2 h-8 rounded-lg text-xs text-[#0071e3] dark:text-[#0a84ff] font-medium whitespace-nowrap"
                            >
                              编辑
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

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
  readOnly?: boolean;
  onChangeTier: (id: string, tier: Tier | null) => Promise<void>;
  onSelectRecord: (record: TimelineRecord) => void;
}

export function TierBoard({
  records,
  readOnly = false,
  onChangeTier,
  onSelectRecord,
}: TierBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overBucket, setOverBucket] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [movingRecord, setMovingRecord] = useState<TimelineRecord | null>(null);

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
    <div className="pt-2 space-y-10">
      {!readOnly && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-[#767570] dark:text-[#8E8D88]">
            {editMode
              ? '编辑模式：点选作品跨级移动，桌面端支持拖拽'
              : '浏览模式：点击作品查看详情'}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditMode((v) => !v);
              setMovingRecord(null);
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] tracking-[0.12em] border transition-colors ${
              editMode
                ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                : 'border-black/15 dark:border-white/20 text-[#5C5B57] dark:text-[#A1A09A]'
            }`}
          >
            {editMode ? '完成调级' : '编辑评级'}
          </button>
        </div>
      )}
      {buckets.map((bucket) => {
        const isOver = overBucket === bucket.key;
        const isEmpty = bucket.items.length === 0;
        const isS = bucket.key === 'S';

        return (
          <section
            key={bucket.key}
            onDragOver={
              readOnly
                ? undefined
                : (e) => {
                    e.preventDefault();
                    setOverBucket(bucket.key);
                  }
            }
            onDragLeave={readOnly ? undefined : () => setOverBucket(null)}
            onDrop={
              readOnly
                ? undefined
                : (e) => {
                    e.preventDefault();
                    handleDrop(bucket.key);
                  }
            }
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
              <div className="no-scrollbar pt-1 pb-4 flex items-end gap-4 overflow-x-auto snap-x snap-mandatory">
                {bucket.items.map((item) => {
                  const isSelectedForMove = movingRecord?.id === item.id;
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
                        draggable={!readOnly && editMode}
                        onDragStart={
                          !readOnly && editMode ? () => setDraggingId(item.id) : undefined
                        }
                        onDragEnd={
                          !readOnly && editMode
                            ? () => {
                                setDraggingId(null);
                                setOverBucket(null);
                              }
                            : undefined
                        }
                        onClick={() => {
                          if (!readOnly && editMode) {
                            setMovingRecord(isSelectedForMove ? null : item);
                          } else {
                            onSelectRecord(item);
                          }
                        }}
                        className={`group block w-full text-left focus:outline-none transition ${
                          draggingId === item.id ? 'opacity-35 scale-95' : ''
                        } ${
                          isSelectedForMove
                            ? 'ring-2 ring-[#002FA7] dark:ring-[#4C7DFF] ring-offset-2 ring-offset-[#F7F6F2] dark:ring-offset-[#0B0B0C]'
                            : ''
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
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      {/* T2: 移动端/编辑模式底部等级目标条，一次点击完成跨级 */}
      {!readOnly && editMode && movingRecord && (
        <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-2xl bg-[#111111]/95 dark:bg-[#F4F3EF]/95 text-[#F7F6F2] dark:text-[#111111] backdrop-blur-xl px-4 py-3 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium">移动「{movingRecord.title}」至：</span>
            <button
              type="button"
              onClick={() => setMovingRecord(null)}
              className="text-[11px] opacity-65 hover:opacity-100 shrink-0"
            >
              取消
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {TIER_LIST.map((t) => {
              const active = movingRecord.tier === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={async () => {
                    await onChangeTier(movingRecord.id, t);
                    setMovingRecord(null);
                  }}
                  className={`flex-1 h-9 rounded-lg font-serif text-sm transition ${
                    active
                      ? 'bg-[#002FA7] text-white'
                      : 'bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20'
                  }`}
                >
                  {t}
                </button>
              );
            })}
            <button
              type="button"
              onClick={async () => {
                await onChangeTier(movingRecord.id, null);
                setMovingRecord(null);
              }}
              className="px-2.5 h-9 rounded-lg text-[11px] bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20"
            >
              清除
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

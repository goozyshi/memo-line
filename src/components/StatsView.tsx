'use client';

import { useMemo, useState } from 'react';
import {
  TIER_LIST,
  TIER_META,
  type CustomType,
  type TimelineRecord,
} from '@/lib/types';

interface StatsViewProps {
  records: TimelineRecord[];
  accentColor: string;
  activeCustomType?: CustomType | null;
  onSelectRecord: (record: TimelineRecord) => void;
}

type PeriodMode = 'week' | 'month' | 'year';

function toLocalISO(d: Date): string {
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 10);
}

export function StatsView({
  records,
  accentColor,
  activeCustomType,
  onSelectRecord,
}: StatsViewProps) {
  const [period, setPeriod] = useState<PeriodMode>('month');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const dayMap = useMemo(() => {
    const map = new Map<string, TimelineRecord[]>();
    for (const r of records) {
      const key = r.completed_at || r.created_at?.slice(0, 10);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }
    return map;
  }, [records]);

  const heatmapWeeks = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const totalDays = 18 * 7;
    const start = new Date(today);
    start.setDate(today.getDate() - (totalDays - 1));
    const startWeekday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - startWeekday);

    const weeks: { date: string; count: number }[][] = [];
    const cursor = new Date(start);
    while (cursor <= today) {
      const week: { date: string; count: number }[] = [];
      for (let i = 0; i < 7; i++) {
        const iso = toLocalISO(cursor);
        const inRange = cursor <= today;
        week.push({
          date: iso,
          count: inRange ? (dayMap.get(iso)?.length ?? 0) : -1,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [dayMap]);

  const cycleStats = useMemo(() => {
    if (!activeCustomType?.is_cycle) return null;
    const dates = Array.from(
      new Set(
        records
          .map((r) => r.completed_at)
          .filter((d): d is string => Boolean(d))
      )
    ).sort();
    if (dates.length === 0) return { avgDays: null, daysSinceLast: null };

    const last = new Date(dates[dates.length - 1] + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysSinceLast = Math.max(
      0,
      Math.round((today.getTime() - last.getTime()) / 86_400_000)
    );

    if (dates.length < 2) return { avgDays: null, daysSinceLast };
    let sum = 0;
    for (let i = 1; i < dates.length; i++) {
      const a = new Date(dates[i - 1] + 'T00:00:00').getTime();
      const b = new Date(dates[i] + 'T00:00:00').getTime();
      sum += (b - a) / 86_400_000;
    }
    return {
      avgDays: Math.round(sum / (dates.length - 1)),
      daysSinceLast,
    };
  }, [records, activeCustomType]);

  const periodData = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    if (period === 'week') {
      const dayOfWeek = (now.getDay() + 6) % 7;
      const monday = new Date(now);
      monday.setDate(now.getDate() - dayOfWeek);
      const labels = ['一', '二', '三', '四', '五', '六', '日'];
      const bars = labels.map((label, idx) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + idx);
        const iso = toLocalISO(d);
        return { label, count: dayMap.get(iso)?.length ?? 0 };
      });
      return {
        bars,
        total: bars.reduce((s, b) => s + b.count, 0),
        activeDays: bars.filter((b) => b.count > 0).length,
      };
    }

    if (period === 'month') {
      const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
      const buckets = [0, 0, 0, 0, 0];
      let activeDays = 0;
      for (const [iso, list] of dayMap.entries()) {
        if (!iso.startsWith(prefix)) continue;
        activeDays += 1;
        const dayNum = Number(iso.slice(8, 10));
        const idx = Math.min(4, Math.floor((dayNum - 1) / 7));
        buckets[idx] += list.length;
      }
      const bars = buckets.map((count, i) => ({ label: `第${i + 1}周`, count }));
      return {
        bars,
        total: buckets.reduce((s, c) => s + c, 0),
        activeDays,
      };
    }

    const prefix = `${year}-`;
    const buckets = Array(12).fill(0) as number[];
    let activeDays = 0;
    for (const [iso, list] of dayMap.entries()) {
      if (!iso.startsWith(prefix)) continue;
      activeDays += 1;
      const mIdx = Number(iso.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) buckets[mIdx] += list.length;
    }
    const bars = buckets.map((count, i) => ({ label: `${i + 1}月`, count }));
    return {
      bars,
      total: buckets.reduce((s, c) => s + c, 0),
      activeDays,
    };
  }, [period, dayMap]);

  const maxBar = Math.max(1, ...periodData.bars.map((b) => b.count));

  const tierCounts = useMemo(() => {
    const counts = TIER_LIST.map((t) => ({
      tier: t,
      count: records.filter((r) => r.tier === t).length,
    }));
    const total = counts.reduce((s, c) => s + c.count, 0);
    return { counts, total };
  }, [records]);

  const selectedRecords = selectedDay ? dayMap.get(selectedDay) ?? [] : [];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">热力图</h2>
          <span className="text-xs text-[#6e6e73] dark:text-[#98989d]">
            近 18 周 · 共 {records.length} 条
          </span>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1">
            {heatmapWeeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((cell) => {
                  if (cell.count < 0) {
                    return <div key={cell.date} className="w-3.5 h-3.5" />;
                  }
                  const opacity =
                    cell.count === 0
                      ? 0
                      : cell.count === 1
                        ? 0.35
                        : cell.count === 2
                          ? 0.65
                          : 1;
                  const isSelected = selectedDay === cell.date;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() =>
                        setSelectedDay(isSelected ? null : cell.date)
                      }
                      title={`${cell.date}：${cell.count} 条`}
                      className={`w-3.5 h-3.5 rounded-[4px] transition ${
                        isSelected
                          ? 'ring-2 ring-[#1d1d1f] dark:ring-white'
                          : ''
                      } ${
                        cell.count === 0
                          ? 'bg-black/[0.06] dark:bg-white/[0.08]'
                          : ''
                      }`}
                      style={
                        cell.count > 0
                          ? { backgroundColor: accentColor, opacity }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {selectedDay && (
          <div className="pt-2 border-t border-black/6 dark:border-white/10 space-y-1.5">
            <div className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
              {selectedDay}（{selectedRecords.length} 条）
            </div>
            {selectedRecords.length === 0 ? (
              <p className="text-xs text-[#6e6e73] dark:text-[#98989d]">当天无记录</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedRecords.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRecord(r)}
                    className="px-2.5 py-1 rounded-lg bg-[#f5f5f7] dark:bg-[#2c2c2e] text-xs font-medium hover:opacity-80"
                  >
                    {r.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="inline-flex p-0.5 rounded-xl bg-black/[0.06] dark:bg-white/[0.10]">
            {(['week', 'month', 'year'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 rounded-[10px] text-xs font-medium transition ${
                  period === p
                    ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs'
                    : 'text-[#6e6e73] dark:text-[#98989d]'
                }`}
              >
                {p === 'week' ? '本周' : p === 'month' ? '本月' : '今年'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-right">
            <div>
              <div className="text-lg font-semibold leading-none">{periodData.total}</div>
              <div className="text-[11px] text-[#6e6e73] dark:text-[#98989d] mt-0.5">
                次记录
              </div>
            </div>
            <div>
              <div className="text-lg font-semibold leading-none">
                {periodData.activeDays}
              </div>
              <div className="text-[11px] text-[#6e6e73] dark:text-[#98989d] mt-0.5">
                活跃天
              </div>
            </div>
          </div>
        </div>

        {cycleStats && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-xs text-[#6e6e73] dark:text-[#98989d]">距上次</div>
              <div className="mt-1 text-xl font-semibold">
                {cycleStats.daysSinceLast !== null ? `${cycleStats.daysSinceLast} 天` : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-xs text-[#6e6e73] dark:text-[#98989d]">平均周期</div>
              <div className="mt-1 text-xl font-semibold">
                {cycleStats.avgDays !== null ? `${cycleStats.avgDays} 天` : '需 ≥2 次'}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-end gap-1.5 h-28 pt-2">
          {periodData.bars.map((bar) => (
            <div key={bar.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <div className="w-full flex items-end justify-center flex-1">
                <div
                  className="w-full max-w-[26px] rounded-t-md transition-all"
                  style={{
                    height: `${Math.max(bar.count > 0 ? 14 : 4, Math.round((bar.count / maxBar) * 100))}%`,
                    backgroundColor: bar.count > 0 ? accentColor : undefined,
                    opacity: bar.count > 0 ? 0.85 : 0.12,
                  }}
                  title={`${bar.label}：${bar.count} 条`}
                />
              </div>
              <span className="text-[10px] text-[#6e6e73] dark:text-[#98989d] truncate">
                {bar.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {tierCounts.total > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">SABCD 分布</h2>
            <span className="text-xs text-[#6e6e73] dark:text-[#98989d]">
              已评 {tierCounts.total} 条
            </span>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
            {tierCounts.counts.map(({ tier, count }) =>
              count > 0 ? (
                <div
                  key={tier}
                  className={TIER_META[tier].pillClass}
                  style={{ width: `${(count / tierCounts.total) * 100}%` }}
                  title={`${tier}：${count} 条`}
                />
              ) : null
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-[#6e6e73] dark:text-[#98989d]">
            {tierCounts.counts.map(({ tier, count }) => (
              <span key={tier}>
                {tier} {count}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { Suspense } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Cover } from '@/components/Cover';
import {
  STATUS_META,
  TIER_META,
  type RecordStatus,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

interface SharedPayload {
  target_type: 'item' | 'collection' | 'timeline';
  item?: TimelineRecord;
  collection?: { id: string; name: string; description?: string | null };
  items?: TimelineRecord[];
}

export default function SharedPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[#6e6e73] dark:text-[#98989d]">
          加载分享内容...
        </div>
      }
    >
      <SharedContent params={params} />
    </Suspense>
  );
}

async function SharedContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_shared_content', { p_token: token });
  const payload = data as SharedPayload | null;

  if (!payload) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <h1 className="text-lg font-semibold">该分享已失效或设为私密</h1>
        <p className="mt-2 text-sm text-[#6e6e73] dark:text-[#98989d]">
          链接可能已被作者撤销。
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#0071e3] text-white text-sm font-medium"
        >
          进入 Memo Line
        </Link>
      </div>
    );
  }

  if (payload.target_type === 'item' && payload.item) {
    const item = payload.item;
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12">
        <article className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1c1c1e] p-6 shadow-sm border border-black/5 dark:border-white/10">
          <div className="flex gap-4 items-start">
            <Cover
              title={item.title}
              coverUrl={item.cover_url}
              className="w-20 h-28 rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-semibold tracking-tight leading-snug">
                {item.title}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {item.tier && (
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${TIER_META[item.tier as Tier].pillClass}`}
                  >
                    {item.tier} 级
                  </span>
                )}
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_META[item.status as RecordStatus].badgeClass}`}
                >
                  {STATUS_META[item.status as RecordStatus].label}
                </span>
              </div>
              {item.completed_at && (
                <p className="mt-2.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                  {item.completed_at}
                </p>
              )}
            </div>
          </div>

          {item.notes && (
            <p className="mt-5 text-[15px] leading-relaxed text-[#1d1d1f] dark:text-[#f5f5f7] whitespace-pre-wrap">
              {item.notes}
            </p>
          )}

          {item.tags && item.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-xs text-[#6e6e73] dark:text-[#aeaeb2]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <footer className="mt-6 pt-4 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-xs text-[#6e6e73] dark:text-[#98989d]">
            <span>Memo Line</span>
            <Link href="/" className="text-[#0071e3] dark:text-[#0a84ff] font-medium">
              创建我的时间线
            </Link>
          </footer>
        </article>
      </div>
    );
  }

  const items = payload.items ?? [];
  const heading =
    payload.target_type === 'collection'
      ? payload.collection?.name ?? '共享清单'
      : '时间线分享';

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 bg-[#f5f5f7]/80 dark:bg-black/80 backdrop-blur-xl border-b border-black/5 dark:border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <h1 className="font-semibold tracking-tight">{heading}</h1>
          <span className="text-xs text-[#6e6e73] dark:text-[#98989d]">
            {items.length} 条记录
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/5 dark:border-white/10"
          >
            <Cover
              title={item.title}
              coverUrl={item.cover_url}
              className="w-12 h-16"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="font-medium text-[15px] truncate">{item.title}</h2>
                {item.tier && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold leading-none ${TIER_META[item.tier as Tier].pillClass}`}
                  >
                    {item.tier}
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_META[item.status as RecordStatus].badgeClass}`}
                >
                  {STATUS_META[item.status as RecordStatus].label}
                </span>
              </div>
              {item.notes && (
                <p className="mt-1 text-sm text-[#6e6e73] dark:text-[#aeaeb2] line-clamp-2">
                  {item.notes}
                </p>
              )}
              {item.completed_at && (
                <p className="mt-1.5 text-xs text-[#6e6e73] dark:text-[#98989d]">
                  {item.completed_at}
                </p>
              )}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}

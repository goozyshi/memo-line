'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, RotateCcw, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { ShareLink } from '@/lib/types';

interface ShareModalProps {
  open: boolean;
  targetType: 'item' | 'timeline';
  targetId?: string | null;
  filterType?: string | null;
  targetLabel: string;
  onClose: () => void;
}

export function ShareModal({
  open,
  targetType,
  targetId = null,
  filterType = null,
  targetLabel,
  onClose,
}: ShareModalProps) {
  const [link, setLink] = useState<ShareLink | null>(null);
  const [hideNotes, setHideNotes] = useState(false);
  const [hideTier, setHideTier] = useState(false);
  const [hideDate, setHideDate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function loadExisting() {
      setLoading(true);
      const supabase = createClient();
      let query = supabase
        .from('share_links')
        .select('*')
        .eq('target_type', targetType)
        .is('revoked_at', null)
        .order('created_at', { ascending: false })
        .limit(1);

      if (targetId) {
        query = query.eq('target_id', targetId);
      } else {
        query = query.is('target_id', null);
      }

      if (filterType) {
        query = query.eq('filter_type', filterType);
      } else {
        query = query.is('filter_type', null);
      }

      const { data } = await query;
      if (!active) return;
      const existing = (data?.[0] as ShareLink | undefined) ?? null;
      setLink(existing);
      setHideNotes(existing?.hide_notes ?? false);
      setHideTier(existing?.hide_tier ?? false);
      setHideDate(existing?.hide_date ?? false);
      setLoading(false);
    }

    loadExisting();
    return () => {
      active = false;
    };
  }, [open, targetType, targetId, filterType]);

  if (!open) return null;

  const shareUrl =
    link && typeof window !== 'undefined'
      ? `${window.location.origin}/s/${link.token}`
      : '';

  async function createOrUpdateShare() {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    if (link) {
      const { data } = await supabase
        .from('share_links')
        .update({
          hide_notes: hideNotes,
          hide_tier: hideTier,
          hide_date: hideDate,
        })
        .eq('id', link.id)
        .select()
        .single();
      if (data) setLink(data as ShareLink);
    } else {
      const { data } = await supabase
        .from('share_links')
        .insert({
          user_id: user.id,
          target_type: targetType,
          target_id: targetId,
          filter_type: filterType,
          hide_notes: hideNotes,
          hide_tier: hideTier,
          hide_date: hideDate,
        })
        .select()
        .single();
      if (data) setLink(data as ShareLink);
    }
    setLoading(false);
  }

  async function revokeShare() {
    if (!link) return;
    setLoading(true);
    const supabase = createClient();
    await supabase
      .from('share_links')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', link.id);
    setLink(null);
    setLoading(false);
  }

  async function copyUrl() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold truncate pr-4">
            分享 · {targetLabel}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-sm">
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span>隐藏备注</span>
            <input
              type="checkbox"
              checked={hideNotes}
              onChange={(e) => setHideNotes(e.target.checked)}
              className="accent-zinc-900 dark:accent-zinc-100 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span>隐藏 SABCD 评级</span>
            <input
              type="checkbox"
              checked={hideTier}
              onChange={(e) => setHideTier(e.target.checked)}
              className="accent-zinc-900 dark:accent-zinc-100 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span>隐藏日期</span>
            <input
              type="checkbox"
              checked={hideDate}
              onChange={(e) => setHideDate(e.target.checked)}
              className="accent-zinc-900 dark:accent-zinc-100 w-4 h-4"
            />
          </label>
        </div>

        {link ? (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 bg-transparent text-xs outline-none truncate"
              />
              <button
                type="button"
                onClick={copyUrl}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-2.5 py-1.5 text-xs font-medium shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={createOrUpdateShare}
                className="text-xs text-zinc-600 dark:text-zinc-300 hover:underline"
              >
                保存隐私选项
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={revokeShare}
                className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                撤销链接（恢复私密）
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={createOrUpdateShare}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 py-2.5 text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            <Link2 className="w-4 h-4" />
            {loading ? '生成中...' : '生成只读分享链接'}
          </button>
        )}
      </div>
    </div>
  );
}

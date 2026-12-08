'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, RotateCcw, Share, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { ShareLink } from '@/lib/types';

interface ShareModalProps {
  open: boolean;
  targetType: 'item' | 'timeline';
  targetId?: string | null;
  filterType?: string | null;
  viewHint?: 'gallery' | 'tier' | 'photos';
  targetLabel: string;
  onClose: () => void;
}

export function ShareModal({
  open,
  targetType,
  targetId = null,
  filterType = null,
  viewHint = 'gallery',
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

  const querySuffix =
    targetType === 'timeline' && viewHint === 'tier' ? '?view=tier' : '';
  const shareUrl =
    link && typeof window !== 'undefined'
      ? `${window.location.origin}/s/${link.token}${querySuffix}`
      : '';

  const scopeEyebrow =
    targetType === 'item'
      ? 'SINGLE POSTCARD'
      : viewHint === 'photos' || filterType === 'photo'
        ? 'PHOTO WALL'
        : viewHint === 'tier'
          ? 'TIER ARCHIVE'
          : 'CURATED ARCHIVE';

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

  async function nativeShare() {
    if (!shareUrl) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${targetLabel} · memo-line`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy if user cancels or unsupported
      }
    }
    await copyUrl();
  }

  const isPhotoShare = viewHint === 'photos' || filterType === 'photo';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-t-[28px] bg-[#F7F6F2] dark:bg-[#121214] px-7 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="w-8" />
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-8 h-8 flex items-center justify-center text-[#767570] hover:text-[#111111] dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#767570] dark:text-[#8E8D88]">
            {scopeEyebrow}
          </p>
          <h3 className="font-serif text-2xl tracking-[-0.02em] truncate text-[#111111] dark:text-[#F4F3EF]">
            {targetLabel}
          </h3>
        </div>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] text-sm">
          <label className="flex items-center justify-between py-3 cursor-pointer">
            <span className="text-[#3A3A38] dark:text-[#C8C7C2]">隐藏备注</span>
            <input
              type="checkbox"
              checked={hideNotes}
              onChange={(e) => setHideNotes(e.target.checked)}
              className="w-4 h-4 accent-[#002FA7]"
            />
          </label>
          {!isPhotoShare && (
            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-[#3A3A38] dark:text-[#C8C7C2]">隐藏评级</span>
              <input
                type="checkbox"
                checked={hideTier}
                onChange={(e) => setHideTier(e.target.checked)}
                className="w-4 h-4 accent-[#002FA7]"
              />
            </label>
          )}
          <label className="flex items-center justify-between py-3 cursor-pointer">
            <span className="text-[#3A3A38] dark:text-[#C8C7C2]">隐藏日期</span>
            <input
              type="checkbox"
              checked={hideDate}
              onChange={(e) => setHideDate(e.target.checked)}
              className="w-4 h-4 accent-[#002FA7]"
            />
          </label>
        </div>

        {link ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-black/15 dark:border-white/15 pb-2.5">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 bg-transparent text-xs text-[#767570] dark:text-[#8E8D88] outline-none truncate"
              />
              <button
                type="button"
                onClick={copyUrl}
                className="inline-flex items-center gap-1 text-[11px] tracking-[0.14em] uppercase font-semibold text-[#111111] dark:text-[#F4F3EF] shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#002FA7]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <button
              type="button"
              onClick={nativeShare}
              className="w-full h-12 rounded-full bg-[#002FA7] text-white text-xs tracking-[0.2em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
            >
              <Share className="w-4 h-4" />
              发送给朋友
            </button>

            <div className="flex items-center justify-between pt-1 text-[11px] tracking-[0.14em] uppercase">
              <button
                type="button"
                disabled={loading}
                onClick={createOrUpdateShare}
                className="text-[#767570] hover:text-[#111111] dark:hover:text-white"
              >
                保存隐私设置
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={revokeShare}
                className="inline-flex items-center gap-1 text-[#ff3b30]"
              >
                <RotateCcw className="w-3 h-3" />
                撤销链接
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={createOrUpdateShare}
            className="w-full h-12 rounded-full bg-[#002FA7] text-white text-xs tracking-[0.2em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition"
          >
            <Link2 className="w-4 h-4" />
            {loading ? '生成中...' : '生成只读分享链接'}
          </button>
        )}
      </div>
    </div>
  );
}

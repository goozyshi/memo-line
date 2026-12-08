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
  const [expiryDays, setExpiryDays] = useState<0 | 7 | 30>(0);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function loadExisting() {
      setLoading(true);
      setError(null);
      const supabase = createClient();
      const buildBase = () => {
        let q = supabase
          .from('share_links')
          .select('*')
          .eq('target_type', targetType)
          .is('revoked_at', null)
          .order('created_at', { ascending: false })
          .limit(1);
        q = targetId ? q.eq('target_id', targetId) : q.is('target_id', null);
        return q;
      };

      let query = buildBase();
      query = filterType
        ? query.eq('filter_type', filterType)
        : query.is('filter_type', null);

      let { data, error: qErr } = await query;
      if (qErr && qErr.message.includes('filter_type')) {
        const fallback = await buildBase();
        data = fallback.data;
        qErr = fallback.error;
      }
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
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError('请先登录');
      setLoading(false);
      return;
    }

    const computeExpiresAt = () =>
      expiryDays > 0
        ? new Date(Date.now() + expiryDays * 86_400_000).toISOString()
        : null;

    if (link) {
      let { data, error: upErr } = await supabase
        .from('share_links')
        .update({
          hide_notes: hideNotes,
          hide_tier: hideTier,
          hide_date: hideDate,
          expires_at: computeExpiresAt(),
        })
        .eq('id', link.id)
        .select()
        .single();
      if (upErr && upErr.message.includes('expires_at')) {
        const retry = await supabase
          .from('share_links')
          .update({
            hide_notes: hideNotes,
            hide_tier: hideTier,
            hide_date: hideDate,
          })
          .eq('id', link.id)
          .select()
          .single();
        data = retry.data;
        upErr = retry.error;
      }
      if (upErr) setError(upErr.message);
      else if (data) setLink(data as ShareLink);
    } else {
      const payload: Record<string, unknown> = {
        user_id: user.id,
        target_type: targetType,
        target_id: targetId,
        filter_type: filterType,
        hide_notes: hideNotes,
        hide_tier: hideTier,
        hide_date: hideDate,
        expires_at: computeExpiresAt(),
      };
      let { data, error: insErr } = await supabase
        .from('share_links')
        .insert(payload)
        .select()
        .single();

      if (
        insErr &&
        (insErr.message.includes('filter_type') ||
          insErr.message.includes('expires_at'))
      ) {
        const cleanPayload: Record<string, unknown> = {
          user_id: user.id,
          target_type: targetType,
          target_id: targetId,
          hide_notes: hideNotes,
          hide_tier: hideTier,
          hide_date: hideDate,
        };
        if (!insErr.message.includes('filter_type')) {
          cleanPayload.filter_type = filterType;
        }
        if (!insErr.message.includes('expires_at')) {
          cleanPayload.expires_at = computeExpiresAt();
        }
        const retry = await supabase
          .from('share_links')
          .insert(cleanPayload)
          .select()
          .single();
        data = retry.data;
        insErr = retry.error;
      }

      if (insErr) setError(insErr.message);
      else if (data) setLink(data as ShareLink);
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
          <div className="flex items-center justify-between py-3">
            <span className="text-[#3A3A38] dark:text-[#C8C7C2]">有效期</span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { days: 7, label: '7天' },
                  { days: 30, label: '30天' },
                  { days: 0, label: '永久' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setExpiryDays(opt.days)}
                  className={`px-2.5 py-1 text-[11px] rounded-full border transition-colors ${
                    expiryDays === opt.days
                      ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF]'
                      : 'border-black/12 dark:border-white/15 text-[#767570]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#ff3b30] leading-relaxed">{error}</p>
        )}

        {link ? (
          <div className="space-y-4">
            <div className="border-b border-black/15 dark:border-white/15 pb-2.5">
              <input
                readOnly
                value={shareUrl}
                className="w-full bg-transparent text-xs text-[#767570] dark:text-[#8E8D88] outline-none truncate"
              />
            </div>

            <button
              type="button"
              onClick={copyUrl}
              className="w-full h-12 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#111111] text-xs tracking-[0.2em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? '已复制链接' : '复制链接'}
            </button>

            <div className="flex items-center justify-between pt-1 text-[11px] tracking-[0.14em] uppercase">
              <button
                type="button"
                disabled={loading}
                onClick={createOrUpdateShare}
                className="min-h-[44px] text-[#767570] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
              >
                保存隐私设置
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={revokeShare}
                className="min-h-[44px] inline-flex items-center gap-1 text-[#ff3b30]"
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
            className="w-full h-12 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#111111] text-xs tracking-[0.2em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition"
          >
            <Link2 className="w-4 h-4" />
            {loading ? '生成中...' : '生成只读分享链接'}
          </button>
        )}
      </div>
    </div>
  );
}

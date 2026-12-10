'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, RotateCcw, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { SharedPostcard } from './SharedPostcard';
import type { CustomType, ShareLink, TimelineRecord } from '@/lib/types';

interface ShareModalProps {
  open: boolean;
  targetType: 'item' | 'timeline';
  targetId?: string | null;
  filterType?: string | null;
  viewHint?: 'gallery' | 'tier' | 'photos';
  targetLabel: string;
  previewRecord?: TimelineRecord | null;
  ownerName?: string;
  customTypes?: CustomType[];
  onClose: () => void;
}

export function ShareModal({
  open,
  targetType,
  targetId = null,
  filterType = null,
  viewHint = 'gallery',
  targetLabel,
  previewRecord = null,
  ownerName,
  customTypes = [],
  onClose,
}: ShareModalProps) {
  const [link, setLink] = useState<ShareLink | null>(null);
  const [hideNotes, setHideNotes] = useState(false);
  const [hideTier, setHideTier] = useState(false);
  const [hideDate, setHideDate] = useState(false);
  const [expiryDays, setExpiryDays] = useState<0 | 7 | 30>(0);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [synced, setSynced] = useState(false);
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

  async function syncExistingLink(next: {
    hideNotes: boolean;
    hideTier: boolean;
    hideDate: boolean;
    expiryDays: 0 | 7 | 30;
  }) {
    if (!link) return;
    setError(null);
    const supabase = createClient();
    const expiresAt =
      next.expiryDays > 0
        ? new Date(Date.now() + next.expiryDays * 86400_000).toISOString()
        : null;
    const { data, error: upErr } = await supabase
      .from('share_links')
      .update({
        hide_notes: next.hideNotes,
        hide_tier: next.hideTier,
        hide_date: next.hideDate,
        expires_at: expiresAt,
      })
      .eq('id', link.id)
      .select()
      .single();
    if (upErr) {
      setError(upErr.message);
      return;
    }
    if (data) setLink(data as ShareLink);
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-md md:p-6"
    >
      <div className="w-full max-w-md md:max-w-4xl max-h-[90dvh] md:max-h-[86vh] flex flex-col overflow-hidden rounded-t-[28px] md:rounded-[28px] bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl md:border md:border-black/[0.06] dark:md:border-white/[0.08]">
        <div className="shrink-0 relative h-11 md:h-12 flex items-center justify-center px-6 md:px-9 md:border-b md:border-black/[0.05] dark:md:border-white/[0.06]">
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20 md:hidden" />
          <span className="hidden md:block text-[10px] tracking-[0.24em] uppercase text-[#8E8D88] mr-auto">
            SHARE · {scopeEyebrow}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-3 md:right-5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full text-[#767570] hover:text-[#111111] hover:bg-black/[0.04] dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          {/* 左侧：预览区（移动端在上，PC 端占 55% 独立明信片展台） */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pt-1 pb-5 md:flex-none md:w-[55%] md:px-10 md:py-10 md:bg-[#EFECE6] dark:md:bg-[#0D0D0F] md:border-r md:border-black/[0.06] dark:md:border-white/[0.08] md:flex md:items-center md:justify-center">
            {!previewRecord && (
              <div className="space-y-1 mb-3 md:hidden">
                <p className="text-[10px] tracking-[0.22em] uppercase text-[#767570] dark:text-[#8E8D88]">
                  {scopeEyebrow}
                </p>
                <h3 className="font-serif text-2xl tracking-[-0.02em] truncate text-[#111111] dark:text-[#F4F3EF]">
                  {targetLabel}
                </h3>
              </div>
            )}

            {previewRecord ? (
              <div className="flex items-center justify-center py-0.5 md:w-full">
                <div
                  key={`${hideNotes}-${hideTier}-${hideDate}`}
                  className={`pointer-events-none select-none w-full flex justify-center transition-all duration-200 animate-[fadeIn_180ms_ease-out] [&>article]:shadow-md md:[&>article]:shadow-[0_24px_60px_rgba(0,0,0,0.16)] ${
                    previewRecord.type === 'game'
                      ? 'max-w-full md:max-w-[420px]'
                      : 'max-w-[320px] md:max-w-[340px] max-md:[zoom:0.68]'
                  }`}
                >
                  <SharedPostcard
                    item={{
                      ...previewRecord,
                      notes: hideNotes ? null : previewRecord.notes,
                      tier: hideTier ? null : previewRecord.tier,
                      completed_at: hideDate ? null : previewRecord.completed_at,
                    }}
                    ownerName={ownerName}
                    customTypes={customTypes}
                  />
                </div>
              </div>
            ) : (
              <div className="p-4 md:p-7 md:w-full md:max-w-sm border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-white/[0.03] md:shadow-[0_18px_45px_rgba(0,0,0,0.08)] space-y-2 transition-all duration-200">
                <p className="text-[9px] tracking-[0.2em] uppercase text-[#8E8D88]">
                  LIVE PREVIEW · {scopeEyebrow}
                </p>
                <p className="font-serif text-base md:text-2xl truncate text-[#111111] dark:text-[#F4F3EF]">
                  {targetLabel}
                </p>
                <p className="text-[11px] md:text-xs text-[#767570] dark:text-[#8E8D88]">
                  {[
                    hideNotes ? '隐藏备注' : '显示备注',
                    !isPhotoShare ? (hideTier ? '隐藏评级' : '显示评级') : null,
                    hideDate ? '隐藏日期' : '显示日期',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            )}
          </div>

          {/* 右侧：设置与操作区（移动端在底部固定，PC 端占 45% 独立面板） */}
          <div className="shrink-0 border-t border-black/[0.06] dark:border-white/[0.08] px-6 pt-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-3.5 md:w-[45%] md:border-t-0 md:px-9 md:py-9 md:flex md:flex-col md:justify-between md:space-y-0 md:overflow-y-auto">
            <div className="space-y-3.5 md:space-y-7">
              <div className="hidden md:block space-y-1">
                <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
                  POSTCARD SETTINGS
                </p>
                <h3 className="font-serif text-2xl leading-snug tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
                  {targetLabel}
                </h3>
              </div>

              <div className="flex items-center justify-between md:flex-col md:items-start md:gap-2.5 text-xs">
                <span className="text-[#5C5B57] dark:text-[#A1A09A] md:font-serif md:text-[15px] md:text-[#111111] dark:md:text-[#F4F3EF]">
                  隐藏字段
                </span>
                <div className="flex items-center gap-1.5 md:gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !hideNotes;
                      setHideNotes(next);
                      if (link) {
                        void syncExistingLink({
                          hideNotes: next,
                          hideTier,
                          hideDate,
                          expiryDays,
                        });
                      }
                    }}
                    aria-pressed={hideNotes}
                    className={`px-2.5 md:px-3.5 py-1 md:py-1.5 text-[11px] md:text-xs rounded-full border transition-all ${
                      hideNotes
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                        : 'bg-white/80 dark:bg-white/[0.04] border-black/15 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:border-black/35 dark:hover:border-white/35'
                    }`}
                  >
                    备注
                  </button>
                  {!isPhotoShare && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !hideTier;
                        setHideTier(next);
                        if (link) {
                          void syncExistingLink({
                            hideNotes,
                            hideTier: next,
                            hideDate,
                            expiryDays,
                          });
                        }
                      }}
                      aria-pressed={hideTier}
                      className={`px-2.5 md:px-3.5 py-1 md:py-1.5 text-[11px] md:text-xs rounded-full border transition-all ${
                        hideTier
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                          : 'bg-white/80 dark:bg-white/[0.04] border-black/15 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:border-black/35 dark:hover:border-white/35'
                      }`}
                    >
                      评级
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !hideDate;
                      setHideDate(next);
                      if (link) {
                        void syncExistingLink({
                          hideNotes,
                          hideTier,
                          hideDate: next,
                          expiryDays,
                        });
                      }
                    }}
                    aria-pressed={hideDate}
                    className={`px-2.5 md:px-3.5 py-1 md:py-1.5 text-[11px] md:text-xs rounded-full border transition-all ${
                      hideDate
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                        : 'bg-white/80 dark:bg-white/[0.04] border-black/15 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:border-black/35 dark:hover:border-white/35'
                    }`}
                  >
                    日期
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between md:flex-col md:items-start md:gap-2.5 text-xs">
                <span className="text-[#5C5B57] dark:text-[#A1A09A] md:font-serif md:text-[15px] md:text-[#111111] dark:md:text-[#F4F3EF]">
                  有效期
                </span>
                <div className="flex items-center gap-1.5 md:gap-2 flex-wrap">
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
                      onClick={() => {
                        setExpiryDays(opt.days);
                        if (link) {
                          void syncExistingLink({
                            hideNotes,
                            hideTier,
                            hideDate,
                            expiryDays: opt.days,
                          });
                        }
                      }}
                      className={`px-2.5 md:px-3.5 py-1 md:py-1.5 text-[11px] md:text-xs rounded-full border transition-all ${
                        expiryDays === opt.days
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                          : 'bg-white/80 dark:bg-white/[0.04] border-black/15 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:border-black/35 dark:hover:border-white/35'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="text-xs text-[#ff3b30] leading-relaxed">{error}</p>
              )}
            </div>

            <div className="md:pt-8 md:mt-6 md:border-t md:border-black/[0.06] dark:md:border-white/[0.08]">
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
                    <span className="text-[#767570] dark:text-[#8E8D88] transition-opacity">
                      {synced ? '已实时同步' : ''}
                    </span>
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
        </div>
      </div>
    </div>
  );
}

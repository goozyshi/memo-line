'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, RotateCcw, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  getTypeLabel,
  type CustomType,
  type ShareLink,
  type TimelineRecord,
} from '@/lib/types';

interface ShareManageModalProps {
  open: boolean;
  records: TimelineRecord[];
  customTypes: CustomType[];
  onClose: () => void;
}

export function ShareManageModal({
  open,
  records,
  customTypes,
  onClose,
}: ShareManageModalProps) {
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data } = await supabase
        .from('share_links')
        .select('*')
        .is('revoked_at', null)
        .order('created_at', { ascending: false });
      if (!active) return;
      const now = Date.now();
      const valid = ((data as ShareLink[]) ?? []).filter(
        (l) => !l.expires_at || new Date(l.expires_at).getTime() > now
      );
      setLinks(valid);
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const recordMap = new Map(records.map((r) => [r.id, r]));

  function describeLink(l: ShareLink): { scope: string; title: string } {
    if (l.target_type === 'item') {
      const rec = l.target_id ? recordMap.get(l.target_id) : null;
      return {
        scope: '单条明信片',
        title: rec?.title ?? '已删除的藏品',
      };
    }
    if (l.filter_type === 'photo') {
      return { scope: '照片墙', title: '全部摄影作品' };
    }
    if (l.filter_type) {
      return {
        scope: '分类档案',
        title: `${getTypeLabel(l.filter_type, customTypes)}藏品`,
      };
    }
    return { scope: '全量档案', title: '个人时间线画廊' };
  }

  async function copyLink(l: ShareLink) {
    if (typeof window === 'undefined') return;
    await navigator.clipboard.writeText(`${window.location.origin}/s/${l.token}`);
    setCopiedId(l.id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  async function revokeLink(id: string) {
    const supabase = createClient();
    await supabase
      .from('share_links')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id);
    setLinks((prev) => prev.filter((l) => l.id !== id));
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-md"
    >
      <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-[28px] bg-[#F7F6F2] dark:bg-[#121214] px-7 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6 shadow-2xl">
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
            ACTIVE SHARES
          </p>
          <h3 className="font-serif text-2xl tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            分享管理 ({links.length})
          </h3>
        </div>

        {loading ? (
          <p className="text-xs text-[#8E8D88] py-6 text-center">加载中...</p>
        ) : links.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <Link2 className="w-4 h-4 mx-auto text-[#8E8D88]/60" />
            <p className="text-xs text-[#8E8D88]">当前没有对外生效的分享链接</p>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {links.map((l) => {
              const info = describeLink(l);
              const flags = [
                l.hide_notes ? '隐备注' : null,
                l.hide_tier ? '隐评级' : null,
                l.hide_date ? '隐日期' : null,
              ].filter(Boolean);
              const expiryText = l.expires_at
                ? `至 ${l.expires_at.slice(0, 10)}`
                : '永久有效';

              return (
                <div key={l.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] tracking-[0.12em] uppercase text-[#8E8D88]">
                        {info.scope}
                      </span>
                      <span className="text-[10px] text-[#8E8D88]">· {expiryText}</span>
                    </div>
                    <p className="text-sm font-medium truncate">{info.title}</p>
                    {flags.length > 0 && (
                      <p className="text-[10px] text-[#8E8D88]">
                        {flags.join(' / ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 pt-1">
                    <button
                      type="button"
                      onClick={() => copyLink(l)}
                      aria-label="复制链接"
                      className="p-2 text-[#767570] hover:text-[#111111] dark:hover:text-white transition-colors"
                    >
                      {copiedId === l.id ? (
                        <Check className="w-3.5 h-3.5 text-[#002FA7]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => revokeLink(l.id)}
                      aria-label="关停链接"
                      title="关停链接"
                      className="p-2 text-[#ff3b30] hover:opacity-75 transition-opacity"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

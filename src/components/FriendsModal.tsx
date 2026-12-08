'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Trash2, UserPlus, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { FriendSummary } from '@/lib/types';

interface FriendsModalProps {
  open: boolean;
  onClose: () => void;
  onVisitFriend: (friend: FriendSummary) => void;
}

export function FriendsModal({
  open,
  onClose,
  onVisitFriend,
}: FriendsModalProps) {
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data } = await supabase.rpc('list_my_friends');
      if (!active) return;
      setFriends(Array.isArray(data) ? (data as FriendSummary[]) : []);
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const inviteUrl =
    inviteToken && typeof window !== 'undefined'
      ? `${window.location.origin}/invite/${inviteToken}`
      : '';

  async function generateInvite() {
    setCreating(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCreating(false);
      return;
    }

    const { data } = await supabase
      .from('friendships')
      .insert({ requester_id: user.id, status: 'pending', role: 'viewer' })
      .select('invite_token')
      .single();

    if (data?.invite_token) {
      setInviteToken(data.invite_token as string);
    }
    setCreating(false);
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function removeFriend(friendshipId: string) {
    const supabase = createClient();
    await supabase
      .from('friendships')
      .update({ status: 'revoked' })
      .eq('id', friendshipId);
    setFriends((prev) => prev.filter((f) => f.friendship_id !== friendshipId));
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
            ARCHIVE FRIENDS
          </p>
          <h3 className="font-serif text-2xl tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            好友档案室
          </h3>
        </div>

        {/* 邀请好友区 */}
        <div className="space-y-3 border-b border-black/[0.07] dark:border-white/[0.08] pb-5">
          {inviteUrl ? (
            <div className="space-y-3">
              <div className="border-b border-black/15 dark:border-white/15 pb-2">
                <input
                  readOnly
                  value={inviteUrl}
                  className="w-full bg-transparent text-xs text-[#767570] dark:text-[#8E8D88] outline-none truncate"
                />
              </div>
              <button
                type="button"
                onClick={copyInvite}
                className="w-full h-11 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-white dark:text-[#111111] text-xs tracking-[0.18em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? '已复制邀请链接' : '复制一次性邀请链接'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={creating}
              onClick={generateInvite}
              className="w-full h-11 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-white dark:text-[#111111] text-xs tracking-[0.18em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition"
            >
              <UserPlus className="w-4 h-4" />
              {creating ? '生成中...' : '生成好友邀请链接'}
            </button>
          )}
          <p className="text-[11px] text-[#8E8D88] leading-relaxed">
            发给朋友打开并登录后即互为好友；私密周期记录默认永远对好友隐藏。
          </p>
        </div>

        {/* 已有好友列表 */}
        <div className="space-y-2">
          <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
            已连接 ({friends.length})
          </p>

          {loading ? (
            <p className="text-xs text-[#8E8D88] py-4">加载中...</p>
          ) : friends.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <Link2 className="w-4 h-4 mx-auto text-[#8E8D88]/60" />
              <p className="text-xs text-[#8E8D88]">还没有好友，发一条邀请链接吧</p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {friends.map((f) => (
                <div
                  key={f.friendship_id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onVisitFriend(f);
                      onClose();
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                  >
                    <span className="w-8 h-8 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-white dark:text-[#111111] text-xs font-semibold flex items-center justify-center uppercase shrink-0">
                      {f.display_name.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate group-hover:opacity-70 transition-opacity">
                        {f.display_name}
                      </p>
                      <p className="text-[10px] tracking-[0.12em] uppercase text-[#8E8D88]">
                        拜访档案室 →
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFriend(f.friendship_id)}
                    aria-label="解除好友"
                    className="p-2 text-[#8E8D88] hover:text-[#ff3b30] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

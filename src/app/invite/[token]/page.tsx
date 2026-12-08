'use client';

import { Suspense, use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, UserPlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthGate } from '@/components/AuthGate';

function InviteContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setLoggedIn(Boolean(user));
      setChecked(true);
    });
  }, []);

  async function handleAccept() {
    setSubmitting(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const displayName = (user.email ?? '').split('@')[0] || 'Archive';
      await supabase
        .from('profiles')
        .upsert({ id: user.id, display_name: displayName });
    }

    const { data, error: rpcErr } = await supabase.rpc('accept_friend_invite', {
      p_token: token,
    });

    if (rpcErr) {
      setError(rpcErr.message);
      setSubmitting(false);
      return;
    }

    const res = data as { ok?: boolean; error?: string } | null;
    if (!res?.ok) {
      setError(res?.error ?? '接受邀请失败');
      setSubmitting(false);
      return;
    }

    setDone(true);
    setSubmitting(false);
    setTimeout(() => router.push('/'), 1000);
  }

  if (!checked) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#0B0B0C] flex items-center justify-center text-xs tracking-[0.2em] uppercase text-[#8E8D88]">
        Loading...
      </div>
    );
  }

  if (!loggedIn) {
    return <AuthGate onAuthenticated={() => setLoggedIn(true)} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#0B0B0C] text-[#111111] dark:text-[#F4F3EF] flex items-center justify-center px-6">
      <div className="w-full max-w-sm space-y-6 text-center">
        <p className="text-[10px] tracking-[0.24em] uppercase text-[#8E8D88]">
          MEMO-LINE INVITATION
        </p>
        <h1 className="font-serif text-3xl tracking-[-0.02em]">
          {done ? '已互为好友' : '受邀互访私人档案室'}
        </h1>
        <p className="text-xs text-[#767570] dark:text-[#8E8D88] leading-relaxed">
          接受后，你们可以在各自的策展菜单中拜访对方的画廊、照片墙与节奏榜。私密周期记录始终相互隐藏。
        </p>

        {error && <p className="text-xs text-[#ff3b30]">{error}</p>}

        {done ? (
          <div className="inline-flex items-center gap-1.5 text-xs tracking-[0.16em] uppercase text-[#002FA7]">
            <Check className="w-4 h-4" />
            正在进入档案室...
          </div>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleAccept}
            className="w-full h-12 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-white dark:text-[#111111] text-xs tracking-[0.2em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? '连接中...' : '接受邀请'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#0B0B0C] flex items-center justify-center text-xs tracking-[0.2em] uppercase text-[#8E8D88]">
          Loading...
        </div>
      }
    >
      <InviteContent params={params} />
    </Suspense>
  );
}

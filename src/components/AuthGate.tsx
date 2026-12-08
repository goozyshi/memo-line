'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function AuthGate({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    const supabase = createClient();
    if (mode === 'login') {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) {
        setError(err.message);
      } else {
        onAuthenticated();
      }
    } else {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (err) {
        setError(err.message);
      } else if (data.session) {
        onAuthenticated();
      } else {
        setNotice('注册成功，请前往邮箱确认后登录。');
      }
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] dark:bg-[#0B0B0C] px-4">
      <div className="w-full max-w-sm rounded-[28px] border border-black/[0.06] dark:border-white/[0.08] bg-[#F7F6F2] dark:bg-[#121214] p-7">
        <div className="mb-7 space-y-1">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
            PRIVATE ARCHIVE
          </p>
          <h1 className="font-serif text-3xl tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            Memo Line
          </h1>
          <p className="text-xs text-[#767570] dark:text-[#8E8D88]">
            默认私密的轻量个人时间线
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="邮箱"
              aria-label="邮箱"
              className="w-full min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2.5 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
            />
          </div>
          <div>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="密码（至少 6 位）"
              aria-label="密码"
              className="w-full min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2.5 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
            />
          </div>

          {error && (
            <p className="text-xs text-[#ff3b30] dark:text-[#ff453a]">{error}</p>
          )}
          {notice && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#111111] text-xs tracking-[0.2em] uppercase font-medium hover:opacity-90 disabled:opacity-40 transition"
          >
            {loading ? '处理中...' : mode === 'login' ? '登录' : '注册'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError(null);
              setNotice(null);
            }}
            className="min-h-[44px] px-3 text-xs tracking-[0.06em] text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
          >
            {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
          </button>
        </div>
      </div>
    </div>
  );
}

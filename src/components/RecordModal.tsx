'use client';

import { useEffect, useState } from 'react';
import { Search, X, Trash2 } from 'lucide-react';
import { Cover } from './Cover';
import {
  STATUS_META,
  TIER_LIST,
  TIER_META,
  getTodayISO,
  type RecordStatus,
  type Tier,
  type TimelineRecord,
  type TmdbCandidate,
} from '@/lib/types';

interface RecordModalProps {
  open: boolean;
  initial?: TimelineRecord | null;
  onClose: () => void;
  onSave: (payload: Omit<TimelineRecord, 'id'> & { id?: string }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const STATUS_KEYS: RecordStatus[] = [
  'completed',
  'in_progress',
  'planned',
  'revisited',
  'dropped',
];

export function RecordModal({
  open,
  initial,
  onClose,
  onSave,
  onDelete,
}: RecordModalProps) {
  const isEditing = Boolean(initial?.id);
  const [step, setStep] = useState<'search' | 'form'>(isEditing ? 'form' : 'search');
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<TmdbCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  const [title, setTitle] = useState(initial?.title ?? '');
  const [status, setStatus] = useState<RecordStatus>(initial?.status ?? 'completed');
  const [tier, setTier] = useState<Tier | null>(initial?.tier ?? null);
  const [completedAt, setCompletedAt] = useState(
    initial?.completed_at ?? getTodayISO()
  );
  const [tagsInput, setTagsInput] = useState((initial?.tags ?? []).join(' '));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [coverUrl, setCoverUrl] = useState<string | null>(initial?.cover_url ?? null);
  const [metadata, setMetadata] = useState(initial?.metadata ?? {});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(initial?.id ? 'form' : 'search');
    setQuery('');
    setCandidates([]);
    setTitle(initial?.title ?? '');
    setStatus(initial?.status ?? 'completed');
    setTier(initial?.tier ?? null);
    setCompletedAt(initial?.completed_at ?? getTodayISO());
    setTagsInput((initial?.tags ?? []).join(' '));
    setNotes(initial?.notes ?? '');
    setCoverUrl(initial?.cover_url ?? null);
    setMetadata(initial?.metadata ?? {});
  }, [open, initial]);

  useEffect(() => {
    if (!open || step !== 'search') return;
    const trimmed = query.trim();
    if (!trimmed) {
      setCandidates([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        setCandidates(data.results ?? []);
      } catch {
        setCandidates([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query, open, step]);

  if (!open) return null;

  function pickCandidate(c: TmdbCandidate) {
    setTitle(c.title);
    setCoverUrl(c.cover_url);
    setMetadata({
      media_kind: c.media_kind,
      external_id: c.external_id,
      original_title: c.original_title,
      release_year: c.release_year,
    });
    setStep('form');
  }

  function startManual() {
    setTitle(query.trim());
    setCoverUrl(null);
    setMetadata({ media_kind: 'movie' });
    setStep('form');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const tags = tagsInput
        .split(/[\s,，]+/)
        .map((t) => t.trim())
        .filter(Boolean);

      await onSave({
        id: initial?.id,
        type: initial?.type ?? 'movie_tv',
        title: title.trim(),
        status,
        tier,
        completed_at: completedAt || null,
        tags,
        notes: notes.trim() || null,
        cover_url: coverUrl,
        cover_source: coverUrl ? 'external' : 'none',
        metadata,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-base font-semibold">
            {isEditing ? '编辑记录' : step === 'search' ? '记一笔' : '完善记录'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'search' ? (
          <div className="p-5 space-y-4 overflow-y-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="输入片名、剧名搜索，或直接手动录入..."
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-300"
              />
            </div>

            {searching && (
              <p className="text-xs text-zinc-400 px-1">搜索中...</p>
            )}

            <div className="space-y-2">
              {candidates.map((c) => (
                <button
                  key={c.external_id}
                  type="button"
                  onClick={() => pickCandidate(c)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition"
                >
                  <Cover title={c.title} coverUrl={c.cover_url} className="w-10 h-14" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm truncate">{c.title}</div>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {c.media_kind === 'tv' ? '剧集' : '电影'}
                      {c.release_year ? ` · ${c.release_year}` : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={startManual}
              className="w-full rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 py-3 text-sm text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition"
            >
              {query.trim()
                ? `直接记录《${query.trim()}》`
                : '手动输入标题记录'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            <div className="flex gap-3.5 items-start">
              <Cover title={title || 'M'} coverUrl={coverUrl} className="w-14 h-20" />
              <div className="flex-1 space-y-2">
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="标题"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-medium outline-none focus:border-zinc-900 dark:focus:border-zinc-300"
                />
                <input
                  type="date"
                  value={completedAt}
                  onChange={(e) => setCompletedAt(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatus(key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    status === key
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {STATUS_META[key].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {TIER_LIST.map((t) => {
                const active = tier === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTier(active ? null : t)}
                    className={`w-10 h-9 rounded-xl text-sm font-bold transition ${
                      active
                        ? TIER_META[t].pillClass
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
              {tier && (
                <button
                  type="button"
                  onClick={() => setTier(null)}
                  className="text-xs text-zinc-400 hover:text-zinc-600 ml-1"
                >
                  清除
                </button>
              )}
            </div>

            <input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="标签（空格分隔，如 科幻 IMAX）"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm outline-none"
            />

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="一句话感想或备注（可选）"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm outline-none resize-none"
            />

            <div className="flex items-center justify-between pt-2">
              {isEditing && onDelete && initial?.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initial.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 px-2 py-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('search')}
                  className="text-xs text-zinc-500 hover:text-zinc-900"
                >
                  返回搜索
                </button>
              )}

              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-5 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

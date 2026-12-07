'use client';

import { useEffect, useState } from 'react';
import { Search, Trash2, X } from 'lucide-react';
import { Cover } from './Cover';
import {
  RECORD_TYPES,
  TIER_LIST,
  TIER_META,
  getStatusLabel,
  getTodayISO,
  type RecordStatus,
  type RecordType,
  type SearchCandidate,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

interface RecordModalProps {
  open: boolean;
  initial?: TimelineRecord | null;
  defaultType?: RecordType;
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
  defaultType = 'movie_tv',
  onClose,
  onSave,
  onDelete,
}: RecordModalProps) {
  const isEditing = Boolean(initial?.id);
  const [step, setStep] = useState<'search' | 'form'>(isEditing ? 'form' : 'search');
  const [recordType, setRecordType] = useState<RecordType>(
    (initial?.type as RecordType) ?? defaultType
  );
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<SearchCandidate[]>([]);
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
    setRecordType((initial?.type as RecordType) ?? defaultType);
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
  }, [open, initial, defaultType]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || step !== 'search') return;
    const trimmed = query.trim();
    if (!trimmed || recordType === 'event') {
      setCandidates([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?type=${encodeURIComponent(recordType)}&q=${encodeURIComponent(trimmed)}`
        );
        const data = await res.json();
        setCandidates(data.results ?? []);
      } catch {
        setCandidates([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query, recordType, open, step]);

  if (!open) return null;

  const currentTypeMeta =
    RECORD_TYPES.find((t) => t.id === recordType) ?? RECORD_TYPES[0];

  function pickCandidate(c: SearchCandidate) {
    setRecordType(c.type);
    setTitle(c.title);
    setCoverUrl(c.cover_url);
    setMetadata({
      media_kind: c.media_kind,
      external_id: c.external_id,
      release_year: c.release_year,
      creators: c.creators,
    });
    setStep('form');
  }

  function startManual() {
    setTitle(query.trim());
    setCoverUrl(null);
    setMetadata({});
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
        type: recordType,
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="sm:hidden flex justify-center pt-2.5">
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-b border-black/6 dark:border-white/10">
          <h2 className="text-[17px] font-semibold tracking-tight">
            {isEditing ? '编辑记录' : step === 'search' ? '记一笔' : '完善记录'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-[#6e6e73] dark:text-[#98989d] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'search' ? (
          <div className="p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {RECORD_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRecordType(t.id);
                    setCandidates([]);
                  }}
                  className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-medium shrink-0 transition ${
                    recordType === t.id
                      ? 'bg-[#0071e3] dark:bg-[#0a84ff] text-white'
                      : 'bg-black/5 dark:bg-white/10 text-[#1d1d1f] dark:text-[#f5f5f7]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#6e6e73] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={currentTypeMeta.placeholder}
                className="w-full min-h-[44px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] pl-10 pr-4 text-[15px] outline-none focus:ring-2 focus:ring-[#0071e3]/40"
              />
            </div>

            {searching && (
              <p className="text-xs text-[#6e6e73] dark:text-[#98989d] px-1">
                搜索中...
              </p>
            )}

            <div className="space-y-1.5">
              {candidates.map((c) => (
                <button
                  key={c.external_id}
                  type="button"
                  onClick={() => pickCandidate(c)}
                  className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition"
                >
                  <Cover
                    title={c.title}
                    coverUrl={c.cover_url}
                    className={c.type === 'music' ? 'w-12 h-12' : 'w-10 h-14'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-[15px] truncate">{c.title}</div>
                    {c.subtitle && (
                      <div className="text-xs text-[#6e6e73] dark:text-[#98989d] mt-0.5 truncate">
                        {c.subtitle}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={startManual}
              className="w-full min-h-[44px] rounded-xl border border-dashed border-black/15 dark:border-white/20 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-black/5 dark:hover:bg-white/5 transition"
            >
              {query.trim()
                ? `直接记录《${query.trim()}》`
                : `手动输入${currentTypeMeta.label}标题`}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            <div className="flex gap-3.5 items-start">
              <Cover
                title={title || 'M'}
                coverUrl={coverUrl}
                className={recordType === 'music' ? 'w-16 h-16' : 'w-14 h-20'}
              />
              <div className="flex-1 space-y-2">
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="标题"
                  className="w-full min-h-[40px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3 text-[15px] font-medium outline-none focus:ring-2 focus:ring-[#0071e3]/40"
                />
                <div className="flex gap-2">
                  <select
                    value={recordType}
                    onChange={(e) => setRecordType(e.target.value as RecordType)}
                    aria-label="类型"
                    className="min-h-[36px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-2.5 text-xs outline-none"
                  >
                    {RECORD_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={completedAt}
                    onChange={(e) => setCompletedAt(e.target.value)}
                    className="flex-1 min-h-[36px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatus(key)}
                  className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-medium transition ${
                    status === key
                      ? 'bg-[#0071e3] dark:bg-[#0a84ff] text-white'
                      : 'bg-black/5 dark:bg-white/10 text-[#1d1d1f] dark:text-[#f5f5f7]'
                  }`}
                >
                  {getStatusLabel(recordType, key)}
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
                    className={`w-11 h-11 rounded-xl text-sm font-bold transition ${
                      active
                        ? TIER_META[t].pillClass
                        : 'bg-black/5 dark:bg-white/10 text-[#6e6e73] dark:text-[#98989d]'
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
                  className="text-xs text-[#6e6e73] dark:text-[#98989d] px-2 py-2"
                >
                  清除
                </button>
              )}
            </div>

            <input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="标签（空格分隔）"
              className="w-full min-h-[42px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3.5 text-sm outline-none"
            />

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="一句话感想或备注（可选）"
              className="w-full rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3.5 py-2.5 text-sm outline-none resize-none"
            />

            <div className="flex items-center justify-between pt-2">
              {isEditing && onDelete && initial?.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initial.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm text-[#ff3b30] dark:text-[#ff453a]"
                >
                  <Trash2 className="w-4 h-4" />
                  删除
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('search')}
                  className="min-h-[44px] px-2 text-sm text-[#6e6e73] dark:text-[#98989d]"
                >
                  返回搜索
                </button>
              )}

              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="min-h-[44px] rounded-full bg-[#0071e3] dark:bg-[#0a84ff] text-white px-6 text-[15px] font-medium hover:opacity-90 disabled:opacity-50 transition"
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

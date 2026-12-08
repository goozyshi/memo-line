'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Search, Trash2, X } from 'lucide-react';
import { Cover } from './Cover';
import { extractPhotoDate, uploadPhotoToStorage } from '@/lib/storage';
import {
  RECORD_TYPES,
  TIER_LIST,
  TIER_META,
  getStatusLabel,
  getTodayISO,
  isBuiltinType,
  type CustomType,
  type RecordStatus,
  type RecordType,
  type SearchCandidate,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

interface RecordModalProps {
  open: boolean;
  userId: string;
  initial?: TimelineRecord | null;
  defaultType?: RecordType;
  customTypes: CustomType[];
  onClose: () => void;
  onSave: (payload: Omit<TimelineRecord, 'id'> & { id?: string }) => Promise<void>;
  onSaveMany?: (payloads: Omit<TimelineRecord, 'id'>[]) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const STATUS_KEYS: RecordStatus[] = [
  'completed',
  'in_progress',
  'planned',
  'revisited',
  'dropped',
];

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxWidth = 280;
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image load failed'));
    };
    img.src = url;
  });
}

export function RecordModal({
  open,
  userId,
  initial,
  defaultType = 'movie_tv',
  customTypes,
  onClose,
  onSave,
  onSaveMany,
  onDelete,
}: RecordModalProps) {
  const isEditing = Boolean(initial?.id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<'search' | 'form'>(isEditing ? 'form' : 'search');
  const [recordType, setRecordType] = useState<RecordType>(initial?.type ?? defaultType);
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<SearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  const [title, setTitle] = useState(initial?.title ?? '');
  const [status, setStatus] = useState<RecordStatus>(initial?.status ?? 'completed');
  const [tier, setTier] = useState<Tier | null>(initial?.tier ?? null);
  const [completedAt, setCompletedAt] = useState(
    initial?.completed_at ?? getTodayISO()
  );
  const [dateTouched, setDateTouched] = useState(false);
  const [photoDates, setPhotoDates] = useState<Record<string, string>>({});
  const [tagsInput, setTagsInput] = useState((initial?.tags ?? []).join(' '));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [coverUrl, setCoverUrl] = useState<string | null>(initial?.cover_url ?? null);
  const [photoUrls, setPhotoUrls] = useState<string[]>(
    initial?.cover_url ? [initial.cover_url] : []
  );
  const [coverSource, setCoverSource] = useState<'external' | 'uploaded' | 'none'>(
    initial?.cover_source ?? 'none'
  );
  const [metadata, setMetadata] = useState(initial?.metadata ?? {});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const nextType = initial?.type ?? defaultType;
    const matchedCustom = customTypes.find((c) => `custom:${c.id}` === nextType);
    const shouldSkipSearch =
      Boolean(initial?.id) ||
      Boolean(matchedCustom) ||
      nextType === 'event' ||
      nextType === 'photo';

    setStep(shouldSkipSearch ? 'form' : 'search');
    setRecordType(nextType);
    setQuery('');
    setCandidates([]);
    setTitle(initial?.title ?? (matchedCustom ? matchedCustom.name : ''));
    setStatus(initial?.status ?? 'completed');
    setTier(initial?.tier ?? null);
    setCompletedAt(initial?.completed_at ?? getTodayISO());
    setDateTouched(false);
    setPhotoDates({});
    setTagsInput((initial?.tags ?? []).join(' '));
    setNotes(initial?.notes ?? '');
    setCoverUrl(initial?.cover_url ?? null);
    setPhotoUrls(initial?.cover_url ? [initial.cover_url] : []);
    setCoverSource(initial?.cover_source ?? (initial?.cover_url ? 'external' : 'none'));
    setMetadata(initial?.metadata ?? {});
  }, [open, initial, defaultType, customTypes]);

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
    if (!trimmed || !isBuiltinType(recordType) || recordType === 'event') {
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

  const currentBuiltin = RECORD_TYPES.find((t) => t.id === recordType);
  const activeCustom = customTypes.find((c) => `custom:${c.id}` === recordType);
  const isPhotoMode = recordType === 'photo';
  const isCycleMode = Boolean(activeCustom?.is_cycle);
  const canSubmit = isPhotoMode
    ? photoUrls.length > 0 || Boolean(coverUrl)
    : Boolean(title.trim());

  function pickCandidate(c: SearchCandidate) {
    setRecordType(c.type);
    setTitle(c.title);
    setCoverUrl(c.cover_url);
    setCoverSource(c.cover_url ? 'external' : 'none');
    setMetadata({
      media_kind: c.media_kind,
      external_id: c.external_id,
      release_year: c.release_year,
      creators: c.creators,
    });
    setStep('form');
  }

  function startManual(prefillTitle?: string) {
    setTitle(prefillTitle ?? query.trim());
    setCoverUrl(null);
    setCoverSource('none');
    setMetadata({});
    setStep('form');
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const maxEdge = recordType === 'photo' ? 2048 : 960;
      const uploaded: { url: string; date: string | null }[] = [];
      for (const file of files) {
        const photoDate = await extractPhotoDate(file);
        try {
          const publicUrl = await uploadPhotoToStorage(file, userId, maxEdge);
          uploaded.push({ url: publicUrl, date: photoDate });
        } catch {
          try {
            const dataUrl = await compressImageToDataUrl(file);
            uploaded.push({ url: dataUrl, date: photoDate });
          } catch {
            // Skip invalid image
          }
        }
      }
      if (uploaded.length > 0) {
        const urls = uploaded.map((u) => u.url);
        const dateMap: Record<string, string> = {};
        for (const u of uploaded) {
          if (u.date) dateMap[u.url] = u.date;
        }
        setPhotoDates((prev) => ({ ...prev, ...dateMap }));

        if (!isEditing && !dateTouched) {
          const firstDate = uploaded.find((u) => u.date)?.date;
          if (firstDate) setCompletedAt(firstDate);
        }

        if (isPhotoMode && !isEditing) {
          setPhotoUrls((prev) => [...prev, ...urls]);
        } else {
          setPhotoUrls([urls[0]]);
        }
        setCoverUrl(urls[0]);
        setCoverSource('uploaded');
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const finalTitle =
      title.trim() ||
      (isPhotoMode
        ? (completedAt || getTodayISO()).replace(/-/g, '.')
        : activeCustom?.name || '');
    if (!finalTitle) return;
    if (isPhotoMode && !isEditing && photoUrls.length > 1 && onSaveMany) {
      setSaving(true);
      try {
        await onSaveMany(
          photoUrls.map((url) => {
            const itemDate =
              (!dateTouched && photoDates[url]) || completedAt || null;
            const itemTitle =
              title.trim() ||
              (itemDate || getTodayISO()).replace(/-/g, '.');
            return {
              type: 'photo',
              title: itemTitle,
              status: 'completed',
              tier: null,
              completed_at: itemDate,
              tags: [],
              notes: notes.trim() || null,
              cover_url: url,
              cover_source: 'uploaded',
              metadata: {},
            };
          })
        );
        onClose();
      } finally {
        setSaving(false);
      }
      return;
    }

    if (isPhotoMode && !coverUrl && photoUrls.length === 0) return;
    setSaving(true);
    try {
      const tags = tagsInput
        .split(/[\s,，]+/)
        .map((t) => t.trim())
        .filter(Boolean);

      await onSave({
        id: initial?.id,
        type: recordType,
        title: finalTitle,
        status: isPhotoMode || isCycleMode ? 'completed' : status,
        tier: isPhotoMode || isCycleMode ? null : tier,
        completed_at: completedAt || null,
        tags,
        notes: notes.trim() || null,
        cover_url: coverUrl,
        cover_source: coverUrl ? coverSource : 'none',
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
                    if (t.id === 'event' || t.id === 'photo') startManual('');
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
              {customTypes.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    setRecordType(`custom:${ct.id}`);
                    startManual(ct.name);
                  }}
                  className="min-h-[36px] px-3.5 rounded-full text-[13px] font-medium shrink-0 bg-black/5 dark:bg-white/10 text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-1.5"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: ct.color }}
                  />
                  {ct.name}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#6e6e73] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={currentBuiltin?.placeholder ?? '输入标题搜索...'}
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
              onClick={() => startManual()}
              className="w-full min-h-[44px] rounded-xl border border-dashed border-black/15 dark:border-white/20 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-black/5 dark:hover:bg-white/5 transition"
            >
              {query.trim()
                ? `直接记录《${query.trim()}》`
                : `手动输入${currentBuiltin?.label ?? ''}标题`}
            </button>
          </div>
        ) : isPhotoMode ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple={!isEditing}
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[200px] rounded-2xl overflow-hidden bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-dashed border-black/15 dark:border-white/20 flex flex-col items-center justify-center gap-2 p-2 transition hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
            >
              {photoUrls.length > 1 ? (
                <div className="w-full grid grid-cols-3 gap-1.5">
                  {photoUrls.map((url, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={idx}
                      src={url}
                      alt={`预览 ${idx + 1}`}
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                  ))}
                </div>
              ) : coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coverUrl}
                  alt="预览"
                  className="w-full max-h-[280px] object-contain"
                />
              ) : (
                <>
                  <ImagePlus className="w-7 h-7 text-[#6e6e73]" />
                  <span className="text-sm text-[#6e6e73] dark:text-[#98989d]">
                    {uploading ? '高清上传中...' : '选择照片（支持多选，自动高清压缩）'}
                  </span>
                </>
              )}
            </button>

            <div className="flex gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="标题（可选，默认使用日期）"
                className="flex-1 min-h-[42px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3.5 text-sm outline-none"
              />
              <input
                type="date"
                value={completedAt}
                onChange={(e) => {
                  setCompletedAt(e.target.value);
                  setDateTouched(true);
                }}
                className="min-h-[42px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3 text-xs outline-none"
              />
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="写一句拍摄心情或地点（可选）"
              className="w-full rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3.5 py-2.5 text-sm outline-none resize-none"
            />

            <div className="flex items-center justify-between pt-1">
              {isEditing && onDelete && initial?.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initial.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm text-[#ff3b30]"
                >
                  <Trash2 className="w-4 h-4" />
                  删除
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-2 text-xs text-[#6e6e73] dark:text-[#98989d]"
                >
                  {coverUrl ? '重新选图' : ''}
                </button>
              )}

              <button
                type="submit"
                disabled={saving || uploading || !canSubmit}
                className="min-h-[44px] rounded-full bg-[#002FA7] text-white px-6 text-[15px] font-medium hover:opacity-90 disabled:opacity-40 transition"
              >
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            <div className="flex gap-3.5 items-start">
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="点击从相册选图更换封面"
                  className="relative group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                >
                  <Cover
                    title={title || 'M'}
                    coverUrl={coverUrl}
                    className={recordType === 'music' ? 'w-16 h-16' : 'w-14 h-20'}
                  />
                  <span className="absolute inset-0 rounded-lg bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition">
                    <ImagePlus className="w-4 h-4" />
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] text-[#0071e3] dark:text-[#0a84ff] disabled:opacity-50"
                >
                  {uploading ? '上传中...' : recordType === 'photo' ? '选高清图' : '换封面'}
                </button>
              </div>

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
                    onChange={(e) => setRecordType(e.target.value)}
                    aria-label="类型"
                    className="min-h-[36px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-2.5 text-xs outline-none"
                  >
                    {RECORD_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                    {customTypes.map((ct) => (
                      <option key={ct.id} value={`custom:${ct.id}`}>
                        {ct.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={completedAt}
                    onChange={(e) => {
                  setCompletedAt(e.target.value);
                  setDateTouched(true);
                }}
                    className="flex-1 min-h-[36px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {!isCycleMode && (
              <>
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
              </>
            )}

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

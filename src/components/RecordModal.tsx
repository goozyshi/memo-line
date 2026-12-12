'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ImagePlus, Loader2, Pause, Play, Search, Trash2, Trophy, X } from 'lucide-react';
import { Cover } from './Cover';
import { extractPhotoDateMeta, uploadPhotoToStorage } from '@/lib/storage';
import {
  RECORD_TYPES,
  TIER_LIST,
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
  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [unavailablePreviewIds, setUnavailablePreviewIds] = useState<Record<string, boolean>>({});
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Map<string, string | null>>(new Map());

  function stopCandidatePreview() {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    setPlayingPreviewId(null);
  }

  useEffect(() => {
    if (!open || step !== 'search') {
      stopCandidatePreview();
    }
  }, [open, step]);

  useEffect(() => {
    return () => stopCandidatePreview();
  }, []);

  async function toggleCandidatePreview(c: SearchCandidate) {
    if (playingPreviewId === c.external_id) {
      stopCandidatePreview();
      return;
    }
    stopCandidatePreview();

    let url = previewCacheRef.current.get(c.external_id);
    if (url === undefined) {
      setLoadingPreviewId(c.external_id);
      try {
        const q = [c.title, c.creators?.[0]].filter(Boolean).join(' ');
        const params = new URLSearchParams({ id: c.external_id, q });
        const res = await fetch(`/api/music-preview?${params.toString()}`);
        const data = (await res.json()) as { previewUrl?: string | null };
        url = data.previewUrl ?? null;
      } catch {
        url = null;
      } finally {
        setLoadingPreviewId((prev) => (prev === c.external_id ? null : prev));
      }
      previewCacheRef.current.set(c.external_id, url);
    }

    if (!url) {
      setUnavailablePreviewIds((prev) => ({ ...prev, [c.external_id]: true }));
      return;
    }

    const audio = new Audio(url);
    previewAudioRef.current = audio;
    audio.onended = () => setPlayingPreviewId(null);
    audio.onerror = () => setPlayingPreviewId(null);
    try {
      await audio.play();
      setPlayingPreviewId(c.external_id);
    } catch {
      setPlayingPreviewId(null);
    }
  }

  const [title, setTitle] = useState(initial?.title ?? '');
  const [status, setStatus] = useState<RecordStatus>(initial?.status ?? 'completed');
  const [tier, setTier] = useState<Tier | null>(initial?.tier ?? null);
  const [completedAt, setCompletedAt] = useState(
    initial?.completed_at ?? getTodayISO()
  );
  const [dateTouched, setDateTouched] = useState(false);
  const [photoDates, setPhotoDates] = useState<Record<string, string>>({});
  const [photoDateSources, setPhotoDateSources] = useState<Record<string, 'exif' | 'file'>>({});
  const [photoNotes, setPhotoNotes] = useState<Record<string, string>>({});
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
  const [platform, setPlatform] = useState(initial?.metadata?.platform ?? '');
  const [playHours, setPlayHours] = useState(
    typeof initial?.metadata?.play_hours === 'number' && initial.metadata.play_hours > 0
      ? String(initial.metadata.play_hours)
      : ''
  );
  const [allAchievements, setAllAchievements] = useState(
    Boolean(initial?.metadata?.all_achievements)
  );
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
    setPlatform(initial?.metadata?.platform ?? '');
    setPlayHours(
      typeof initial?.metadata?.play_hours === 'number' && initial.metadata.play_hours > 0
        ? String(initial.metadata.play_hours)
        : ''
    );
    setAllAchievements(Boolean(initial?.metadata?.all_achievements));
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
    const defaultDate =
      c.release_date ?? (c.release_year ? `${c.release_year}-01-01` : null);
    if (defaultDate && !dateTouched) {
      setCompletedAt(defaultDate);
    }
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
      const uploaded: { url: string; date: string | null; source: 'exif' | 'file' }[] = [];
      for (const file of files) {
        const meta = await extractPhotoDateMeta(file);
        try {
          const publicUrl = await uploadPhotoToStorage(file, userId, maxEdge);
          uploaded.push({ url: publicUrl, date: meta.date, source: meta.source });
        } catch {
          try {
            const dataUrl = await compressImageToDataUrl(file);
            uploaded.push({ url: dataUrl, date: meta.date, source: meta.source });
          } catch {
            // Skip invalid image
          }
        }
      }
      if (uploaded.length > 0) {
        const urls = uploaded.map((u) => u.url);
        const dateMap: Record<string, string> = {};
        const sourceMap: Record<string, 'exif' | 'file'> = {};
        for (const u of uploaded) {
          if (u.date) dateMap[u.url] = u.date;
          sourceMap[u.url] = u.source;
        }
        setPhotoDates((prev) => ({ ...prev, ...dateMap }));
        setPhotoDateSources((prev) => ({ ...prev, ...sourceMap }));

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
              notes: (photoNotes[url] ?? notes).trim() || null,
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

      const nextMetadata = { ...metadata };
      if (recordType === 'game') {
        const trimmedPlatform = platform.trim();
        if (trimmedPlatform) nextMetadata.platform = trimmedPlatform;
        else delete nextMetadata.platform;

        const parsedHours = playHours.trim() ? Number(playHours) : NaN;
        if (Number.isFinite(parsedHours) && parsedHours > 0) {
          nextMetadata.play_hours = parsedHours;
        } else {
          delete nextMetadata.play_hours;
        }

        if (allAchievements) nextMetadata.all_achievements = true;
        else delete nextMetadata.all_achievements;
      }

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
        metadata: nextMetadata,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-black/45 backdrop-blur-md p-0 sm:p-4 ${
        step === 'search'
          ? 'items-start sm:items-center pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pt-4'
          : 'items-end sm:items-center'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-lg bg-[#F7F6F2] dark:bg-[#121214] border border-black/[0.06] dark:border-white/[0.08] flex flex-col overflow-hidden shadow-2xl ${
          step === 'search'
            ? 'rounded-[24px] mx-2 sm:mx-0 max-h-[82dvh] sm:max-h-[85vh]'
            : 'rounded-t-[28px] sm:rounded-[28px] max-h-[90dvh]'
        }`}
      >
        <div className="flex items-center justify-between px-6 pt-4 pb-2">
          <div className="w-11" />
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-11 h-11 -mr-2.5 flex items-center justify-center text-[#767570] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="px-6 pb-4">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
            {isEditing ? 'EDIT ARCHIVE' : step === 'search' ? 'MEDIA SEARCH' : 'ARCHIVE ENTRY'}
          </p>
          <h2 className="font-serif text-2xl tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] mt-0.5">
            {isEditing ? '编辑记录' : step === 'search' ? '搜寻作品' : '完善记录'}
          </h2>
        </div>

        {step === 'search' ? (
          <div className="px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-5 overflow-y-auto">
            {/* 极简下划线媒体切换：仅展示 4 个媒体分类，零胶囊零滚动条 */}
            <div className="flex items-center gap-6 border-b border-black/[0.08] dark:border-white/[0.08] overflow-x-auto no-scrollbar">
              {RECORD_TYPES.filter((t) =>
                ['movie_tv', 'book', 'game', 'music'].includes(t.id)
              ).map((t) => {
                const active = recordType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setRecordType(t.id);
                      setCandidates([]);
                    }}
                    className={`relative pb-2.5 text-xs tracking-[0.14em] shrink-0 transition-colors ${
                      active
                        ? 'font-semibold text-[#111111] dark:text-[#F4F3EF]'
                        : 'text-[#8E8D88] hover:text-[#3A3A38] dark:hover:text-[#C8C7C2]'
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[#111111] dark:bg-[#F4F3EF]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#8E8D88] absolute left-0 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={currentBuiltin?.placeholder ?? '输入标题搜索...'}
                className="w-full py-2.5 pl-6 pr-2 bg-transparent border-b border-black/15 dark:border-white/15 text-[15px] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
              />
            </div>

            {searching && (
              <p className="text-xs text-[#8E8D88]">搜索中...</p>
            )}

            <div className="space-y-0.5">
              {candidates.map((c) => {
                const isPlaying = playingPreviewId === c.external_id;
                const isLoading = loadingPreviewId === c.external_id;
                const isUnavailable = Boolean(unavailablePreviewIds[c.external_id]);
                return (
                  <div
                    key={c.external_id}
                    className={`w-[calc(100%+1.25rem)] -mx-2.5 flex items-center gap-2 py-2 px-2.5 rounded-xl transition-colors ${
                      isPlaying
                        ? 'bg-black/[0.045] dark:bg-white/[0.06]'
                        : 'hover:bg-black/[0.035] dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        stopCandidatePreview();
                        pickCandidate(c);
                      }}
                      className="min-w-0 flex-1 flex items-center gap-3.5 text-left"
                    >
                      <Cover
                        title={c.title}
                        coverUrl={c.cover_url}
                        className={c.type === 'music' ? 'w-11 h-11 rounded-md' : 'w-9 h-13 rounded-sm'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[14px] leading-snug truncate text-[#111111] dark:text-[#F4F3EF]">
                          {c.title}
                        </div>
                        {c.subtitle && (
                          <div className="text-[11px] text-[#767570] dark:text-[#8E8D88] mt-0.5 truncate">
                            {c.subtitle}
                          </div>
                        )}
                      </div>
                    </button>
                    {c.type === 'music' && (
                      <button
                        type="button"
                        disabled={isLoading || isUnavailable}
                        onClick={() => void toggleCandidatePreview(c)}
                        aria-label={isPlaying ? '暂停试听' : '试听 30 秒'}
                        title={
                          isUnavailable
                            ? '暂无试听'
                            : isPlaying
                              ? '暂停试听'
                              : '试听 30 秒'
                        }
                        className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                          isPlaying
                            ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] shadow-sm'
                            : isUnavailable
                              ? 'text-[#8E8D88]/30 cursor-not-allowed'
                              : 'text-[#8E8D88] hover:bg-black/[0.06] dark:hover:bg-white/[0.09] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                        }`}
                      >
                        {isLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => startManual()}
              className="w-full py-3 text-xs tracking-[0.16em] uppercase text-[#767570] hover:text-[#111111] dark:hover:text-[#F4F3EF] border-t border-black/[0.06] dark:border-white/[0.08] transition-colors"
            >
              {query.trim()
                ? `直接记录《${query.trim()}》 →`
                : `手动输入${currentBuiltin?.label ?? ''}标题 →`}
            </button>
          </div>
        ) : isPhotoMode ? (
          <form onSubmit={handleSubmit} className="px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-5 overflow-y-auto">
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
              className="w-full min-h-[200px] rounded-2xl overflow-hidden bg-black/[0.03] dark:bg-white/[0.04] border border-dashed border-black/15 dark:border-white/20 flex flex-col items-center justify-center gap-2 p-2 transition hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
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
                  <ImagePlus className="w-6 h-6 stroke-[1.5] text-[#8E8D88]" />
                  <span className="text-xs tracking-[0.06em] text-[#767570] dark:text-[#8E8D88]">
                    {uploading ? '高清上传中...' : '选择照片（支持多选，自动高清压缩）'}
                  </span>
                </>
              )}
            </button>

            {/* T3: 多图轻量批量编辑态（每张可独立修改日期、填备注，EXIF 失败标注来自文件时间） */}
            {photoUrls.length > 1 ? (
              <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
                <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                  批量编辑 · {photoUrls.length} 张照片
                </p>
                {photoUrls.map((url, idx) => {
                  const isFileFallback = photoDateSources[url] === 'file';
                  return (
                    <div
                      key={url}
                      className="flex items-start gap-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`照片 ${idx + 1}`}
                        className="w-12 h-12 object-cover shrink-0 bg-black/[0.04]"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            value={photoDates[url] ?? completedAt}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPhotoDates((prev) => ({ ...prev, [url]: val }));
                              setPhotoDateSources((prev) => ({ ...prev, [url]: 'exif' }));
                            }}
                            aria-label={`照片 ${idx + 1} 日期`}
                            className={`text-xs tabular-nums bg-transparent border-b outline-none py-0.5 ${
                              isFileFallback
                                ? 'border-amber-500/60 text-amber-700 dark:text-amber-400'
                                : 'border-black/15 dark:border-white/15 text-[#3A3A38] dark:text-[#C8C7C2]'
                            }`}
                          />
                          {isFileFallback && (
                            <span className="text-[10px] text-amber-700 dark:text-amber-400">
                              来自文件时间
                            </span>
                          )}
                        </div>
                        <input
                          value={photoNotes[url] ?? ''}
                          onChange={(e) =>
                            setPhotoNotes((prev) => ({ ...prev, [url]: e.target.value }))
                          }
                          placeholder="写一句这张照片的备注（可选）"
                          className="w-full text-xs bg-transparent border-b border-black/10 dark:border-white/10 py-1 outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="flex items-end gap-4">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="标题（可选，默认使用日期）"
                    className="flex-1 min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
                  />
                  <input
                    type="date"
                    value={completedAt}
                    aria-label="日期"
                    onChange={(e) => {
                      setCompletedAt(e.target.value);
                      setDateTouched(true);
                    }}
                    className="min-h-[44px] appearance-none bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-xs tabular-nums text-[#3A3A38] dark:text-[#C8C7C2] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors [&::-webkit-calendar-picker-indicator]:opacity-35 [&::-webkit-calendar-picker-indicator]:hover:opacity-75 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                  />
                </div>

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="写一句拍摄心情或地点（可选）"
                  className="w-full bg-transparent border-b border-black/15 dark:border-white/15 py-2.5 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] resize-none transition-colors"
                />
              </>
            )}

            <div className="flex items-center justify-between pt-2">
              {isEditing && onDelete && initial?.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initial.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs tracking-[0.12em] text-[#ff3b30] dark:text-[#ff453a]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-1 text-xs tracking-[0.12em] text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
                >
                  {coverUrl ? '重新选图' : ''}
                </button>
              )}

              <button
                type="submit"
                disabled={saving || uploading || !canSubmit}
                className="min-h-[44px] rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#111111] px-7 text-xs tracking-[0.2em] uppercase font-medium hover:opacity-90 disabled:opacity-40 transition"
              >
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-5 overflow-y-auto">
            <div className="flex gap-4 items-start">
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="点击从相册选图更换封面"
                  aria-label="更换封面"
                  className="relative group rounded-lg focus:outline-none focus-visible:ring-1 focus-visible:ring-[#111111] dark:focus-visible:ring-[#F4F3EF]"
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
                  className="min-h-[28px] px-1 text-[11px] tracking-[0.06em] text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] underline underline-offset-4 decoration-black/20 dark:decoration-white/20 disabled:opacity-50 transition-colors"
                >
                  {uploading ? '上传中...' : recordType === 'photo' ? '选高清图' : '换封面'}
                </button>
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="标题"
                  className="w-full min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-[16px] font-medium text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
                />
                <div className="flex items-end gap-4">
                  <div className="relative shrink-0">
                    <select
                      value={recordType}
                      onChange={(e) => setRecordType(e.target.value)}
                      aria-label="类型"
                      className="min-h-[44px] appearance-none bg-transparent border-b border-black/15 dark:border-white/15 py-2 pl-0.5 pr-5 text-xs tracking-[0.06em] text-[#3A3A38] dark:text-[#C8C7C2] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors cursor-pointer"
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
                    <ChevronDown
                      aria-hidden="true"
                      className="w-3.5 h-3.5 stroke-[1.5] text-[#8E8D88] pointer-events-none absolute right-0 top-1/2 -translate-y-1/2"
                    />
                  </div>
                  <input
                    type="date"
                    value={completedAt}
                    aria-label="日期"
                    onChange={(e) => {
                      setCompletedAt(e.target.value);
                      setDateTouched(true);
                    }}
                    className="flex-1 min-w-0 min-h-[44px] appearance-none bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-xs tabular-nums text-[#3A3A38] dark:text-[#C8C7C2] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors [&::-webkit-calendar-picker-indicator]:opacity-35 [&::-webkit-calendar-picker-indicator]:hover:opacity-75 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {!isCycleMode && (
              <>
                <div className="flex flex-wrap gap-2">
                  {STATUS_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatus(key)}
                      className={`min-h-[38px] px-3.5 rounded-full text-xs tracking-[0.06em] border transition-colors ${
                        status === key
                          ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                          : 'border-black/12 dark:border-white/15 text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                      }`}
                    >
                      {getStatusLabel(recordType, key)}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {TIER_LIST.map((t) => {
                    const active = tier === t;
                    const isS = t === 'S';
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTier(active ? null : t)}
                        aria-label={`评级 ${t}`}
                        className={`w-11 h-11 rounded-full border text-sm font-serif transition-colors ${
                          active
                            ? isS
                              ? 'bg-[#002FA7] text-white border-[#002FA7] font-semibold'
                              : 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-semibold'
                            : 'border-black/12 dark:border-white/15 text-[#767570] dark:text-[#8E8D88] hover:border-black/30 dark:hover:border-white/30'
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
                      className="min-h-[44px] text-xs tracking-[0.08em] text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] px-2 transition-colors"
                    >
                      清除
                    </button>
                  )}
                </div>
              </>
            )}

            {recordType === 'game' && (
              <div className="flex items-end gap-3">
                <input
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="平台（PS5 / Switch / PC）"
                  aria-label="游玩平台"
                  className="flex-1 min-w-0 min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
                />
                <div className="relative w-24 shrink-0">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    inputMode="decimal"
                    value={playHours}
                    onChange={(e) => setPlayHours(e.target.value)}
                    placeholder="时长"
                    aria-label="游玩时长（小时）"
                    className="w-full min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2 pr-5 text-sm tabular-nums text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 text-xs text-[#8E8D88]"
                  >
                    h
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAllAchievements((v) => !v)}
                  aria-pressed={allAchievements}
                  aria-label="全成就 / 白金"
                  className={`shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full text-xs tracking-[0.06em] border transition-colors ${
                    allAchievements
                      ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                      : 'border-black/12 dark:border-white/15 text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5 stroke-[1.75]" />
                  白金
                </button>
              </div>
            )}

            <input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="标签（空格分隔）"
              className="w-full min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
            />

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="一句话感想或备注（可选）"
              className="w-full bg-transparent border-b border-black/15 dark:border-white/15 py-2.5 text-sm text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] resize-none transition-colors"
            />

            <div className="flex items-center justify-between pt-2">
              {isEditing && onDelete && initial?.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initial.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs tracking-[0.12em] text-[#ff3b30] dark:text-[#ff453a]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('search')}
                  className="min-h-[44px] px-1 text-xs tracking-[0.12em] text-[#767570] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
                >
                  返回搜索
                </button>
              )}

              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="min-h-[44px] rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#111111] px-7 text-xs tracking-[0.2em] uppercase font-medium hover:opacity-90 disabled:opacity-40 transition"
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

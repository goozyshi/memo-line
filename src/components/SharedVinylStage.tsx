'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Cover } from './Cover';

interface SharedVinylStageProps {
  title: string;
  coverUrl: string | null;
  categoryLabel: string;
  creator?: string;
  externalId?: string;
}

export function SharedVinylStage({
  title,
  coverUrl,
  categoryLabel,
  creator,
  externalId,
}: SharedVinylStageProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [trackName, setTrackName] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const q = [title, creator].filter(Boolean).join(' ');
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (externalId) params.set('id', externalId);

    fetch(`/api/music-preview?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { previewUrl: null, trackName: null }))
      .then((data: { previewUrl?: string | null; trackName?: string | null }) => {
        if (cancelled) return;
        setPreviewUrl(data.previewUrl ?? null);
        setTrackName(data.trackName ?? null);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [title, creator, externalId]);

  const togglePlay = useCallback(() => {
    if (!previewUrl) return;
    if (playing && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
      return;
    }
    if (!audioRef.current) {
      const audio = new Audio(previewUrl);
      audio.onended = () => setPlaying(false);
      audio.onerror = () => setPlaying(false);
      audioRef.current = audio;
    }
    audioRef.current
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  }, [playing, previewUrl]);

  return (
    <div className="relative z-10 h-full w-full flex flex-col items-center justify-center">
      <button
        type="button"
        onClick={togglePlay}
        disabled={!previewUrl}
        aria-label={playing ? '暂停试听' : '试听 30 秒原声'}
        className={`relative h-[78%] aspect-square pr-12 flex items-center focus:outline-none ${
          previewUrl ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        {/* 右侧半露黑胶碟片（播放时匀速旋转） */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-[92%] aspect-square"
        >
          <div
            className={`w-full h-full rounded-full bg-[#141416] shadow-[0_14px_32px_rgba(0,0,0,0.45)] flex items-center justify-center motion-reduce:animate-none ${
              playing ? 'animate-[spin_6s_linear_infinite]' : ''
            }`}
            style={{
              backgroundImage:
                'conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.16) 24deg, transparent 56deg, transparent 180deg, rgba(255,255,255,0.11) 204deg, transparent 236deg), repeating-radial-gradient(circle at center, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)',
            }}
          >
            <div className="w-[34%] h-[34%] rounded-full bg-[#B84A39] ring-1 ring-black/25 flex items-center justify-center shadow-inner">
              <div className="w-2 h-2 rounded-full bg-[#F7F6F2]" />
            </div>
          </div>
        </div>

        {/* 1:1 锐利封套 */}
        <div className="relative z-10 h-full aspect-square shadow-[0_18px_40px_rgba(0,0,0,0.48)]">
          <Cover
            title={title}
            coverUrl={coverUrl}
            recordType="music"
            categoryLabel={categoryLabel}
            gallery
            className="w-full h-full"
          />
        </div>
      </button>

      {/* 固定高度占位槽，避免异步加载试听按钮时抖动 */}
      <div className="h-7 mt-2.5 flex items-center justify-center">
        {previewUrl && (
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-md text-[10px] tracking-[0.08em] transition-colors"
          >
            {playing ? (
              <Pause className="w-2.5 h-2.5 fill-current" />
            ) : (
              <Play className="w-2.5 h-2.5 fill-current" />
            )}
            <span className="max-w-[160px] truncate">
              {playing ? trackName || '正在试听' : '试听 30s'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

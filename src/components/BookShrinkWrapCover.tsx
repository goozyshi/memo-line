'use client';

import { useEffect, useState } from 'react';
import { Cover } from './Cover';

interface BookShrinkWrapCoverProps {
  title: string;
  coverUrl?: string | null;
  categoryLabel: string;
  isSealed: boolean;
  showNewBadge?: boolean;
  onUnwrap?: () => void;
  onReseal?: () => void;
}

export function BookShrinkWrapCover({
  title,
  coverUrl,
  categoryLabel,
  isSealed,
  showNewBadge = false,
  onUnwrap,
  onReseal,
}: BookShrinkWrapCoverProps) {
  const [phase, setPhase] = useState<'sealed' | 'tearing' | 'torn' | 'sealing'>(
    isSealed ? 'sealed' : 'torn'
  );
  const [flashBright, setFlashBright] = useState(false);
  const [sweepKey, setSweepKey] = useState(0);

  // 同步状态：想读/读完 = 合上并塑封典藏；在读/重读 = 拆封并微微翻开封面露出书页
  useEffect(() => {
    if (isSealed) {
      if (phase === 'torn' || phase === 'tearing') {
        setPhase('sealing');
        setSweepKey((k) => k + 1);
        const raf = requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setPhase('sealed');
          });
        });
        return () => cancelAnimationFrame(raf);
      }
    } else if (phase === 'sealed' || phase === 'sealing') {
      triggerTear(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSealed]);

  const triggerTear = (notifyParent: boolean) => {
    if (phase !== 'sealed' && phase !== 'sealing') return;
    setPhase('tearing');
    setFlashBright(true);

    if (notifyParent && onUnwrap) {
      onUnwrap();
    }

    window.setTimeout(() => {
      setFlashBright(false);
    }, 380);

    window.setTimeout(() => {
      setPhase('torn');
    }, 680);
  };

  const isReadingOpen = !isSealed && (phase === 'tearing' || phase === 'torn');

  return (
    <div
      style={{ perspective: '950px' }}
      className="relative h-[clamp(212px,30dvh,264px)] w-auto aspect-[2/3] select-none"
    >
      {/* 底层深暖灰硬壳书底（比书页略宽 2px，稳稳托住整本书） */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 -right-1.5 rounded-r-[3px] rounded-l-[2px] bg-[#262523] dark:bg-[#1E1E21] shadow-[0_18px_40px_rgba(0,0,0,0.18)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.6)] transition-opacity duration-500 ${
          isReadingOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* 中间纸质书芯与书页侧边纹理（夹在封面与书底之间） */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-[2px] left-0 -right-[2px] rounded-r-[2px] bg-[#FAF8F2] dark:bg-[#E7E4DC] border-y border-r border-black/[0.08] transition-opacity duration-500 ${
          isReadingOpen ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* 细微书页堆叠纹理 */}
        <div className="absolute inset-y-0 right-0 w-4 bg-[repeating-linear-gradient(90deg,#DDD8CC_0px,#DDD8CC_1px,#FAF8F2_1px,#FAF8F2_2.5px)] border-l border-black/[0.08]" />
        {/* 书封翻起后投在第一页上的柔和内阴影 */}
        <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-black/18 via-black/[0.05] to-transparent" />
      </div>

      {/* 可 3D 翻起/合上的书封本体 */}
      <div
        role={phase === 'sealed' ? 'button' : undefined}
        tabIndex={phase === 'sealed' ? 0 : undefined}
        aria-label={phase === 'sealed' ? '点击拆开塑封并翻开阅读' : undefined}
        onClick={() => {
          if (phase === 'sealed') triggerTear(true);
          else if (phase === 'torn' && onReseal) onReseal();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (phase === 'sealed') {
              e.preventDefault();
              triggerTear(true);
            } else if (phase === 'torn' && onReseal) {
              e.preventDefault();
              onReseal();
            }
          }
        }}
        style={{
          transformOrigin: 'left center',
          transform: isReadingOpen ? 'rotateY(-18deg)' : 'rotateY(0deg)',
        }}
        className={`relative w-full h-full overflow-hidden rounded-[2px] shadow-[0_20px_48px_rgba(0,0,0,0.14)] dark:shadow-[0_20px_48px_rgba(0,0,0,0.55)] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          phase === 'sealed' || (phase === 'torn' && onReseal)
            ? 'cursor-pointer active:scale-[0.985]'
            : ''
        }`}
      >
        {/* 原始书封：撕开瞬间通透提亮 */}
        <div
          className={`w-full h-full transition-[filter] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
            flashBright ? 'brightness-110 contrast-[1.03]' : 'brightness-100 contrast-100'
          }`}
        >
          <Cover
            title={title}
            coverUrl={coverUrl}
            recordType="book"
            categoryLabel={categoryLabel}
            gallery
            className="w-full h-full"
          />
        </div>

        {/* 左侧书脊压痕 + 翻起时的极微弱纸张卷曲光影（不发灰、有柔韧纸感） */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            isReadingOpen
              ? 'opacity-100 bg-[linear-gradient(90deg,rgba(0,0,0,0.22)_0%,rgba(0,0,0,0.06)_5%,rgba(255,255,255,0.09)_14%,transparent_38%,transparent_84%,rgba(0,0,0,0.08)_100%)]'
              : 'opacity-100 bg-[linear-gradient(90deg,rgba(0,0,0,0.15)_0%,transparent_8%)]'
          }`}
        />

        {/* 独立塑封膜图层：撕开后彻底卸载 */}
        {phase !== 'torn' && (
          <>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-all duration-[650ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
                phase === 'tearing'
                  ? '[clip-path:polygon(0%_74%,28%_84%,10%_100%,0%_100%)] -translate-x-5 translate-y-5 -rotate-[11deg] scale-90 opacity-0'
                  : phase === 'sealing'
                    ? '[clip-path:polygon(0%_0%,100%_0%,100%_0%,0%_0%)] translate-x-0 -translate-y-2 rotate-0 scale-[1.04] opacity-0'
                    : '[clip-path:polygon(0%_0%,100%_0%,100%_100%,0%_100%)] translate-x-0 translate-y-0 rotate-0 scale-100 opacity-100'
              }`}
            >
              {/* 斜向塑封高光 + 极细拉伸纹理 */}
              <div className="absolute -top-1/4 left-[8%] w-[18%] h-[150%] rotate-[24deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
              <div className="absolute -top-1/4 left-[36%] w-[4.5%] h-[150%] rotate-[24deg] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              <div className="absolute -top-1/4 left-[64%] w-[2%] h-[150%] rotate-[26deg] bg-white/25" />
              <div className="absolute inset-0 border-t border-l border-white/60 shadow-[inset_-1px_-1px_14px_rgba(255,255,255,0.2)]" />
            </div>

            {/* 重新封存时的斜向扫光 */}
            {sweepKey > 0 && phase === 'sealed' && (
              <div
                key={sweepKey}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                <div className="absolute -top-1/3 -left-1/2 w-[55%] h-[170%] rotate-[24deg] bg-gradient-to-r from-transparent via-white/55 to-transparent animate-[shrink-sweep_700ms_cubic-bezier(0.22,1,0.36,1)_forwards] motion-reduce:hidden" />
              </div>
            )}

            {/* 右上角 NEW 撕拉胶带贴（仅“想读”新书显示，“读完”典藏塑封不贴 NEW） */}
            {showNewBadge && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-2 right-2 px-1.5 py-0.5 rounded-[2px] bg-white/90 text-[#111111] text-[8px] font-semibold tracking-[0.08em] leading-none shadow-xs origin-top-right transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
                  phase === 'tearing'
                    ? 'opacity-0 translate-x-3 -translate-y-3 rotate-[22deg] scale-75'
                    : phase === 'sealing'
                      ? 'opacity-0 scale-110 -translate-y-1.5 rotate-0'
                      : 'opacity-100 translate-x-0 translate-y-0 rotate-0 scale-100'
                }`}
              >
                NEW
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

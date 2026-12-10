import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { Cover } from './Cover';
import { SharedVinylStage } from './SharedVinylStage';
import { getTypeLabel, type CustomType, type TimelineRecord } from '@/lib/types';

interface SharedPostcardProps {
  item: TimelineRecord;
  ownerName?: string;
  customTypes?: CustomType[];
}

/**
 * 极微弱纸张纹理 SVG data-URI（纯静态，pointer-events-none，不干扰文字可读性）
 */
const PAPER_GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

/**
 * 浅色实体纸卡容器样式：纸张底色 + 内沿高光 + 外沿 1px hairline + 柔和实体投影
 */
const LIGHT_PAPER_CARD_CLASS =
  'relative rounded-lg bg-[#F7F6F2] dark:bg-[#131315] border border-white/75 dark:border-white/[0.09] ring-1 ring-black/[0.07] dark:ring-white/[0.08] shadow-[0_24px_54px_-12px_rgba(17,17,17,0.18),0_6px_18px_-4px_rgba(17,17,17,0.08),inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-1px_0_rgba(0,0,0,0.04)] dark:shadow-[0_28px_60px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.1),inset_0_-1px_0_rgba(0,0,0,0.5)]';

/**
 * 深色实体卡片容器样式（影视暗房票根）：深邃黑底 + 克制 1px 边界高光 + 内阴影 + 实体投影
 */
const DARK_CINEMA_CARD_CLASS =
  'relative rounded-lg bg-[#0B0B0C] border border-white/[0.1] shadow-[0_28px_64px_-14px_rgba(0,0,0,0.72),0_10px_24px_-6px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.11),inset_0_-1px_0_rgba(0,0,0,0.65)]';

function PaperGrain({ dark = false }: { dark?: boolean }) {
  return (
    <div
      aria-hidden="true"
      style={{ backgroundImage: PAPER_GRAIN_URI }}
      className={`pointer-events-none select-none absolute inset-0 z-20 rounded-[inherit] bg-repeat ${
        dark
          ? 'opacity-[0.055] mix-blend-overlay'
          : 'opacity-[0.045] mix-blend-multiply dark:opacity-[0.05] dark:mix-blend-overlay'
      }`}
    />
  );
}

/**
 * 评级符号化印章：电影分级 / 私人放映许可 / 藏书钢印风格
 * 当 tier 为空（或 hideTier）时干净返回 null，不留空壳。
 */
function TierStamp({
  tier,
  dark = false,
}: {
  tier?: string | null;
  dark?: boolean;
}) {
  if (!tier) return null;
  return (
    <span
      aria-label={`评级 ${tier}`}
      className={`inline-flex items-stretch border select-none shrink-0 ${
        dark
          ? 'border-white/30 text-[#F4F3EF]'
          : 'border-[#111111]/30 dark:border-white/30 text-[#111111] dark:text-[#F4F3EF]'
      }`}
    >
      <span
        className={`px-1.5 flex items-center font-mono text-[7px] leading-none tracking-[0.2em] uppercase border-r ${
          dark
            ? 'border-white/25 text-white/60'
            : 'border-[#111111]/25 dark:border-white/25 text-[#6B6963] dark:text-[#9A9994]'
        }`}
      >
        TIER
      </span>
      <span className="px-2 py-0.5 flex items-center justify-center font-serif text-[13px] leading-none font-semibold tracking-[0.02em] tabular-nums">
        {tier}
      </span>
    </span>
  );
}

/**
 * 出版物落款栏：极致黑白灰排版，无彩色圆点。
 * - 左：符号化评级印章（或可选刊头回声）
 * - 右：VOL. {year} · ISSUED BY {ownerName}（按 hideDate / ownerName 优雅降级）
 */
function PostcardMark({
  tier,
  year,
  ownerName,
  dark = false,
  fallbackLeft,
}: {
  tier?: string | null;
  year?: string;
  ownerName?: string;
  dark?: boolean;
  fallbackLeft?: string;
}) {
  const cleanOwner = ownerName?.trim();
  const colophonParts = [
    year ? `VOL. ${year}` : null,
    cleanOwner ? `ISSUED BY ${cleanOwner}` : null,
  ].filter(Boolean);
  const colophon =
    colophonParts.length > 0 ? colophonParts.join(' · ') : 'MEMO-LINE';

  return (
    <footer
      className={`relative z-10 flex items-center justify-between gap-3 pt-3 mt-1 border-t ${
        dark
          ? 'border-white/[0.1]'
          : 'border-black/[0.08] dark:border-white/[0.1]'
      }`}
    >
      <div className="flex items-center min-w-0">
        {tier ? (
          <TierStamp tier={tier} dark={dark} />
        ) : fallbackLeft ? (
          <span
            className={`font-mono text-[8px] tracking-[0.22em] uppercase truncate ${
              dark
                ? 'text-white/40'
                : 'text-[#767570]/75 dark:text-[#8E8D88]/75'
            }`}
          >
            {fallbackLeft}
          </span>
        ) : null}
      </div>
      <Link
        href="/"
        className={`font-mono text-[8.5px] tracking-[0.18em] uppercase truncate transition-colors shrink min-w-0 ${
          dark
            ? 'text-white/50 hover:text-white/85'
            : 'text-[#6B6963] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
        }`}
      >
        {colophon}
      </Link>
    </footer>
  );
}

export function SharedPostcard({
  item,
  ownerName,
  customTypes = [],
}: SharedPostcardProps) {
  const typeLabel = getTypeLabel(item.type, customTypes);
  const year = item.completed_at?.slice(0, 4) ?? '';
  const fullDate = item.completed_at?.replace(/-/g, '.') ?? '';
  const creator = item.metadata?.creators?.[0];

  /* ---------------------------------------------------------------------- */
  /* 5. 摄影卡片：Polaroid Frame（极简拍立得，原图直出、无评分）             */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'photo') {
    const showCaption =
      item.notes ||
      (item.title &&
        item.title !== fullDate &&
        !(!fullDate && /^\d{4}[./-]\d{2}[./-]\d{2}$/.test(item.title.trim())));

    return (
      <article
        className={`${LIGHT_PAPER_CARD_CLASS} w-full max-w-[380px] p-4 pb-3.5 space-y-3 overflow-hidden`}
      >
        <PaperGrain />
        <div className="relative z-10 bg-white dark:bg-[#1B1B1E] p-3 pb-5 border border-black/[0.04] dark:border-white/[0.06] shadow-[0_8px_22px_rgba(0,0,0,0.07)]">
          {item.cover_url ? (
            <div className="w-full overflow-hidden bg-[#ECEAE4] dark:bg-[#111113] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.cover_url}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[56vh] block object-contain"
              />
            </div>
          ) : null}
          <div className="mt-4 px-1 space-y-1.5">
            {fullDate && (
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#6B6963] dark:text-[#9A9994] tabular-nums">
                {fullDate}
              </p>
            )}
            {showCaption && (
              <p className="font-serif text-[17px] leading-[1.45] text-[#111111] dark:text-[#F4F3EF]">
                {item.notes || item.title}
              </p>
            )}
          </div>
        </div>
        <div className="relative z-10 px-1">
          <PostcardMark
            year={year}
            ownerName={ownerName}
            fallbackLeft="MEMO-LINE ARCHIVE"
          />
        </div>
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 4. 游戏卡片：Achievement Card（横版 16:9，模糊大底 + 成就/时长）         */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'game') {
    const platform = item.metadata?.platform;
    const playHours = item.metadata?.play_hours;
    const isPlatinum = Boolean(item.metadata?.all_achievements);

    return (
      <article
        className={`${LIGHT_PAPER_CARD_CLASS} w-full max-w-[540px] sm:aspect-[16/9] overflow-hidden flex flex-col justify-between px-6 py-5`}
      >
        <PaperGrain />
        {item.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover_url}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-30"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#F7F6F2]/82 dark:bg-[#131315]/84"
        />

        <div className="relative z-10 flex items-center justify-between mb-2">
          <span className="font-mono text-[8px] tracking-[0.24em] uppercase text-[#6B6963]/80 dark:text-[#9A9994]/80">
            MEMO-LINE ARCHIVE
          </span>
          {fullDate && (
            <span className="font-mono text-[8.5px] tracking-[0.18em] uppercase tabular-nums text-[#6B6963]/80 dark:text-[#9A9994]/80">
              {fullDate}
            </span>
          )}
        </div>

        <div className="relative z-10 flex items-center gap-5 flex-1">
          <div className="w-28 sm:w-32 shrink-0 aspect-[3/4] shadow-[0_14px_32px_rgba(0,0,0,0.22)]">
            <Cover
              title={item.title}
              coverUrl={item.cover_url}
              recordType="game"
              categoryLabel={typeLabel}
              gallery
              className="w-full h-full"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            {(platform || isPlatinum) && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {platform && (
                  <span className="px-2 py-0.5 bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-mono text-[8.5px] font-medium tracking-[0.16em] uppercase">
                    {platform}
                  </span>
                )}
                {isPlatinum && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/[0.08] dark:bg-white/[0.12] text-[#111111] dark:text-[#F4F3EF] font-mono text-[8.5px] font-medium tracking-[0.12em] uppercase">
                    <Trophy className="w-2.5 h-2.5 stroke-[2]" />
                    PLATINUM
                  </span>
                )}
              </div>
            )}

            <h1 className="font-serif text-[23px] sm:text-[26px] leading-[1.15] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
              {item.title}
            </h1>

            {typeof playHours === 'number' && playHours > 0 ? (
              <p className="font-mono text-[17px] font-semibold tracking-[0.04em] uppercase tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                {playHours}{' '}
                <span className="text-[9px] font-normal tracking-[0.2em] text-[#767570]">
                  HOURS
                </span>
              </p>
            ) : null}

            {item.notes && (
              <p className="text-[12px] leading-[1.7] text-[#4A4945] dark:text-[#B5B4AE] line-clamp-2">
                {item.notes}
              </p>
            )}
          </div>
        </div>

        <PostcardMark tier={item.tier} year={year} ownerName={ownerName} />
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 3. 书籍卡片：Bookplate（实体藏书票，纸张质感 + 衬线锚点 + 诗集式书评）   */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'book') {
    return (
      <article
        className={`${LIGHT_PAPER_CARD_CLASS} w-full max-w-[380px] overflow-hidden px-7 pt-6 pb-5 flex flex-col justify-between gap-7`}
      >
        <PaperGrain />

        <div className="relative z-10 flex items-center justify-between">
          <span className="font-mono text-[8px] tracking-[0.24em] uppercase text-[#6B6963]/80 dark:text-[#9A9994]/80">
            MEMO-LINE ARCHIVE
          </span>
          <span className="font-mono text-[8px] tracking-[0.24em] uppercase text-[#6B6963]/80 dark:text-[#9A9994]/80 tabular-nums">
            EX LIBRIS{year ? ` · ${year}` : ''}
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="w-36 aspect-[2/3] shadow-[0_20px_38px_-8px_rgba(17,17,17,0.22),0_4px_12px_rgba(17,17,17,0.08)] dark:shadow-[0_20px_40px_rgba(0,0,0,0.6)] ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
            <Cover
              title={item.title}
              coverUrl={item.cover_url}
              recordType="book"
              categoryLabel={typeLabel}
              gallery
              className="w-full h-full"
            />
          </div>

          <h1 className="mt-6 font-serif text-[26px] leading-[1.18] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            {item.title}
          </h1>
          {creator && (
            <p className="mt-2 font-mono text-[9.5px] tracking-[0.2em] uppercase text-[#767570] dark:text-[#9A9994]">
              {creator}
            </p>
          )}
          {item.notes && (
            <div className="mt-5 flex flex-col items-center">
              <span
                aria-hidden="true"
                className="w-6 h-px bg-black/15 dark:bg-white/20 mb-4"
              />
              <p className="max-w-[272px] font-serif text-[13px] leading-[1.85] tracking-[0.015em] text-[#55534E] dark:text-[#A9A8A2] line-clamp-4">
                {item.notes}
              </p>
            </div>
          )}
        </div>

        <PostcardMark tier={item.tier} year={year} ownerName={ownerName} />
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 2. 音乐卡片：Vinyl Sleeve（黑胶唱片 + 30s 试听 + 居中排版）             */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'music') {
    return (
      <article
        className={`${LIGHT_PAPER_CARD_CLASS} w-full max-w-[380px] overflow-hidden flex flex-col`}
      >
        <PaperGrain />
        <div className="relative aspect-[5/4] w-full overflow-hidden bg-[#141416] flex items-center justify-center p-5">
          {item.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover_url}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover scale-110 blur-2xl opacity-45"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-black/25"
          />
          <span className="pointer-events-none absolute top-3.5 left-4 z-10 font-mono text-[8px] tracking-[0.24em] uppercase text-white/50">
            MEMO-LINE ARCHIVE
          </span>
          <SharedVinylStage
            title={item.title}
            coverUrl={item.cover_url}
            categoryLabel={typeLabel}
            creator={creator}
            externalId={item.metadata?.external_id}
          />
        </div>

        <div className="relative z-10 px-7 pt-6 pb-5 flex flex-col gap-5">
          <div className="text-center space-y-1.5">
            <h1 className="font-serif text-[25px] leading-[1.18] tracking-[-0.015em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
              {item.title}
            </h1>
            {(creator || year) && (
              <p className="font-mono text-[9.5px] tracking-[0.2em] uppercase text-[#767570] dark:text-[#9A9994] tabular-nums">
                {[creator, year].filter(Boolean).join(' · ')}
              </p>
            )}
            {item.notes && (
              <p className="pt-2 text-[12.5px] leading-[1.8] text-[#55534E] dark:text-[#A9A8A2] line-clamp-2">
                {item.notes}
              </p>
            )}
          </div>
          <PostcardMark tier={item.tier} year={year} ownerName={ownerName} />
        </div>
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 6. 事件 / 自定义卡片：Journal Log（单向历 / 极简文字明信片）             */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'event' || item.type.startsWith('custom:')) {
    return (
      <article
        className={`${LIGHT_PAPER_CARD_CLASS} w-full max-w-[400px] min-h-[340px] overflow-hidden px-7 pt-6 pb-5 flex flex-col justify-between gap-7`}
      >
        <PaperGrain />
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[8px] tracking-[0.24em] uppercase text-[#6B6963]/80 dark:text-[#9A9994]/80">
              MEMO-LINE ARCHIVE
            </span>
            <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[#6B6963] dark:text-[#9A9994] tabular-nums">
              {[typeLabel, fullDate || year].filter(Boolean).join(' · ')}
            </p>
          </div>
          <h1 className="font-serif text-[28px] leading-[1.22] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            {item.title}
          </h1>
          <div className="flex items-end justify-between gap-4 pt-1">
            {item.notes ? (
              <p className="text-[13px] leading-[1.8] text-[#4A4945] dark:text-[#B5B4AE] flex-1">
                {item.notes}
              </p>
            ) : (
              <div className="flex-1" />
            )}
            {item.cover_url && (
              <div className="w-20 aspect-square shrink-0 overflow-hidden shadow-sm ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.cover_url}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>
        <PostcardMark tier={item.tier} year={year} ownerName={ownerName} />
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 1. 电影卡片（默认）：Cinema Ticket（暗房质感 + 渐变融合 + 诗集式影评）   */
  /* ---------------------------------------------------------------------- */
  return (
    <article
      className={`${DARK_CINEMA_CARD_CLASS} w-full max-w-[380px] aspect-[3/4] flex flex-col overflow-hidden`}
    >
      <PaperGrain dark />

      <div className="relative h-[60%] w-full overflow-hidden bg-[#0B0B0C] flex items-center justify-center px-5 pt-7 pb-4">
        {item.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover_url}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover scale-110 blur-2xl opacity-40"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-transparent"
        />

        <span className="pointer-events-none absolute top-3.5 left-5 z-20 font-mono text-[8px] tracking-[0.26em] uppercase text-white/45">
          MEMO-LINE ARCHIVE
        </span>

        <div className="relative z-10 h-full flex items-center justify-center">
          <Cover
            title={item.title}
            coverUrl={item.cover_url}
            recordType={item.type}
            categoryLabel={typeLabel}
            gallery
            className="h-full aspect-[2/3] shadow-[0_20px_44px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.08]"
          />
        </div>

        {/* 海报区底部深色渐变融合，消除与下方文字区的硬切 */}
        <div
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(to top, #0B0B0C 0%, rgba(11,11,12,0.58) 45%, transparent 100%)',
          }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 z-10"
        />

        {year && (
          <span className="pointer-events-none absolute bottom-2.5 right-5 z-20 font-mono text-[9px] tracking-[0.22em] text-white/55 tabular-nums">
            {year}
          </span>
        )}
      </div>

      <div className="relative z-10 flex-1 px-7 pt-3 pb-4 flex flex-col justify-between overflow-hidden bg-[#0B0B0C]">
        <div className="min-w-0">
          <h1 className="font-serif text-[28px] leading-[1.12] tracking-[-0.02em] text-[#F4F3EF] line-clamp-2">
            {item.title}
          </h1>
          {creator && (
            <p className="mt-1.5 font-mono text-[9.5px] tracking-[0.2em] uppercase text-white/45 truncate">
              {creator}
            </p>
          )}
          {item.notes && (
            <p className="mt-3.5 text-[12.5px] leading-[1.85] tracking-[0.015em] font-light text-[#A8A7A2] line-clamp-3">
              {item.notes}
            </p>
          )}
        </div>

        <PostcardMark
          tier={item.tier}
          year={year}
          ownerName={ownerName}
          dark
        />
      </div>
    </article>
  );
}

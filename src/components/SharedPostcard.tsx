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

/** 极简明信片落款：无横线、不重复堆砌元信息，只留安静的品牌钢印 */
function PostcardMark({ ownerName }: { ownerName?: string }) {
  const archiveLabel = ownerName?.trim();
  return (
    <footer className="relative z-10 flex items-center justify-between pt-3">
      <span className="text-[9px] tracking-[0.22em] uppercase text-[#9A9891] dark:text-[#6E6D68] truncate max-w-[58%]">
        {archiveLabel || 'ARCHIVE'}
      </span>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#111111]/55 dark:text-white/55 hover:text-[#111111] dark:hover:text-white transition-colors shrink-0"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7] dark:bg-[#4C7DFF]" />
        memo-line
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
    return (
      <article className="w-full max-w-[380px] rounded-lg bg-[#F7F6F2] dark:bg-[#141416] p-4 pb-3.5 shadow-2xl space-y-3">
        <div className="bg-white dark:bg-[#1C1C1F] p-3 pb-5 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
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
          <div className="mt-4 px-1 space-y-1">
            {fullDate && (
              <p className="font-serif text-[12px] tracking-[0.08em] text-[#8E8D88] dark:text-[#A1A09A] tabular-nums">
                {fullDate}
              </p>
            )}
            <p className="font-serif text-[18px] leading-snug text-[#111111] dark:text-[#F4F3EF]">
              {item.notes || item.title}
            </p>
          </div>
        </div>
        <div className="px-1">
          <PostcardMark ownerName={ownerName} />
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
      <article className="relative w-full max-w-[540px] sm:aspect-[16/9] rounded-lg bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl overflow-hidden flex flex-col justify-between px-6 py-5">
        {item.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover_url}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-35"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#F7F6F2]/80 dark:bg-[#121214]/82"
        />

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
            <div className="flex items-center gap-2 flex-wrap">
              {platform && (
                <span className="px-2 py-0.5 bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] text-[9px] font-semibold tracking-[0.14em] uppercase">
                  {platform}
                </span>
              )}
              {isPlatinum && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/[0.08] dark:bg-white/[0.12] text-[#111111] dark:text-[#F4F3EF] text-[9px] font-semibold tracking-[0.1em] uppercase">
                  <Trophy className="w-2.5 h-2.5 stroke-[2]" />
                  PLATINUM
                </span>
              )}
              {item.tier && (
                <span className="text-[10px] tracking-[0.16em] uppercase text-[#767570] dark:text-[#A1A09A]">
                  {item.tier}
                </span>
              )}
            </div>

            <h1 className="font-serif text-[24px] sm:text-[26px] leading-[1.15] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
              {item.title}
            </h1>

            {typeof playHours === 'number' && playHours > 0 && (
              <p className="text-[20px] font-bold tracking-[0.04em] uppercase tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                {playHours}{' '}
                <span className="text-[10px] font-medium tracking-[0.18em] text-[#767570]">
                  HOURS
                </span>
              </p>
            )}

            {item.notes && (
              <p className="text-xs leading-relaxed text-[#4A4945] dark:text-[#B5B4AE] line-clamp-2">
                {item.notes}
              </p>
            )}
          </div>
        </div>

        <PostcardMark ownerName={ownerName} />
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 3. 书籍卡片：Bookplate（微长竖版藏书票，悬浮书封 + 评级印章 + 斜体书评） */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'book') {
    return (
      <article className="relative w-full max-w-[380px] rounded-lg bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl overflow-hidden px-7 pt-7 pb-5 flex flex-col justify-between gap-7">
        <div className="flex flex-col items-center text-center">
          <p className="text-[9px] tracking-[0.26em] uppercase text-[#8E8D88]">
            EX LIBRIS{year ? ` · ${year}` : ''}
          </p>

          <div className="relative mt-6">
            <div className="w-36 aspect-[2/3] shadow-[0_18px_36px_rgba(0,0,0,0.18)] dark:shadow-[0_18px_36px_rgba(0,0,0,0.55)]">
              <Cover
                title={item.title}
                coverUrl={item.cover_url}
                recordType="book"
                categoryLabel={typeLabel}
                gallery
                className="w-full h-full"
              />
            </div>
            {item.tier && (
              <span
                aria-label={`评级 ${item.tier}`}
                className="absolute -right-5 -bottom-3 w-10 h-10 rounded-full border border-[#B84A39]/70 text-[#B84A39] dark:border-[#E06D5B]/80 dark:text-[#E06D5B] bg-[#F7F6F2]/95 dark:bg-[#121214]/95 flex items-center justify-center font-serif text-base font-semibold rotate-[-8deg]"
              >
                {item.tier}
              </span>
            )}
          </div>

          <h1 className="mt-6 font-serif text-[25px] leading-[1.2] tracking-[-0.015em] text-[#111111] dark:text-[#F4F3EF]">
            {item.title}
          </h1>
          {creator && (
            <p className="mt-1.5 text-[10px] tracking-[0.18em] uppercase text-[#767570] dark:text-[#A1A09A]">
              {creator}
            </p>
          )}
          {item.notes && (
            <p className="mt-4 max-w-[280px] font-serif italic text-[13px] leading-relaxed text-[#6E6C66] dark:text-[#A1A09A] line-clamp-4">
              “{item.notes}”
            </p>
          )}
        </div>

        <PostcardMark ownerName={ownerName} />
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 2. 音乐卡片：Vinyl Sleeve（黑胶唱片 + 30s 试听 + 居中排版）             */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'music') {
    return (
      <article className="relative w-full max-w-[380px] rounded-lg bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl overflow-hidden flex flex-col">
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
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-black/20"
          />
          <SharedVinylStage
            title={item.title}
            coverUrl={item.cover_url}
            categoryLabel={typeLabel}
            creator={creator}
            externalId={item.metadata?.external_id}
          />
        </div>

        <div className="px-7 pt-6 pb-5 flex flex-col gap-5">
          <div className="text-center space-y-1.5">
            <h1 className="font-serif text-[24px] leading-[1.2] tracking-[-0.015em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
              {item.title}
            </h1>
            {(creator || year) && (
              <p className="text-[10px] tracking-[0.18em] uppercase text-[#767570] dark:text-[#8E8D88]">
                {[creator, year].filter(Boolean).join(' · ')}
              </p>
            )}
            {item.notes && (
              <p className="pt-1.5 text-xs leading-relaxed text-[#5C5B57] dark:text-[#B5B4AE] line-clamp-2">
                {item.notes}
              </p>
            )}
          </div>
          <PostcardMark ownerName={ownerName} />
        </div>
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 6. 事件 / 自定义卡片：Journal Log（单向历 / 极简文字明信片）             */
  /* ---------------------------------------------------------------------- */
  if (item.type === 'event' || item.type.startsWith('custom:')) {
    return (
      <article className="relative w-full max-w-[400px] min-h-[340px] rounded-lg bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl px-7 pt-7 pb-5 flex flex-col justify-between gap-7">
        <div className="space-y-4">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88] tabular-nums">
            {[typeLabel, fullDate || year].filter(Boolean).join(' · ')}
          </p>
          <h1 className="font-serif text-[28px] leading-[1.25] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            {item.title}
          </h1>
          <div className="flex items-end justify-between gap-4 pt-1">
            {item.notes ? (
              <p className="text-[13px] leading-relaxed text-[#4A4945] dark:text-[#B5B4AE] flex-1">
                {item.notes}
              </p>
            ) : (
              <div className="flex-1" />
            )}
            {item.cover_url && (
              <div className="w-20 aspect-square shrink-0 overflow-hidden shadow-sm">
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
        <PostcardMark ownerName={ownerName} />
      </article>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 1. 电影卡片（默认）：Cinema Ticket（竖版 3:4，暗色展台 + 巨大水印）      */
  /* ---------------------------------------------------------------------- */
  return (
    <article className="relative w-full max-w-[380px] aspect-[3/4] rounded-lg bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl flex flex-col overflow-hidden">
      <div className="relative h-[62%] w-full overflow-hidden bg-[#141416] flex items-center justify-center p-5">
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
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-black/20"
        />
        <div className="relative z-10 h-full flex items-center justify-center">
          <Cover
            title={item.title}
            coverUrl={item.cover_url}
            recordType={item.type}
            categoryLabel={typeLabel}
            gallery
            className="h-full aspect-[2/3] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
          />
        </div>
      </div>

      <div className="relative flex-1 px-7 pt-5 pb-4 flex flex-col justify-between overflow-hidden">
        {item.tier && (
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute right-5 top-2 font-serif font-light text-[92px] leading-none text-black/[0.05] dark:text-white/[0.06]"
          >
            {item.tier}
          </span>
        )}
        <div className="relative z-10 space-y-1.5 pr-12">
          <h1 className="font-serif text-[26px] leading-[1.15] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2">
            {item.title}
          </h1>
          {(creator || year) && (
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
              {[creator, year].filter(Boolean).join(' · ')}
            </p>
          )}
          {item.notes && (
            <p className="pt-1.5 text-[13px] leading-relaxed text-[#4A4945] dark:text-[#B5B4AE] line-clamp-2">
              {item.notes}
            </p>
          )}
        </div>
        <PostcardMark ownerName={ownerName} />
      </div>
    </article>
  );
}

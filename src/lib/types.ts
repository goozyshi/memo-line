export type RecordStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'dropped'
  | 'revisited';

export type Tier = 'S' | 'A' | 'B' | 'C' | 'D';

export interface MovieMetadata {
  media_kind?: 'movie' | 'tv' | 'anime' | 'doc';
  external_id?: string;
  original_title?: string;
  release_year?: number;
  creators?: string[];
  genres?: string[];
  runtime_min?: number;
  platform?: string;
}

export interface TimelineRecord {
  id: string;
  user_id?: string;
  type: string;
  title: string;
  status: RecordStatus;
  tier: Tier | null;
  tier_order?: number;
  started_at?: string | null;
  completed_at: string | null;
  tags: string[];
  notes: string | null;
  cover_url: string | null;
  cover_source?: 'external' | 'uploaded' | 'none';
  metadata: MovieMetadata;
  created_at?: string;
  updated_at?: string;
}

export interface ShareLink {
  id: string;
  token: string;
  target_type: 'item' | 'collection' | 'timeline';
  target_id: string | null;
  access_level: 'link_only' | 'public';
  hide_notes: boolean;
  hide_tier: boolean;
  hide_date: boolean;
  revoked_at: string | null;
  created_at: string;
}

export interface TmdbCandidate {
  external_id: string;
  title: string;
  original_title?: string;
  media_kind: 'movie' | 'tv';
  release_year?: number;
  cover_url: string | null;
  overview?: string;
}

export const STATUS_META: Record<
  RecordStatus,
  { label: string; badgeClass: string }
> = {
  completed: {
    label: '看完',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  in_progress: {
    label: '在看',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  planned: {
    label: '想看',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  revisited: {
    label: '二刷',
    badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  dropped: {
    label: '弃了',
    badgeClass: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400',
  },
};

export const TIER_LIST: Tier[] = ['S', 'A', 'B', 'C', 'D'];

export const TIER_META: Record<Tier, { label: string; pillClass: string }> = {
  S: {
    label: 'S',
    pillClass: 'bg-rose-500 text-white shadow-sm shadow-rose-500/20',
  },
  A: {
    label: 'A',
    pillClass: 'bg-orange-500 text-white shadow-sm shadow-orange-500/20',
  },
  B: {
    label: 'B',
    pillClass: 'bg-amber-500 text-white shadow-sm shadow-amber-500/20',
  },
  C: {
    label: 'C',
    pillClass: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/20',
  },
  D: {
    label: 'D',
    pillClass: 'bg-slate-500 text-white shadow-sm shadow-slate-500/20',
  },
};

const GRADIENT_PALETTES = [
  ['#4f46e5', '#06b6d4'],
  ['#e11d48', '#f97316'],
  ['#059669', '#14b8a6'],
  ['#7c3aed', '#ec4899'],
  ['#2563eb', '#6366f1'],
  ['#d97706', '#eab308'],
  ['#0f766e', '#0284c7'],
  ['#be123c', '#9333ea'],
];

export function getTitleGradient(title: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % GRADIENT_PALETTES.length;
  return GRADIENT_PALETTES[idx] as [string, string];
}

export function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 10);
}

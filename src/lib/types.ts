export type BuiltinRecordType = 'movie_tv' | 'music' | 'game' | 'book' | 'photo' | 'event';
export type RecordType = BuiltinRecordType | string;

export interface CustomType {
  id: string;
  user_id?: string;
  name: string;
  color: string;
  is_cycle: boolean;
  created_at?: string;
}

export type RecordStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'dropped'
  | 'revisited';

export type Tier = 'S' | 'A' | 'B' | 'C' | 'D';

export interface RecordMetadata {
  media_kind?: 'movie' | 'tv' | 'anime' | 'doc' | 'album' | 'track' | 'game' | 'book' | 'event';
  external_id?: string;
  original_title?: string;
  release_year?: number;
  release_date?: string;
  creators?: string[];
  genres?: string[];
  platform?: string;
  play_hours?: number;
  all_achievements?: boolean;
  cycle_intensity?: number;
  cycle_symptoms?: string[];
}

export interface TimelineRecord {
  id: string;
  user_id?: string;
  type: RecordType;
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
  metadata: RecordMetadata;
  created_at?: string;
  updated_at?: string;
}

export interface ShareLink {
  id: string;
  token: string;
  target_type: 'item' | 'collection' | 'timeline';
  target_id: string | null;
  filter_type?: string | null;
  access_level: 'link_only' | 'public';
  hide_notes: boolean;
  hide_tier: boolean;
  hide_date: boolean;
  expires_at?: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface FriendSummary {
  friendship_id: string;
  friend_id: string;
  display_name: string;
  role: 'viewer' | 'editor';
  accepted_at: string | null;
}

export interface SearchCandidate {
  external_id: string;
  type: BuiltinRecordType;
  title: string;
  subtitle?: string;
  media_kind?: RecordMetadata['media_kind'];
  release_year?: number;
  release_date?: string;
  cover_url: string | null;
  creators?: string[];
}

export const RECORD_TYPES: {
  id: BuiltinRecordType;
  label: string;
  placeholder: string;
  color: string;
}[] = [
  { id: 'movie_tv', label: '影视', placeholder: '输入电影或剧集名搜索...', color: '#0071e3' },
  { id: 'music', label: '音乐', placeholder: '输入专辑或歌手名搜索...', color: '#ff2d55' },
  { id: 'game', label: '游戏', placeholder: '输入游戏名搜索（支持 Steam 中文）...', color: '#5856d6' },
  { id: 'book', label: '书籍', placeholder: '输入书名或作者搜索...', color: '#ff9500' },
  { id: 'photo', label: '摄影', placeholder: '直接上传高清照片并写一句标题...', color: '#111111' },
  { id: 'event', label: '事件', placeholder: '输入生活事件、旅行或课程...', color: '#34c759' },
];

export const CUSTOM_TYPE_COLORS = [
  { name: '玫瑰红', hex: '#ff2d55' },
  { name: '珊瑚橙', hex: '#ff6b4a' },
  { name: '琥珀黄', hex: '#ff9500' },
  { name: '翡翠绿', hex: '#34c759' },
  { name: '天空蓝', hex: '#0071e3' },
  { name: '紫罗兰', hex: '#af52de' },
];

export const RECORD_TYPE_LABEL: Record<string, string> = {
  movie_tv: '影视',
  music: '音乐',
  game: '游戏',
  book: '书籍',
  photo: '摄影',
  event: '事件',
};

const TYPE_STATUS_LABELS: Record<BuiltinRecordType, Record<RecordStatus, string>> = {
  movie_tv: {
    completed: '看完',
    in_progress: '在看',
    planned: '想看',
    revisited: '二刷',
    dropped: '弃了',
  },
  music: {
    completed: '听完',
    in_progress: '在听',
    planned: '想听',
    revisited: '常听',
    dropped: '弃了',
  },
  game: {
    completed: '通关',
    in_progress: '在玩',
    planned: '想玩',
    revisited: '二周目',
    dropped: '弃坑',
  },
  book: {
    completed: '读完',
    in_progress: '在读',
    planned: '想读',
    revisited: '重读',
    dropped: '弃了',
  },
  photo: {
    completed: '已拍',
    in_progress: '修图中',
    planned: '待拍',
    revisited: '精选',
    dropped: '归档',
  },
  event: {
    completed: '完成',
    in_progress: '进行中',
    planned: '计划',
    revisited: '重温',
    dropped: '取消',
  },
};

export const STATUS_META: Record<
  RecordStatus,
  { label: string; badgeClass: string }
> = {
  completed: {
    label: '完成',
    badgeClass: 'bg-[#34c759]/15 text-[#248a3d] dark:text-[#30d158]',
  },
  in_progress: {
    label: '进行中',
    badgeClass: 'bg-[#0071e3]/15 text-[#0071e3] dark:text-[#0a84ff]',
  },
  planned: {
    label: '计划',
    badgeClass: 'bg-[#ff9500]/15 text-[#b25000] dark:text-[#ff9f0a]',
  },
  revisited: {
    label: '重温',
    badgeClass: 'bg-[#af52de]/15 text-[#8944ab] dark:text-[#bf5af2]',
  },
  dropped: {
    label: '弃了',
    badgeClass: 'bg-[#8e8e93]/15 text-[#6e6e73] dark:text-[#98989d]',
  },
};

export function getStatusLabel(type: string, status: RecordStatus): string {
  const dict = TYPE_STATUS_LABELS[type as BuiltinRecordType];
  return dict?.[status] ?? STATUS_META[status].label;
}

export const TIER_LIST: Tier[] = ['S', 'A', 'B', 'C', 'D'];

export const TIER_META: Record<
  Tier,
  { label: string; pillClass: string; rowTint: string }
> = {
  S: {
    label: 'S',
    pillClass: 'bg-[#ff3b30] text-white',
    rowTint: 'bg-[#ff3b30]/8 dark:bg-[#ff453a]/12',
  },
  A: {
    label: 'A',
    pillClass: 'bg-[#ff9500] text-white',
    rowTint: 'bg-[#ff9500]/8 dark:bg-[#ff9f0a]/12',
  },
  B: {
    label: 'B',
    pillClass: 'bg-[#ffcc00] text-[#1d1d1f]',
    rowTint: 'bg-[#ffcc00]/10 dark:bg-[#ffd60a]/12',
  },
  C: {
    label: 'C',
    pillClass: 'bg-[#34c759] text-white',
    rowTint: 'bg-[#34c759]/8 dark:bg-[#30d158]/12',
  },
  D: {
    label: 'D',
    pillClass: 'bg-[#8e8e93] text-white',
    rowTint: 'bg-[#8e8e93]/8 dark:bg-[#8e8e93]/15',
  },
};

const GRADIENT_PALETTES = [
  ['#0071e3', '#5ac8fa'],
  ['#ff3b30', '#ff9500'],
  ['#34c759', '#30b0c7'],
  ['#af52de', '#ff2d55'],
  ['#5856d6', '#007aff'],
  ['#ff9500', '#ffcc00'],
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

export function isBuiltinType(type: string): type is BuiltinRecordType {
  return type in RECORD_TYPE_LABEL;
}

export function getTypeLabel(type: string, customTypes: CustomType[]): string {
  if (RECORD_TYPE_LABEL[type]) return RECORD_TYPE_LABEL[type];
  const found = customTypes.find((c) => `custom:${c.id}` === type);
  return found?.name ?? '记录';
}

export function getTypeColor(type: string, customTypes: CustomType[]): string {
  const builtin = RECORD_TYPES.find((t) => t.id === type);
  if (builtin) return builtin.color;
  const found = customTypes.find((c) => `custom:${c.id}` === type);
  return found?.color ?? '#0071e3';
}

export function recordsToCsv(
  records: TimelineRecord[],
  customTypes: CustomType[]
): string {
  const header = ['标题', '分类', '状态', '评级', '日期', '标签', '备注'];
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = records.map((r) => [
    r.title,
    getTypeLabel(r.type, customTypes),
    getStatusLabel(r.type, r.status),
    r.tier ?? '',
    r.completed_at ?? '',
    (r.tags ?? []).join(' '),
    r.notes ?? '',
  ]);
  return '\uFEFF' + [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

/**
 * 文件管理域 AI 原生语义对象（20261228-chenweihua）。
 * 依赖：后端 spec/ontology/FileRecord.json、spec/ontology/metrics/filemanager.*.json、spec/ui/filemanager.json。
 * 被依赖：capabilities / agent / blocks / workspace。
 * 约束：对象、指标与经典深链是唯一语义来源；数量与状态只来自 Action 返回，前端不自算业务事实。
 */
export type FileObjectType = 'FileRecord';

export interface FileObjectRef {
  type: FileObjectType;
  id: string;
  title?: string;
  route?: string;
  metricKey?: string;
}

export interface FileObjectTypeDef {
  type: FileObjectType;
  title: string;
  idPrefix: string;
  statuses: string[];
  fallbackRoutes: string[];
  metrics: string[];
  capabilities: string[];
}

/** 既有经典路由：AI 工作台是默认入口，传统文件管理器保留为显式人工兜底。 */
export const FILEMANAGER_ROUTES = {
  aiWorkspace: '/filemanager/filemanager',
  traditional: '/filemanager/filemanager/traditional',
  shareAnon: '/filemanager/share'
} as const;

export const FILEMANAGER_DEFAULT_CLASSIC_ROUTE: string = FILEMANAGER_ROUTES.traditional;

export const FILEMANAGER_METRICS = {
  fileCount: 'filemanager.file_count',
  storageTotalBytes: 'filemanager.storage_total_bytes',
  recycleCount: 'filemanager.recycle_count'
} as const;

export const FILEMANAGER_OBJECT_TYPES: Record<FileObjectType, FileObjectTypeDef> = {
  FileRecord: {
    type: 'FileRecord',
    title: '文件记录',
    idPrefix: 'file-',
    statuses: ['ACTIVE', 'RECYCLED', 'DELETED'],
    fallbackRoutes: [FILEMANAGER_ROUTES.traditional],
    metrics: Object.values(FILEMANAGER_METRICS),
    capabilities: ['file.list', 'file.detail', 'file.folder.create', 'file.rename', 'file.move', 'file.delete']
  }
};

export interface FileClassicLink {
  key: string;
  label: string;
  route: string;
  hint: string;
}

/** 「需要界面时」的传统操作清单，全部指向保留的经典文件管理器。 */
export const FILEMANAGER_CLASSIC_LINKS: FileClassicLink[] = [
  { key: 'files', label: '传统文件管理器', route: FILEMANAGER_ROUTES.traditional, hint: '上传下载、目录树、分享与权限、回收站完整人工操作' }
];

export function normalizeClassicRoute(route: unknown, fallback = FILEMANAGER_DEFAULT_CLASSIC_ROUTE): string {
  if (typeof route !== 'string') return fallback;
  const trimmed = route.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  if (/[<>"'\\\s]/.test(trimmed) || /javascript:/i.test(trimmed)) return fallback;
  return trimmed;
}

const REF_TYPE_ALIASES: Readonly<Record<string, FileObjectType>> = {
  FileRecord: 'FileRecord',
  file_record: 'FileRecord',
  file: 'FileRecord'
};

/** 只保留已登记对象类型与真实 ID，不补造占位引用。 */
export function normalizeSourceRefs(raw: unknown): FileObjectRef[] {
  if (!Array.isArray(raw)) return [];
  const refs: FileObjectRef[] = [];
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const type = typeof record.type === 'string' ? REF_TYPE_ALIASES[record.type] : undefined;
      const id = record.id === undefined || record.id === null ? '' : String(record.id).trim();
      if (type && id) {
        const ref: FileObjectRef = { type, id };
        if (typeof record.title === 'string' && record.title.trim()) ref.title = record.title.trim().slice(0, 120);
        if (typeof record.route === 'string' && record.route.startsWith('/')) ref.route = record.route.slice(0, 300);
        if (typeof record.metricKey === 'string' && record.metricKey.trim()) {
          ref.metricKey = record.metricKey.trim().slice(0, 120);
        }
        if (!refs.some(existing => existing.type === ref.type && existing.id === ref.id)) refs.push(ref);
      }
    }
  }
  return refs;
}

/** 人工接手 query 沿用 ai-native-shell 既有约定，传统页不读取也不受影响。 */
export function withHandoffQuery(route: string, params: Record<string, string> = {}): string {
  const base = normalizeClassicRoute(route);
  const search = new URLSearchParams();
  search.set('aiHandoff', '1');
  search.set('aiModule', 'filemanager');
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  return `${base}?${search.toString()}`;
}

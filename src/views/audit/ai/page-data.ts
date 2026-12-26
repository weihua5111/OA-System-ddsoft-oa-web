/**
 * 20261226-chenweihua：审计页面后台数据快照（供「AI 解读」在后台态调用模型时携带实际数据）。
 *
 * 只有在后台态（demoMode=false）通过统一 http-client 成功返回的 /audit/v1/** 响应才会进入这里；
 * 演示态不记录、不联网，页面继续使用既有演示预设。快照按当前路由归档、只保留近期少量资源摘要，
 * 敏感字段剔除、长文本截断，避免把整表或隐私数据塞进模型上下文。
 */
import { ref } from 'vue';

export interface AuditDataSnapshot {
  resource: string;
  capturedAt: number;
  summary: unknown;
}

const MAX_ENTRIES_PER_ROUTE = 8;
const MAX_SAMPLE_ROWS = 4;
const MAX_FIELDS_PER_ROW = 10;
const MAX_STRING_LEN = 100;
const SENSITIVE_KEY_RE =
  /(password|passwd|secret|token|idcard|id_card|phone|mobile|tel|email|bank|account|address|signature|credential)/i;

const snapshotsByRoute = new Map<string, AuditDataSnapshot[]>();

/** 后台数据快照版本号：每记录一次新响应自增，AI 解读据此刷新 */
export const auditDataVersion = ref(0);

function currentRoutePath(): string {
  if (typeof window === 'undefined') return '';
  const path = window.location.pathname || '';
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

function normalizeRoutePath(routePath: string): string {
  const p = (routePath || '').trim();
  if (!p) return '';
  return p.length > 1 ? p.replace(/\/+$/, '') : p;
}

function truncateText(value: string, max = MAX_STRING_LEN): string {
  const s = value.trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

function sanitizeScalar(value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return truncateText(value);
  return undefined;
}

function sanitizeField(raw: unknown, depth: number): unknown {
  if (raw == null) return undefined;
  if (Array.isArray(raw)) {
    // 标量数组（如趋势标签）保留前若干项；对象数组保留数量 + 前 4 条精简字段（如风险等级分布）
    const scalars = raw.every(v => v == null || ['string', 'number', 'boolean'].includes(typeof v));
    if (scalars && raw.length <= 20) return raw.map(v => sanitizeScalar(v) ?? null);
    if (depth > 0 && raw.length <= 50) {
      const sample = raw.slice(0, 4).map(item => {
        if (!item || typeof item !== 'object') return sanitizeScalar(item) ?? null;
        return sanitizeObject(item, depth - 1, 6) || {};
      });
      return { count: raw.length, sample };
    }
    return `[${raw.length} 项]`;
  }
  if (typeof raw === 'object') {
    if (depth <= 0) return undefined;
    const nested = sanitizeObject(raw, depth - 1, 6);
    return nested && Object.keys(nested).length ? nested : undefined;
  }
  return sanitizeScalar(raw);
}

function sanitizeObject(input: unknown, depth: number, maxFields: number): Record<string, unknown> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out: Record<string, unknown> = {};
  let count = 0;
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    if (count >= maxFields) break;
    const safeKey = !SENSITIVE_KEY_RE.test(key);
    if (safeKey) {
      const value = sanitizeField(raw, depth);
      if (value !== undefined) {
        out[key] = value;
        count += 1;
      }
    }
  }
  return Object.keys(out).length ? out : null;
}

function sampleRows(rows: unknown[]): unknown[] {
  return rows.slice(0, MAX_SAMPLE_ROWS).map(item => {
    if (!item || typeof item !== 'object') return sanitizeScalar(item) ?? null;
    const sample = sanitizeObject(item, 1, MAX_FIELDS_PER_ROW);
    return sample || {};
  });
}

/** 把接口响应压缩为模型可读摘要：列表只给总数 + 前几行精简字段，统计对象只给浅层指标 */
export function summarizeAuditResponse(data: unknown): unknown {
  if (Array.isArray(data)) {
    return { count: data.length, sample: sampleRows(data) };
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.rows)) {
      return {
        total: typeof obj.total === 'number' ? obj.total : obj.rows.length,
        pageNum: typeof obj.pageNum === 'number' ? obj.pageNum : undefined,
        pageSize: typeof obj.pageSize === 'number' ? obj.pageSize : undefined,
        count: obj.rows.length,
        sample: sampleRows(obj.rows)
      };
    }
    if (Array.isArray(obj.list)) {
      return {
        total: typeof obj.total === 'number' ? obj.total : obj.list.length,
        count: obj.list.length,
        sample: sampleRows(obj.list)
      };
    }
    const shallow = sanitizeObject(obj, 2, 12);
    return shallow || { note: '对象响应' };
  }
  return sanitizeScalar(data) ?? null;
}

function resourceOf(url: string): string {
  const path = url
    .split('?')[0]
    .replace(/^.*\/audit\/v1\/?/, '')
    .replace(/\/+$/, '');
  return path || 'audit';
}

/** 统一 http-client 在后台态成功拿到响应后调用；演示态不会被调用 */
export function recordAuditBackendData(url: string, data: unknown): void {
  const routePath = currentRoutePath();
  if (!routePath.startsWith('/audit')) return;
  const resource = resourceOf(url);
  if (!resource || resource === 'health' || resource.startsWith('copilot/')) return;

  const list = snapshotsByRoute.get(routePath) || [];
  const snapshot: AuditDataSnapshot = {
    resource,
    capturedAt: Date.now(),
    summary: summarizeAuditResponse(data)
  };
  const idx = list.findIndex(item => item.resource === resource);
  if (idx >= 0) list.splice(idx, 1);
  list.push(snapshot);
  while (list.length > MAX_ENTRIES_PER_ROUTE) list.shift();
  snapshotsByRoute.set(routePath, list);
  auditDataVersion.value += 1;
}

export function getAuditPageSnapshots(routePath: string): AuditDataSnapshot[] {
  const key = normalizeRoutePath(routePath);
  if (!key) return [];
  return [...(snapshotsByRoute.get(key) || [])];
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

async function pollSnapshots(key: string, deadline: number): Promise<AuditDataSnapshot[]> {
  const snapshots = getAuditPageSnapshots(key);
  if (snapshots.length || Date.now() >= deadline) return snapshots;
  await delay(120);
  return pollSnapshots(key, deadline);
}

/** 页面初次挂载时等待接口响应落入快照（最多 timeoutMs）；超时返回当前快照（可能为空） */
export async function waitForAuditPageData(routePath: string, timeoutMs = 1500): Promise<AuditDataSnapshot[]> {
  const key = normalizeRoutePath(routePath);
  return pollSnapshots(key, Date.now() + timeoutMs);
}

export function clearAuditPageData(routePath?: string): void {
  if (routePath) snapshotsByRoute.delete(normalizeRoutePath(routePath));
  else snapshotsByRoute.clear();
  auditDataVersion.value += 1;
}

/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W2 能力层 —— 受控块构造工具（纯 TS）。
 * 职责：保证每个 AuditBlock 都具备 id/type/version/dataReady/sourceRefs/data，
 * 数据块统一携带 fallbackRoute；不依赖 Vue / DOM / 业务 store。
 */
import type {
  AuditBlock,
  AuditBlockAction,
  ChartBlock,
  ChartData,
  DataTableBlock,
  DataTableColumn,
  DataTableRow,
  DraftDocumentBlock,
  DraftDocumentData,
  EvidenceChecklistBlock,
  EvidenceChecklistData,
  KpiGridBlock,
  KpiGridItem,
  NextActionsBlock,
  NoticeBlock,
  ObjectCardsBlock,
  ObjectCardsData,
  RiskListBlock,
  RiskListData,
  TimelineBlock,
  TimelineData
} from '../../blocks/types';
import type { AuditObjectRef, AuditObjectType } from '../../semantic/objects';
import type { CapabilityResult } from '../types';

let blockSeq = 0;

/** 生成稳定可读的块 ID（同一次运行内唯一；不使用随机数） */
export function blockId(prefix: string): string {
  blockSeq += 1;
  return `blk-${prefix}-${blockSeq}`;
}

// 构造器位置参数与 AuditObjectRef 字段一一对应，保留扁平调用以降低能力模块样板
// eslint-disable-next-line max-params
export function makeRef(
  type: AuditObjectType,
  id: string,
  title?: string,
  route?: string,
  metricKey?: string
): AuditObjectRef {
  const ref: AuditObjectRef = { type, id };
  if (title) ref.title = title;
  if (route) ref.route = route;
  if (metricKey) ref.metricKey = metricKey;
  return ref;
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function round1(n: number): number {
  return Math.round((Number(n) || 0) * 10) / 10;
}

export function toNumber(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function toStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(x => String(x)).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

export function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

interface BlockBaseOptions {
  title?: string;
  refs: AuditObjectRef[];
  fallbackRoute?: string;
  actions?: AuditBlockAction[];
  notice?: string;
  dataReady?: boolean;
  id?: string;
}

function base<T extends AuditBlock>(block: T, opts: BlockBaseOptions): T {
  block.id = opts.id || blockId(block.type);
  block.version = '1';
  block.dataReady = opts.dataReady ?? true;
  block.sourceRefs = opts.refs;
  if (opts.title !== undefined) block.title = opts.title;
  if (opts.fallbackRoute) block.fallbackRoute = opts.fallbackRoute;
  if (opts.actions) block.actions = opts.actions;
  if (opts.notice) block.notice = opts.notice;
  return block;
}

export function kpiBlock(title: string | undefined, items: KpiGridItem[], opts: BlockBaseOptions): KpiGridBlock {
  const data = { items };
  return base({ type: 'kpiGrid', data } as KpiGridBlock, { ...opts, title });
}

// eslint-disable-next-line max-params
export function kpiItem(
  key: string,
  label: string,
  value: string | number | null,
  sourceRef: AuditObjectRef,
  unit?: string,
  tone?: KpiGridItem['tone'],
  hint?: string
): KpiGridItem {
  const item: KpiGridItem = { key, label, value, sourceRef };
  if (unit) item.unit = unit;
  if (tone) item.tone = tone;
  if (hint) item.hint = hint;
  return item;
}

// eslint-disable-next-line max-params
export function tableBlock(
  title: string | undefined,
  columns: DataTableColumn[],
  rows: DataTableRow[],
  opts: BlockBaseOptions & {
    page?: number;
    pageSize?: number;
    total?: number;
    drillRoute?: string;
    emptyText?: string;
    rowActions?: AuditBlockAction[];
  }
): DataTableBlock {
  const page = opts.page ?? 1;
  // Demo 表格为全量返回：未显式指定 pageSize 时与 rows 长度一致，保证 columns/rows/pagination 自洽
  const pageSize = opts.pageSize ?? rows.length;
  const data: DataTableBlock['data'] = {
    columns,
    rows,
    pagination: { page, pageSize, total: opts.total ?? rows.length }
  };
  if (opts.drillRoute) data.drillRoute = opts.drillRoute;
  if (opts.emptyText) data.emptyText = opts.emptyText;
  if (opts.rowActions) data.rowActions = opts.rowActions;
  return base({ type: 'dataTable', data } as DataTableBlock, { ...opts, title });
}

export function chartBlock(title: string | undefined, data: ChartData, opts: BlockBaseOptions): ChartBlock {
  // 不变量：categories 存在时每个 series.data 长度必须与其一致（截断/补 0 对齐，避免渲染错位）
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const normalized: ChartData = {
    ...data,
    categories,
    series: (data.series || []).map(s => {
      if (!categories.length) return s;
      const source = Array.isArray(s.data) ? s.data : [];
      const aligned = categories.map((_, i) => {
        const v = source[i];
        return typeof v === 'number' && Number.isFinite(v) ? v : 0;
      });
      return { ...s, data: aligned };
    })
  };
  return base({ type: 'chart', data: normalized } as ChartBlock, { ...opts, title });
}

export function cardsBlock(
  title: string | undefined,
  items: ObjectCardsData['items'],
  opts: BlockBaseOptions
): ObjectCardsBlock {
  return base({ type: 'objectCards', data: { items } } as ObjectCardsBlock, { ...opts, title });
}

export function riskBlock(
  title: string | undefined,
  items: RiskListData['items'],
  opts: BlockBaseOptions
): RiskListBlock {
  return base({ type: 'riskList', data: { items } } as RiskListBlock, { ...opts, title });
}

export function evidenceBlock(
  title: string | undefined,
  items: EvidenceChecklistData['items'],
  opts: BlockBaseOptions
): EvidenceChecklistBlock {
  const summary: EvidenceChecklistData['summary'] = { READY: 0, PARTIAL: 0, MISSING: 0 };
  items.forEach(i => {
    summary[i.status] += 1;
  });
  return base({ type: 'evidenceChecklist', data: { items, summary } } as EvidenceChecklistBlock, { ...opts, title });
}

export function draftBlock(title: string, data: DraftDocumentData, opts: BlockBaseOptions): DraftDocumentBlock {
  return base({ type: 'draftDocument', data } as DraftDocumentBlock, { ...opts, title });
}

export function timelineBlock(
  title: string | undefined,
  items: TimelineData['items'],
  opts: BlockBaseOptions
): TimelineBlock {
  return base({ type: 'timeline', data: { items } } as TimelineBlock, { ...opts, title });
}

export function noticeBlock(level: 'info' | 'warn' | 'error', text: string, opts: BlockBaseOptions): NoticeBlock {
  return base({ type: 'notice', data: { level, text } } as NoticeBlock, opts);
}

export function nextActionsBlock(
  title: string | undefined,
  items: NextActionsBlock['data']['items'],
  opts: BlockBaseOptions
): NextActionsBlock {
  return base({ type: 'nextActions', data: { items } } as NextActionsBlock, { ...opts, title });
}

/** 组装成功结果；refs 必须非空（调用方保证，工具内做最后兜底） */
// eslint-disable-next-line max-params
export function makeResult(
  blocks: AuditBlock[],
  refs: AuditObjectRef[],
  dataReady = true,
  notice?: string
): CapabilityResult {
  const safeRefs = refs.length ? refs : [makeRef('special_type', 'audit-capability', '审计能力层演示数据')];
  return { blocks, sourceRefs: safeRefs, dataReady, notice };
}

/** 无数据/降级结果：必须给出 notice，禁止占位数字 */
export function emptyResult(notice: string, refs?: AuditObjectRef[], fallbackRoute?: string): CapabilityResult {
  const safeRefs = refs && refs.length ? refs : [makeRef('special_type', 'audit-capability')];
  const block = noticeBlock('warn', notice, { refs: safeRefs, fallbackRoute, dataReady: false, notice });
  return { blocks: [block], sourceRefs: safeRefs, dataReady: false, notice };
}

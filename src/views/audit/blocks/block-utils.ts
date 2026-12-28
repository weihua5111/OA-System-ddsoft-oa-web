/**
 * 20261227-chenweihua：W4 Blocks 层纯展示工具（不依赖 Vue / router / store / DOM 业务 API）。
 * 所有格式化只作用于块数据的展示投影，不重新计算业务口径（§3.2）；数字原样保留，
 * 仅在明确 format=percent 时做比率→百分比的展示转换。
 */
import { AUDIT_OBJECT_DEFS } from '../semantic/objects';
import type { AuditObjectRef, AuditObjectType } from '../semantic/objects';
import type {
  DataTableCell,
  DataTableColumnFormat,
  DraftSectionData,
  EvidenceCheckStatus,
  RiskListItem
} from './types';
import { type BlockLocale, type BlockMessages, getBlockMessages } from './i18n';

/** 空值占位：null / undefined / 空字符串统一显示 —（KPI 要求 null 不显示异常）。 */
export function isEmptyCell(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * 时间展示本地化：把 ISO/UTC（如 2026-12-28T01:10:00Z）或 `YYYY-MM-DD HH:mm:ss`
 * 统一格式化为本地时区 `YYYY-MM-DD HH:mm:ss`；无法识别的值原样返回，绝不抛错。
 * 纯日期（YYYY-MM-DD）与非时间文本保持原样，避免时区漂移。
 */
export function formatDateTime(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : formatDateParts(value);
  }
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : formatDateParts(d);
  }
  const raw = String(value).trim();
  if (!ISO_DATETIME_RE.test(raw)) return raw;
  let date: Date;
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw)) {
    date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
  } else {
    // 无时区后缀：按本地时间构造，避免 Date.parse 的实现差异
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return raw;
    date = new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
      Number(m[6] || 0)
    );
  }
  return formatDateParts(date);
}

function formatDateParts(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(
    d.getMinutes()
  )}:${pad2(d.getSeconds())}`;
}

export function displayOrDash(value: unknown, locale: BlockLocale = 'zh-CN'): string {
  if (isEmptyCell(value)) return '—';
  if (typeof value === 'boolean') return value ? getBlockMessages(locale).common.yes : getBlockMessages(locale).common.no;
  return String(value);
}

/**
 * KPI 数值主文本：原样输出字符串/数字（E2E 断言 2、82030 等可见文本），
 * 不做千分位分隔；null 显示 —。格式化后的本地化文本仅放入 title 提示。
 */
export function formatKpiValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

export function formatKpiTitle(value: string | number | null | undefined, locale: BlockLocale): string {
  if (value === null || value === undefined || value === '') return getBlockMessages(locale).common.nullValue;
  if (typeof value === 'number') {
    try {
      return value.toLocaleString(locale === 'zh-CN' ? 'zh-CN' : 'en-US', { maximumFractionDigits: 4 });
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/** dataTable 单元格格式化。number/wan 保持原值文本以保证可断言，percent 做比率转换。 */
export function formatTableCell(
  value: DataTableCell,
  format: DataTableColumnFormat | undefined,
  locale: BlockLocale
): { text: string; raw: string } {
  const raw = isEmptyCell(value) ? '' : String(value);
  if (isEmptyCell(value)) return { text: '—', raw: '' };
  if (format === 'percent' && typeof value === 'number') {
    // 兼容 0.13（比率）与 13（已是百分数）两种输入
    const percent = Math.abs(value) <= 1 ? value * 100 : value;
    const text = `${percent.toFixed(1).replace(/\.0$/, '')}%`;
    return { text, raw };
  }
  if (format === 'status') {
    const code = String(value);
    const label = getBlockMessages(locale).statusMap[code] || code;
    return { text: label, raw: code };
  }
  if (typeof value === 'boolean') {
    return { text: value ? getBlockMessages(locale).common.yes : getBlockMessages(locale).common.no, raw };
  }
  // number / wan / text 均原样展示（wan 的单位由列 label 承载，避免重复换算造成口径分叉）
  return { text: raw, raw };
}

export function objectTypeName(type: AuditObjectType | string, locale: BlockLocale): string {
  if (locale === 'en-US') {
    const en = getBlockMessages('en-US').objectTypeEn[type];
    if (en) return en;
  }
  const def = AUDIT_OBJECT_DEFS[type as AuditObjectType];
  return def ? def.title : String(type);
}

/** 来源引用的可见小字与 title 口径：类型中文名 / ID / metricKey；缺失引用返回空串由调用方展示兜底文案。 */
export function sourceRefText(ref: AuditObjectRef | null | undefined, locale: BlockLocale): string {
  if (!ref || typeof ref !== 'object') return '';
  const parts = [objectTypeName(ref.type, locale), ref.id];
  if (ref.title) parts.push(ref.title);
  if (ref.metricKey) parts.push(`metric:${ref.metricKey}`);
  return parts.join(' · ');
}

export function sourceRefCaliber(ref: AuditObjectRef | null | undefined, locale: BlockLocale): string {
  if (!ref || typeof ref !== 'object') return '';
  const messages = getBlockMessages(locale);
  const caliber = messages.block.caliber;
  const segments = [
    `${caliber}: ${objectTypeName(ref.type, locale)} / ${ref.id}`,
    ref.metricKey ? `metricKey=${ref.metricKey}` : '',
    ref.title ? `title=${ref.title}` : '',
    ref.route ? `route=${ref.route}` : ''
  ].filter(Boolean);
  return segments.join(' | ');
}

export function riskLevelMeta(level: RiskListItem['level'], locale: BlockLocale): { label: string; tone: string } {
  const messages = getBlockMessages(locale);
  if (level === 'HIGH') return { label: messages.risk.HIGH, tone: 'danger' };
  if (level === 'MID') return { label: messages.risk.MID, tone: 'warning' };
  return { label: messages.risk.LOW, tone: 'success' };
}

export function evidenceStatusMeta(status: EvidenceCheckStatus, locale: BlockLocale): { label: string; tone: string } {
  const messages = getBlockMessages(locale);
  if (status === 'READY') return { label: messages.evidence.READY, tone: 'success' };
  if (status === 'PARTIAL') return { label: messages.evidence.PARTIAL, tone: 'warning' };
  return { label: messages.evidence.MISSING, tone: 'danger' };
}

export type ApprovalStateKey =
  | 'pending'
  | 'confirmed'
  | 'approved'
  | 'executed'
  | 'rejected'
  | 'cancelled'
  | 'failed';

/**
 * 审批状态归一化：优先用 prop approvalState（workspace/runtime 注入），其次 data.state。
 * 兼容 runtime 状态机文案 awaiting_confirm / awaiting_approval / executing 等。
 */
export function normalizeApprovalState(propState?: string, dataState?: string): ApprovalStateKey {
  const raw = String(propState || dataState || '').trim().toLowerCase();
  if (!raw || raw === 'pending' || raw === 'awaiting_confirm') return 'pending';
  if (['confirmed', 'awaiting_approval', 'waiting_approval', 'pending_approval'].includes(raw)) return 'confirmed';
  if (['approved', 'approval_passed', 'pass'].includes(raw)) return 'approved';
  if (['executed', 'completed', 'success', 'done'].includes(raw)) return 'executed';
  if (['rejected', 'refused', 'denied'].includes(raw)) return 'rejected';
  if (['cancelled', 'canceled', 'withdrawn'].includes(raw)) return 'cancelled';
  if (['failed', 'error', 'execute_failed'].includes(raw)) return 'failed';
  return 'pending';
}

/** 归一化状态键 → i18n 文案键（confirmed 对应「待审批」awaitingApproval）。 */
const APPROVAL_LABEL_KEY: Record<ApprovalStateKey, keyof BlockMessages['approval']> = {
  pending: 'pending',
  confirmed: 'awaitingApproval',
  approved: 'approved',
  executed: 'executed',
  rejected: 'rejected',
  cancelled: 'cancelled',
  failed: 'failed'
};

export function approvalStateLabel(state: ApprovalStateKey, locale: BlockLocale): string {
  return getBlockMessages(locale).approval[APPROVAL_LABEL_KEY[state]];
}

export function isTerminalApprovalState(state: ApprovalStateKey): boolean {
  return state === 'approved' || state === 'executed' || state === 'rejected' || state === 'cancelled' || state === 'failed';
}

/** 生成安全文件名：去除路径分隔符与非法字符（含 C0 控制字符），保留中文/字母数字/常见符号。 */
export function safeFileName(name: string, fallback = 'audit-block'): string {
  const withoutControl = Array.from(String(name || ''))
    .filter(ch => ch.charCodeAt(0) >= 32)
    .join('');
  const cleaned = withoutControl
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 120);
  return cleaned || fallback;
}

/** 草稿章节纯文本化（CSV / 打印共用，不经过 HTML 解析）。 */
export function draftToPlainText(title: string, sections: DraftSectionData[], footer?: string): string {
  const lines: string[] = [title, '='.repeat(Math.max(8, title.length * 2))];
  for (const section of sections || []) {
    lines.push('', `【${section.heading}】`);
    for (const point of section.points || []) lines.push(`- ${point}`);
  }
  if (footer) lines.push('', footer);
  return lines.join('\n');
}

/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 受控生成式界面（Blocks）协议（契约文件，由 Organizer 冻结，W4 负责实现）。
 * 边界：blocks/** 不直接 import 业务 demo store，数据全部来自 CapabilityResult.blocks / sourceRefs。
 * 安全：禁止 v-html 渲染模型文本、禁止动态组件/动态 import、未知 type 走 UnknownBlockFallback。
 */
import type { AuditObjectRef, AuditObjectType } from '../semantic/objects';

export type AuditBlockType =
  | 'kpiGrid'
  | 'dataTable'
  | 'chart'
  | 'objectCards'
  | 'riskList'
  | 'evidenceChecklist'
  | 'draftDocument'
  | 'approvalCard'
  | 'timeline'
  | 'notice'
  | 'nextActions';

export type BlockTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

export interface AuditBlockAction {
  id: string;
  label: string;
  kind: 'ASK' | 'CAPABILITY' | 'ROUTE';
  capabilityId?: string;
  route?: string;
  requiresApproval?: boolean;
  /** kind=CAPABILITY/ASK 时传给能力的参数或追问文本 */
  params?: Record<string, unknown>;
  prompt?: string;
}

export interface AuditBlockBase<TType extends string = string, TData = unknown> {
  id: string;
  type: TType;
  version: '1';
  title?: string;
  dataReady: boolean;
  notice?: string;
  sourceRefs: AuditObjectRef[];
  actions?: AuditBlockAction[];
  fallbackRoute?: string;
  data: TData;
}

/* ---------- kpiGrid ---------- */
export interface KpiGridItem {
  key: string;
  label: string;
  value: string | number | null;
  unit?: string;
  tone?: BlockTone;
  sourceRef: AuditObjectRef;
  hint?: string;
}
export interface KpiGridData {
  items: KpiGridItem[];
}

/* ---------- dataTable ---------- */
export type DataTableColumnFormat = 'text' | 'number' | 'percent' | 'wan' | 'status';

export interface DataTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  format?: DataTableColumnFormat;
  width?: string;
}
export type DataTableCell = string | number | boolean | null | undefined;
export type DataTableRow = Record<string, DataTableCell>;

export interface DataTablePagination {
  page: number;
  pageSize: number;
  total: number;
}

export interface DataTableData {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  pagination: DataTablePagination;
  rowActions?: AuditBlockAction[];
  drillRoute?: string;
  emptyText?: string;
}

/* ---------- chart ---------- */
export type ChartType = 'bar' | 'line' | 'pie' | 'radar' | 'heatmap';

export interface ChartSeries {
  name: string;
  data: number[];
}

export interface ChartData {
  chartType: ChartType;
  categories: string[];
  series: ChartSeries[];
  unit?: string;
  /** 热力图/自定义矩阵时的行列数据 */
  rows?: Array<{ label: string; values: number[] }>;
  summary?: string;
}

/* ---------- objectCards ---------- */
export interface ObjectCardItem {
  type: AuditObjectType;
  id: string;
  title: string;
  status?: string;
  metrics: Array<{ label: string; value: string | number; unit?: string }>;
  route?: string;
  description?: string;
}
export interface ObjectCardsData {
  items: ObjectCardItem[];
}

/* ---------- riskList ---------- */
export interface RiskListItem {
  level: 'HIGH' | 'MID' | 'LOW';
  title: string;
  evidence: string;
  suggestion: string;
  sourceRef: AuditObjectRef;
}
export interface RiskListData {
  items: RiskListItem[];
}

/* ---------- evidenceChecklist ---------- */
export type EvidenceCheckStatus = 'READY' | 'PARTIAL' | 'MISSING';
export interface EvidenceChecklistItem {
  item: string;
  status: EvidenceCheckStatus;
  source: string;
  objectRef?: AuditObjectRef;
}
export interface EvidenceChecklistData {
  items: EvidenceChecklistItem[];
  summary?: Record<EvidenceCheckStatus, number>;
}

/* ---------- draftDocument ---------- */
export type DraftExportFormat = 'CSV' | 'WORD' | 'PRINT';
export interface DraftSectionData {
  heading: string;
  points: string[];
}
export interface DraftDocumentData {
  title: string;
  sections: DraftSectionData[];
  exportFormats: DraftExportFormat[];
  /** 纯文本/结构化附注，渲染时一律转义 */
  footer?: string;
}

/* ---------- approvalCard ---------- */
export interface ApprovalCardData {
  capabilityId: string;
  actionLabel: string;
  paramsPreview: Record<string, string | number | boolean>;
  params?: Record<string, unknown>;
  riskLevel: 'LOW' | 'MID' | 'HIGH';
  approvalRoute: string;
  idempotencyKey: string;
  /** 审批单状态（由 runtime/workspace 注入或更新；块内只读展示） */
  state?: 'pending' | 'confirmed' | 'approved' | 'rejected' | 'cancelled' | 'executed' | 'failed';
  applicant?: string;
}

/* ---------- timeline ---------- */
export interface TimelineItem {
  at: string;
  actor: string;
  action: string;
  detail: string;
  objectId?: string;
  /** E-04：写链路轨迹补充——申请人 / 审批人 / 执行结果（可选，缺省时渲染保持旧形态）。 */
  applicant?: string;
  approver?: string;
  result?: string;
}
export interface TimelineData {
  items: TimelineItem[];
}

/* ---------- notice ---------- */
export interface NoticeData {
  level: 'info' | 'warn' | 'error';
  text: string;
  actions?: AuditBlockAction[];
}

/* ---------- nextActions ---------- */
export interface NextActionItem {
  label: string;
  kind: 'ASK' | 'CAPABILITY' | 'ROUTE';
  capabilityId?: string;
  route?: string;
  requiresApproval?: boolean;
  prompt?: string;
  params?: Record<string, unknown>;
}
export interface NextActionsData {
  items: NextActionItem[];
}

/* ---------- 联合类型 ---------- */
export type KpiGridBlock = AuditBlockBase<'kpiGrid', KpiGridData>;
export type DataTableBlock = AuditBlockBase<'dataTable', DataTableData>;
export type ChartBlock = AuditBlockBase<'chart', ChartData>;
export type ObjectCardsBlock = AuditBlockBase<'objectCards', ObjectCardsData>;
export type RiskListBlock = AuditBlockBase<'riskList', RiskListData>;
export type EvidenceChecklistBlock = AuditBlockBase<'evidenceChecklist', EvidenceChecklistData>;
export type DraftDocumentBlock = AuditBlockBase<'draftDocument', DraftDocumentData>;
export type ApprovalCardBlock = AuditBlockBase<'approvalCard', ApprovalCardData>;
export type TimelineBlock = AuditBlockBase<'timeline', TimelineData>;
export type NoticeBlock = AuditBlockBase<'notice', NoticeData>;
export type NextActionsBlock = AuditBlockBase<'nextActions', NextActionsData>;

export type AuditBlock =
  | KpiGridBlock
  | DataTableBlock
  | ChartBlock
  | ObjectCardsBlock
  | RiskListBlock
  | EvidenceChecklistBlock
  | DraftDocumentBlock
  | ApprovalCardBlock
  | TimelineBlock
  | NoticeBlock
  | NextActionsBlock;

/** 运行时/渲染器面对未知块时的宽松形态（未知 type MUST 走 UnknownBlockFallback） */
export interface UnknownAuditBlock extends AuditBlockBase<string, unknown> {
  type: string;
}

export type AuditBlockLike = AuditBlock | UnknownAuditBlock;

export const AUDIT_BLOCK_TYPES: AuditBlockType[] = [
  'kpiGrid',
  'dataTable',
  'chart',
  'objectCards',
  'riskList',
  'evidenceChecklist',
  'draftDocument',
  'approvalCard',
  'timeline',
  'notice',
  'nextActions'
];

export function isKnownAuditBlockType(type: string): type is AuditBlockType {
  return (AUDIT_BLOCK_TYPES as string[]).includes(type);
}

/** 块内交互统一向上抛给 workspace/runtime 的事件载荷 */
export interface BlockEmitPayload {
  blockId: string;
  action: AuditBlockAction;
  /** 行级操作或筛选时由块组件补充 */
  row?: DataTableRow;
  prompt?: string;
  params?: Record<string, unknown>;
}
/**
 * 20261227-chenweihua：W4 Blocks 层向 workspace/runtime 上抛事件的精确载荷契约（W5 对接依据）。
 * BlockEmitPayload 已冻结在 ./types.ts；本文件补充其余五类事件载荷，仅新增、不修改冻结类型。
 */
import type { AuditBlockAction, DataTableRow, DraftExportFormat, DraftSectionData } from './types';

/** approvalCard 按钮事件：块内只 emit，不直接调用能力/runtime。 */
export interface ApprovalActionPayload {
  blockId: string;
  proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel';
  capabilityId: string;
  idempotencyKey: string;
}

/** draftDocument 导出请求（块内同时完成安全下载/打印，事件供 workspace 观测与留痕）。 */
export interface DraftExportPayload {
  blockId: string;
  format: DraftExportFormat;
  title: string;
  sections: DraftSectionData[];
}

/** nextActions ASK / 追问按钮。 */
export interface AskPayload {
  prompt: string;
  blockId?: string;
}

/** dataTable 分页变化（块内可本地分页展示，同时上报）。 */
export interface PageChangePayload {
  blockId: string;
  page: number;
  pageSize: number;
}

/** dataTable 搜索/筛选变化。 */
export interface FilterChangePayload {
  blockId: string;
  filter: Record<string, string>;
}

/** 统一 block-action 载荷（与 types.ts BlockEmitPayload 保持结构一致，便于 W5 直接引用）。 */
export interface BlockActionEventPayload {
  blockId: string;
  action: AuditBlockAction;
  row?: DataTableRow;
  prompt?: string;
  params?: Record<string, unknown>;
}

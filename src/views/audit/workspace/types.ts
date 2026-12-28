/**
 * 20261227-W5：工作台 UI 层本地类型（不替代 agent/blocks 冻结契约）。
 */

/** draft-export / 块导出反馈记录，展示在右侧上下文面板 */
export interface WorkspaceExportRecord {
  id: string;
  runId?: string;
  blockId?: string;
  kind: string;
  title: string;
  detail?: string;
  createdAt: string;
}

/** 工作台向父级抛出的块动作（与 W4 BlockEmitPayload 解耦的宽松结构） */
export interface WorkspaceBlockAction {
  action: string;
  route?: string;
  prompt?: string;
  capabilityId?: string;
  /** 行操作上下文（W4 BlockEmitPayload.row） */
  row?: unknown;
  payload?: unknown;
}

/** 审批动作（与 W4 approval-action 事件对齐） */
export interface WorkspaceApprovalAction {
  blockId: string;
  proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel';
  capabilityId?: string;
  idempotencyKey?: string;
}

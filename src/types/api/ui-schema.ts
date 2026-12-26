/**
 * 声明式 UI Schema 契约类型。20261224：严格对齐后端 UiSchemaController（/ui-schema/*）
 * 与 UiSchemaActionService 返回的 Map 结构（后端 Long 主键在原始 Map 中可能序列化为 number 或 string）。
 */

/** 后端组件白名单（UiSchemaActionService.COMPONENTS） */
export const UI_SCHEMA_COMPONENTS = [
  'page',
  'section',
  'card',
  'stat',
  'table',
  'form',
  'input',
  'select',
  'button',
  'text',
  'tabs',
  'chart'
] as const;

/** 后端动作白名单（UiSchemaActionService.ACTIONS） */
export const UI_SCHEMA_ACTIONS = [
  'agent.task.create',
  'knowledge.search',
  'knowledge.ask',
  'model.invoke',
  'digitalEmployee.list',
  'memory.search',
  'workflow.run',
  'task.query',
  'none'
] as const;

export type UiSchemaComponentType = (typeof UI_SCHEMA_COMPONENTS)[number];
export type UiSchemaActionCode = (typeof UI_SCHEMA_ACTIONS)[number];

export interface UiSchemaNode {
  component: string;
  title?: string;
  label?: string;
  value?: string | number;
  action?: string;
  payload?: Record<string, unknown>;
  fallbackRoute?: string;
  children?: UiSchemaNode[];
  /** 表单/表格/标签页等可选数据字段，保持宽松以兼容后端扩展 */
  name?: string;
  placeholder?: string;
  options?: Array<{ label?: string; value?: string | number }>;
  columns?: string[];
  rows?: Array<Record<string, unknown>>;
  items?: Array<{ title?: string; children?: UiSchemaNode[] }>;
  data?: unknown;
  [key: string]: unknown;
}

export interface UiSchemaValidateResult {
  valid: boolean;
  errors: string[];
  componentWhitelist: string[];
  actionWhitelist: string[];
  /** 后端实际动作策略来源：policy-kernel / action-gateway-dry-run / unavailable */
  actionPolicySource?: string;
}

export interface UiSchemaGenerateResult {
  schema: UiSchemaNode;
  renderMode: string;
  chunks: string[];
  whitelistBound: boolean;
  actionBound: boolean;
  fallbackRoute: string;
  /** 后端如实标注：当前为固定模板一次性返回，非真实 SSE/token 流式 */
  streaming?: boolean;
  streamingNote?: string;
  citationSlot?: {
    source: string;
    binding: string;
    populated: boolean;
  };
}

export interface UiSchemaAcl {
  public?: boolean;
  users?: string[];
  depts?: string[];
  roles?: string[];
  [key: string]: unknown;
}

export interface UiSchemaView {
  viewId: string | number;
  name: string;
  version: number;
  status: string;
  owner?: string | number | null;
  pinned: boolean;
  invalidated: boolean;
  schema: UiSchemaNode | Record<string, unknown>;
  shareToken?: string | null;
  shareAcl?: UiSchemaAcl | Record<string, unknown> | null;
  shareExpiresAt?: string | null;
  fallbackRoute?: string | null;
}

export interface UiSchemaShareResult extends UiSchemaView {
  shareToken: string;
  shareUrl: string;
  /** ACL 是否继承自上一次分享边界，以及是否被收窄 */
  aclInherited?: boolean;
  aclInheritedFrom?: string;
  aclNarrowed?: boolean;
}

export interface UiSchemaSharedResult extends UiSchemaView {
  schema: UiSchemaNode;
  aclInherited: boolean;
  aclInheritedFrom?: string;
  aclNarrowed?: boolean;
  permissionBoundary: string;
  fallbackRoute: string;
}

export interface UiSchemaRevokeResult {
  viewId: string | number;
  shared: boolean;
  revoked: boolean;
}

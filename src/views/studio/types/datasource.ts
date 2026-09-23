/**
 * 低代码数据层类型（文档 10 §5.2.6 / §8；P2-T33-01）。
 * 变量落点仍走文档 34（doc/page.variables）；本文件只管数据源与节点绑定。
 * 20260923-chenweihua
 */

/** 数据绑定的一处取值表达式 */
export interface DataBinding {
  /** 绑定目标：内容 / 属性 / 样式值 */
  target: 'content' | 'prop' | 'style';
  /** 目标键名，如 text、list、color */
  key: string;
  /** 表达式，形如 {{ user.name }} 或 user.name */
  expression: string;
}

/** 条件渲染 */
export interface RenderCondition {
  expression: string;
  /** 条件不满足时：隐藏占位 / 占位文案 / 从 DOM 移除 */
  fallback: 'hide' | 'placeholder' | 'remove';
}

/** 循环渲染（编辑器不展开，预览再展开） */
export interface RepeatConfig {
  /** 数据源表达式（求值为数组） */
  source: string;
  /** 子项变量名，默认 item */
  itemName: string;
  /** 索引变量名，默认 index */
  indexName: string;
  /** 最多渲染条数，默认 100，上限 1000 */
  limit?: number;
}

/** 表单校验规则（预览 validateForm；编辑器仅配置） */
export interface FieldValidation {
  required: boolean;
  rules: ('email' | 'phone' | 'number' | 'url' | 'regex' | 'length')[];
  pattern?: string;
  min?: number;
  max?: number;
  message?: string;
}

/** 文档级数据源定义（落 libraryJson；编辑态只用 mock/static） */
export interface DataSource {
  id: string;
  name: string;
  type: 'static' | 'http';
  /** type=static 时的 JSON */
  staticData?: unknown;
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  params?: Record<string, string>;
  body?: unknown;
  /** 页面载入时自动请求（仅预览） */
  auto?: boolean;
  /** 编辑器预览用 mock；编辑态禁止真实 HTTP */
  mock?: unknown;
  /** 响应转换表达式，如 data.rows */
  transform?: string;
}

/** 节点绑定写入补丁 */
export interface NodeBindingPatch {
  bindings?: DataBinding[] | null;
  condition?: RenderCondition | null;
  repeat?: RepeatConfig | null;
}

export const REPEAT_LIMIT_DEFAULT = 100;
export const REPEAT_LIMIT_MAX = 1000;

/** 钳制循环上限。20260923-chenweihua */
export function clampRepeatLimit(raw: number | undefined): number {
  if (raw == null || !Number.isFinite(raw)) return REPEAT_LIMIT_DEFAULT;
  return Math.min(REPEAT_LIMIT_MAX, Math.max(1, Math.floor(raw)));
}

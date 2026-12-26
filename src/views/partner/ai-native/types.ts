/**
 * 伙伴域语义意图与 v5 §3.8 UI Schema 的共享类型、纯辅助函数。
 * 依赖：无。被依赖：contract.ts、intents-*（五批注册表）、action-catalog.ts、gateway.ts。
 * 约束：只放类型与值归一，不放业务规则与统计口径；v5 契约字段只做结构描述，不含第二套口径。
 */
export interface StatNode {
  component: 'stat';
  label: string;
  value: number | string;
  name: string;
}
export interface TableNode {
  component: 'table';
  title: string;
  columns: string[];
  rows: Array<Record<string, string | number>>;
}
export interface IntentBody {
  stats: StatNode[];
  table?: TableNode;
}
export interface PartnerIntent {
  id: string;
  label: string;
  utterance: string;
  keywords: readonly string[];
  caliber: string;
  classicRoute: string;
  /** 指标与明细从对应域既有 *Metrics()/数据层取，不另建口径 */
  body: () => IntentBody;
}

/** v5 §2.7 写入分级：L0 查询 / L1 低风险写 / L2 普通写 / L3 重要写 / L4 高风险。 */
export type RiskLevel = 0 | 1 | 2 | 3 | 4;
/** v5 §2.7 能力类型：QUERY 只读 / DRAFT 草稿 / COMMAND 写入。 */
export type ActionKind = 'QUERY' | 'DRAFT' | 'COMMAND';

/** v5 §3.8 semanticRefs：语义口径引用，指标名与统计节点的 name 一一对应，不另建口径。 */
export interface PartnerSemanticRefs {
  objectType: string;
  metrics: string[];
  terms: string[];
}

/** v5 §3.8 fallback：AI 不可用或投影失败时回退的同源经典页与组件。 */
export interface PartnerSchemaFallback {
  classicRoute: string;
  component: string;
}

/** v5 §3.8 components：白名单组件清单，source 仅引用已登记 Action。 */
export interface PartnerSchemaComponent {
  type: string;
  source?: string;
  fields?: string[];
  actions?: string[];
}

/** v5 §3.8 bindings：交互事件到已登记 Action 的确定性绑定。 */
export interface PartnerSchemaBindings {
  rowClick?: string;
  export?: string;
  fallbackAction: string;
}

/** v5 §3.8 UI Schema 与双轨映射的前端契约描述。 */
export interface PartnerUiSchema {
  uiSchemaId: string;
  version: string;
  featureId: string;
  mode: 'dynamic';
  semanticRefs: PartnerSemanticRefs;
  fallback: PartnerSchemaFallback;
  components: PartnerSchemaComponent[];
  bindings: PartnerSchemaBindings;
}

/** L5 能力目录条目：声明动作、分级、权限码与当前前端可执行边界。 */
export interface ActionCatalogEntry {
  action: string;
  kind: ActionKind;
  riskLevel: RiskLevel;
  permission: string;
  label: string;
  /** 纯前端可执行（仅 L0 查询/导航）；L1–L4 交由后端 Policy Kernel 决策 */
  frontendExecutable: boolean;
}

export function stat(label: string, value: number | string | null, name: string): StatNode {
  return { component: 'stat', label, value: value === null ? '—' : value, name };
}
export function pct(value: number | null): string {
  return value === null ? '—' : `${(value * 100).toFixed(0)}%`;
}

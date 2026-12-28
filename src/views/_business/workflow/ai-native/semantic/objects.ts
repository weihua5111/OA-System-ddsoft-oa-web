/**
 * 流程域 AI 原生语义对象（纯 TS，不依赖 Vue/router/DOM）。
 * 对象、状态与经典深链是能力投影与 Agent 交互的唯一语义来源；
 * 数量/状态一律来自后端 Action 返回，前端不做业务口径二次计算。
 */
export type WorkflowObjectType = 'workflowTask' | 'workflowInstance' | 'workflowModel' | 'aiOrchDraft';

export interface WorkflowObjectRef {
  type: WorkflowObjectType;
  id: string;
  title?: string;
  route?: string;
  metricKey?: string;
}

export interface WorkflowObjectTypeDef {
  type: WorkflowObjectType;
  title: string;
  idPrefix: string;
  statuses: string[];
  fallbackRoutes: string[];
  capabilities: string[];
}

/** 既有经典路由（只读引用，不新增/不删除/不修改任何既有路由）。 */
export const WORKFLOW_CLASSIC_ROUTES = {
  workspace: '/workflow/workflow/workspace',
  task: '/workflow/workflow/task',
  mine: '/workflow/workflow/mine',
  approval: '/workflow/workflow/approval',
  definition: '/workflow/workflow/definition',
  designer: '/workflow/workflow/designer',
  start: '/workflow/workflow/start',
  monitor: '/workflow/workflow/monitor',
  aiWorkflow: '/ai/workflow',
  starts: '/workflow/workflow/starts/start'
} as const;

export const WORKFLOW_DEFAULT_CLASSIC_ROUTE: string = WORKFLOW_CLASSIC_ROUTES.task;

export const WORKFLOW_OBJECT_TYPES: Record<WorkflowObjectType, WorkflowObjectTypeDef> = {
  workflowTask: {
    type: 'workflowTask',
    title: '流程任务',
    idPrefix: 'task-',
    statuses: ['待办理', '已办理'],
    fallbackRoutes: [WORKFLOW_CLASSIC_ROUTES.task, WORKFLOW_CLASSIC_ROUTES.approval],
    capabilities: [
      'workflow.todo.list',
      'workflow.done.list',
      'workflow.task.approve',
      'workflow.task.reject',
      'workflow.task.transfer'
    ]
  },
  workflowInstance: {
    type: 'workflowInstance',
    title: '流程实例',
    idPrefix: 'inst-',
    statuses: ['审批中', '已通过', '已驳回', '已撤回'],
    fallbackRoutes: [WORKFLOW_CLASSIC_ROUTES.mine, WORKFLOW_CLASSIC_ROUTES.task],
    capabilities: [
      'workflow.initiated.list',
      'workflow.inst.detail',
      'workflow.instance.start',
      'workflow.instance.withdraw',
      'd30102.start',
      'd30102.decide',
      'd30102.transfer'
    ]
  },
  workflowModel: {
    type: 'workflowModel',
    title: '流程模型',
    idPrefix: 'model-',
    statuses: ['DRAFT', 'ACTIVE', 'DEPRECATED'],
    fallbackRoutes: [WORKFLOW_CLASSIC_ROUTES.definition, WORKFLOW_CLASSIC_ROUTES.designer],
    capabilities: ['d30101.save', 'd30101.publish']
  },
  aiOrchDraft: {
    type: 'aiOrchDraft',
    title: 'AI 编排方案',
    idPrefix: 'orch-',
    statuses: ['AI_DRAFT', 'DRAFT', 'PUBLISHED'],
    fallbackRoutes: [WORKFLOW_CLASSIC_ROUTES.aiWorkflow],
    capabilities: ['d30103.save', 'd30103.act']
  }
};

export interface WorkflowClassicLink {
  key: string;
  label: string;
  route: string;
  hint: string;
}

/** “需要界面时”的经典入口清单（全部是既有路由）。 */
export const WORKFLOW_CLASSIC_LINKS: WorkflowClassicLink[] = [
  { key: 'task', label: '待办任务', route: WORKFLOW_CLASSIC_ROUTES.task, hint: '处理待办、查看流程任务列表' },
  { key: 'mine', label: '我发起的', route: WORKFLOW_CLASSIC_ROUTES.mine, hint: '查看本人发起的流程实例' },
  { key: 'approval', label: '审批中心', route: WORKFLOW_CLASSIC_ROUTES.approval, hint: '审批通过/驳回/转办' },
  { key: 'start', label: '发起流程', route: WORKFLOW_CLASSIC_ROUTES.start, hint: '选择流程并填写业务表单' },
  { key: 'definition', label: '流程定义', route: WORKFLOW_CLASSIC_ROUTES.definition, hint: '流程模型/设计器/版本发布' },
  { key: 'monitor', label: '流程监控', route: WORKFLOW_CLASSIC_ROUTES.monitor, hint: '运行监控与报表' },
  { key: 'aiWorkflow', label: 'AI 流程编排', route: WORKFLOW_CLASSIC_ROUTES.aiWorkflow, hint: 'AI 流程草案编排与仿真' },
  { key: 'starts', label: '流程独立外壳', route: WORKFLOW_CLASSIC_ROUTES.starts, hint: '独立流程业务工作台' }
];

export function classicRouteForObject(objectType: WorkflowObjectType): string {
  return WORKFLOW_OBJECT_TYPES[objectType]?.fallbackRoutes[0] || WORKFLOW_DEFAULT_CLASSIC_ROUTE;
}

/** 规范化经典路由：只允许站内绝对路径，拒绝协议/脚本等危险目标，回退到默认经典页。 */
export function normalizeClassicRoute(route: unknown, fallback = WORKFLOW_DEFAULT_CLASSIC_ROUTE): string {
  if (typeof route !== 'string') return fallback;
  const trimmed = route.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  if (/[<>"'\\\s]/.test(trimmed) || /javascript:/i.test(trimmed)) return fallback;
  return trimmed;
}

export function isWorkflowObjectType(value: unknown): value is WorkflowObjectType {
  return typeof value === 'string' && value in WORKFLOW_OBJECT_TYPES;
}

const REF_TYPE_ALIASES: Readonly<Record<string, WorkflowObjectType>> = {
  workflowTask: 'workflowTask',
  workflowInstance: 'workflowInstance',
  workflowModel: 'workflowModel',
  aiOrchDraft: 'aiOrchDraft',
  task: 'workflowTask',
  workflow_task: 'workflowTask',
  instance: 'workflowInstance',
  workflow_instance: 'workflowInstance',
  model: 'workflowModel',
  workflow_model: 'workflowModel',
  ai_orch_draft: 'aiOrchDraft'
};

function normalizeObjectRef(item: unknown): WorkflowObjectRef | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  const mappedType = typeof record.type === 'string' ? REF_TYPE_ALIASES[record.type] : undefined;
  if (!mappedType) return null;
  const id = record.id === undefined || record.id === null ? '' : String(record.id);
  if (!id) return null;
  const ref: WorkflowObjectRef = { type: mappedType, id };
  if (typeof record.title === 'string' && record.title.trim()) ref.title = record.title.trim().slice(0, 120);
  if (typeof record.route === 'string' && record.route.startsWith('/')) ref.route = record.route.slice(0, 300);
  if (typeof record.metricKey === 'string' && record.metricKey.trim()) {
    ref.metricKey = record.metricKey.trim().slice(0, 120);
  }
  return ref;
}

/** 规范化 sourceRefs：只保留已登记对象类型；缺失 id 的项丢弃，不编造业务 ID。 */
export function normalizeSourceRefs(raw: unknown): WorkflowObjectRef[] {
  if (!Array.isArray(raw)) return [];
  const refs: WorkflowObjectRef[] = [];
  for (const item of raw) {
    const ref = normalizeObjectRef(item);
    if (ref) refs.push(ref);
  }
  return refs;
}

/** 构造回经典页的深链 query（沿用 ai-native-shell 既有 aiHandoff 约定，经典页不读取也不受影响）。 */
export function withHandoffQuery(route: string, params: Record<string, string>): string {
  const base = normalizeClassicRoute(route);
  const search = new URLSearchParams();
  search.set('aiHandoff', '1');
  search.set('aiModule', 'workflow');
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  return `${base}?${search.toString()}`;
}

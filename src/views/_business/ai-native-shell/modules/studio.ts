import type { ModuleAiNativeConfig } from '../moduleEntry';
import { ACTION_WHITELIST, DANGEROUS_PATTERN } from '../contract';

/**
 * Studio 动态界面投影与兜底（20261227-chenweihua；20261228 STUDIO-FE-07 升级 v2）。
 * 契约镜像：后端 spec/ui/studio-ai-assistant.json v2.0.0（前后端逐字段一致，由 studioProjectionV2.spec.ts 锁定）；
 * 前端只做白名单校验、字段读取与回退路由解析，字段/动作/风险等级一律由后端策略与 Action 网关决定。
 */
export const STUDIO_AI_UI_SCHEMA_ID = 'studio-ai-assistant';
export const STUDIO_AI_FEATURE_ID = 'STUDIO-AI-ASSISTANT';
export const STUDIO_AI_SCHEMA_VERSION = '2.0.0';
export const STUDIO_AI_FALLBACK_ROUTE = '/studio/editor/:projectId';
export const STUDIO_AI_FALLBACK_COMPONENT = 'src/views/studio/editor/index.vue';
export const STUDIO_AI_DEGRADED_HINT =
  'AI 入口不可用时不渲染任何任务卡，仅展示降级提示与经典编辑器手工路径；传统编辑器可 100% 完整办理全部业务。';

/** 白名单组件类型（与 spec/ui/studio-ai-assistant.json components[].type 一致）。 */
export const STUDIO_COMPONENT_WHITELIST = [
  'TaskCard',
  'PlanCard',
  'ProgressCard',
  'DiffCard',
  'DiffPreview',
  'MetricCards',
  'ActionBar',
  'ConfirmCard',
  'StatusChip',
  'ErrorCard',
  'HistoryList'
] as const;

export type StudioComponentType = (typeof STUDIO_COMPONENT_WHITELIST)[number];

export interface StudioComponentSpec {
  type: string;
  source?: string;
  fields?: string[];
  bindings?: string[];
  metrics?: string[];
  field?: string;
  values?: string[];
  actions?: string[];
  fallbackRoute?: string;
}

export interface StudioCardSchema {
  uiSchemaId: string;
  version: string;
  featureId: string;
  mode: string;
  semanticRefs: {
    objectType: string;
    metrics: string[];
    terms: string[];
  };
  fallback: {
    classicRoute: string;
    component: string;
  };
  components: StudioComponentSpec[];
  bindings: Record<string, string>;
}

/** 与 spec/ui/studio-ai-assistant.json v2.0.0 逐字段对齐的契约数据（只读镜像，不新增第二套格式）。 */
export const STUDIO_AI_CARD_SCHEMA: StudioCardSchema = {
  uiSchemaId: STUDIO_AI_UI_SCHEMA_ID,
  version: STUDIO_AI_SCHEMA_VERSION,
  featureId: STUDIO_AI_FEATURE_ID,
  mode: 'hybrid',
  semanticRefs: {
    objectType: 'StudioAiDraft',
    metrics: [
      'studio.ai.draft.pending_count',
      'studio.project.count',
      'studio.page.count',
      'studio.page.recycled_count',
      'studio.release.count',
      'studio.release.active_count'
    ],
    terms: ['studio_ai_draft', 'studio_project', 'studio_page', 'studio_release']
  },
  fallback: {
    classicRoute: STUDIO_AI_FALLBACK_ROUTE,
    component: STUDIO_AI_FALLBACK_COMPONENT
  },
  components: [
    {
      type: 'TaskCard',
      source: 'studio.ai.draft.detail',
      fields: ['draftId', 'pageId', 'status', 'baseRevision', 'appliedRevision', 'rollbackVersionId'],
      actions: ['studio.ai.draft.detail']
    },
    {
      type: 'PlanCard',
      source: 'studio.ai.draft.detail',
      fields: ['archetype', 'sections', 'components', 'dataNeeds', 'assumptions', 'questions'],
      actions: ['studio.ai.draft.detail', 'studio.ai.draft.apply']
    },
    {
      type: 'ProgressCard',
      source: 'studio.ai.draft.detail',
      fields: ['stage', 'steps', 'status'],
      actions: ['studio.ai.draft.detail']
    },
    {
      type: 'DiffCard',
      source: 'studio.ai.draft.detail',
      fields: ['added', 'updated', 'removed', 'summary'],
      actions: ['studio.ai.draft.detail', 'studio.ai.draft.apply', 'studio.ai.draft.rollback']
    },
    {
      type: 'DiffPreview',
      source: 'studio.ai.draft.detail',
      fields: ['preview'],
      actions: ['studio.ai.draft.detail']
    },
    {
      type: 'MetricCards',
      source: 'studio.ai.draft.list',
      bindings: ['pendingCount'],
      metrics: ['studio.ai.draft.pending_count'],
      actions: ['studio.ai.draft.list']
    },
    {
      type: 'ActionBar',
      actions: [
        'studio.ai.draft.list',
        'studio.ai.draft.detail',
        'studio.ai.draft.apply',
        'studio.ai.draft.rollback',
        'studio.page.patch',
        'studio.page.create',
        'studio.page.update'
      ]
    },
    {
      type: 'ConfirmCard',
      actions: [
        'studio.ai.draft.apply',
        'studio.ai.draft.rollback',
        'studio.page.patch',
        'studio.page.create',
        'studio.page.update',
        'studio.version.create',
        'studio.release.create'
      ]
    },
    {
      type: 'StatusChip',
      source: 'studio.ai.draft.detail',
      field: 'status',
      values: ['DRAFT', 'APPLIED', 'REVERTED'],
      actions: ['studio.ai.draft.detail']
    },
    {
      type: 'ErrorCard',
      source: 'studio.ai.draft.detail',
      fields: ['code', 'message', 'retryable', 'manualPath', 'retryAction'],
      actions: ['studio.ai.draft.list', 'studio.ai.draft.detail'],
      fallbackRoute: STUDIO_AI_FALLBACK_ROUTE
    },
    {
      type: 'HistoryList',
      source: 'studio.ai.draft.list',
      fields: ['items', 'status', 'durationMs', 'tokens', 'failureReason', 'retryable', 'retryAction'],
      actions: ['studio.ai.draft.list', 'studio.ai.draft.detail', 'studio.ai.draft.apply']
    }
  ],
  bindings: {
    listDrafts: 'studio.ai.draft.list',
    detailDraft: 'studio.ai.draft.detail',
    apply: 'studio.ai.draft.apply',
    rollback: 'studio.ai.draft.rollback',
    updateCopy: 'studio.page.patch',
    createPage: 'studio.page.create',
    savePage: 'studio.page.update',
    createVersion: 'studio.version.create',
    restoreVersion: 'studio.version.restore',
    createRelease: 'studio.release.create',
    rollbackRelease: 'studio.release.rollback',
    addComment: 'studio.comment.add',
    updateComment: 'studio.comment.update',
    deleteComment: 'studio.comment.delete',
    saveEvent: 'studio.event.save',
    saveView: 'studio.view.save',
    saveVariable: 'studio.variable.save',
    saveUserPreference: 'studio.preference.user.save',
    saveProjectPreference: 'studio.preference.project.save',
    listProjects: 'studio.project.list',
    listPages: 'studio.page.list',
    listReleases: 'studio.release.list',
    fallback: STUDIO_AI_FALLBACK_ROUTE
  }
};

/** 契约绑定的 22 条已注册 Action（bindings 去掉 fallback）。 */
export const STUDIO_AI_BINDINGS: Readonly<Record<string, string>> = STUDIO_AI_CARD_SCHEMA.bindings;

export const STUDIO_AI_ACTIONS: readonly string[] = Object.entries(STUDIO_AI_BINDINGS)
  .filter(([key]) => key !== 'fallback')
  .map(([, action]) => action);

/** 各白名单组件的字段白名单（卡片只按契约声明的字段读取与展示，不写死业务字段）。 */
export const STUDIO_COMPONENT_FIELD_WHITELIST: Readonly<Record<string, readonly string[]>> = Object.freeze(
  Object.fromEntries(
    STUDIO_AI_CARD_SCHEMA.components
      .filter(component => Array.isArray(component.fields))
      .map(component => [component.type, [...(component.fields ?? [])]])
  )
);

/** 白名单卡片允许派发的动作并集（全部为已注册且出现在契约 bindings 中的 Action）。 */
export const STUDIO_CARD_ACTION_WHITELIST: readonly string[] = Array.from(
  new Set(STUDIO_AI_CARD_SCHEMA.components.flatMap(component => [...(component.actions ?? [])]))
);

/** 动作显示名（只读镜像 spec/actions/studio.*.json 的 display_name，仅用于按钮文案）。 */
export const STUDIO_ACTION_LABELS: Readonly<Record<string, string>> = {
  'studio.ai.draft.list': 'AI 生成草稿列表',
  'studio.ai.draft.detail': 'AI 生成草稿详情',
  'studio.ai.draft.apply': '应用 AI 生成草稿',
  'studio.ai.draft.rollback': '回退 AI 生成草稿',
  'studio.page.patch': '差量保存设计页面',
  'studio.page.create': '新建设计页面',
  'studio.page.update': '保存设计页面',
  'studio.version.create': '保存设计版本快照',
  'studio.version.restore': '恢复设计版本',
  'studio.release.create': '创建设计发布/导出',
  'studio.release.rollback': '回退设计发布版本',
  'studio.comment.add': '新增设计评论',
  'studio.comment.update': '更新设计评论',
  'studio.comment.delete': '删除设计评论',
  'studio.event.save': '批量保存设计事件',
  'studio.view.save': '保存设计视口',
  'studio.variable.save': '批量保存设计变量',
  'studio.preference.user.save': '保存个人设计偏好',
  'studio.preference.project.save': '保存项目设计偏好',
  'studio.project.list': '设计项目列表',
  'studio.page.list': '设计页面列表',
  'studio.release.list': '设计发布/导出记录'
};

export function studioActionLabel(action: string): string {
  return STUDIO_ACTION_LABELS[action] || action;
}

/** 与 contract.ts 相同的站内安全路由判定。 */
const SAFE_ROUTE_PATTERN = /^\/(?!\/)[^\s<>]*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeClassicRoute(value: unknown): string | null {
  if (typeof value !== 'string' || !SAFE_ROUTE_PATTERN.test(value) || DANGEROUS_PATTERN.test(value)) return null;
  return value;
}

interface FieldContext {
  spec: Record<string, unknown>;
  path: string;
  errors: string[];
}

function stringArray(ctx: FieldContext, key: string): string[] {
  const value = ctx.spec[key];
  if (!Array.isArray(value) || value.length === 0) {
    ctx.errors.push(`${ctx.path}.${key} required`);
    return [];
  }
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item.trim()) {
      ctx.errors.push(`${ctx.path}.${key} must be non-empty string`);
    } else if (DANGEROUS_PATTERN.test(item)) {
      ctx.errors.push(`${ctx.path}.${key} dangerous content`);
    } else {
      result.push(item);
    }
  }
  return result;
}

function stringField(ctx: FieldContext, key: string): string {
  const value = ctx.spec[key];
  if (typeof value !== 'string' || !value.trim()) {
    ctx.errors.push(`${ctx.path}.${key} required`);
    return '';
  }
  if (DANGEROUS_PATTERN.test(value)) {
    ctx.errors.push(`${ctx.path}.${key} dangerous content`);
    return '';
  }
  return value;
}

function validateComponentActions(ctx: FieldContext): string[] {
  const actions = stringArray(ctx, 'actions');
  for (const action of actions) {
    if (!(ACTION_WHITELIST as readonly string[]).includes(action)) {
      ctx.errors.push(`${ctx.path}.action not bound: ${action}`);
    }
  }
  return actions;
}

function validateComponent(spec: Record<string, unknown>, index: number, errors: string[]): StudioComponentSpec | null {
  const type = typeof spec.type === 'string' ? spec.type : '';
  const path = `components[${index}]`;
  if (!type) {
    errors.push(`${path}.type required`);
    return null;
  }
  if (!(STUDIO_COMPONENT_WHITELIST as readonly string[]).includes(type)) return null;
  const ctx: FieldContext = { spec, path, errors };

  const out: StudioComponentSpec = { type };
  if (type === 'ActionBar' || type === 'ConfirmCard') {
    out.actions = validateComponentActions(ctx);
    return out;
  }
  if (type === 'MetricCards') {
    out.source = stringField(ctx, 'source');
    out.bindings = stringArray(ctx, 'bindings');
    out.metrics = stringArray(ctx, 'metrics');
    out.actions = validateComponentActions(ctx);
    return out;
  }
  if (type === 'StatusChip') {
    out.source = stringField(ctx, 'source');
    out.field = stringField(ctx, 'field');
    out.values = stringArray(ctx, 'values');
    out.actions = validateComponentActions(ctx);
    return out;
  }
  // 数据卡片：TaskCard / PlanCard / ProgressCard / DiffCard / DiffPreview / ErrorCard / HistoryList
  out.source = stringField(ctx, 'source');
  out.fields = stringArray(ctx, 'fields');
  out.actions = validateComponentActions(ctx);
  if (type === 'ErrorCard' && spec.fallbackRoute !== undefined) {
    const route = safeClassicRoute(spec.fallbackRoute);
    if (!route) errors.push(`${path}.fallbackRoute invalid route`);
    else out.fallbackRoute = route;
  }
  return out;
}

export interface StudioSchemaProjection {
  valid: boolean;
  errors: string[];
  /** 仅白名单组件，白名单外组件不会进入渲染列表 */
  components: StudioComponentSpec[];
  skipped: string[];
  fallbackRoute: string;
  actions: string[];
  bindings: Record<string, string>;
}

/**
 * 契约白名单投影：
 * - 白名单外组件不回显、不渲染，仅登记到 skipped；
 * - 契约缺字段、动作未登记或 fallback 非法时 valid=false，调用方走 fallback。
 */
interface ComponentSink {
  errors: string[];
  components: StudioComponentSpec[];
  skipped: string[];
  actions: string[];
}

function collectComponentItems(rawComponents: unknown, sink: ComponentSink): void {
  if (!Array.isArray(rawComponents)) {
    sink.errors.push('root.components required');
    return;
  }
  rawComponents.forEach((item, index) => {
    if (!isRecord(item)) {
      sink.errors.push(`components[${index}] must be object`);
      return;
    }
    const type = typeof item.type === 'string' ? item.type : '';
    if (type && !(STUDIO_COMPONENT_WHITELIST as readonly string[]).includes(type)) {
      sink.skipped.push(type);
      return;
    }
    const validated = validateComponent(item, index, sink.errors);
    if (!validated) return;
    sink.components.push(validated);
    for (const action of validated.actions ?? []) {
      if (!sink.actions.includes(action)) sink.actions.push(action);
    }
  });
  if (sink.components.length === 0) {
    sink.errors.push('root.components required');
  }
}

function validateBindingEntry(key: string, value: unknown, errors: string[]): string | null {
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(`bindings.${key} required`);
    return null;
  }
  if (key === 'fallback') {
    if (!safeClassicRoute(value)) errors.push(`bindings.${key} invalid route`);
    return null;
  }
  if (DANGEROUS_PATTERN.test(value)) {
    errors.push(`bindings.${key} dangerous content`);
    return null;
  }
  if (!(ACTION_WHITELIST as readonly string[]).includes(value)) {
    errors.push(`bindings.${key} action not bound: ${value}`);
    return null;
  }
  return value;
}

interface BindingSink {
  errors: string[];
  bindings: Record<string, string>;
  actions: string[];
}

function collectBindings(rawBindings: unknown, sink: BindingSink): void {
  if (!isRecord(rawBindings)) {
    sink.errors.push('root.bindings required');
    return;
  }
  Object.entries(rawBindings).forEach(([key, value]) => {
    const accepted = validateBindingEntry(key, value, sink.errors);
    if (!accepted) return;
    sink.bindings[key] = accepted;
    if (!sink.actions.includes(accepted)) sink.actions.push(accepted);
  });
}

export function projectStudioCardSchema(raw: unknown = STUDIO_AI_CARD_SCHEMA): StudioSchemaProjection {
  const errors: string[] = [];
  const components: StudioComponentSpec[] = [];
  const skipped: string[] = [];
  const actions: string[] = [];
  const bindings: Record<string, string> = {};

  if (!isRecord(raw)) {
    return {
      valid: false,
      errors: ['root must be object'],
      components: [],
      skipped: [],
      fallbackRoute: STUDIO_AI_FALLBACK_ROUTE,
      actions: [],
      bindings: {}
    };
  }

  if (raw.uiSchemaId !== STUDIO_AI_UI_SCHEMA_ID) {
    errors.push(`uiSchemaId required: ${STUDIO_AI_UI_SCHEMA_ID}`);
  }

  const fallback = isRecord(raw.fallback) ? raw.fallback : {};
  const classicRoute = safeClassicRoute(fallback.classicRoute);
  if (!classicRoute) errors.push('root.fallback.classicRoute required or invalid');

  collectComponentItems(raw.components, { errors, components, skipped, actions });
  collectBindings(raw.bindings, { errors, bindings, actions });

  const valid = errors.length === 0;
  return {
    valid,
    errors,
    components: valid ? components : [],
    skipped,
    fallbackRoute: classicRoute ?? STUDIO_AI_FALLBACK_ROUTE,
    actions: valid ? actions : [],
    bindings: valid ? bindings : {}
  };
}

/** 经典编辑器路径：有 projectId 时为 /studio/editor/:projectId，缺失时回 Studio 项目列表（/studio）。 */
export function resolveStudioEditorRoute(projectId?: unknown): string {
  const id = typeof projectId === 'string' || typeof projectId === 'number' ? String(projectId).trim() : '';
  return id ? `/studio/editor/${encodeURIComponent(id)}` : '/studio';
}

/** 解析契约 fallback.classicRoute 占位参数；无 projectId 时回退到经典 Studio 首页，保证始终站内可达。 */
export function resolveStudioFallbackRoute(
  classicRoute: string = STUDIO_AI_FALLBACK_ROUTE,
  params: Record<string, unknown> = {}
): string {
  const route = safeClassicRoute(classicRoute) ?? STUDIO_AI_FALLBACK_ROUTE;
  if (!route.includes(':')) return route;
  if (route.includes(':projectId')) {
    return resolveStudioEditorRoute(params.projectId);
  }
  return '/studio';
}

/**
 * Studio 模块级 AI 原生入口配置（与六个业务模块同构，注册进 moduleRegistry 路由匹配）。
 * 写动作一律经 Action Gateway 确认与幂等闸门；复杂参数动作（差量保存）引导回经典编辑器办理。
 */
export const studioAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'studio',
  uiSchemaId: STUDIO_AI_UI_SCHEMA_ID,
  featureId: STUDIO_AI_FEATURE_ID,
  title: 'Studio 设计工具',
  classicRoute: STUDIO_AI_FALLBACK_ROUTE,
  classicComponent: STUDIO_AI_FALLBACK_COMPONENT,
  routePrefixes: ['/studio'],
  intents: [
    {
      id: 'studio-ai-draft-list',
      label: '查看 AI 生成草稿',
      utterance: '查看 AI 生成草稿列表',
      keywords: ['AI 草稿', '草稿列表', 'AI 生成记录', '生成草稿'],
      action: 'studio.ai.draft.list',
      description: '按页面 ID 查询 Studio AI 生成草稿列表（只读，动作与字段以 Studio AI 助手指令契约与后端策略为准）。',
      riskLevel: 0,
      inputs: [
        { name: 'pageId', label: '页面 ID', required: true, placeholder: '设计页面 ID' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~50，可空' }
      ],
      resultHint: 'list'
    },
    {
      id: 'studio-ai-draft-detail',
      label: '查看草稿详情',
      utterance: '查看 AI 草稿详情与差异预览',
      keywords: ['草稿详情', '差异预览', 'AI 草稿详情'],
      action: 'studio.ai.draft.detail',
      description: '查看草稿结构化结果与差异预览（只读）。',
      riskLevel: 0,
      inputs: [{ name: 'draftId', label: '草稿 ID', required: true, placeholder: '草稿 ID 字符串' }],
      resultHint: 'detail'
    },
    {
      id: 'studio-ai-draft-apply',
      label: '应用 AI 草稿',
      utterance: '应用 AI 生成草稿到页面',
      keywords: ['应用草稿', '应用 AI 草稿', '采纳草稿'],
      action: 'studio.ai.draft.apply',
      description: '人工确认后把草稿补丁应用到页面（L2 写操作，提交后由网关生成确认单）。',
      riskLevel: 2,
      inputs: [
        { name: 'draftId', label: '草稿 ID', required: true, placeholder: '草稿 ID 字符串' },
        { name: 'revision', label: '页面修订号', numeric: true, placeholder: '可空，整数' },
        { name: 'versionLabel', label: '版本说明', placeholder: '可空' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'studio-ai-draft-rollback',
      label: '回退 AI 草稿',
      utterance: '回退已应用的 AI 生成草稿',
      keywords: ['回退草稿', '回退 AI 草稿', '撤销应用'],
      action: 'studio.ai.draft.rollback',
      description: '回退已应用的草稿并保留版本快照（L2 写操作，提交后由网关生成确认单）。',
      riskLevel: 2,
      inputs: [{ name: 'draftId', label: '草稿 ID', required: true, placeholder: '草稿 ID 字符串' }],
      resultHint: 'detail'
    },
    {
      id: 'studio-page-patch',
      label: '差量保存设计页面',
      utterance: '保存页面差量补丁',
      keywords: ['差量保存', '页面补丁', '保存设计页面'],
      action: 'studio.page.patch',
      description: '差量保存页面增删改补丁（L2 写操作，需确认）。',
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: '差量补丁包含完整节点增删改数组与乐观锁修订号，抽屉不采集复杂结构，请前往经典编辑器办理。'
    }
  ]
};

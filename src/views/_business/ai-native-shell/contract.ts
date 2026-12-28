/**
 * AI 原生操作投影的前端契约：与后端 UiSchemaActionService 的校验规则逐项对齐。
 * 前端只做确定性投影与安全边界，不定义业务规则、不自行判定授权；
 * 权限与风险决策由后端 Policy Kernel 返回，前端据此决定是否展示确认组件。
 */

export const COMPONENT_WHITELIST = [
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

/** 仅登记后端 Action Mesh 已注册动作：WEB-AI-01 九项 + D5 宪章 24 项 + spec/actions/project.*、okr.* 26 项。 */
export const ACTION_WHITELIST = [
  'agent.task.create',
  'knowledge.search',
  'knowledge.ask',
  'model.invoke',
  'digitalEmployee.list',
  'memory.search',
  'workflow.run',
  'task.query',
  'none',
  // D5 宪章第二节 24 条 Action（D5ActionExtension.SUPPORTED）
  'd50101.project.query',
  'd50101.project.plan.draft',
  'd50101.project.status.transit',
  'd50102.risk.query',
  'd50102.budget.analyze',
  'd50102.risk.mitigate',
  'd50201.task.query',
  'd50201.task.ai.breakdown',
  'd50201.task.accept',
  'd50301.okr.query',
  'd50301.okr.draft',
  'd50301.okr.align',
  'd50302.okr.review.query',
  'd50302.okr.score.suggest',
  'd50302.okr.score.finalize',
  'd50401.indicator.query',
  'd50401.indicator.lineage',
  'd50401.indicator.govern',
  'd50402.indicator.ask',
  'd50402.indicator.anomaly',
  'd50402.indicator.ops.retry',
  'd50501.report.query',
  'd50501.report.summary',
  'd50501.report.subscribe',
  // 既有 26 条 project.* / okr.* Manifest（spec/actions/）
  'okr.checkin.create',
  'okr.checkin.list',
  'okr.cycle.list',
  'okr.delete',
  'okr.detail',
  'okr.kr.create',
  'okr.kr.list',
  'okr.kr.update',
  'okr.objective.create',
  'okr.objective.list',
  'okr.plan.create',
  'okr.plan.list',
  'okr.review.list',
  'okr.update',
  'project.create',
  'project.detail',
  'project.form.template.list',
  'project.issue.create',
  'project.issue.list',
  'project.list',
  'project.member.add',
  'project.member.list',
  'project.milestone.list',
  'project.risk.list',
  'project.stage.list',
  'project.update',
  // 20261226-chenweihua：六个业务模块（文件管理/日程/帮文库/信息门户/数据查询/OKR 看板）已注册 Action
  'file.list',
  'file.detail',
  'file.folder.create',
  'file.rename',
  'file.move',
  'file.delete',
  'calendar.event.list',
  'calendar.event.create',
  'helpdocs.config.get',
  'helpdocs.doc.list',
  'helpdocs.config.save',
  'infoportal.article.list',
  'infoportal.article.detail',
  'infoportal.article.publish',
  'dataquery.config.list',
  'dataquery.config.detail',
  'dataquery.query.run',
  'dataquery.config.status',
  // 20261227-chenweihua：Studio AI 助手契约（spec/ui/studio-ai-assistant.json v1.1.0）绑定的 22 条已注册 Action
  'studio.ai.draft.list',
  'studio.ai.draft.detail',
  'studio.ai.draft.apply',
  'studio.ai.draft.rollback',
  'studio.page.patch',
  'studio.page.create',
  'studio.page.update',
  'studio.version.create',
  'studio.version.restore',
  'studio.release.create',
  'studio.release.rollback',
  'studio.comment.add',
  'studio.comment.update',
  'studio.comment.delete',
  'studio.event.save',
  'studio.view.save',
  'studio.variable.save',
  'studio.preference.user.save',
  'studio.preference.project.save',
  'studio.project.list',
  'studio.page.list',
  'studio.release.list',
  // 20261228-chenweihua：IM AI 工作台（D2-IM-AI-WORKSPACE）21 条已注册 Action（spec/actions/im.*.json）
  'im.unread.aggregate',
  'im.todo.list',
  'im.digest.generate',
  'im.digest.sub.get',
  'im.digest.history',
  'im.takeover.rule.list',
  'im.ai.audit.list',
  'im.faq.list',
  'im.reply.recommend',
  'im.faq.draft',
  'im.faq.hit',
  'im.digest.check',
  'im.todo.persist',
  'im.todo.complete',
  'im.todo.remove',
  'im.todo.schedule',
  'im.digest.sub.save',
  'im.takeover.rule.save',
  'im.takeover.rule.delete',
  'im.faq.save',
  'im.faq.delete',
  // 20261228-chenweihua：流程模块 10 条 workflow.* Action（spec/actions/workflow.*.json）
  'workflow.todo.list',
  'workflow.done.list',
  'workflow.initiated.list',
  'workflow.inst.detail',
  'workflow.instance.start',
  'workflow.instance.withdraw',
  'workflow.task.approve',
  'workflow.task.reject',
  'workflow.task.transfer',
  'workflow.ai.step',
  // 20261228-chenweihua：D3 流程域 A 片 7 条治理动作（spec/actions/d3010*.json，已接入 D3WorkflowSliceAActionExtension）
  'd30101.save',
  'd30101.publish',
  'd30102.start',
  'd30102.decide',
  'd30102.transfer',
  'd30103.save',
  'd30103.act',
  // 20261228-FE-ADMIN-MODULES：9 个管理模块（应用/用户/部门/租户/岗位/菜单/角色/轮播图/基础设置）63 条已登记 Action（与 spec/actions 逐字一致）
  'app.list',
  'app.detail',
  'app.create',
  'app.update',
  'app.delete',
  'app.status',
  'app.classify.list',
  'app.classify.save',
  'app.classify.delete',
  'org.user.query',
  'org.user.detail',
  'org.user.role.query',
  'org.user.create',
  'org.user.update',
  'org.user.status',
  'org.user.role.grant',
  'org.user.reset-password',
  'org.user.delete',
  'org.dept.query',
  'org.tree.query',
  'org.dept.create',
  'org.dept.update',
  'org.dept.delete',
  'org.position.query',
  'org.post.list',
  'org.position.create',
  'org.position.update',
  'org.position.delete',
  'platform.tenant.query',
  'platform.quota.get',
  'platform.tenant.create',
  'platform.tenant.update',
  'platform.tenant.status',
  'platform.package.save',
  'platform.tenant.switch',
  'platform.package.status',
  'platform.package.sync',
  'platform.quota.update',
  'org.role.query',
  'org.role.create',
  'org.role.update',
  'org.role.status',
  'org.role.data-scope',
  'org.role.auth-user.grant',
  'org.role.auth-user.revoke',
  'org.role.delete',
  'menu.type.list',
  'menu.node.list',
  'menu.type.save',
  'menu.type.delete',
  'menu.type.set-default',
  'menu.type.copy',
  'menu.node.save',
  'menu.node.delete',
  'menu.node.sort',
  'carousel.list',
  'carousel.detail',
  'carousel.create',
  'carousel.update',
  'carousel.delete',
  'carousel.image.add',
  'carousel.image.update',
  'carousel.image.delete',
  'carousel.image.sort',
  'settings.config.list',
  'settings.config.get',
  'settings.config.save',
  // 20261228-ROOT-MERGE：补居民/部门两个已登记组织只读 Action，作为 9 模块前端意图入口（+2 → 206）
  'org.user.search',
  'org.dept.list'
] as const;

export const FORBIDDEN_KEYS = new Set(['html', 'innerHTML', 'dangerouslySetInnerHTML', 'srcDoc', 'iframe']);

export const DATA_KEYS = new Set([
  'payload',
  'props',
  'meta',
  '_meta',
  'data',
  'options',
  'params',
  'acl',
  'citationSlot'
]);

/** 与后端 UiSchemaActionService.DANGEROUS 保持同一正则，禁止脚本、事件属性与外链。 */
export const DANGEROUS_PATTERN =
  /(<script|javascript:|onerror\s*=|onload\s*=|data:text\/html|vbscript:|<iframe|https?:\/\/)/i;

/** v5 §3.8 的 fallback 与表格 rows 是数据节点而非组件节点；后端按组件树校验时不认识这两项，前端单独按数据节点扫描。 */
export const EXTRA_DATA_KEYS = new Set(['fallback', 'rows']);

/** 站内回退路由：仅允许单个斜杠开头的相对路径，禁止协议相对地址与外链。 */
const SAFE_ROUTE_PATTERN = /^\/(?!\/)[^\s<>]*$/;

type SchemaRecord = Record<string, unknown>;

export interface ShellValidationResult {
  valid: boolean;
  errors: string[];
  componentWhitelist: readonly string[];
  actionWhitelist: readonly string[];
  fallbackRoute: string | null;
}

export interface RenderNode {
  id: string;
  component: string;
  title?: string;
  label?: string;
  value?: string | number;
  text?: string;
  placeholder?: string;
  name?: string;
  columns?: string[];
  rows?: SchemaRecord[];
  options?: Array<{ label?: string; value?: string | number }>;
  items?: Array<{ title?: string; children?: RenderNode[] }>;
  action?: string;
  confirmRequired?: boolean;
  riskLevel?: number;
}

export interface RenderPlan {
  nodes: RenderNode[];
  errors: string[];
  fallbackRoute: string | null;
}

export interface DualTrackProjection {
  actions: string[];
  actionCount: number;
  fields: string[];
  signature: string;
}

export interface HandoffContext {
  classicRoute: string;
  schemaId: string | null;
  reason: string;
  formValues: SchemaRecord;
  at: string;
}

export interface PolicyDecision {
  requireConfirm?: boolean;
  riskLevel?: number;
  allowed?: boolean;
}

function isRecord(value: unknown): value is SchemaRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

function scanData(node: unknown, path: string, errors: string[]): void {
  if (isRecord(node)) {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('on') || FORBIDDEN_KEYS.has(key)) {
        errors.push(`${path}.${key} forbidden`);
      }
      scanData(value, `${path}.${key}`, errors);
    }
  } else if (Array.isArray(node)) {
    node.forEach((item, index) => scanData(item, `${path}[${index}]`, errors));
  } else if (typeof node === 'string' && DANGEROUS_PATTERN.test(node)) {
    errors.push(`${path} dangerous content`);
  }
}

function validateNode(node: unknown, path: string, errors: string[]): void {
  if (!isRecord(node)) {
    errors.push(`${path} must be object`);
    return;
  }
  const component = textOf(node.component);
  if (!component || !(COMPONENT_WHITELIST as readonly string[]).includes(component)) {
    errors.push(`${path}.component not in whitelist: ${component ?? 'undefined'}`);
  }
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('on') || FORBIDDEN_KEYS.has(key)) {
      errors.push(`${path}.${key} forbidden`);
    }
    const isDataKey = DATA_KEYS.has(key) || EXTRA_DATA_KEYS.has(key);
    if (isDataKey) {
      scanData(value, `${path}.${key}`, errors);
    } else if (typeof value === 'string') {
      if (DANGEROUS_PATTERN.test(value)) errors.push(`${path}.${key} dangerous content`);
      if (key === 'action' && !(ACTION_WHITELIST as readonly string[]).includes(value)) {
        errors.push(`${path}.action not bound: ${value}`);
      }
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (isRecord(item)) validateNode(item, `${path}[${index}]`, errors);
        else if (typeof item === 'string' && DANGEROUS_PATTERN.test(item)) {
          errors.push(`${path} dangerous content`);
        }
      });
    } else if (isRecord(value)) {
      validateNode(value, `${path}.${key}`, errors);
    }
  }
  if (component === 'page' && !Object.hasOwn(node, 'children')) {
    errors.push(`${path}.children required`);
  }
}

/**
 * 校验 UI Schema。与后端 validateSchema 同源，额外要求 fallback.classicRoute 存在且为站内安全路径。
 * 校验失败时前端拒绝渲染，避免把恶意 Schema 交给 DOM。
 */
export function validateShellSchema(schema: unknown): ShellValidationResult {
  const errors: string[] = [];
  validateNode(schema, 'root', errors);

  const fallback = isRecord(schema) ? schema.fallback : undefined;
  const classicRoute = isRecord(fallback) ? textOf(fallback.classicRoute) : undefined;
  if (!classicRoute || !SAFE_ROUTE_PATTERN.test(classicRoute) || DANGEROUS_PATTERN.test(classicRoute)) {
    errors.push('root.fallback.classicRoute required or invalid');
  }

  return {
    valid: errors.length === 0,
    errors,
    componentWhitelist: COMPONENT_WHITELIST,
    actionWhitelist: ACTION_WHITELIST,
    fallbackRoute: classicRoute && SAFE_ROUTE_PATTERN.test(classicRoute) ? classicRoute : null
  };
}

/** 把单个已校验节点投影为纯数据 RenderNode，不承担树遍历与深度控制。 */
function toRenderNode(node: SchemaRecord, id: string, decisions: Record<string, PolicyDecision>): RenderNode {
  const action = textOf(node.action);
  const decision = action && decisions[action] ? decisions[action] : undefined;
  const riskLevel = isRecord(node.payload) ? Number(node.payload.riskLevel ?? 0) : 0;
  return {
    id,
    component: String(node.component),
    title: textOf(node.title),
    label: textOf(node.label),
    value: typeof node.value === 'number' || typeof node.value === 'string' ? node.value : undefined,
    text: textOf(node.text),
    placeholder: textOf(node.placeholder),
    name: textOf(node.name),
    columns: Array.isArray(node.columns) ? node.columns.map(String) : undefined,
    rows: Array.isArray(node.rows) ? node.rows.filter(isRecord) : undefined,
    options: Array.isArray(node.options)
      ? node.options
          .filter(isRecord)
          .map(o => ({ label: textOf(o.label), value: textOf(o.value) as string | number | undefined }))
      : undefined,
    action,
    confirmRequired: Boolean(decision?.requireConfirm) || riskLevel >= 3,
    riskLevel: decision?.riskLevel ?? riskLevel
  };
}

function appendRecords(target: SchemaRecord[], values: unknown[]): void {
  for (const value of values) {
    if (isRecord(value)) target.push(value);
  }
}

/** 收集 children 与 tabs.items[].children 两类子节点，展平遍历以控制嵌套深度。 */
function childNodesOf(node: SchemaRecord): SchemaRecord[] {
  const result: SchemaRecord[] = [];
  if (Array.isArray(node.children)) {
    appendRecords(result, node.children);
  }
  if (Array.isArray(node.items)) {
    const tabChildren = node.items
      .filter(isRecord)
      .map(item => item.children)
      .filter(Array.isArray);
    for (const children of tabChildren) {
      appendRecords(result, children);
    }
  }
  return result;
}

/**
 * 把已校验的 Schema 展平为纯数据渲染计划。
 * 展平而非递归渲染组件：模板只做文本插值，杜绝动态组件名与 v-html 注入面。
 */
export function buildRenderPlan(schema: unknown, decisions: Record<string, PolicyDecision> = {}): RenderPlan {
  const validation = validateShellSchema(schema);
  if (!validation.valid) {
    return { nodes: [], errors: validation.errors, fallbackRoute: validation.fallbackRoute };
  }
  const nodes: RenderNode[] = [];
  let seq = 0;

  const walk = (node: SchemaRecord, depth = 0): void => {
    if (depth > 16) return;
    seq += 1;
    nodes.push(toRenderNode(node, `ans-${seq}`, decisions));
    for (const child of childNodesOf(node)) {
      walk(child, depth + 1);
    }
  };

  walk(schema as SchemaRecord);
  return { nodes, errors: [], fallbackRoute: validation.fallbackRoute };
}

/** 同源双轨投影：AI 与传统工作台对同一 Schema 产出同一 Action 清单与字段口径。 */
export function projectDualTrack(schema: unknown): DualTrackProjection {
  const plan = buildRenderPlan(schema);
  if (plan.errors.length) return { actions: [], actionCount: 0, fields: [], signature: '' };
  const actions: string[] = [];
  const fields: string[] = [];
  const seenActions = new Set<string>();
  const seenFields = new Set<string>();
  for (const node of plan.nodes) {
    if (node.action && node.action !== 'none' && !seenActions.has(node.action)) {
      seenActions.add(node.action);
      actions.push(node.action);
    }
    for (const field of [node.name, ...(node.columns ?? [])]) {
      if (field && !seenFields.has(field)) {
        seenFields.add(field);
        fields.push(field);
      }
    }
  }
  return {
    actions,
    actionCount: actions.length,
    fields,
    signature: `${actions.join(',')}|${fields.join(',')}`
  };
}

/** AI 失败/关闭时生成人工接手上下文，保证业务上下文不丢失。 */
export function resolveHandoff(schema: unknown, reason: string, formValues: SchemaRecord = {}): HandoffContext {
  const validation = validateShellSchema(schema);
  const schemaId = isRecord(schema) && schema.uiSchemaId ? (textOf(schema.uiSchemaId) ?? null) : null;
  return {
    classicRoute: validation.fallbackRoute ?? '/workbench',
    schemaId,
    reason,
    formValues,
    at: new Date().toISOString()
  };
}

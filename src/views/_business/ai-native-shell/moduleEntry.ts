/**
 * 20261226-chenweihua：业务模块级 AI 原生语义入口契约（会话意图 → 已登记 Action → 白名单投影）。
 *
 * 约束：体验层零业务规则、零第二套口径；写操作一律经 Action Gateway 的确认与幂等闸门，
 * 前端只做「已登记意图匹配 + 只读结果摘要投影」，关闭 AI 入口时经典页 100% 可用。
 */
import { DANGEROUS_PATTERN } from './contract';

export interface ModuleIntentInput {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  /** 入参为 JSON 结构（如 conditions 数组），提交前解析为对象 */
  json?: boolean;
  numeric?: boolean;
  /** 布尔入参：表单回传 true/false 或中文 是/否，归一为真实 boolean 后发往网关 */
  boolean?: boolean;
  /** 枚举入参渲染为下拉，取值经白名单 select 节点进入表单 */
  options?: Array<{ label: string; value: string }>;
  /** 必填但允许空字符串（如 file.move.parentId 空串表示根目录） */
  allowEmpty?: boolean;
}

export interface ModuleIntent {
  id: string;
  label: string;
  utterance: string;
  keywords: string[];
  action: string;
  args?: Record<string, unknown>;
  description: string;
  riskLevel: 0 | 1 | 2 | 3 | 4;
  inputs?: ModuleIntentInput[];
  resultHint?: 'list' | 'detail' | 'queryResult' | 'auto';
  resultColumns?: string[];
  /** 复杂结构化输入不在抽屉内采集，引导回经典页面办理 */
  handoffOnly?: boolean;
  handoffReason?: string;
}

export interface ModuleAiNativeConfig {
  moduleId: string;
  uiSchemaId: string;
  featureId: string;
  title: string;
  classicRoute: string;
  classicComponent: string;
  /** 20261228-chenweihua：模块 AI 原生工作台路由（仅 workflow 配置；其他模块不设置则不显示入口按钮） */
  workspaceRoute?: string;
  routePrefixes: string[];
  intents: ModuleIntent[];
}

/** 意图到已登记意图的确定性映射：精确 > 包含关键词 > 关键词包含输入，命中不到返回 null。 */
export function resolveModuleIntent(input: string, intents: readonly ModuleIntent[]): ModuleIntent | null {
  const text = input.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!text) return null;
  let best: { intent: ModuleIntent; score: number; length: number } | null = null;
  for (const intent of intents) {
    const candidates = [intent.label, intent.utterance, ...intent.keywords];
    for (const candidate of candidates) {
      const value = candidate.toLowerCase();
      if (value) {
        let score = 0;
        if (value === text) score = 3;
        else if (text.includes(value)) score = 2;
        else if (value.includes(text)) score = 1;
        if (score > 0 && (!best || score > best.score || (score === best.score && value.length > best.length))) {
          best = { intent, score, length: value.length };
        }
      }
    }
  }
  return best ? best.intent : null;
}

/** 单元格安全化：命中危险模式（外链/脚本/事件属性）的文本一律脱敏，避免进入白名单 Schema 校验后被拒。 */
export function safeCell(value: unknown): string {
  let text: string;
  if (value === null || value === undefined) text = '';
  else if (typeof value === 'object') {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  } else {
    text = String(value);
  }
  text = text.replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/gi, '[链接]');
  if (DANGEROUS_PATTERN.test(text)) {
    text = text.replace(/javascript:/gi, '').replace(/\bon[a-z]+\s*=/gi, '');
  }
  if (DANGEROUS_PATTERN.test(text)) text = '[已过滤]';
  return text.length > 200 ? `${text.slice(0, 200)}…` : text;
}

interface RowsInfo {
  columns: string[];
  rows: Array<Record<string, string>>;
  count: number;
}

function deriveKeys(rows: unknown[]): string[] {
  for (const row of rows) {
    if (row && typeof row === 'object' && !Array.isArray(row)) {
      return Object.keys(row as Record<string, unknown>).slice(0, 8);
    }
  }
  return [];
}

/**
 * 20261228-ROOT-MERGE 修复：空对象 item（如 app.detail 查已删除记录返回 item:{} + dataReady:false + notice）
 * 不投影成一行空白，交给 buildResultSchema 展示后端 notice。
 */
function pickItemList(mapResult: Record<string, unknown>): unknown[] {
  const raw = mapResult.item;
  if (!raw || typeof raw !== 'object') return [];
  const item = raw as Record<string, unknown>;
  if (Object.keys(item).length === 0 && mapResult.dataReady === false) return [];
  return [item];
}

/**
 * 从 Action 返回体中取出列表行集合：兼容 items / types / menuList / bizContainerMenus / users /
 * todos / item / instance / data / digestText / sessions。
 */
function pickResultItems(mapResult: Record<string, unknown>): unknown[] {
  if (Array.isArray(mapResult.items)) return mapResult.items;
  // 20261228-FE-ADMIN-MODULES 修复：菜单类型返回 {types,count}、菜单节点返回 {menuList,bizContainerMenus}
  if (Array.isArray(mapResult.types)) return mapResult.types;
  if (Array.isArray(mapResult.menuList)) return mapResult.menuList;
  if (Array.isArray(mapResult.bizContainerMenus) && mapResult.bizContainerMenus.length) {
    return mapResult.bizContainerMenus;
  }
  // 20261228-FE-ADMIN-MODULES 修复：员工检索返回 {count,users}
  if (Array.isArray(mapResult.users)) return mapResult.users;
  // 20261228-chenweihua：流程待办列表返回 {count,todos}，无 items 时以 todos 作为行集合
  if (Array.isArray(mapResult.todos)) return mapResult.todos;
  const itemList = pickItemList(mapResult);
  if (itemList.length) return itemList;
  // 20261228-chenweihua：流程详情返回 {instance,steps,opinions}，以 instance 作为摘要行
  if (mapResult.instance && typeof mapResult.instance === 'object' && !Array.isArray(mapResult.instance)) {
    return [mapResult.instance];
  }
  if (mapResult.data && typeof mapResult.data === 'object') {
    return Array.isArray(mapResult.data) ? mapResult.data : [mapResult.data];
  }
  if (typeof mapResult.digestText === 'string' && mapResult.digestText.trim()) {
    // 20261228-chenweihua：摘要类结果优先投影 digestText，避免被同返回体的 sessions 抢占成会话列表
    return [
      {
        digestText: mapResult.digestText,
        generatedAt: mapResult.generatedAt,
        modelUsed: mapResult.modelUsed
      }
    ];
  }
  // 20261228-chenweihua：未读聚合返回 {sessions,totals}，无 items 时以 sessions 作为行集合
  if (Array.isArray(mapResult.sessions)) return mapResult.sessions;
  return [];
}

/** 把 Action 返回结构归一为「列 + 行」；嵌套 objective 对象展开为同层字段。 */
export function extractRows(result: unknown, hint?: ModuleIntent['resultHint'], columns?: string[]): RowsInfo {
  if (!result || typeof result !== 'object') return { columns: [], rows: [], count: 0 };
  const mapResult = result as Record<string, unknown>;

  if (hint === 'queryResult' && mapResult.item && typeof mapResult.item === 'object') {
    const item = mapResult.item as Record<string, unknown>;
    const rawCols = Array.isArray(item.resultColumns) ? item.resultColumns : [];
    const colNames = rawCols.map(c => safeCell((c as Record<string, unknown>)?.name ?? ''));
    const rawRows = Array.isArray(item.rows) ? item.rows : [];
    const rows = rawRows.map(r => {
      const arr = Array.isArray(r) ? r : [];
      const row: Record<string, string> = {};
      colNames.forEach((name, idx) => {
        row[name || `列${idx + 1}`] = safeCell(arr[idx]);
      });
      return row;
    });
    return {
      columns: colNames.length ? colNames : deriveKeys(rows),
      rows,
      count: typeof item.resultCount === 'number' ? item.resultCount : rows.length
    };
  }

  let items = pickResultItems(mapResult);
  // 20261228-FE-ADMIN-MODULES 修复：单对象只读结果（org.user.detail / platform.quota.get 等顶层平铺返回，
  // 无 items/item 包裹）在意图声明了 resultColumns 且返回对象直接含这些字段时，把整个返回体当作一行投影。
  if (items.length === 0 && columns && columns.length && columns.some(col => col in mapResult)) {
    items = [mapResult];
  }

  const flattened = items.map(item => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      if (record.objective && typeof record.objective === 'object' && !Array.isArray(record.objective)) {
        return { ...(record.objective as Record<string, unknown>) };
      }
    }
    return item;
  });

  const fallbackCols = deriveKeys(flattened);
  const chosenCols = columns && columns.length ? columns : fallbackCols;
  const rows = flattened.map(item => {
    const record =
      item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : { value: item };
    const row: Record<string, string> = {};
    for (const col of chosenCols) row[col] = safeCell(record[col]);
    return row;
  });
  const count = typeof mapResult.count === 'number' ? mapResult.count : rows.length;
  return { columns: chosenCols, rows, count };
}

export interface CoercedIntentArgs {
  args: Record<string, unknown>;
  error: string;
}

interface CoercedInput {
  error: string;
  applied: boolean;
  value?: unknown;
}

/** 单个入参归一：空值/布尔/枚举/JSON/整数各自校验，失败返回可读提示，不把脏参数发往网关。 */
function coerceInputValue(input: ModuleIntentInput, text: string): CoercedInput {
  if (!text) {
    if (!input.required) return { error: '', applied: false };
    if (input.allowEmpty) return { error: '', applied: true, value: '' };
    return { error: `请填写「${input.label}」`, applied: false };
  }
  if (input.boolean) {
    const normalized = text.toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === '是') {
      return { error: '', applied: true, value: true };
    }
    if (normalized === 'false' || normalized === '0' || normalized === '否') {
      return { error: '', applied: true, value: false };
    }
    return { error: `「${input.label}」必须为 true 或 false`, applied: false };
  }
  if (input.options && input.options.length) {
    if (!input.options.some(opt => opt.value === text)) {
      return { error: `「${input.label}」取值不在允许范围`, applied: false };
    }
    return { error: '', applied: true, value: text };
  }
  if (input.json) {
    try {
      return { error: '', applied: true, value: JSON.parse(text) };
    } catch {
      return { error: `「${input.label}」不是合法 JSON`, applied: false };
    }
  }
  if (input.numeric) {
    if (!/^-?\d+$/.test(text)) return { error: `「${input.label}」必须为整数`, applied: false };
    return { error: '', applied: true, value: Number(text) };
  }
  return { error: '', applied: true, value: text };
}

/**
 * 把白名单表单回传的字符串按意图入参定义归一为结构化 args：
 * integer 必须是 Number（网关 Schema 严格校验 integer 不接受字符串），
 * JSON 入参解析失败与必填缺失在前端拦截并提示，不把脏参数发往网关。
 */
export function coerceIntentArgs(intent: ModuleIntent, formValues: Record<string, unknown> = {}): CoercedIntentArgs {
  const args: Record<string, unknown> = { ...(intent.args ?? {}) };
  for (const input of intent.inputs ?? []) {
    const raw = formValues[input.name];
    const text = raw === undefined || raw === null ? '' : String(raw).trim();
    const coerced = coerceInputValue(input, text);
    if (coerced.error) return { args, error: coerced.error };
    if (coerced.applied) args[input.name] = coerced.value;
  }
  return { args, error: '' };
}

/** 构造意图执行前 Schema：说明 + 入参表单 + 执行按钮，全部组件都在白名单内。 */
export function buildIntentSchema(config: ModuleAiNativeConfig, intent: ModuleIntent): Record<string, unknown> {
  const formChildren: Record<string, unknown>[] = (intent.inputs ?? []).map(input => {
    if (input.boolean) {
      return {
        component: 'select',
        name: input.name,
        label: input.label,
        options: [
          { label: '是', value: 'true' },
          { label: '否', value: 'false' }
        ]
      };
    }
    return input.options && input.options.length
      ? {
          component: 'select',
          name: input.name,
          label: input.label,
          options: input.options.map(opt => ({ label: opt.label, value: opt.value }))
        }
      : {
          component: 'input',
          name: input.name,
          label: input.label,
          placeholder: input.placeholder || input.label
        };
  });
  formChildren.push({
    component: 'button',
    label: `执行：${intent.label}`,
    action: intent.action,
    payload: { riskLevel: intent.riskLevel, fallbackRoute: config.classicRoute }
  });
  return {
    uiSchemaId: config.uiSchemaId,
    component: 'page',
    title: `${config.title} · ${intent.label}`,
    fallback: { classicRoute: config.classicRoute, component: config.classicComponent },
    children: [
      {
        component: 'section',
        title: intent.label,
        children: [
          { component: 'stat', label: '动作', value: intent.action },
          { component: 'text', text: intent.description }
        ]
      },
      { component: 'form', title: '入参', children: formChildren }
    ]
  };
}

const RESULT_TEXT_KEYS = ['digestText', 'message', 'query', 'summary', 'answer', 'content', 'keyword'];

const RESULT_SCALAR_SKIP_KEYS = new Set([
  'success',
  'dataReady',
  'notice',
  'count',
  'sourceRefs',
  'items',
  'types',
  'menuList',
  'bizContainerMenus',
  'users',
  'item',
  'data',
  'sessions',
  'totals',
  'digestText',
  'message',
  'query',
  'summary',
  'answer',
  'content',
  'keyword',
  'generatedAt',
  'modelUsed',
  'modelLive',
  'degraded',
  'model'
]);

function pushSafeText(target: string[], value: unknown): void {
  if (typeof value !== 'string') return;
  const trimmed = value.trim();
  if (!trimmed) return;
  const text = safeCell(trimmed);
  if (text && !target.includes(text)) target.push(text);
}

/** 20261228-chenweihua：结果无列表行时提取可读文本/标量，避免抽屉投影空白。 */
function readableResultTexts(result: unknown): string[] {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return [];
  const map = result as Record<string, unknown>;
  const texts: string[] = [];
  for (const key of RESULT_TEXT_KEYS) pushSafeText(texts, map[key]);
  for (const [key, value] of Object.entries(map)) {
    const isScalar = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
    if (!RESULT_SCALAR_SKIP_KEYS.has(key) && isScalar) {
      if (typeof value !== 'string' || value.trim()) {
        pushSafeText(texts, `${key}：${String(value)}`);
      }
    }
  }
  return texts;
}

/** 构造执行结果 Schema：只读摘要（计数 + 表格），不承载业务规则与写操作。 */
export function buildResultSchema(
  config: ModuleAiNativeConfig,
  intent: ModuleIntent,
  result: unknown
): Record<string, unknown> {
  const info = extractRows(result, intent.resultHint, intent.resultColumns);
  const children: Record<string, unknown>[] = [
    {
      component: 'section',
      title: intent.label,
      children: [
        { component: 'stat', label: '返回条数', value: info.count },
        { component: 'text', text: intent.description }
      ]
    }
  ];
  if (info.columns.length && info.rows.length) {
    children.push({ component: 'table', columns: info.columns, rows: info.rows });
  } else {
    const resultMap =
      result && typeof result === 'object' && !Array.isArray(result) ? (result as Record<string, unknown>) : null;
    const fallbackTexts: string[] = [];
    if (resultMap && resultMap.dataReady === false && typeof resultMap.notice === 'string' && resultMap.notice.trim()) {
      pushSafeText(fallbackTexts, resultMap.notice);
    }
    for (const text of readableResultTexts(result)) {
      if (!fallbackTexts.includes(text)) fallbackTexts.push(text);
    }
    if (fallbackTexts.length) {
      for (const text of fallbackTexts) children.push({ component: 'text', text });
    } else {
      children.push({ component: 'text', text: '未查询到数据，可前往经典页面查看更多。' });
    }
  }
  children.push({ component: 'text', text: '以上为 AI 只读摘要；完整办理请回到经典页面。' });
  return {
    uiSchemaId: config.uiSchemaId,
    component: 'page',
    title: `${config.title} · ${intent.label}`,
    fallback: { classicRoute: config.classicRoute, component: config.classicComponent },
    children
  };
}

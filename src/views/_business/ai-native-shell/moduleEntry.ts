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
      if (!value) continue;
      let score = 0;
      if (value === text) score = 3;
      else if (text.includes(value)) score = 2;
      else if (value.includes(text)) score = 1;
      if (score > 0 && (!best || score > best.score || (score === best.score && value.length > best.length))) {
        best = { intent, score, length: value.length };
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

  let items: unknown[] = [];
  if (Array.isArray(mapResult.items)) {
    items = mapResult.items;
  } else if (mapResult.item && typeof mapResult.item === 'object') {
    items = [mapResult.item];
  } else if (mapResult.data && typeof mapResult.data === 'object') {
    items = Array.isArray(mapResult.data) ? mapResult.data : [mapResult.data];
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
    const record = item && typeof item === 'object' && !Array.isArray(item)
      ? (item as Record<string, unknown>)
      : { value: item };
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
    if (!text) {
      if (!input.required) continue;
      if (input.allowEmpty) {
        args[input.name] = '';
        continue;
      }
      return { args, error: `请填写「${input.label}」` };
    }
    if (input.options && input.options.length) {
      if (!input.options.some(opt => opt.value === text)) {
        return { args, error: `「${input.label}」取值不在允许范围` };
      }
      args[input.name] = text;
      continue;
    }
    if (input.json) {
      try {
        args[input.name] = JSON.parse(text);
      } catch {
        return { args, error: `「${input.label}」不是合法 JSON` };
      }
      continue;
    }
    if (input.numeric) {
      if (!/^-?\d+$/.test(text)) {
        return { args, error: `「${input.label}」必须为整数` };
      }
      args[input.name] = Number(text);
      continue;
    }
    args[input.name] = text;
  }
  return { args, error: '' };
}

/** 构造意图执行前 Schema：说明 + 入参表单 + 执行按钮，全部组件都在白名单内。 */
export function buildIntentSchema(config: ModuleAiNativeConfig, intent: ModuleIntent): Record<string, unknown> {
  const formChildren: Record<string, unknown>[] = (intent.inputs ?? []).map(input =>
    input.options && input.options.length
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
        }
  );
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
    children.push({ component: 'text', text: '未查询到数据，可前往经典页面查看更多。' });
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

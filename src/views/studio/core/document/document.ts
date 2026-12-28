/**
 * STUDIO-AI-03-WP1：UI Document v2 校验 / v1 升级 / v1 兼容保存 / compile↔decompile 往返。
 *
 * 单一真源：所有结构校验由 `spec/studio/ui-document-v2.schema.json` 驱动
 * （见 jsonSchema.ts 解释器 + uiDocumentSchema.ts 加载器）；本文件只负责：
 *   1. v1 `{nodes:[...]}` → v2 自动升级（补 version/dataSources/variables/events/theme 默认值，
 *      nodes 及既有字段深拷贝原样保留；已是 v2 的文档校验后幂等返回）；
 *   2. 非法文档返回结构化错误（code/path/message/severity），不抛异常（Schema 文件加载失败除外）；
 *   3. 保存兼容：decompile / toV1Compat 输出旧读取链路可消费的 v1 形态
 *      （nodes/comments/view/background/guides + 既有可选 PageContent 字段）；
 *      preserveV2Fields=true 时额外保留 dataSources/theme/meta 作为附加键，可无损 readDocument 还原；
 *   4. compile ↔ decompile 往返：对核心字段深度等价（归一化默认值、空 events/variables 不写）。
 *
 * 20261227-chenweihua
 */

import { createUiDocumentValidationError } from './errors';
import { validateJsonSchema } from './jsonSchema';
import { validateUiDocumentRules } from './rules';
import { createDefaultTheme, normalizeTheme } from './theme';
import type {
  UiDocumentDecompileOptions,
  UiDocumentIssue,
  UiDocumentReadResult,
  UiDocumentV1,
  UiDocumentV2,
  UiDocumentValidateOptions,
  UiDocumentValidationSummary
} from './types';
import { UI_DOCUMENT_VERSION } from './types';
import { loadUiDocumentSchema } from './uiDocumentSchema';

const DEFAULT_MAX_ISSUES = 200;
const DEFAULT_VIEW = { x: 0, y: 0, zoom: 1 };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 深拷贝 JSON 数据（保留未知字段与键序；不转换值类型，避免把函数等非法值静默吞掉） */
function deepClone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => deepClone(item)) as unknown as T;
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = deepClone(item);
    return out as T;
  }
  return value;
}

function makeIssue(
  code: string,
  path: string,
  message: string,
  severity: UiDocumentIssue['severity'] = 'error'
): UiDocumentIssue {
  return { code, path, message, severity };
}

function summarize(issues: UiDocumentIssue[]): UiDocumentValidationSummary {
  const errors = issues.filter(issue => issue.severity === 'error');
  const warnings = issues.filter(issue => issue.severity === 'warning');
  return { ok: errors.length === 0, errors, warnings, issues };
}

/** 结构校验（Schema）+ 语义规则（引用一致性/Catalog 对齐/主题引用）合并问题列表 */
function collectValidationIssues(doc: unknown, options?: UiDocumentValidateOptions): UiDocumentIssue[] {
  const schema = options?.schema ?? loadUiDocumentSchema({ schemaPath: options?.schemaPath });
  const maxIssues = Math.max(1, options?.maxIssues ?? DEFAULT_MAX_ISSUES);
  const schemaIssues = validateJsonSchema(doc, schema, { maxIssues });
  const issues: UiDocumentIssue[] = schemaIssues.map(item => ({
    code: 'SCHEMA_VIOLATION',
    path: item.path,
    message: item.message,
    severity: 'error',
    keyword: item.keyword
  }));
  const ruleIssues = validateUiDocumentRules(doc, options);
  issues.push(...ruleIssues);
  return issues.length > maxIssues ? issues.slice(0, maxIssues) : issues;
}

function failureResult(
  errors: UiDocumentIssue[],
  warnings: UiDocumentIssue[],
  upgradedFrom: UiDocumentReadResult['upgradedFrom']
): UiDocumentReadResult {
  return { ok: false, document: null, upgradedFrom, errors, warnings, issues: [...errors, ...warnings] };
}

function validateAndWrap(
  doc: unknown,
  upgradedFrom: 'v1' | 'v2',
  options?: UiDocumentValidateOptions
): UiDocumentReadResult {
  const summary = summarize(collectValidationIssues(doc, options));
  if (!summary.ok) return failureResult(summary.errors, summary.warnings, upgradedFrom);
  return {
    ok: true,
    document: doc as UiDocumentV2,
    upgradedFrom,
    errors: [],
    warnings: summary.warnings,
    issues: summary.issues
  };
}

/**
 * STUDIO-AI-03-R1：仅 v1 路径的历史形态归一化（v2 文档不经过本组函数，仍严格 Schema 校验）。
 * 全部在深拷贝后的副本上操作，不修改入参。
 * 20261227-chenweihua
 */
function fillMissingNodeGroupIds(value: unknown): void {
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (!isPlainRecord(item)) continue;
    // 节点 groupId 缺失（键不存在）→ 补 null；已有值（含显式 null/字符串）不动
    if (!Object.hasOwn(item, 'groupId')) item.groupId = null;
    if (Array.isArray(item.children)) fillMissingNodeGroupIds(item.children);
  }
}

function normalizeV1Nodes(raw: unknown): unknown {
  const cloned = deepClone(raw);
  fillMissingNodeGroupIds(cloned);
  return cloned;
}

/** 根 background：历史 CSS 颜色字符串 → { type:'solid', color }；null/缺失保持 null，其余原样交 Schema */
function normalizeV1Background(raw: unknown): unknown {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'string') return { type: 'solid', color: raw };
  return deepClone(raw);
}

/** 根 guides：空纯对象 {} → []；数组/非空对象/其它值原样保留交 Schema 校验 */
function normalizeV1Guides(raw: unknown): unknown {
  if (raw === undefined) return [];
  if (isPlainRecord(raw) && Object.keys(raw).length === 0) return [];
  return deepClone(raw);
}

/** 根 preview：纯对象缺 contentMode 补 "page"、layout "center" → "centered"；其它字段原样保留 */
function normalizeV1Preview(raw: unknown): unknown {
  const cloned = deepClone(raw);
  if (!isPlainRecord(cloned)) return cloned;
  if (!Object.hasOwn(cloned, 'contentMode')) cloned.contentMode = 'page';
  if (cloned.layout === 'center') cloned.layout = 'centered';
  return cloned;
}

/** v1 页面内容 → v2 文档形状（不修改入参；字段深拷贝原样保留，缺失默认值补齐，仅做 v1 历史形态归一化） */
function buildV2FromV1(raw: Record<string, unknown>): Record<string, unknown> {
  const doc: Record<string, unknown> = {
    version: UI_DOCUMENT_VERSION,
    meta: raw.meta === undefined ? { source: 'v1-upgrade' } : deepClone(raw.meta),
    // nodes 缺失/非数组时保留原值，由 Schema 在 $.nodes 报必填/类型错误（不静默补空数组）
    nodes: normalizeV1Nodes(raw.nodes),
    comments: raw.comments === undefined ? [] : deepClone(raw.comments),
    view: raw.view === undefined ? { ...DEFAULT_VIEW } : deepClone(raw.view),
    background: normalizeV1Background(raw.background),
    guides: normalizeV1Guides(raw.guides),
    dataSources: raw.dataSources === undefined ? [] : deepClone(raw.dataSources),
    variables: raw.variables === undefined ? [] : deepClone(raw.variables),
    events: raw.events === undefined ? [] : deepClone(raw.events),
    theme: deepClone(normalizeTheme(raw.theme))
  };
  if (raw.preview !== undefined) doc.preview = normalizeV1Preview(raw.preview);
  if (raw.workspaceBackground !== undefined) doc.workspaceBackground = deepClone(raw.workspaceBackground);
  // R1：v1 根 breakpoints 为空数组 [] 时归一化为省略（与 decompile 空数组不写约定一致，保证 v2→v1→v2 往返等价）
  if (raw.breakpoints !== undefined && !(Array.isArray(raw.breakpoints) && raw.breakpoints.length === 0)) {
    doc.breakpoints = deepClone(raw.breakpoints);
  }
  // 根 activeBreakpointId 为 null 时删除该键（不输出）；非 null 原样保留
  if (raw.activeBreakpointId !== undefined && raw.activeBreakpointId !== null) {
    doc.activeBreakpointId = deepClone(raw.activeBreakpointId);
  }
  return doc;
}

/**
 * 校验任意文档（v2 Schema + 语义规则），返回结构化摘要；用于写前校验与工具链。
 * 结构非法（非对象）时也会返回结构化错误，不抛异常。
 */
export function validateUiDocument(doc: unknown, options?: UiDocumentValidateOptions): UiDocumentValidationSummary {
  if (!isPlainRecord(doc)) {
    const issue = makeIssue(
      'INVALID_DOCUMENT',
      '$',
      `文档必须是 JSON 对象（实际 ${doc === null ? 'null' : Array.isArray(doc) ? 'array' : typeof doc}）`
    );
    return summarize([issue]);
  }
  return summarize(collectValidationIssues(doc, options));
}

/**
 * v1 自动升级读取（同时接受已合法 v2 文档并幂等返回）：
 * - 入参为对象；字符串入参见 `readDocument`；
 * - 无 `version`，或 `version === 1`（历史数字 v1 标记，20261227-chenweihua R1）→ 按 v1 升级：
 *   补 version='2.0'、dataSources=[]、variables=[]、events=[]、默认 theme、comments=[]、
 *   view={x:0,y:0,zoom:1}、background=null、guides=[]，nodes 与既有字段深拷贝原样保留，
 *   并按 R1 规则归一化 v1 历史形态（节点 groupId / background / guides / preview / activeBreakpointId）；
 * - `version === '2.0'` → 校验通过后返回深拷贝（幂等，不做任何归一化）；
 * - 其它 version（如 '3.0'、null）→ UNSUPPORTED_VERSION；
 * - 校验失败返回 `{ ok:false, document:null, errors, warnings, issues }`（code/path/message/severity）。
 */
export function upgradeDocumentV1(raw: unknown, options?: UiDocumentValidateOptions): UiDocumentReadResult {
  if (!isPlainRecord(raw)) {
    const error = makeIssue(
      'INVALID_DOCUMENT',
      '$',
      `文档必须是 JSON 对象（实际 ${raw === null ? 'null' : Array.isArray(raw) ? 'array' : typeof raw}）`
    );
    return failureResult([error], [], null);
  }
  if (raw.version !== undefined) {
    // STUDIO-AI-03-R1：version === 1（数字）视为旧 v1 标记，走 v1 升级；v2 文档不做归一化
    if (typeof raw.version === 'number' && raw.version === 1) {
      return validateAndWrap(buildV2FromV1(raw), 'v1', options);
    }
    if (raw.version !== UI_DOCUMENT_VERSION) {
      const error = makeIssue(
        'UNSUPPORTED_VERSION',
        '$.version',
        `不支持的文档版本: ${JSON.stringify(raw.version)}（仅支持 "${UI_DOCUMENT_VERSION}"，v1 文档应不带 version 字段）`
      );
      return failureResult([error], [], null);
    }
    return validateAndWrap(deepClone(raw), 'v2', options);
  }
  return validateAndWrap(buildV2FromV1(raw), 'v1', options);
}

/**
 * 读取原始页面内容：接受 JSON 字符串（studio_page.content）或已解析对象。
 * 字符串 JSON 损坏 → 结构化错误 INVALID_JSON（path=$）；其余委托 upgradeDocumentV1。
 */
export function readDocument(raw: unknown, options?: UiDocumentValidateOptions): UiDocumentReadResult {
  if (typeof raw !== 'string') return upgradeDocumentV1(raw, options);
  const text = raw.trim();
  if (!text) {
    const error = makeIssue('INVALID_JSON', '$', '页面内容为空字符串，无法解析为 JSON 文档');
    return failureResult([error], [], null);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const issue = makeIssue('INVALID_JSON', '$', `页面内容不是合法 JSON：${detail}`);
    return failureResult([issue], [], null);
  }
  return upgradeDocumentV1(parsed, options);
}

/** compile：把 v1 页面内容编译为 v2 文档（与 upgradeDocumentV1 同一实现，供 compile↔decompile 往返使用） */
export function compile(raw: unknown, options?: UiDocumentValidateOptions): UiDocumentReadResult {
  return upgradeDocumentV1(raw, options);
}

/**
 * decompile / toV1Compat：v2 文档 → 旧读取链路可消费的 v1 形态。
 * - 始终输出 nodes/comments/view/background/guides（缺失补默认值），保留既有可选 PageContent 字段；
 * - events/variables 非空时写入（与 buildPageContent「有才写」一致；空数组省略）；
 * - nodes 上的 events 随 nodes 原样保留（与 v1 一致；后端落库时会由 sanitizer 剥离并由 studio_event 表承载）；
 * - preserveV2Fields=true 时额外写入 dataSources/theme/meta（旧 documentMapper 忽略未知键，新链路可无损还原）；
 *   默认 false：dataSources/theme 按约定降级丢弃（不写入旧内容）。
 */
export function decompile(doc: UiDocumentV2, options?: UiDocumentDecompileOptions): UiDocumentV1 {
  const out: UiDocumentV1 = {
    nodes: deepClone(Array.isArray(doc.nodes) ? doc.nodes : []),
    comments: deepClone(Array.isArray(doc.comments) ? doc.comments : []),
    view: deepClone(doc.view ?? { ...DEFAULT_VIEW }),
    background: doc.background === undefined ? null : deepClone(doc.background),
    guides: deepClone(Array.isArray(doc.guides) ? doc.guides : [])
  };
  if (Array.isArray(doc.events) && doc.events.length > 0) out.events = deepClone(doc.events);
  if (Array.isArray(doc.variables) && doc.variables.length > 0) out.variables = deepClone(doc.variables);
  if (doc.preview !== undefined) out.preview = deepClone(doc.preview);
  if (doc.workspaceBackground !== undefined) out.workspaceBackground = doc.workspaceBackground;
  if (Array.isArray(doc.breakpoints) && doc.breakpoints.length > 0) out.breakpoints = deepClone(doc.breakpoints);
  if (doc.activeBreakpointId !== undefined) out.activeBreakpointId = doc.activeBreakpointId;
  if (options?.preserveV2Fields === true) {
    out.dataSources = deepClone(Array.isArray(doc.dataSources) ? doc.dataSources : []);
    out.theme = deepClone(doc.theme ?? createDefaultTheme());
    if (doc.meta !== undefined) out.meta = deepClone(doc.meta);
  }
  return out;
}

/** toV1Compat：decompile 的语义别名（保存兼容入口） */
export function toV1Compat(doc: UiDocumentV2, options?: UiDocumentDecompileOptions): UiDocumentV1 {
  return decompile(doc, options);
}

export interface UiDocumentWriteOptions extends UiDocumentDecompileOptions, UiDocumentValidateOptions {
  /** writeDocument 写前校验；默认 true。false 仅用于已确认合法的内部热路径 */
  validate?: boolean;
}

function assertValidForWrite(doc: unknown, options?: UiDocumentWriteOptions): void {
  if (options?.validate === false) return;
  const summary = validateUiDocument(doc, options);
  if (!summary.ok) throw createUiDocumentValidationError(summary.errors);
}

/**
 * 保存兼容写入：写前校验 v2 文档，成功则返回 v1 兼容 JSON 字符串（可被旧读取链路消费）。
 * 校验失败抛 UiDocumentValidationError（含 issues）。默认纯 v1 形态；preserveV2Fields=true 时保留 v2 附加域。
 */
export function writeDocument(doc: UiDocumentV2, options?: UiDocumentWriteOptions): string {
  assertValidForWrite(doc, options);
  return JSON.stringify(decompile(doc, { preserveV2Fields: options?.preserveV2Fields }));
}

/** 写入 v2 原生 JSON 字符串（写前校验同上；供新链路 / 后端 v2 存储使用） */
export function writeDocumentV2(doc: UiDocumentV2, options?: UiDocumentWriteOptions): string {
  assertValidForWrite(doc, options);
  return JSON.stringify(doc);
}

/** 与 writeDocumentV2 等价的别名（序列化命名） */
export function serializeDocumentV2(doc: UiDocumentV2, options?: UiDocumentWriteOptions): string {
  return writeDocumentV2(doc, options);
}

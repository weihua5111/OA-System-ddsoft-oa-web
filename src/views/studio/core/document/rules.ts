/**
 * STUDIO-AI-03-WP1：UI Document v2 语义与引用一致性规则（JSON Schema 表达不了的约束）。
 *
 * 规则清单（错误码 → 级别）：
 *   - DUPLICATE_NODE_ID / SELF_PARENT_ID / DANGLING_PARENT_ID / PARENT_CYCLE：硬错误；
 *   - DUPLICATE_DATASOURCE_ID / DUPLICATE_VARIABLE_ID / DUPLICATE_VARIABLE_NAME / DUPLICATE_EVENT_ID：硬错误；
 *   - VARIABLE_DEFAULT_TYPE_MISMATCH：硬错误（defaultValue 与 type 不匹配）；
 *   - DANGLING_NODE_REFERENCE（connector from/to.id 指向不存在节点）：默认 warning，strictReferences → error；
 *   - UNKNOWN_VARIABLE_REF（事件动作 variable.id 不在 variables 中）：默认 warning，strictReferences → error；
 *   - CATALOG_TYPE_NOT_LISTED：catalogPolicy=tolerant → warning（容忍 AI-02 新类型 / 快照滞后），strict → error；
 *   - CATALOG_PROP_UNKNOWN / CATALOG_PROP_TYPE_MISMATCH：始终 warning（propsSchema 由默认 props 推导可能不全）；
 *   - CATALOG_UNAVAILABLE：快照缺失/损坏，tolerant → warning，strict → error（并跳过类型检查）；
 *   - THEME_TOKEN_COLLECTION_NOT_FOUND / THEME_TEXT_STYLE_NOT_FOUND / TOKEN_BINDING_NOT_FOUND：
 *     仅当调用方显式提供 library 上下文时校验，缺失为 error。
 *
 * 20261227-chenweihua
 */

import { type UiCatalogIndex, loadStudioCatalogIndex } from './catalogIndex';
import { childPath } from './jsonSchema';
import type { UiDocumentIssue, UiDocumentIssueSeverity, UiDocumentValidateOptions } from './types';

const DEFAULT_MAX_ISSUES = 200;
const TOKEN_BINDING_KEYS = ['fillTokenId', 'strokeTokenId', 'textTokenId', 'radiusTokenId', 'spacingTokenId'] as const;

interface NodeEntry {
  node: Record<string, unknown>;
  path: string;
}

interface EventEntry {
  event: Record<string, unknown>;
  path: string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function collectNodeEntries(rawNodes: unknown, basePath: string, out: NodeEntry[]): void {
  if (!Array.isArray(rawNodes)) return;
  rawNodes.forEach((raw, index) => {
    if (!isPlainRecord(raw)) return;
    const nodePath = `${basePath}[${index}]`;
    out.push({ node: raw, path: nodePath });
    if (Array.isArray(raw.children)) {
      collectNodeEntries(raw.children, `${nodePath}.children`, out);
    }
  });
}

function collectEventEntries(rawEvents: unknown, basePath: string, out: EventEntry[]): void {
  if (!Array.isArray(rawEvents)) return;
  rawEvents.forEach((raw, index) => {
    if (isPlainRecord(raw)) out.push({ event: raw, path: `${basePath}[${index}]` });
  });
}

/** 递归遍历动作链（含 conditional.conditions[].actions），回调每个动作及其路径 */
function walkActions(
  actions: unknown,
  basePath: string,
  visit: (action: Record<string, unknown>, path: string) => void
): void {
  if (!Array.isArray(actions)) return;
  actions.forEach((raw, index) => {
    if (!isPlainRecord(raw)) return;
    const actionPath = `${basePath}[${index}]`;
    visit(raw, actionPath);
    if (!Array.isArray(raw.conditions)) return;
    raw.conditions.forEach((branch, branchIndex) => {
      if (!isPlainRecord(branch)) return;
      walkActions(branch.actions, `${actionPath}.conditions[${branchIndex}].actions`, visit);
    });
  });
}

function matchesCatalogPropType(value: unknown, expected: string): boolean {
  switch (expected) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'array':
      return Array.isArray(value);
    case 'object':
      return isPlainRecord(value);
    default:
      return true;
  }
}

/** 解析 Catalog 索引：优先使用注入的 catalogTypes，否则读快照；失败返回 error 文本 */
function resolveCatalogIndex(options: UiDocumentValidateOptions): {
  index: UiCatalogIndex | null;
  error: string | null;
} {
  if (options.catalogTypes) {
    return {
      index: {
        path: options.catalogPath ?? '(injected)',
        types: options.catalogTypes,
        propsByType: options.catalogProps ?? new Map()
      },
      error: null
    };
  }
  try {
    return { index: loadStudioCatalogIndex({ catalogPath: options.catalogPath }), error: null };
  } catch (error) {
    return { index: null, error: error instanceof Error ? error.message : String(error) };
  }
}

function validateNodeGraph(entries: NodeEntry[], push: (issue: UiDocumentIssue) => void): Set<string> {
  const nodeIds = new Set<string>();
  const byId = new Map<string, NodeEntry>();
  for (const entry of entries) {
    const id = entry.node.id;
    if (typeof id !== 'string' || !id.trim()) continue;
    if (nodeIds.has(id)) {
      push({
        code: 'DUPLICATE_NODE_ID',
        path: childPath(entry.path, 'id'),
        message: `节点 id 重复: ${id}`,
        severity: 'error'
      });
      continue;
    }
    nodeIds.add(id);
    byId.set(id, entry);
  }
  for (const entry of entries) {
    const id = entry.node.id;
    const parentId = entry.node.parentId;
    if (typeof parentId !== 'string' || !parentId.trim()) continue;
    const parentPath = childPath(entry.path, 'parentId');
    if (parentId === id) {
      push({ code: 'SELF_PARENT_ID', path: parentPath, message: `节点不能以自身为父: ${parentId}`, severity: 'error' });
      continue;
    }
    if (!nodeIds.has(parentId)) {
      push({
        code: 'DANGLING_PARENT_ID',
        path: parentPath,
        message: `parentId 指向不存在的节点: ${parentId}`,
        severity: 'error'
      });
      continue;
    }
    const seen = new Set<string>();
    let cursor: string | null = parentId;
    while (typeof cursor === 'string' && cursor) {
      if (seen.has(cursor)) {
        push({
          code: 'PARENT_CYCLE',
          path: parentPath,
          message: `节点层级存在环（自 ${id} 经 parentId=${parentId} 回到已访问节点 ${cursor}）`,
          severity: 'error'
        });
        break;
      }
      seen.add(cursor);
      const parentEntry = byId.get(cursor);
      if (!parentEntry) break;
      const nextParent = parentEntry.node.parentId;
      cursor = typeof nextParent === 'string' && nextParent ? nextParent : null;
    }
  }
  for (const entry of entries) {
    for (const key of ['from', 'to'] as const) {
      const endpoint = entry.node[key];
      if (!isPlainRecord(endpoint)) continue;
      const refId = endpoint.id;
      if (typeof refId !== 'string' || !refId.trim() || nodeIds.has(refId)) continue;
      push({
        code: 'DANGLING_NODE_REFERENCE',
        path: childPath(childPath(entry.path, key), 'id'),
        message: `连线端点 ${key}.id 指向不存在的节点: ${refId}`,
        severity: 'warning'
      });
    }
  }
  return nodeIds;
}

function validateDataSources(doc: Record<string, unknown>, push: (issue: UiDocumentIssue) => void): void {
  if (!Array.isArray(doc.dataSources)) return;
  const seen = new Set<string>();
  doc.dataSources.forEach((item, index) => {
    if (!isPlainRecord(item) || typeof item.id !== 'string' || !item.id.trim()) return;
    if (seen.has(item.id)) {
      push({
        code: 'DUPLICATE_DATASOURCE_ID',
        path: `$.dataSources[${index}].id`,
        message: `数据源 id 重复: ${item.id}`,
        severity: 'error'
      });
    } else {
      seen.add(item.id);
    }
  });
}

function validateVariables(doc: Record<string, unknown>, push: (issue: UiDocumentIssue) => void): Set<string> {
  const ids = new Set<string>();
  const names = new Set<string>();
  if (!Array.isArray(doc.variables)) return ids;
  doc.variables.forEach((item, index) => {
    if (!isPlainRecord(item)) return;
    if (typeof item.id === 'string' && item.id.trim()) {
      if (ids.has(item.id)) {
        push({
          code: 'DUPLICATE_VARIABLE_ID',
          path: `$.variables[${index}].id`,
          message: `变量 id 重复: ${item.id}`,
          severity: 'error'
        });
      } else {
        ids.add(item.id);
      }
    }
    const { scope, name, type, defaultValue } = item;
    if (typeof scope === 'string' && typeof name === 'string' && name.trim()) {
      const nameKey = `${scope}\u0000${name}`;
      if (names.has(nameKey)) {
        push({
          code: 'DUPLICATE_VARIABLE_NAME',
          path: `$.variables[${index}].name`,
          message: `同一作用域(${scope})下变量名重复: ${name}`,
          severity: 'error'
        });
      } else {
        names.add(nameKey);
      }
    }
    const mismatch =
      (type === 'number' && !(typeof defaultValue === 'number' && Number.isFinite(defaultValue))) ||
      (type === 'boolean' && typeof defaultValue !== 'boolean') ||
      ((type === 'text' || type === 'color') && typeof defaultValue !== 'string');
    if (mismatch) {
      push({
        code: 'VARIABLE_DEFAULT_TYPE_MISMATCH',
        path: `$.variables[${index}].defaultValue`,
        message: `变量 ${String(name)} 的 defaultValue 与 type=${String(type)} 不匹配（实际 ${typeof defaultValue}）`,
        severity: 'error'
      });
    }
  });
  return ids;
}

function validateEvents(
  doc: Record<string, unknown>,
  nodeEntries: NodeEntry[],
  variableIds: Set<string>,
  strictReferences: boolean,
  push: (issue: UiDocumentIssue) => void
): void {
  const events: EventEntry[] = [];
  collectEventEntries(doc.events, '$.events', events);
  const topIds = new Set<string>();
  events.forEach((entry, index) => {
    const id = entry.event.id;
    if (typeof id !== 'string' || !id.trim()) return;
    if (topIds.has(id)) {
      push({
        code: 'DUPLICATE_EVENT_ID',
        path: `$.events[${index}].id`,
        message: `页面事件 id 重复: ${id}`,
        severity: 'error'
      });
    } else {
      topIds.add(id);
    }
  });
  for (const nodeEntry of nodeEntries) {
    collectEventEntries(nodeEntry.node.events, `${nodeEntry.path}.events`, events);
  }
  const severity: UiDocumentIssueSeverity = strictReferences ? 'error' : 'warning';
  for (const entry of events) {
    walkActions(entry.event.actions, `${entry.path}.actions`, (action, actionPath) => {
      const variable = action.variable;
      if (!isPlainRecord(variable)) return;
      const variableId = variable.id;
      if (typeof variableId !== 'string' || !variableId.trim() || variableIds.has(variableId)) return;
      push({
        code: 'UNKNOWN_VARIABLE_REF',
        path: `${actionPath}.variable.id`,
        message: `事件动作引用了不存在的变量 id: ${variableId}`,
        severity
      });
    });
  }
}

function validateThemeAndTokenRefs(
  doc: Record<string, unknown>,
  nodeEntries: NodeEntry[],
  options: UiDocumentValidateOptions,
  push: (issue: UiDocumentIssue) => void
): void {
  const library = options.library;
  if (!library) return;
  const collections = Array.isArray(library.tokenCollections) ? library.tokenCollections : [];
  const collectionIds = new Set<string>();
  const tokenIds = new Set<string>();
  for (const collection of collections) {
    if (!collection || typeof collection !== 'object') continue;
    if (typeof collection.id === 'string') collectionIds.add(collection.id);
    if (Array.isArray(collection.tokens)) {
      for (const token of collection.tokens) {
        if (token && typeof token === 'object' && typeof token.id === 'string') tokenIds.add(token.id);
      }
    }
  }
  const textStyleIds = new Set<string>();
  if (Array.isArray(library.textStyles)) {
    for (const style of library.textStyles) {
      if (style && typeof style === 'object' && typeof style.id === 'string') textStyleIds.add(style.id);
    }
  }
  const theme = doc.theme;
  if (isPlainRecord(theme)) {
    if (Array.isArray(theme.tokenCollectionIds)) {
      theme.tokenCollectionIds.forEach((id, index) => {
        if (typeof id === 'string' && !collectionIds.has(id)) {
          push({
            code: 'THEME_TOKEN_COLLECTION_NOT_FOUND',
            path: `$.theme.tokenCollectionIds[${index}]`,
            message: `theme 引用的 TokenCollection 不存在: ${id}`,
            severity: 'error'
          });
        }
      });
    }
    if (Array.isArray(theme.textStyleIds)) {
      theme.textStyleIds.forEach((id, index) => {
        if (typeof id === 'string' && !textStyleIds.has(id)) {
          push({
            code: 'THEME_TEXT_STYLE_NOT_FOUND',
            path: `$.theme.textStyleIds[${index}]`,
            message: `theme 引用的文本样式不存在: ${id}`,
            severity: 'error'
          });
        }
      });
    }
  }
  for (const entry of nodeEntries) {
    const tokenBindings = entry.node.tokenBindings;
    if (!isPlainRecord(tokenBindings)) continue;
    for (const key of TOKEN_BINDING_KEYS) {
      const tokenId = tokenBindings[key];
      if (typeof tokenId !== 'string' || !tokenId.trim() || tokenIds.has(tokenId)) continue;
      push({
        code: 'TOKEN_BINDING_NOT_FOUND',
        path: `${entry.path}.tokenBindings.${key}`,
        message: `节点 tokenBindings.${key} 引用的 token 不存在: ${tokenId}`,
        severity: 'error'
      });
    }
  }
}

function validateCatalogAlignment(
  nodeEntries: NodeEntry[],
  options: UiDocumentValidateOptions,
  push: (issue: UiDocumentIssue) => void
): void {
  const policy = options.catalogPolicy ?? 'tolerant';
  if (policy === 'off') return;
  const { index, error } = resolveCatalogIndex(options);
  if (!index) {
    push({
      code: 'CATALOG_UNAVAILABLE',
      path: '$',
      message: `Studio Catalog 快照不可用，已跳过类型对齐检查: ${error ?? '未知原因'}`,
      severity: policy === 'strict' ? 'error' : 'warning'
    });
    return;
  }
  const typeSeverity: UiDocumentIssueSeverity = policy === 'strict' ? 'error' : 'warning';
  for (const entry of nodeEntries) {
    const type = entry.node.type;
    if (typeof type === 'string' && type && !index.types.has(type)) {
      push({
        code: 'CATALOG_TYPE_NOT_LISTED',
        path: childPath(entry.path, 'type'),
        message: `节点类型 ${type} 不在 Catalog 快照中（共 ${index.types.size} 种；快照可能滞后于 AI-02 新增类型）`,
        severity: typeSeverity
      });
    }
    if (typeof type !== 'string' || !type) continue;
    const propSchema = index.propsByType.get(type);
    if (!propSchema || !isPlainRecord(entry.node.props)) continue;
    for (const [key, value] of Object.entries(entry.node.props)) {
      const valuePath = childPath(childPath(entry.path, 'props'), key);
      const expected = propSchema.get(key);
      if (expected === undefined) {
        push({
          code: 'CATALOG_PROP_UNKNOWN',
          path: valuePath,
          message: `节点 ${type} 的 props.${key} 未登记在 Catalog propsSchema 中（软提示，不阻断）`,
          severity: 'warning'
        });
      } else if (!matchesCatalogPropType(value, expected)) {
        push({
          code: 'CATALOG_PROP_TYPE_MISMATCH',
          path: valuePath,
          message: `节点 ${type} 的 props.${key} 期望 Catalog 类型 ${expected}（实际 ${value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value}）`,
          severity: 'warning'
        });
      }
    }
  }
}

/**
 * 对文档执行引用一致性 / Catalog 对齐 / 主题引用规则校验。
 * 入参允许任意值：先按结构安全跳过非法节点，Schema 错误由调用方先行汇总。
 */
export function validateUiDocumentRules(doc: unknown, options?: UiDocumentValidateOptions): UiDocumentIssue[] {
  const opts = options ?? {};
  const maxIssues = Math.max(1, opts.maxIssues ?? DEFAULT_MAX_ISSUES);
  const issues: UiDocumentIssue[] = [];
  const push = (issue: UiDocumentIssue): void => {
    if (issues.length >= maxIssues) return;
    issues.push(issue);
  };
  if (!isPlainRecord(doc)) return issues;

  const nodeEntries: NodeEntry[] = [];
  collectNodeEntries(doc.nodes, '$.nodes', nodeEntries);

  validateNodeGraph(nodeEntries, push);
  // 连线端点悬空级别由 strictReferences 控制：把 warning 升级为 error
  if (opts.strictReferences === true) {
    for (const issue of issues) {
      if (issue.code === 'DANGLING_NODE_REFERENCE') issue.severity = 'error';
    }
  }
  validateDataSources(doc, push);
  const variableIds = validateVariables(doc, push);
  validateEvents(doc, nodeEntries, variableIds, opts.strictReferences === true, push);
  validateThemeAndTokenRefs(doc, nodeEntries, opts, push);
  validateCatalogAlignment(nodeEntries, opts, push);
  return issues;
}

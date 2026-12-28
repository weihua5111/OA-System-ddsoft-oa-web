/**
 * STUDIO-AI-06-WP1：UI 文档 token 引用率评测（离线、确定性，不调用模型）。
 *
 * 统计范围 = 可被既有 TokenBinding 绑定的 5 类声明：fill / stroke / text（style 颜色）+ radius / spacing。
 * 判定规则：
 *   - 节点存在 tokenBindings.<对应TokenId>（或 props.tokenBindings 容错形态）且非空 → 该声明计为 token 引用
 *     （渲染时 resolveTokenPaint 以 token 解析值覆盖 style 字面量，字面量回退不重复计数）；
 *   - 无 token 绑定但有字面量（fill/stroke/text 颜色、props.radius 或 node.radius>0、props.spacing/padding）→ 字面声明；
 *   - 例外标记（用户明确要求写死颜色/数值）：
 *       1) 节点 props.tokenException === true（可用 props.tokenExceptionProperties?: string[] 限定属性，
 *          理由写 props.tokenExceptionReason）；
 *       2) 文档 meta.tokenException === true（整份文档例外）；
 *       3) 文档 meta.tokenExceptions: Array<节点 id | { nodeId, property?, properties?, reason? }>
 *          或 Record<节点 id, true | property | property[]>；
 *     例外声明单独计数并从分母剔除（evaluatedDeclarations = total - exceptions），避免合法例外拉低引用率；
 *   - 无任何声明的文档按 rate=1（无违规）计；rate = tokenReferenced / evaluatedDeclarations；
 *   - 目标：TOKEN_REFERENCE_RATE_TARGET（0.9）。
 *
 * 20261227-chenweihua
 */

export const TOKEN_REFERENCE_RATE_TARGET = 0.9;

export type TokenDeclarationProperty = 'fill' | 'stroke' | 'text' | 'radius' | 'spacing';

const DECLARATION_PROPERTIES: readonly TokenDeclarationProperty[] = ['fill', 'stroke', 'text', 'radius', 'spacing'];

export interface TokenReferenceDeclaration {
  nodeId: string;
  nodeType: string;
  path: string;
  property: TokenDeclarationProperty;
  tokenId: string | null;
  literal: string | number | null;
  exception: boolean;
  reason?: string;
}

export interface TokenReferenceIssue {
  nodeId: string;
  nodeType: string;
  path: string;
  property: TokenDeclarationProperty;
  literal: string | number | null;
  message: string;
}

export interface TokenReferenceDocument {
  id?: string;
  name?: string;
  meta?: Record<string, unknown>;
  nodes?: unknown[];
}

export interface TokenReferenceDocResult {
  id: string;
  name: string;
  totalDeclarations: number;
  tokenReferenced: number;
  literalDeclarations: number;
  exceptions: number;
  evaluatedDeclarations: number;
  rate: number;
  meetsTarget: boolean;
  issues: TokenReferenceIssue[];
  declarations: TokenReferenceDeclaration[];
}

export interface TokenReferenceRateResult {
  target: number;
  meetsTarget: boolean;
  totalDeclarations: number;
  tokenReferenced: number;
  literalDeclarations: number;
  exceptions: number;
  evaluatedDeclarations: number;
  rate: number;
  docs: TokenReferenceDocResult[];
}

interface NodeEntry {
  node: Record<string, unknown>;
  path: string;
  nodeId: string;
  nodeType: string;
}

interface NodeException {
  all: boolean;
  properties: Set<TokenDeclarationProperty>;
  reason?: string;
}

interface DocExceptionConfig {
  wholeDoc: boolean;
  byNode: Map<string, NodeException>;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isDeclarationProperty(value: unknown): value is TokenDeclarationProperty {
  return typeof value === 'string' && (DECLARATION_PROPERTIES as readonly string[]).includes(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function collectNodeEntries(nodes: unknown, basePath = '$.nodes'): NodeEntry[] {
  if (!Array.isArray(nodes)) return [];
  const out: NodeEntry[] = [];
  nodes.forEach((raw, index) => {
    if (!isPlainRecord(raw)) return;
    const path = `${basePath}[${index}]`;
    const nodeId = typeof raw.id === 'string' && raw.id ? raw.id : `#${index}`;
    const nodeType = typeof raw.type === 'string' && raw.type ? raw.type : 'unknown';
    out.push({ node: raw, path, nodeId, nodeType });
    if (Array.isArray(raw.children)) {
      out.push(...collectNodeEntries(raw.children, `${path}.children`));
    }
  });
  return out;
}

function setNodeException(
  map: Map<string, NodeException>,
  nodeId: string,
  properties: TokenDeclarationProperty[] | null,
  reason?: string
): void {
  if (!nodeId) return;
  const existing = map.get(nodeId);
  if (!existing) {
    map.set(nodeId, {
      all: properties === null,
      properties: new Set(properties ?? []),
      ...(reason ? { reason } : {})
    });
    return;
  }
  if (properties === null) existing.all = true;
  else properties.forEach(prop => existing.properties.add(prop));
  if (reason && !existing.reason) existing.reason = reason;
}

function parseExceptionProperties(value: unknown): TokenDeclarationProperty[] | null {
  if (Array.isArray(value)) {
    const list = value.filter(isDeclarationProperty);
    return list.length > 0 ? list : null;
  }
  if (isDeclarationProperty(value)) return [value];
  return null;
}

function parseDocExceptions(meta: Record<string, unknown> | undefined): DocExceptionConfig {
  const byNode = new Map<string, NodeException>();
  if (!isPlainRecord(meta)) return { wholeDoc: false, byNode };
  const wholeDoc = meta.tokenException === true;
  const raw = meta.tokenExceptions;
  if (typeof raw === 'string') {
    setNodeException(byNode, raw.trim(), null);
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') {
        setNodeException(byNode, item.trim(), null);
        continue;
      }
      if (!isPlainRecord(item)) continue;
      const nodeId = nonEmptyString(item.nodeId) ?? nonEmptyString(item.id);
      if (!nodeId) continue;
      const properties = parseExceptionProperties(item.properties ?? item.property);
      const reason = nonEmptyString(item.reason) ?? undefined;
      setNodeException(byNode, nodeId, properties, reason);
    }
  } else if (isPlainRecord(raw)) {
    for (const nodeId of Object.keys(raw)) {
      const value = raw[nodeId];
      if (value === true) setNodeException(byNode, nodeId, null);
      else if (value === false || value == null) continue;
      else {
        const properties = parseExceptionProperties(value);
        setNodeException(byNode, nodeId, properties);
      }
    }
  }
  return { wholeDoc, byNode };
}

function exceptionReason(
  config: DocExceptionConfig,
  node: Record<string, unknown>,
  nodeId: string,
  property: TokenDeclarationProperty
): { exception: boolean; reason?: string } {
  const props = isPlainRecord(node.props) ? node.props : {};
  if (props.tokenException === true) {
    const limited = parseExceptionProperties(props.tokenExceptionProperties);
    if (!limited || limited.includes(property)) {
      const reason = nonEmptyString(props.tokenExceptionReason) ?? undefined;
      return { exception: true, ...(reason ? { reason } : {}) };
    }
  }
  if (config.wholeDoc) {
    return { exception: true, reason: nonEmptyString(config.byNode.get(nodeId)?.reason) ?? 'meta.tokenException' };
  }
  const rule = config.byNode.get(nodeId);
  if (rule && (rule.all || rule.properties.has(property))) {
    return { exception: true, ...(rule.reason ? { reason: rule.reason } : {}) };
  }
  return { exception: false };
}

interface RawDeclaration {
  property: TokenDeclarationProperty;
  tokenId: string | null;
  literal: string | number | null;
}

/**
 * 提取单个节点的 5 类可绑定声明。
 * - fill/stroke/text 的颜色字面量来自结构化 Paint（style.fill solid / style.stroke.color / style.color）；
 * - radius：props.radius 或 node.radius>0；binding 存在时即使无字面量也计一条声明；
 * - spacing：props.spacing / props.padding，或 binding.spacingTokenId。
 */
function extractDeclarations(node: Record<string, unknown>): RawDeclaration[] {
  const style = isPlainRecord(node.style) ? node.style : {};
  const props = isPlainRecord(node.props) ? node.props : {};
  const bindingSource = isPlainRecord(node.tokenBindings)
    ? node.tokenBindings
    : isPlainRecord(props.tokenBindings)
      ? props.tokenBindings
      : {};
  const out: RawDeclaration[] = [];

  const fill = isPlainRecord(style.fill) ? style.fill : null;
  const fillColor = fill && fill.type === 'solid' && typeof fill.color === 'string' ? fill.color : null;
  const fillTokenId = nonEmptyString(bindingSource.fillTokenId);
  if (fillTokenId || fillColor !== null) {
    out.push({ property: 'fill', tokenId: fillTokenId, literal: fillColor });
  }

  const stroke = isPlainRecord(style.stroke) ? style.stroke : null;
  const strokeColor = stroke && typeof stroke.color === 'string' ? stroke.color : null;
  const strokeTokenId = nonEmptyString(bindingSource.strokeTokenId);
  if (strokeTokenId || strokeColor !== null) {
    out.push({ property: 'stroke', tokenId: strokeTokenId, literal: strokeColor });
  }

  const textPaint = isPlainRecord(style.textPaint) ? style.textPaint : null;
  const textColor =
    typeof style.color === 'string'
      ? style.color
      : textPaint && textPaint.type === 'solid' && typeof textPaint.color === 'string'
        ? textPaint.color
        : null;
  const textTokenId = nonEmptyString(bindingSource.textTokenId);
  if (textTokenId || textColor !== null) {
    out.push({ property: 'text', tokenId: textTokenId, literal: textColor });
  }

  const radiusTokenId = nonEmptyString(bindingSource.radiusTokenId);
  const propsRadius = finiteNumber(props.radius);
  const nodeRadius = finiteNumber(node.radius);
  const radiusLiteral = propsRadius !== null ? propsRadius : nodeRadius !== null && nodeRadius > 0 ? nodeRadius : null;
  if (radiusTokenId || radiusLiteral !== null) {
    out.push({ property: 'radius', tokenId: radiusTokenId, literal: radiusLiteral });
  }

  const spacingTokenId = nonEmptyString(bindingSource.spacingTokenId);
  const spacingLiteral = finiteNumber(props.spacing) ?? finiteNumber(props.padding);
  if (spacingTokenId || spacingLiteral !== null) {
    out.push({ property: 'spacing', tokenId: spacingTokenId, literal: spacingLiteral });
  }
  return out;
}

function evaluateDoc(doc: TokenReferenceDocument, index: number): TokenReferenceDocResult {
  const id = nonEmptyString(doc.id) ?? `doc-${index + 1}`;
  const name = nonEmptyString(doc.name) ?? id;
  const exceptionsConfig = parseDocExceptions(isPlainRecord(doc.meta) ? doc.meta : undefined);
  const entries = collectNodeEntries(doc.nodes);
  const declarations: TokenReferenceDeclaration[] = [];
  const issues: TokenReferenceIssue[] = [];
  let tokenReferenced = 0;
  let literalDeclarations = 0;
  let exceptions = 0;

  for (const entry of entries) {
    const rawDeclarations = extractDeclarations(entry.node);
    for (const decl of rawDeclarations) {
      const base = {
        nodeId: entry.nodeId,
        nodeType: entry.nodeType,
        path: entry.path,
        property: decl.property,
        tokenId: decl.tokenId,
        literal: decl.literal
      };
      if (decl.tokenId) {
        tokenReferenced += 1;
        declarations.push({ ...base, exception: false });
        continue;
      }
      const marked = exceptionReason(exceptionsConfig, entry.node, entry.nodeId, decl.property);
      if (marked.exception) {
        exceptions += 1;
        declarations.push({ ...base, exception: true, ...(marked.reason ? { reason: marked.reason } : {}) });
        continue;
      }
      literalDeclarations += 1;
      declarations.push({ ...base, exception: false });
      issues.push({
        nodeId: entry.nodeId,
        nodeType: entry.nodeType,
        path: entry.path,
        property: decl.property,
        literal: decl.literal,
        message: `节点 ${entry.nodeId} 的 ${decl.property} 使用字面量 ${String(decl.literal)} 而未引用设计 token`
      });
    }
  }

  const totalDeclarations = tokenReferenced + literalDeclarations + exceptions;
  const evaluatedDeclarations = tokenReferenced + literalDeclarations;
  const rate = evaluatedDeclarations > 0 ? tokenReferenced / evaluatedDeclarations : 1;
  return {
    id,
    name,
    totalDeclarations,
    tokenReferenced,
    literalDeclarations,
    exceptions,
    evaluatedDeclarations,
    rate,
    meetsTarget: rate >= TOKEN_REFERENCE_RATE_TARGET,
    issues,
    declarations
  };
}

/** 评测一组 UI 文档（扁平 parentId 或嵌套 children 均可）的 token 引用率。 */
export function evaluateTokenReferenceRate(docs: readonly TokenReferenceDocument[]): TokenReferenceRateResult {
  const results = docs.map((doc, index) => evaluateDoc(doc ?? {}, index));
  const sum = (selector: (doc: TokenReferenceDocResult) => number): number =>
    results.reduce((total, item) => total + selector(item), 0);
  const totalDeclarations = sum(doc => doc.totalDeclarations);
  const tokenReferenced = sum(doc => doc.tokenReferenced);
  const literalDeclarations = sum(doc => doc.literalDeclarations);
  const exceptions = sum(doc => doc.exceptions);
  const evaluatedDeclarations = sum(doc => doc.evaluatedDeclarations);
  const rate = evaluatedDeclarations > 0 ? tokenReferenced / evaluatedDeclarations : 1;
  return {
    target: TOKEN_REFERENCE_RATE_TARGET,
    meetsTarget: rate >= TOKEN_REFERENCE_RATE_TARGET,
    totalDeclarations,
    tokenReferenced,
    literalDeclarations,
    exceptions,
    evaluatedDeclarations,
    rate,
    docs: results
  };
}

/**
 * AI 结构化结果校验。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 *
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：节点类型白名单从「19 种旧 AiNodeType 硬编码」
 * 改为动态接受「已注册的 ComponentType（能力注册表全集）」+ 旧版大写 AiNodeType 兼容名；
 * 未知类型仍拒绝，id/几何/parent/环/文案数量等既有校验规则不变。
 * 注：mapNodes 的 AiNodeType → ComponentType 映射仍为旧 19 类兼容路径（待后续前端任务消费 Catalog）。
 */

import { capabilityTable } from '../capabilities';
import {
  AI_NODE_WHITELIST,
  type AiCopyCandidate,
  type AiGeneratedNode,
  type AiGenerationResult,
  type AiNodeType,
  type AiTaskType,
  type AiUiGenerationMode,
  MAX_AI_COPY,
  MAX_AI_NODES
} from './types';

/** 已注册组件类型（能力注册表键全集，记录全部 ComponentType）；按大写索引支持大小写不敏感匹配 */
const REGISTERED_TYPE_BY_UPPER = new Map<string, string>(
  [...capabilityTable().keys()].map(type => [type.toUpperCase(), type])
);

/**
 * 解析节点类型：
 *   1. 旧版大写协议名（AI_NODE_WHITELIST，如 FRAME/TEXT）原样返回，保持旧 mapNodes 兼容；
 *   2. 已注册 ComponentType（如 pageHeader/chart/pagination）返回规范名；
 *   3. 其余返回空串（调用方抛「非法节点类型」）。
 */
function resolveNodeType(rawType: unknown): string {
  const raw = String(rawType ?? '').trim();
  if (!raw) return '';
  const upper = raw.toUpperCase();
  if (AI_NODE_WHITELIST.has(upper)) return upper;
  return REGISTERED_TYPE_BY_UPPER.get(upper) ?? '';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseNode(raw: unknown): AiGeneratedNode {
  const item = asRecord(raw);
  const type = resolveNodeType(item.type);
  if (!type) {
    const shown = String(item.type ?? '')
      .trim()
      .toUpperCase();
    throw new Error(`非法节点类型: ${shown || '(empty)'}`);
  }
  const id = String(item.id ?? '').trim();
  const name = String(item.name ?? '').trim();
  if (!id || !name) throw new Error('节点缺少 id/name');
  const left = Number(item.left);
  const top = Number(item.top);
  const width = Number(item.width);
  const height = Number(item.height);
  const rotate = item.rotate == null ? 0 : Number(item.rotate);
  if (![left, top, width, height, rotate].every(isFiniteNumber)) {
    throw new Error(`节点几何无效: ${id}`);
  }
  if (width <= 0 || height <= 0) throw new Error(`节点尺寸必须大于 0: ${id}`);
  return {
    id,
    type: type as AiNodeType,
    parentId: item.parentId == null || item.parentId === '' ? null : String(item.parentId),
    name,
    left,
    top,
    width,
    height,
    rotate,
    style: asRecord(item.style),
    props: asRecord(item.props)
  };
}

function validateGraph(nodes: AiGeneratedNode[]): void {
  const ids = new Set<string>();
  for (const node of nodes) {
    if (ids.has(node.id)) throw new Error(`重复节点 id: ${node.id}`);
    ids.add(node.id);
  }
  const byId = new Map(nodes.map(n => [n.id, n]));
  for (const node of nodes) {
    if (!node.parentId) continue;
    if (!ids.has(node.parentId)) throw new Error(`parentId 不存在: ${node.parentId}`);
    if (node.parentId === node.id) throw new Error('节点不能以自身为父');
  }
  for (const node of nodes) {
    const seen = new Set<string>();
    let cursor: string | null = node.parentId;
    while (cursor) {
      if (seen.has(cursor)) throw new Error('节点层级存在环');
      seen.add(cursor);
      cursor = byId.get(cursor)?.parentId ?? null;
    }
  }
}

function parseCopy(raw: unknown): AiCopyCandidate {
  const item = asRecord(raw);
  const text = String(item.text ?? '').trim();
  if (!text) throw new Error('文案候选不能为空');
  return { text, rationale: String(item.rationale ?? '') };
}

/** 校验并归一化后端/模型结构化结果 */
export function validateAiGenerationResult(raw: unknown, expectedTask: AiTaskType): AiGenerationResult {
  const root = asRecord(raw);
  const taskType = String(root.taskType ?? expectedTask).toUpperCase() as AiTaskType;
  if (taskType !== expectedTask) throw new Error('结果任务类型与请求不一致');

  if (taskType === 'UI_GENERATION') {
    const uiMode = String(root.uiMode ?? 'PAGE').toUpperCase() as AiUiGenerationMode;
    if (uiMode !== 'PAGE' && uiMode !== 'LAYOUT') throw new Error('uiMode 无效');
    if (!Array.isArray(root.nodes) || root.nodes.length === 0) throw new Error('nodes 不能为空');
    if (root.nodes.length > MAX_AI_NODES) throw new Error(`节点数超过上限 ${MAX_AI_NODES}`);
    const nodes = root.nodes.map(parseNode);
    validateGraph(nodes);
    if (Array.isArray(root.copyCandidates) && root.copyCandidates.length > 0) {
      throw new Error('UI 结果不应包含文案候选');
    }
    return { taskType, uiMode, nodes, copyCandidates: [] };
  }

  if (!Array.isArray(root.copyCandidates) || root.copyCandidates.length === 0) {
    throw new Error('copyCandidates 不能为空');
  }
  if (root.copyCandidates.length > MAX_AI_COPY) throw new Error(`文案候选超过上限 ${MAX_AI_COPY}`);
  return {
    taskType,
    uiMode: null,
    nodes: [],
    copyCandidates: root.copyCandidates.map(parseCopy)
  };
}

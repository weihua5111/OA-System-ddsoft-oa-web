/**
 * AI 结构化结果校验。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import {
  AI_NODE_WHITELIST,
  MAX_AI_COPY,
  MAX_AI_NODES,
  type AiCopyCandidate,
  type AiGeneratedNode,
  type AiGenerationResult,
  type AiNodeType,
  type AiTaskType,
  type AiUiGenerationMode
} from './types';

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseNode(raw: unknown): AiGeneratedNode {
  const item = asRecord(raw);
  const type = String(item.type ?? '').toUpperCase();
  if (!AI_NODE_WHITELIST.has(type)) {
    throw new Error(`非法节点类型: ${type || '(empty)'}`);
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
export function validateAiGenerationResult(
  raw: unknown,
  expectedTask: AiTaskType
): AiGenerationResult {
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

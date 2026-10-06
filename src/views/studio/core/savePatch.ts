/**
 * 保存链路按 id 差分的 patch 构建工具（方案 (b)）。
 *
 * 目标：节点级编辑（移动/缩放/改样式/增删）一次保存的上行从「整页 838 KB PUT」
 * 降为「只传新增/变更的完整节点 + 被删节点 id」的 patch 请求。
 *
 * 差分口径：两次入参都是 `serializePageAsync(page, { omitRuntimeEvents })` 产出的
 * content 字符串 —— 与 `useDocumentSession` 的 `contentHash` 短路指纹同源，
 * 所以这里判定「无净变化」与指纹短路天然一致，不会出现一边判变一边判不变的错位。
 *
 * 为什么按 id 而不是下标：`page.components` 是扁平数组，树靠 `parentId` 表达，
 * 渲染按 `zIndex` 排序（`orderedComponents`），数组顺序不语义化 ⇒ 差分只认 id，
 * 既不误伤重排，也由「新旧各建一次 Map」从构造上保证不漏。
 *
 * 例外：`view`（画布视口）不参与回退 —— 视口提交去重后 pan/zoom 只改内存不触发保存，
 * 若因它回退 full，「缩放后首次编辑」永远整页 838KB。view 有变时随 patch 携带新值
 * （服务端可选合入），其余非 nodes 顶层字段有变仍回退。20261006-chenweihua
 *
 * 回退（mode:'full'）场景：任一非 nodes 非 view 顶层字段有变、JSON 解析失败、
 * 差分结果覆盖到接近全量。这些说明「patch 白传或不可靠」，回退整页 PUT（现状兜底，正确性不回归）。
 *
 * 20261006-chenweihua
 */

import type { ComponentSchema } from '../types/schema';

/** 画布视口（与 page.view 同形） */
export interface PageView {
  x: number;
  y: number;
  zoom: number;
}

/** 一次 patch 的载荷：完整节点 + 被删节点 id + 可选视口 */
export interface NodePatch {
  upserts: ComponentSchema[];
  deletes: string[];
  /** 视口有变时携带新值；不变则不带（服务端不动顶层 view）。20261006-chenweihua */
  view?: PageView;
}

/** 差分结论：要么回退整页 PUT，要么给出可提交的 patch */
export type SavePatch = { mode: 'full' } | { mode: 'patch'; patch: NodePatch };

/**
 * PageContent 里除 `nodes` 外的所有顶层字段。任一有变都必须整页 PUT：
 * 这些字段服务端只有「整页覆盖」一条写入路径，patch 协议不带它们，擅自忽略会丢数据。
 */
const NON_NODE_TOP_FIELDS = [
  'comments',
  'background',
  'guides',
  'events',
  'variables',
  'preview',
  'workspaceBackground',
  'breakpoints',
  'activeBreakpointId'
] as const;

/** 差分结果覆盖到当前全量节点数即视为「patch 不省」，回退整页 PUT */
const FULL_COVERAGE_THRESHOLD = 0.9;

/** 取对象在给定 key 上的稳定签名；key 缺失或值为 undefined 统一视为 undefined */
function fieldSignature(obj: Record<string, unknown>, key: string): string | undefined {
  const value = obj[key];
  return value === undefined ? undefined : JSON.stringify(value);
}

/**
 * 比较两次 content 顶层，除 `nodes` 外任一字段有变（含一边缺失）返回 true。
 * 返回 true ⇒ 必须整页 PUT，patch 不带这些字段。
 */
function nonNodeFieldsDiffer(prev: Record<string, unknown>, curr: Record<string, unknown>): boolean {
  for (const key of NON_NODE_TOP_FIELDS) {
    if (fieldSignature(prev, key) !== fieldSignature(curr, key)) return true;
  }
  return false;
}

/**
 * 由「上次成功落库的 content 字符串」与「本次序列化的 content 字符串」产出保存补丁。
 *
 * @param lastSavedContent 上次成功落库的 content（无则传 null/''，走 full）
 * @param currentContent   本次 `serializePageAsync` 已产出的 content
 * @returns mode:'patch' 时给出 upserts/deletes；否则调用方回退整页 PUT。
 */
export function buildNodePatch(lastSavedContent: string | null | undefined, currentContent: string): SavePatch {
  if (!lastSavedContent) return { mode: 'full' };

  let prev: Record<string, unknown>;
  let curr: Record<string, unknown>;
  try {
    prev = JSON.parse(lastSavedContent) as Record<string, unknown>;
    curr = JSON.parse(currentContent) as Record<string, unknown>;
  } catch {
    // 任一侧解析失败都无法差分，回退整页 PUT，宁可不省也不赌。20261006-chenweihua
    return { mode: 'full' };
  }
  if (!prev || typeof prev !== 'object' || !curr || typeof curr !== 'object') {
    return { mode: 'full' };
  }

  // 非 nodes 非 view 顶层字段有变 ⇒ 整页 PUT（见 nonNodeFieldsDiffer 注释）。
  if (nonNodeFieldsDiffer(prev, curr)) return { mode: 'full' };

  // 视口差异不回退，随 patch 携带；当前视口不是合法对象时无法安全表达，保守回退。
  const currView = curr.view;
  const viewChanged = fieldSignature(prev, 'view') !== fieldSignature(curr, 'view');
  if (viewChanged && (currView === null || typeof currView !== 'object')) {
    return { mode: 'full' };
  }
  const result = diffNodes(prev.nodes, curr.nodes);
  if (result.mode === 'patch' && viewChanged) {
    result.patch.view = currView as PageView;
  }
  return result;
}

/**
 * 节点差分：按 id 建 Map 后比对，数组顺序不参与比较。
 * 差分覆盖到接近全量 ⇒ patch 反而白传全量，回退整页 PUT。
 */
function diffNodes(prevNodes: unknown, currNodes: unknown): SavePatch {
  const prev = Array.isArray(prevNodes) ? (prevNodes as ComponentSchema[]) : [];
  const curr = Array.isArray(currNodes) ? (currNodes as ComponentSchema[]) : [];

  // 各建一次 Map：按 id 定位，数组顺序不参与比较。
  const prevById = new Map<string, ComponentSchema>();
  for (const node of prev) {
    if (node && typeof node.id === 'string') prevById.set(node.id, node);
  }
  const currById = new Map<string, ComponentSchema>();
  for (const node of curr) {
    if (node && typeof node.id === 'string') currById.set(node.id, node);
  }

  const deletes: string[] = [];
  for (const id of prevById.keys()) {
    // 旧有、新无 ⇒ 被删。只传 id，代价远小于整页 PUT。
    if (!currById.has(id)) deletes.push(id);
  }

  const upserts: ComponentSchema[] = [];
  for (const [id, node] of currById) {
    const prevNode = prevById.get(id);
    // 新增，或同 id 但字段序列化不同 ⇒ 传完整节点。
    if (!prevNode || JSON.stringify(prevNode) !== JSON.stringify(node)) upserts.push(node);
  }

  // 差分结果覆盖到接近全量 ⇒ patch 反而白传全量，回退整页 PUT。
  if (currById.size > 0 && upserts.length / currById.size >= FULL_COVERAGE_THRESHOLD) {
    return { mode: 'full' };
  }

  return { mode: 'patch', patch: { upserts, deletes } };
}

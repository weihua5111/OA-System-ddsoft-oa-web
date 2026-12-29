/**
 * 多步链式计划（PLAN §1.1）纯函数工具：
 * - 步骤依赖 dependsOn 与 args 内 `{{steps.<stepId>.<path>}}` 占位符；
 * - 执行前从已完成步骤结果取值（根为该步骤动作 result 载荷）；
 * - 展示层可读化（“步骤 s1 的结果（…）”），绝不把裸占位符当结果渲染；
 * - 计划校验：前向引用 / 自引用 / 环 / 非法占位符在执行前拒绝（AI_PLAN_INVALID）。
 *
 * 本模块不依赖 Vue / DOM / 网络，可被 planner、runtime、projection 与单测共用。
 */
import type { AgentPlanStep } from './types';

export const CHAIN_PLACEHOLDER_PREFIX = '{{steps.';

/** 合法占位符：stepId 为字母数字下划线连字符，path 可省略（取整步结果）。 */
const PLACEHOLDER_RE = /\{\{\s*steps\.([A-Za-z0-9_-]+)(?:\.([^{}]+?))?\s*\}\}/g;
const ANY_PLACEHOLDER_RE = /\{\{[^{}]*\}\}/g;
const WHOLE_PLACEHOLDER_RE = /^\s*\{\{\s*steps\.[A-Za-z0-9_-]+(?:\.[^{}]+?)?\s*\}\}\s*$/;

export interface ChainPlaceholderRef {
  raw: string;
  stepId: string;
  /** 原始 path 文本（可能含 [0] 下标）；无 path 时为空串。 */
  path: string;
  /** 规范化后的路径段（数组下标已展开为字符串段）。 */
  segments: string[];
}

export interface ChainUnresolved {
  stepId: string;
  placeholder: string;
  reason: string;
}

export interface ChainResolveResult {
  ok: boolean;
  args: Record<string, unknown>;
  unresolved: ChainUnresolved[];
  /** 成功解析的引用摘要（仅 stepId+path，禁止携带敏感值进入事件）。 */
  resolved: Array<{ stepId: string; path: string }>;
}

/** `data.list[0].id` / `data.list.0.id` → ['data','list','0','id']。 */
export function parseChainPath(path: string | undefined | null): string[] {
  if (!path) return [];
  return String(path)
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .map(segment => segment.trim())
    .filter(Boolean);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 按路径段取值；返回 found 区分“路径不存在”与“值本身为 null”。 */
export function getByPath(root: unknown, segments: string[]): { found: boolean; value: unknown } {
  let current: unknown = root;
  for (const segment of segments) {
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) return { found: false, value: undefined };
      current = current[index];
    } else if (isPlainObject(current)) {
      if (!Object.hasOwn(current, segment)) return { found: false, value: undefined };
      current = current[segment];
    } else {
      return { found: false, value: undefined };
    }
  }
  return { found: true, value: current };
}

/** 从任意字符串中提取全部合法占位符（保持顺序、去重由调用方按需处理）。 */
export function extractPlaceholders(text: string): ChainPlaceholderRef[] {
  if (typeof text !== 'string' || !text.includes(CHAIN_PLACEHOLDER_PREFIX)) return [];
  const refs: ChainPlaceholderRef[] = [];
  PLACEHOLDER_RE.lastIndex = 0;
  let matched: RegExpExecArray | null;
  while ((matched = PLACEHOLDER_RE.exec(text)) !== null) {
    const path = (matched[2] ?? '').trim();
    refs.push({
      raw: matched[0],
      stepId: matched[1],
      path,
      segments: parseChainPath(path)
    });
  }
  return refs;
}

/** 递归收集 args（对象/数组/字符串）中的全部占位符。 */
export function collectPlaceholders(value: unknown, acc: ChainPlaceholderRef[] = []): ChainPlaceholderRef[] {
  if (typeof value === 'string') {
    acc.push(...extractPlaceholders(value));
  } else if (Array.isArray(value)) {
    for (const item of value) collectPlaceholders(item, acc);
  } else if (isPlainObject(value)) {
    for (const item of Object.values(value)) collectPlaceholders(item, acc);
  }
  return acc;
}

/** 占位符的可读展示：“步骤 s1 的结果（data.instanceId）”。 */
export function describePlaceholder(ref: Pick<ChainPlaceholderRef, 'stepId' | 'path'>): string {
  const path = typeof ref.path === 'string' ? ref.path.trim() : '';
  return path ? `步骤 ${ref.stepId} 的结果（${path}）` : `步骤 ${ref.stepId} 的结果`;
}

/**
 * 展示层安全文案：把字符串中的占位符替换为可读中文，
 * 无法识别的 `{{...}}` 统一替换为“未解析的步骤引用”，绝不裸显占位符原文。
 */
export function describeChainText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  let text = value.replace(PLACEHOLDER_RE, (_whole, stepId: string, path?: string) =>
    describePlaceholder({ stepId, path: (path ?? '').trim() })
  );
  // 完整但非法的 {{...}} 与未闭合的 {{... 残片都不得裸显。
  text = text.replace(ANY_PLACEHOLDER_RE, '未解析的步骤引用');
  text = text.replace(/\{\{[^{}]*$/g, '未解析的步骤引用');
  return text;
}

function scalarToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function cloneJson(value: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {})) as Record<string, unknown>;
}

/**
 * 执行前解析步骤 args：
 * - 整串占位符 → 原类型 JSON 值（数字/布尔/对象/数组/null）；
 * - 嵌入字符串 → 标量插值，对象/数组不允许插值（记为未解析）；
 * - 任一引用缺失/不可插值 → ok=false，调用方必须以 AI_CHAIN_INPUT_UNRESOLVED 失败，禁止猜值硬调。
 */
export function resolveChainArgs(
  args: Record<string, unknown>,
  stepResults: Record<string, unknown> | undefined
): ChainResolveResult {
  const cloned = cloneJson(args);
  const results = stepResults ?? {};
  const unresolved: ChainUnresolved[] = [];
  const resolved: Array<{ stepId: string; path: string }> = [];

  const resolveRef = (ref: ChainPlaceholderRef): { ok: boolean; value?: unknown; reason?: string } => {
    const root = results[ref.stepId];
    if (root === undefined) {
      return { ok: false, reason: `前序步骤 ${ref.stepId} 尚无结果（可能未执行或已失败）` };
    }
    const hit = getByPath(root, ref.segments);
    if (!hit.found) {
      return { ok: false, reason: `步骤 ${ref.stepId} 的结果中不存在路径 ${ref.path || '(根)'}` };
    }
    return { ok: true, value: hit.value };
  };

  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') {
      const refs = extractPlaceholders(node);
      if (refs.length === 0) {
        // 残留的非法/未闭合 {{...}} 不允许原样进入调用参数。
        if (node.includes('{{')) {
          unresolved.push({ stepId: '', placeholder: node, reason: '存在无法识别的步骤占位符' });
          return node;
        }
        return node;
      }
      if (WHOLE_PLACEHOLDER_RE.test(node.trim()) && refs.length === 1) {
        const ref = refs[0];
        const hit = resolveRef(ref);
        if (!hit.ok) {
          unresolved.push({ stepId: ref.stepId, placeholder: ref.raw, reason: hit.reason || '解析失败' });
          return node;
        }
        resolved.push({ stepId: ref.stepId, path: ref.path });
        return hit.value;
      }
      // 嵌入式插值：仅允许标量。
      return node.replace(PLACEHOLDER_RE, (whole, stepId: string, path?: string) => {
        const ref: ChainPlaceholderRef = {
          raw: whole,
          stepId,
          path: (path ?? '').trim(),
          segments: parseChainPath(path)
        };
        const hit = resolveRef(ref);
        if (!hit.ok) {
          unresolved.push({ stepId: ref.stepId, placeholder: whole, reason: hit.reason || '解析失败' });
          return whole;
        }
        if (hit.value !== null && typeof hit.value === 'object') {
          unresolved.push({
            stepId: ref.stepId,
            placeholder: whole,
            reason: '对象/数组结果不能嵌入字符串，请使用整串占位符'
          });
          return whole;
        }
        resolved.push({ stepId: ref.stepId, path: ref.path });
        return scalarToString(hit.value);
      });
    }
    if (Array.isArray(node)) return node.map(walk);
    if (isPlainObject(node)) {
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(node)) out[key] = walk(value);
      return out;
    }
    return node;
  };

  const resolvedArgs = walk(cloned) as Record<string, unknown>;
  return { ok: unresolved.length === 0, args: resolvedArgs, unresolved, resolved };
}

export interface ChainPlanValidation {
  ok: boolean;
  errors: string[];
  /** 规范化后的 dependsOn（去重、去空、保序），key=stepId。 */
  dependsOn: Record<string, string[]>;
}

/**
 * 计划级链校验（执行前）：
 * - dependsOn 必须引用本计划内、排在前面的 stepId（禁止自引用/前向引用）；
 * - 依赖图不得成环（前向禁止后环理论上不可达，保留 DFS 兜底）；
 * - args 占位符只能引用排在前面的 stepId，且语法合法。
 */
export function validateChainPlan(plan: AgentPlanStep[]): ChainPlanValidation {
  const errors: string[] = [];
  const dependsOn: Record<string, string[]> = {};
  const indexOf = new Map<string, number>();
  plan.forEach((step, index) => indexOf.set(step.stepId, index));

  plan.forEach((step, index) => {
    const rawDeps = Array.isArray(step.dependsOn) ? step.dependsOn : [];
    const deps: string[] = [];
    for (const dep of rawDeps) {
      const depId = typeof dep === 'string' ? dep.trim() : '';
      if (depId) {
        if (depId === step.stepId) {
          errors.push(`步骤 ${step.stepId} 的 dependsOn 不能引用自身`);
        } else {
          const depIndex = indexOf.get(depId);
          if (depIndex === undefined) {
            errors.push(`步骤 ${step.stepId} 依赖了不存在的步骤：${depId}`);
          } else if (depIndex >= index) {
            errors.push(`步骤 ${step.stepId} 不能前向依赖排在后面的步骤：${depId}`);
          } else if (!deps.includes(depId)) {
            deps.push(depId);
          }
        }
      }
    }
    dependsOn[step.stepId] = deps;

    const refs = collectPlaceholders(step.args);
    for (const ref of refs) {
      const refIndex = indexOf.get(ref.stepId);
      if (refIndex === undefined) {
        errors.push(`步骤 ${step.stepId} 的占位符 ${ref.raw} 引用了不存在的步骤：${ref.stepId}`);
      } else if (refIndex >= index) {
        errors.push(`步骤 ${step.stepId} 的占位符 ${ref.raw} 不能引用排在后面的步骤：${ref.stepId}`);
      }
    }
    // 检测无法被合法正则识别的残留占位符语法（如 {{steps.s1..x}}）。
    const rawStrings: string[] = [];
    const collectStrings = (value: unknown): void => {
      if (typeof value === 'string') rawStrings.push(value);
      else if (Array.isArray(value)) value.forEach(collectStrings);
      else if (isPlainObject(value)) Object.values(value).forEach(collectStrings);
    };
    collectStrings(step.args);
    for (const text of rawStrings) {
      const all = text.match(ANY_PLACEHOLDER_RE);
      if (all) {
        const valid = new Set(extractPlaceholders(text).map(item => item.raw));
        for (const token of all) {
          if (!valid.has(token)) errors.push(`步骤 ${step.stepId} 存在无法识别的占位符：${token}`);
        }
      }
    }
  });

  // 环检测（DFS 三色法兜底）。
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (id: string): boolean => {
    const mark = state.get(id) ?? 0;
    if (mark === 1) {
      errors.push(`步骤依赖存在环：${id}`);
      return false;
    }
    if (mark === 2) return true;
    state.set(id, 1);
    for (const dep of dependsOn[id] ?? []) {
      if (!visit(dep)) return false;
    }
    state.set(id, 2);
    return true;
  };
  for (const step of plan) visit(step.stepId);

  return { ok: errors.length === 0, errors, dependsOn };
}

export const STEP_STATUS_LABELS: Record<string, string> = {
  pending: '等待中',
  running: '执行中',
  done: '已完成',
  failed: '失败',
  skipped: '已跳过'
};

export function stepStatusLabel(status: string | undefined): string {
  if (!status) return STEP_STATUS_LABELS.pending;
  return STEP_STATUS_LABELS[status] ?? status;
}

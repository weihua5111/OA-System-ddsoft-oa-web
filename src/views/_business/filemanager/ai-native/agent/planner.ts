/**
 * 文件域确定性 Planner（filemanager-deterministic-rule-v1，纯 TS）。
 * 只做「用户输入 → 已登记能力 + 参数」的确定性映射，不调用模型、不猜测业务数据；
 * 未匹配时返回空计划，由运行时输出提示与传统视图入口。
 */
import { listFileCapabilities } from '../capabilities/registry';
import type { FileCapability } from '../capabilities/types';
import type { AgentPlanStep, AgentPlanner, PlannerInput, PlannerResult } from './types';

export const FILEMANAGER_PLANNER_ID = 'filemanager-deterministic-rule-v1';
export const FILEMANAGER_DEFAULT_MAX_STEPS = 8;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 计划校验：仅允许已注册能力 ID、参数为对象、stepId 唯一、步数不超上限。 */
export function validateFilePlan(
  plan: unknown,
  options: { maxSteps: number; availableIds: string[] }
): PlannerResult {
  if (!Array.isArray(plan)) return { ok: false, errors: ['计划必须为数组'], code: 'PLAN_INVALID' };
  if (plan.length > options.maxSteps) {
    return { ok: false, errors: [`计划步骤数 ${plan.length} 超过上限 ${options.maxSteps}`], code: 'PLAN_TOO_LONG' };
  }
  const errors: string[] = [];
  const seen = new Set<string>();
  const normalized: AgentPlanStep[] = [];
  plan.forEach((raw, index) => {
    if (!isPlainObject(raw)) {
      errors.push(`计划第 ${index + 1} 步格式非法`);
      return;
    }
    const stepId = typeof raw.stepId === 'string' ? raw.stepId.trim() : '';
    const capabilityId = typeof raw.capabilityId === 'string' ? raw.capabilityId.trim() : '';
    const args = raw.args;
    const reason = typeof raw.reason === 'string' ? raw.reason.trim() : '';
    if (!stepId) errors.push(`计划第 ${index + 1} 步缺少 stepId`);
    else if (seen.has(stepId)) errors.push(`计划步骤 ID 重复：${stepId}`);
    if (!capabilityId) errors.push(`计划第 ${index + 1} 步缺少 capabilityId`);
    else if (!options.availableIds.includes(capabilityId)) errors.push(`计划引用未注册能力：${capabilityId}`);
    if (!isPlainObject(args)) errors.push(`计划第 ${index + 1} 步 args 必须为对象`);
    if (!reason) errors.push(`计划第 ${index + 1} 步缺少 reason`);
    if (stepId) seen.add(stepId);
    if (stepId && capabilityId && isPlainObject(args) && reason) {
      normalized.push({ stepId, capabilityId, args, reason });
    }
  });
  if (errors.length) return { ok: false, errors, code: 'PLAN_INVALID' };
  return { ok: true, plan: normalized, errors: [] };
}

function normalizePrompt(prompt: string): string {
  return prompt.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** 确定性能力匹配：精确 > 输入包含关键词；并列时取更长关键词，再按注册顺序稳定排序。 */
export function matchFileCapability(prompt: string): FileCapability | null {
  const text = normalizePrompt(prompt);
  if (!text) return null;
  let best: { cap: FileCapability; score: number; length: number } | null = null;
  for (const cap of listFileCapabilities()) {
    for (const candidate of [cap.id, cap.title, ...cap.keywords]) {
      const value = normalizePrompt(candidate);
      let score = 0;
      if (value === text) score = 3;
      else if (value && text.includes(value)) score = 2;
      if (score > 0 && (!best || score > best.score || (score === best.score && value.length > best.length))) {
        best = { cap, score, length: value.length };
      }
    }
  }
  // 通用检索语句（如「搜索关键词=合同，最多 5 条」）无命中关键词时，按只读文件列表处理
  if (!best && /文件/.test(text) === false && /(?:搜索|查询|查找|列出|search|find|list)/i.test(text)) {
    return listFileCapabilities().find(item => item.id === 'file.list') ?? null;
  }
  return best ? best.cap : null;
}

function matchGroup(prompt: string, pattern: RegExp): string | undefined {
  const matched = pattern.exec(prompt);
  return matched?.[1]?.trim() || undefined;
}

function extractLimit(prompt: string): number | undefined {
  const raw = matchGroup(prompt, /(\d+)\s*条/) || matchGroup(prompt, /(?:最多|限制|limit)\s*[:：=]?\s*(\d+)/i);
  if (!raw) return undefined;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 && num <= 30 ? num : undefined;
}

function extractId(prompt: string): number | undefined {
  const raw =
    matchGroup(prompt, /\bid\s*[:：=]?\s*(\d+)\b/i) ||
    matchGroup(prompt, /(?:文件|记录|目录)\s*(?:ID|id|编号)\s*[:：=]?\s*(\d+)/) ||
    matchGroup(prompt, /(?:^|[^\w])#\s*(\d+)(?:[^\w]|$)/);
  if (!raw) return undefined;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : undefined;
}

const TOKEN_VALUE = '([^\\s"”，,。;；!！?？]+)';

function extractFolderName(prompt: string): string | undefined {
  const raw =
    matchGroup(prompt, new RegExp(`(?:文件夹名|目录名|folderName)\\s*[:：=]?\\s*["“]?${TOKEN_VALUE}["”]?`, 'i')) ||
    matchGroup(prompt, new RegExp(`(?:新建|创建)\\s*(?:文件夹|目录)\\s*[:：为]?\\s*["“]?${TOKEN_VALUE}["”]?`));
  return raw && raw !== '文件夹' && raw !== '目录' ? raw : undefined;
}

function extractFileName(prompt: string): string | undefined {
  const raw =
    matchGroup(prompt, new RegExp(`(?:新文件名|新名称|fileName)\\s*[:：=]?\\s*["“]?${TOKEN_VALUE}["”]?`, 'i')) ||
    matchGroup(prompt, new RegExp(`重命名为\\s*["“]?${TOKEN_VALUE}["”]?`));
  return raw || undefined;
}

function extractKeyword(prompt: string): string | undefined {
  const raw =
    matchGroup(prompt, new RegExp(`(?:关键词|keyword)\\s*[:：=]?\\s*["“]?${TOKEN_VALUE}["”]?`, 'i')) ||
    matchGroup(prompt, new RegExp(`(?:搜索|查找)\\s*[:：=]?\\s*["“]?${TOKEN_VALUE}["”]?`)) ||
    matchGroup(prompt, new RegExp(`名为\\s*["“]?${TOKEN_VALUE}["”]?`));
  return raw && !/^[\d.]+$/.test(raw) ? raw : undefined;
}

function extractParentId(prompt: string): string | undefined {
  if (/(?:根目录|顶层目录|根路径)/.test(prompt)) return '';
  const raw =
    matchGroup(prompt, /\bparentId\s*[:：=]?\s*(\d*)\b/i) ||
    matchGroup(prompt, /(?:移动到|移到|目标目录|父目录)\s*[:：=]?\s*(\d+)/);
  return raw === undefined ? undefined : raw;
}

function extractArgs(capability: FileCapability, prompt: string): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  const names = new Set(capability.inputs.map(input => input.name));
  if (names.has('keyword')) {
    const keyword = extractKeyword(prompt);
    if (keyword) args.keyword = keyword;
  }
  if (names.has('limit')) {
    const limit = extractLimit(prompt);
    if (limit !== undefined) args.limit = limit;
  }
  if (names.has('id')) {
    const id = extractId(prompt);
    if (id !== undefined) args.id = id;
  }
  if (names.has('parentId')) {
    const parentId = extractParentId(prompt);
    if (parentId !== undefined) args.parentId = parentId;
  }
  if (names.has('folderName')) {
    const folderName = extractFolderName(prompt);
    if (folderName) args.folderName = folderName;
  }
  if (names.has('fileName')) {
    const fileName = extractFileName(prompt);
    if (fileName) args.fileName = fileName;
  }
  return args;
}

/** 页面解读固定前缀：本页上下文映射到 file.list，与 4.0 前端快捷提示语义一致。 */
export function isPageBriefPrompt(prompt: string): boolean {
  return /^【本页(解读|分析)】/.test(prompt.trim());
}

export const filemanagerPlanner: AgentPlanner = {
  id: FILEMANAGER_PLANNER_ID,
  plan(input: PlannerInput): AgentPlanStep[] {
    const prompt = (input.prompt || '').trim();
    if (!prompt) return [];
    const cap = isPageBriefPrompt(prompt) ? listFileCapabilities().find(item => item.id === 'file.list') : matchFileCapability(prompt);
    if (!cap) return [];
    const args = extractArgs(cap, prompt);
    const step: AgentPlanStep = {
      stepId: 's1',
      capabilityId: cap.id,
      args,
      reason: `${cap.title}（确定性规划器，仅调用已登记能力）`
    };
    const validation = validateFilePlan([step], {
      maxSteps: FILEMANAGER_DEFAULT_MAX_STEPS,
      availableIds: listFileCapabilities().map(item => item.id)
    });
    return validation.ok && validation.plan ? validation.plan : [];
  }
};

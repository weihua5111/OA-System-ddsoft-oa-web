/**
 * 后端 UI Schema 到前端白名单渲染契约的确定性适配。
 * 后端根字段是 fallbackRoute（字符串），前端契约要求 fallback.classicRoute（内部安全路径）；
 * 后端文本节点使用 content，前端渲染节点使用 text。适配层只做字段归一，不放宽任何校验规则。
 */
import { type PolicyDecision, type ShellValidationResult, validateShellSchema } from './contract';

/** 后端 Policy Kernel 声明 require: [hitl.approval] 的写动作；风险等级取 D5 宪章第二节。 */
const POLICY_CONFIRM_ACTIONS: Record<string, number> = {
  'agent.task.create': 3,
  'workflow.run': 3,
  'model.invoke': 3,
  'd50101.project.status.transit': 3,
  'd50201.task.accept': 3,
  'd50302.okr.score.finalize': 3,
  'd50102.risk.mitigate': 2,
  'd50301.okr.align': 2,
  'd50401.indicator.govern': 2,
  'd50402.indicator.ops.retry': 2
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneNormalized(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(item => cloneNormalized(item));
  }
  if (!isRecord(value)) return value;

  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value)) {
    // 回退路由统一由 fallback.classicRoute 表达，避免节点级字符串绕过站内路径校验
    if (key !== 'fallbackRoute') {
      out[key] = cloneNormalized(raw);
    }
  }
  if (out.component === 'text' && typeof out.text !== 'string' && typeof out.content === 'string') {
    out.text = out.content;
  }
  return out;
}

export interface AdaptedBackendSchema {
  schema: unknown;
  validation: ShellValidationResult;
}

/** 把 /ui-schema/generate 或 /ui-schema/views 返回的原始 schema 归一并立即执行前端白名单校验。 */
export function adaptBackendSchema(raw: unknown, fallbackRoute?: string): AdaptedBackendSchema {
  const normalized = cloneNormalized(raw);
  if (isRecord(normalized) && !normalized.fallback) {
    const route = fallbackRoute ?? (isRecord(raw) && typeof raw.fallbackRoute === 'string' ? raw.fallbackRoute : '');
    if (route) normalized.fallback = { classicRoute: route };
  }
  return { schema: normalized, validation: validateShellSchema(normalized) };
}

/**
 * 后端校验接口只回传策略来源（policy-kernel / action-gateway-dry-run），不逐动作下发风险等级；
 * 内核在线时前端对写入类动作保守启用二次确认，避免把未分级动作静默执行。
 */
export function derivePolicyDecisions(actionPolicySource?: string): Record<string, PolicyDecision> {
  if (actionPolicySource !== 'policy-kernel') return {};
  const decisions: Record<string, PolicyDecision> = {};
  for (const [action, riskLevel] of Object.entries(POLICY_CONFIRM_ACTIONS)) {
    decisions[action] = { requireConfirm: true, riskLevel, allowed: true };
  }
  return decisions;
}

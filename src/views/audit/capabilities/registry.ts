/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W2 能力注册中心。
 * - 初始化即自动注册全部内置能力（能力模块只导出数组，由本文件统一注册，避免循环依赖）；
 * - 提供 W3 依赖的 register/get/list/validate/createDefaultContext/getDefaultRepository。
 */
import type { AuditCapability, CapabilityContext, CapabilityKind, CapabilityValidationResult } from './types';
import { getDefaultAuditRepository, getDemoAuditRepository } from './repository';
import { globalCapabilities } from './read/global';
import { riskCapabilities } from './read/risk';
import { controlCapabilities } from './read/control';
import { projectCapabilities } from './read/project';
import { findingCapabilities } from './read/finding';
import { evidenceCapabilities } from './read/evidence';
import { workpaperCapabilities } from './read/workpaper';
import { remediationListCapabilities } from './read/remediation';
import { complianceCapabilities } from './read/compliance';
import { orgCapabilities } from './read/org';
import { specialReadCapabilities } from './read/special';
import { benchCapabilities } from './analyze/bench';
import { domainAnalyzeCapabilities } from './analyze/domain';
import { draftCapabilities } from './draft/drafts';
import { remediationWriteCapabilities } from './write/remediation';
// 20261228 任务 B：页面级 AI 原生能力（仅追加，既有 44 个能力保持不动）
import { pageBriefCapabilities } from './read/page';
import { pageAnalyzeCapabilities } from './analyze/page';
import { pageDraftCapabilities } from './draft/page';

const registry = new Map<string, AuditCapability>();

export function registerCapability(capability: AuditCapability): void {
  registry.set(capability.id, capability);
}

export function getCapability(id: string): AuditCapability | undefined {
  return registry.get(id);
}

export function listCapabilities(filter?: {
  kind?: CapabilityKind;
  domain?: string;
  quick?: boolean;
}): AuditCapability[] {
  let rows = Array.from(registry.values());
  if (filter?.kind) rows = rows.filter(c => c.kind === filter.kind);
  if (filter?.domain) rows = rows.filter(c => c.domain === filter.domain);
  if (filter?.quick !== undefined) rows = rows.filter(c => Boolean(c.quick) === filter.quick);
  return rows;
}

interface SchemaProperty {
  type?: string;
  required?: boolean;
  enum?: unknown[];
  items?: { type?: string; enum?: unknown[] };
}
interface InputSchema {
  type?: string;
  required?: string[];
  properties?: Record<string, SchemaProperty>;
}

// eslint-disable-next-line max-params
function validateScalar(k: string, t: string | undefined, v: unknown, errors: string[]): void {
  if (t === 'string' && typeof v !== 'string') errors.push(`参数 ${k} 应为 string`);
  if (t === 'number' && (typeof v !== 'number' || !Number.isFinite(v))) errors.push(`参数 ${k} 应为 number`);
  if (t === 'integer' && (typeof v !== 'number' || !Number.isInteger(v))) errors.push(`参数 ${k} 应为 integer`);
  if (t === 'boolean' && typeof v !== 'boolean') errors.push(`参数 ${k} 应为 boolean`);
  if (t === 'array' && !Array.isArray(v)) errors.push(`参数 ${k} 应为 array`);
  if (t === 'object' && (typeof v !== 'object' || Array.isArray(v))) errors.push(`参数 ${k} 应为 object`);
}

/**
 * 纯函数输入校验：schema 驱动（读取 capability.inputSchema 的 required/properties/type/enum/items），
 * 不抛异常，返回 { ok, errors }；缺省参数由能力 execute 自行补默认值。
 * 与 W1 semantic/schemas.validateAgainstSchema 等价的内置完整校验，W3 可直接调用。
 */
export function validateCapabilityInput(capability: AuditCapability, input: unknown): CapabilityValidationResult {
  const errors: string[] = [];
  const schema = (capability.inputSchema || {}) as InputSchema;
  if (input === undefined || input === null) {
    if (schema.required && schema.required.length) {
      schema.required.forEach(k => errors.push(`缺少必填参数 ${k}`));
    }
    return { ok: errors.length === 0, errors };
  }
  if (typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['input 必须是对象'] };
  }
  const data = input as Record<string, unknown>;
  (schema.required || []).forEach(k => {
    const v = data[k];
    if (v === undefined || v === null || v === '') errors.push(`缺少必填参数 ${k}`);
  });
  const props = schema.properties || {};
  Object.keys(props).forEach(k => {
    if (!(k in data) || data[k] === undefined || data[k] === null) return;
    const prop = props[k];
    const v = data[k];
    validateScalar(k, prop.type, v, errors);
    if (Array.isArray(prop.enum) && !prop.enum.includes(v)) {
      errors.push(`参数 ${k} 取值不在允许枚举内`);
    }
    if (prop.type === 'array' && Array.isArray(v) && prop.items?.type) {
      v.forEach((item, idx) => validateScalar(`${k}[${idx}]`, prop.items?.type, item, errors));
    }
  });
  return { ok: errors.length === 0, errors };
}

/** W7 覆盖矩阵机器可读元数据：字段全部可从 registry 读取，不依赖执行结果 */
export interface CapabilityMetadata {
  id: string;
  kind: CapabilityKind;
  domain?: string;
  quick: boolean;
  registered: boolean;
  requiresApproval: boolean;
  permission?: string;
  idempotencyKeyRule?: string;
  hasInputSchema: boolean;
  hasOutputSchema: boolean;
  inputSchemaRequired: string[];
}

export function getCapabilityMetadata(): CapabilityMetadata[] {
  return listCapabilities().map(c => ({
    id: c.id,
    kind: c.kind,
    domain: c.domain,
    quick: Boolean(c.quick),
    registered: true,
    requiresApproval: c.requiresApproval,
    permission: c.permission,
    idempotencyKeyRule: c.idempotencyKeyRule,
    hasInputSchema: Boolean(c.inputSchema && Object.keys(c.inputSchema).length),
    hasOutputSchema: Boolean(c.outputSchema && Object.keys(c.outputSchema).length),
    inputSchemaRequired: Array.isArray((c.inputSchema as { required?: unknown[] }).required)
      ? ((c.inputSchema as { required: unknown[] }).required.filter(x => typeof x === 'string') as string[])
      : []
  }));
}

export function createDefaultCapabilityContext(overrides?: Partial<CapabilityContext>): CapabilityContext {
  return {
    source: 'demo',
    repo: getDemoAuditRepository(),
    now: () => new Date().toISOString(),
    actor: { id: 'demo-user', name: '演示审计用户', role: 'auditor' },
    locale: 'zh-CN',
    ...overrides
  };
}

export { getDefaultAuditRepository };

// ---------------- 自动注册全部内置能力 ----------------
const allCapabilities: AuditCapability[] = [
  ...globalCapabilities,
  ...riskCapabilities,
  ...controlCapabilities,
  ...projectCapabilities,
  ...findingCapabilities,
  ...evidenceCapabilities,
  ...workpaperCapabilities,
  ...remediationListCapabilities,
  ...complianceCapabilities,
  ...orgCapabilities,
  ...specialReadCapabilities,
  ...benchCapabilities,
  ...domainAnalyzeCapabilities,
  ...draftCapabilities,
  ...remediationWriteCapabilities,
  // 20261228 任务 B：页面级 AI 原生 3 能力（audit.page.brief/analyze/draft）
  ...pageBriefCapabilities,
  ...pageAnalyzeCapabilities,
  ...pageDraftCapabilities
];

allCapabilities.forEach(registerCapability);

export const BUILTIN_CAPABILITY_IDS: string[] = allCapabilities.map(c => c.id);

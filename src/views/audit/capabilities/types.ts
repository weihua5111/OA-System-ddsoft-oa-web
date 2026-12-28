/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 能力层协议（契约文件，由 Organizer 冻结，W2 负责实现与扩展）。
 * 边界：不依赖 Vue 组件或 DOM；仅依赖 semantic/**、仓库适配器与纯工具。
 */
import type { AuditObjectRef } from '../semantic/objects';
import type { AuditBlock } from '../blocks/types';

export type CapabilityKind = 'READ' | 'ANALYZE' | 'DRAFT' | 'WRITE';

/** 能力执行上下文：runtime 负责构造并透传；repo 由 capabilities/repository 提供（demo 或 http） */
export interface CapabilityContext {
  source: 'demo' | 'backend';
  /** 数据端口；具体类型由 capabilities/repository.ts 约束，runtime 不解释其内部结构 */
  repo: unknown;
  now: () => string;
  actor?: { id: string; name: string; role?: string };
  locale?: 'zh-CN' | 'en-US';
  /** 由 runtime 注入的取消信号；能力实现可忽略，但不得吞掉取消状态 */
  signal?: AbortSignal;
}

/** 写操作提案：仅在 WRITE 能力返回中携带，必须经确认 + 审批后由审批执行器执行一次 */
export interface ActionProposal {
  id: string;
  capabilityId: string;
  /** 用户可读的动作名 */
  actionLabel: string;
  /** 写操作参数（确认与审批通过后原样传入 capability.execute） */
  params: Record<string, unknown>;
  /** 展示用的参数摘要（字符串/数字/布尔） */
  paramsPreview: Record<string, string | number | boolean>;
  riskLevel: 'LOW' | 'MID' | 'HIGH';
  /** 审批路由说明，例如 /audit/remediation/dashboard */
  approvalRoute: string;
  /** 幂等键：同一提案重放不得重复执行 */
  idempotencyKey: string;
  sourceRefs: AuditObjectRef[];
  /** 原始用户/计划意图（用于审批留痕） */
  reason?: string;
}

export interface CapabilityResult {
  blocks: AuditBlock[];
  sourceRefs: AuditObjectRef[];
  dataReady: boolean;
  /** 无数据/降级说明（MUST 在无数据时给出） */
  notice?: string;
  /** 仅 WRITE 提案返回 */
  actionProposal?: ActionProposal;
}

export interface AuditCapability {
  /** 命名：audit.<域>.<对象>.<动作> */
  id: string;
  title: string;
  description: string;
  kind: CapabilityKind;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  /** READ/ANALYZE/DRAFT 只读；WRITE 必须声明 permission */
  permission?: string;
  /** kind === 'WRITE' 时必须为 true */
  requiresApproval: boolean;
  /** 所属功能域（用于覆盖矩阵与命令面板） */
  domain?: string;
  /** 是否可作为入口快捷能力（命令面板/快捷任务） */
  quick?: boolean;
  /** 写能力幂等键生成规则说明（WRITE 必填） */
  idempotencyKeyRule?: string;
  execute(input: unknown, ctx: CapabilityContext): Promise<CapabilityResult>;
}

export interface CapabilityValidationResult {
  ok: boolean;
  errors: string[];
}

/**
 * W2 的 capabilities/registry.ts 必须导出：
 * - registerCapability(capability: AuditCapability): void
 * - getCapability(id: string): AuditCapability | undefined
 * - listCapabilities(filter?: { kind?: CapabilityKind; domain?: string; quick?: boolean }): AuditCapability[]
 * - validateCapabilityInput(capability: AuditCapability, input: unknown): CapabilityValidationResult
 * - createDefaultCapabilityContext(overrides?: Partial<CapabilityContext>): CapabilityContext
 * - getDefaultAuditRepository(): unknown
 * 以及内置能力模块在 registry 初始化时自动注册。
 */

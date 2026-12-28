/**
 * 20261227-W5：工作台 → audit agent runtime 的唯一适配层（兼容包装）。
 *
 * 约束（规范 §7.3 / 并行契约）：
 * - workspace 只经 agent runtime 获取业务数据，绝不 import 业务 demo store
 *   或深度演示数据模块（v1.1 B.1 边界）；
 * - W3 `agent/index.ts` 与 W2 `capabilities/registry.ts` 由并行代理交付，
 *   本层用动态 import + 结构适配隔离导出/签名漂移；模块缺失或初始化异常时
 *   由工作台捕获并展示「重试 + 打开全部 AI 页面」，不白屏；
 * - 不修改 agent/**、capabilities/** 任何文件。
 */
import type { AgentEvent, AgentRun, AgentRunContext } from '../agent/types';
import type { AuditNavRole } from '../nav';

/** 工作台消费的最小 runtime 结构（与冻结契约 §10 对齐，允许 W3 最终签名微调） */
export interface AuditRuntimeLike {
  readonly mode: string;
  start(prompt: string, context?: AgentRunContext): Promise<AgentRun>;
  cancel(runId?: string): Promise<unknown> | unknown;
  retry(runId: string): Promise<AgentRun> | AgentRun;
  confirmProposal(runId: string): Promise<AgentRun> | AgentRun;
  approveProposal(runId: string, approver?: unknown): Promise<AgentRun> | AgentRun;
  rejectProposal(runId: string, reason?: string): Promise<AgentRun> | AgentRun;
  getRun(runId: string): AgentRun | undefined;
  getRuns(): AgentRun[];
  getActiveRun(): AgentRun | undefined;
  subscribe(listener: (event: AgentEvent, run?: AgentRun) => void): () => void;
  reset(): void;
}

/** 命令面板使用的能力只读视图（W2 CapabilityDefinition 的宽松映射） */
export interface CapabilityOption {
  id: string;
  title: string;
  description?: string;
  type?: string;
  riskLevel?: string;
  write?: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type RawRuntime = Record<string, any>;

let cachedRuntime: AuditRuntimeLike | null = null;
let initPromise: Promise<AuditRuntimeLike> | null = null;

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** 把 W3 runtime 实例适配为稳定接口；方法存在性逐项兜底。 */
function adaptRuntime(raw: RawRuntime): AuditRuntimeLike {
  const call = (name: string, ...args: unknown[]) => {
    if (typeof raw[name] !== 'function') {
      throw new TypeError(`audit runtime method "${name}" is not available`);
    }
    return raw[name](...args);
  };

  const adapted: AuditRuntimeLike = {
    get mode() {
      return String(raw.mode ?? raw.runtimeMode ?? 'demo');
    },
    start: (prompt, context) => Promise.resolve(call('start', prompt, context) as Promise<AgentRun> | AgentRun),
    cancel: runId => call('cancel', runId),
    retry: runId => Promise.resolve(call('retry', runId) as Promise<AgentRun> | AgentRun),
    confirmProposal: runId =>
      Promise.resolve(call('confirmProposal', runId) as Promise<AgentRun> | AgentRun),
    approveProposal: (runId, approver) =>
      Promise.resolve(call('approveProposal', runId, approver) as Promise<AgentRun> | AgentRun),
    rejectProposal: (runId, reason) =>
      Promise.resolve(call('rejectProposal', runId, reason) as Promise<AgentRun> | AgentRun),
    getRun: runId => raw.getRun?.(runId) as AgentRun | undefined,
    getRuns: () => asArray<AgentRun>(raw.getRuns?.()),
    getActiveRun: () => raw.getActiveRun?.() as AgentRun | undefined,
    subscribe: listener => {
      if (typeof raw.subscribe !== 'function') return () => undefined;
      const unsubscribe = raw.subscribe((event: AgentEvent, run?: AgentRun) => listener(event, run));
      return typeof unsubscribe === 'function' ? unsubscribe : () => undefined;
    },
    reset: () => {
      if (typeof raw.reset === 'function') raw.reset();
    }
  };
  return adapted;
}

/**
 * 初始化默认 runtime。
 * 优先 getDefaultAgentRuntime()，其次 createDemoAgentRuntime() / DemoAgentRuntime。
 * 动态 import 失败（并行模块尚未落盘）会 reject，由调用方走兜底 UI。
 */
export function initAuditRuntime(force = false): Promise<AuditRuntimeLike> {
  if (cachedRuntime && !force) return Promise.resolve(cachedRuntime);
  if (initPromise && !force) return initPromise;

  initPromise = (async () => {
    const mod = (await import('../agent')) as Record<string, unknown>;
    let candidate: RawRuntime | null = null;
    if (typeof mod.getDefaultAgentRuntime === 'function') {
      candidate = (mod.getDefaultAgentRuntime() as RawRuntime) ?? null;
    } else if (typeof mod.createDemoAgentRuntime === 'function') {
      candidate = (mod.createDemoAgentRuntime() as RawRuntime) ?? null;
    } else if (typeof mod.DemoAgentRuntime === 'function') {
      candidate = new (mod.DemoAgentRuntime as new () => RawRuntime)();
    }
    if (!candidate) throw new Error('audit agent runtime export is unavailable');
    cachedRuntime = adaptRuntime(candidate);
    return cachedRuntime;
  })();

  return initPromise.catch(error => {
    initPromise = null;
    throw error;
  });
}

export function getCachedAuditRuntime(): AuditRuntimeLike | null {
  return cachedRuntime;
}

/** 只读列出能力注册表（W2）；模块缺失时返回空数组，不影响对象/视图搜索。 */
export async function listRuntimeCapabilities(): Promise<CapabilityOption[]> {
  try {
    const mod = (await import('../capabilities/registry')) as Record<string, unknown>;
    const rawList =
      (typeof mod.listCapabilities === 'function' ? mod.listCapabilities() : undefined) ??
      (typeof mod.getCapabilities === 'function' ? mod.getCapabilities() : undefined) ??
      [];
    return asArray<RawRuntime>(rawList).map(item => {
      const rawType = item.kind ?? item.type;
      return {
        id: String(item.id ?? item.capabilityId ?? ''),
        title: String(item.title ?? item.name ?? item.id ?? ''),
        description: item.description ? String(item.description) : undefined,
        type: rawType ? String(rawType) : undefined,
        riskLevel: item.riskLevel ? String(item.riskLevel) : undefined,
        write: Boolean(item.requiresApproval ?? item.write ?? item.mutates)
      };
    });
  } catch {
    return [];
  }
}

/** 构造 start(prompt, context) 的标准上下文（规范 §10 / §13 示例） */
export function buildRunContext(input: {
  role: AuditNavRole;
  routePath: string;
  locale: string;
  historySummary?: string;
}): AgentRunContext {
  return {
    role: input.role,
    routePath: input.routePath,
    locale: input.locale,
    actor: { id: 'demo-auditor', name: '演示审计员', role: input.role },
    // 冻结契约允许扩展字段；W3 runtime 若不识别会忽略，不影响主流程
    ...(input.historySummary ? { historySummary: input.historySummary } : {})
  } as AgentRunContext;
}

/**
 * v1.1 B.2：校验 CAPABILITY 动作指向的能力已在 W2 注册表登记。
 * 注册表模块缺失或查询异常时返回 false（fail-closed，阻止伪造执行）。
 */
export async function isRegisteredCapability(capabilityId: string): Promise<boolean> {
  const id = String(capabilityId ?? '').trim();
  if (!id) return false;
  try {
    const mod = (await import('../capabilities/registry')) as Record<string, unknown>;
    if (typeof mod.getCapability !== 'function') return false;
    return Boolean((mod.getCapability as (id: string) => unknown)(id));
  } catch {
    return false;
  }
}

/** 从 run 中提取可展示的阶段（兼容 status / plan / events 三种来源） */
export function resolveRunStage(run: AgentRun | undefined | null): number {
  if (!run) return 0;
  const status = run.status;
  if (status === 'planning') return 1;
  if (status === 'calling' || status === 'awaiting_confirm' || status === 'awaiting_approval') return 2;
  if (status === 'streaming' || status === 'executing') return 3;
  if (status === 'completed') return 4;
  if (status === 'failed' || status === 'cancelled') return 0;
  if (run.plan?.length) return 1;
  return 0;
}

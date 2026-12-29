/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 —— Agent Runtime。
 *
 * 严格按 agent/types.ts 冻结 API 实现：
 * - 状态机：idle → planning → calling → streaming → (awaiting_confirm | awaiting_approval)
 *   → executing → completed | failed | cancelled；每次变更发 state.changed；
 * - 事件流：run.started / plan.created / tool.started / tool.completed / block.upsert /
 *   approval.required / run.completed / run.failed / run.cancelled / state.changed；
 * - tool.completed 后立即 upsert 块并通知订阅者（逐块渲染，不等全部完成）；
 * - WRITE：提案 → 确认 → 审批 → 执行一次（ApprovalExecutor 幂等）→ timeline 留痕；
 * - 取消：AbortController + 步骤间检查，立即停止后续步骤并保留已生成块；
 * - 超时/能力错误：run.failed{code,message,retryable}，start 永不向调用方抛未捕获异常；
 * - ModelAgentRuntime 复用同一状态机，仅替换 planner/provider，模型不可用走 failed+传统入口。
 *
 * 边界：仅依赖 capabilities/** 契约、blocks/semantic 类型与 agent 内部模块；不 import Vue。
 */
import type {
  ApprovalCardBlock,
  AuditBlock,
  NextActionsBlock,
  NoticeBlock,
  TimelineBlock
} from '../blocks/types';
import type { AuditObjectRef } from '../semantic/objects';
import type {
  AuditCapability,
  CapabilityContext,
  CapabilityResult
} from '../capabilities/types';
import {
  createDefaultCapabilityContext,
  getCapability,
  listCapabilities,
  validateCapabilityInput
} from '../capabilities/registry';
import { buildActionProposal } from '../capabilities/write/proposals';
import { sanitizeBlockActions } from './action-guards';
import { ApprovalExecutor } from './approval';
import {
  DEFAULT_MAX_STEPS,
  DemoPlanner,
  ModelPlanner,
  type PlanValidationResult,
  PlannerError,
  type RuntimeHistoryEntry,
  validatePlan
} from './planner';
import {
  DEFAULT_PROMPT_VERSION,
  createExternalModelProvider
} from './providers/model-provider';
import type {
  AgentEvent,
  AgentPlanner,
  AgentRun,
  AgentRunContext,
  AgentRunError,
  AgentRunMeta,
  AgentRunStatus,
  AgentRuntimeOptions,
  ModelProvider,
  PlannerInput
} from './types';

const ACTIVE_STATUSES: AgentRunStatus[] = [
  'planning',
  'calling',
  'streaming',
  'awaiting_confirm',
  'awaiting_approval',
  'executing'
];

const TERMINAL_STATUSES: AgentRunStatus[] = ['completed', 'failed', 'cancelled'];

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function errorCode(error: unknown): string | undefined {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

/** 从 dataTable 块提取前 20 行，供多轮追问做指代消解与筛选继承（B-F06） */
function extractTableRows(block: AuditBlock | undefined): Array<Record<string, unknown>> {
  if (!block) return [];
  const data = block.data as { rows?: unknown } | undefined;
  return Array.isArray(data?.rows)
    ? (data.rows.slice(0, 20) as Array<Record<string, unknown>>)
    : [];
}

function previewPrimitive(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function buildParamsPreview(params: Record<string, unknown>): Record<string, string | number | boolean> {
  const preview: Record<string, string | number | boolean> = {};
  Object.entries(params).forEach(([key, value]) => {
    preview[key] = previewPrimitive(value);
  });
  return preview;
}

function mergeRefs(run: AgentRun, refs: AuditObjectRef[] | undefined): void {
  (refs ?? []).forEach(ref => {
    if (!ref || !ref.id) return;
    const exists = run.sourceRefs.some(item => item.type === ref.type && item.id === ref.id);
    if (!exists) run.sourceRefs.push(ref);
  });
}

/** W2 能力常以无数字的小写 kebab 静态 ref 作为块级占位（如 finding-list），不能当作真实业务 ID */
const STATIC_PLACEHOLDER_IDS = new Set([
  'finding-list',
  'finding-analysis',
  'finding-high',
  'remediation-suggest',
  'remediation-dashboard',
  'remediation-total',
  'finding-total',
  'audit-capability'
]);

function isRealObjectId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const id = value.trim();
  if (!id || id === 'unknown' || STATIC_PLACEHOLDER_IDS.has(id)) return false;
  // 真实业务 ID 含数字或大写前缀（ISS-2026-001 / F-01）；纯小写 kebab 无数字视为静态占位
  if (/^[a-z]+(?:-[a-z]+)+$/.test(id) && !/\d/.test(id)) return false;
  return true;
}

function isNonEmpty(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

interface FindingContext {
  findingId?: string;
  /** 从 remediation.suggest 的 nextActions 中提取的同问题完整写参数 */
  suggestionParams?: Record<string, unknown>;
}

function findFindingIdInRefs(run: AgentRun): string | undefined {
  const hit = run.sourceRefs.find(ref => ref.type === 'finding' && isRealObjectId(ref.id));
  return hit?.id;
}

function findFindingIdInRows(record: Record<string, unknown>): string | undefined {
  if (!Array.isArray(record.rows)) return undefined;
  for (const row of record.rows as Array<Record<string, unknown>>) {
    const candidate = row.findingId ?? row.id;
    const looksLikeFinding = Boolean(row.severity || row.status || row.title || row.category);
    if (looksLikeFinding && isRealObjectId(candidate)) return String(candidate);
  }
  return undefined;
}

function findFindingIdInItems(block: AuditBlock, record: Record<string, unknown>): string | undefined {
  if (!Array.isArray(record.items)) return undefined;
  for (const item of record.items as Array<Record<string, unknown>>) {
    const sourceRef = item.sourceRef as AuditObjectRef | undefined;
    if (sourceRef?.type === 'finding' && isRealObjectId(sourceRef.id)) return sourceRef.id;
    if (block.type === 'objectCards' && item.type === 'finding' && isRealObjectId(item.id)) {
      return String(item.id);
    }
  }
  return undefined;
}

function collectCreateActionParams(
  block: AuditBlock,
  record: Record<string, unknown>
): Record<string, unknown>[] {
  if (block.type !== 'nextActions' || !Array.isArray(record.items)) return [];
  return (record.items as Array<Record<string, unknown>>)
    .filter(
      item =>
        item.kind === 'CAPABILITY' &&
        item.capabilityId === 'audit.remediation.create' &&
        item.params &&
        typeof item.params === 'object' &&
        !Array.isArray(item.params)
    )
    .map(item => item.params as Record<string, unknown>);
}

interface BlockExtraction {
  findingId?: string;
  createParams: Record<string, unknown>[];
}

function extractFromBlock(block: AuditBlock): BlockExtraction {
  const data = (block as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return { createParams: [] };
  const record = data as Record<string, unknown>;
  return {
    findingId:
      block.type === 'dataTable'
        ? findFindingIdInRows(record)
        : findFindingIdInItems(block, record),
    createParams: collectCreateActionParams(block, record)
  };
}

/** 同一 finding 可能在多个块出现 create 动作（list 块仅带 findingId，suggest 块带完整建议），聚合补全 */
function mergeSuggestionParams(
  findingId: string | undefined,
  candidates: Record<string, unknown>[]
): Record<string, unknown> | undefined {
  const matched = findingId ? candidates.filter(params => params.findingId === findingId) : [];
  const pool = matched.length ? matched : candidates.slice(0, 1);
  const merged: Record<string, unknown> = {};
  pool.forEach(params => {
    Object.entries(params).forEach(([key, value]) => {
      if (!isNonEmpty(merged[key]) && isNonEmpty(value)) merged[key] = value;
    });
  });
  return Object.keys(merged).length ? merged : undefined;
}

/**
 * S5 写操作上下文补齐：静态计划不含 findingId。
 * 依次从 result.sourceRefs、dataTable rows、risk/object items.sourceRef、
 * nextActions 的 create 动作参数中提取真实问题 ID，并尽量补齐建议的责任人/期限/措施。
 */
function extractFindingContext(run: AgentRun): FindingContext {
  let findingId = findFindingIdInRefs(run);
  const createActionParams: Record<string, unknown>[] = [];
  run.blocks.forEach(block => {
    const extracted = extractFromBlock(block);
    if (!findingId && extracted.findingId) findingId = extracted.findingId;
    createActionParams.push(...extracted.createParams);
  });

  if (!findingId) {
    // 兜底：保留任务书口径，取首个 finding ref（可能为静态占位，审批执行时由能力报错）
    const anyRef = run.sourceRefs.find(ref => ref.type === 'finding' && ref.id);
    if (anyRef) findingId = anyRef.id;
  }

  return { findingId, suggestionParams: mergeSuggestionParams(findingId, createActionParams) };
}

function findApprovalCard(
  run: AgentRun,
  proposal: NonNullable<AgentRun['pendingProposal']>
): ApprovalCardBlock | undefined {
  return (
    run.blocks.find(
      (block): block is ApprovalCardBlock =>
        block.type === 'approvalCard' && block.data.idempotencyKey === proposal.idempotencyKey
    ) ??
    run.blocks.find(
      (block): block is ApprovalCardBlock =>
        block.type === 'approvalCard' && block.data.capabilityId === proposal.capabilityId
    )
  );
}

function buildApprovalCard(
  run: AgentRun,
  step: AgentRun['plan'][number],
  proposal: NonNullable<AgentRun['pendingProposal']>
): ApprovalCardBlock {
  return {
    id: `blk-approval-${run.id}-${step.stepId}`,
    type: 'approvalCard',
    version: '1',
    // v1.1 示例 B 标题口径与 W3 既有“写操作待确认”文案兼容
    title:
      proposal.capabilityId === 'audit.remediation.create'
        ? '写操作待确认｜发起整改任务（需要审批）'
        : '写操作待确认',
    dataReady: true,
    sourceRefs: proposal.sourceRefs,
    fallbackRoute: proposal.approvalRoute,
    actions: [],
    data: {
      capabilityId: proposal.capabilityId,
      actionLabel: proposal.actionLabel,
      paramsPreview: proposal.paramsPreview,
      params: proposal.params,
      riskLevel: proposal.riskLevel,
      approvalRoute: proposal.approvalRoute,
      idempotencyKey: proposal.idempotencyKey,
      state: 'pending',
      applicant: run.context?.actor?.name
    }
  };
}

function buildErrorNotice(run: AgentRun, error: AgentRunError): NoticeBlock {
  return {
    id: `blk-error-${run.id}`,
    type: 'notice',
    version: '1',
    title: '运行失败',
    dataReady: false,
    sourceRefs: [],
    fallbackRoute: '/audit/dashboard',
    data: {
      level: 'error',
      text: `[${error.code}] ${error.message}${error.retryable ? '（可重试）' : ''}`,
      actions: [
        { id: 'legacy-dashboard', label: '打开 AI 原生页面', kind: 'ROUTE', route: '/audit/dashboard' },
        ...(error.retryable
          ? [{ id: 'retry-run', label: '重试', kind: 'ASK' as const, prompt: run.prompt }]
          : [])
      ]
    }
  };
}

export class DemoAgentRuntime {
  readonly mode: 'demo' | 'model';

  protected readonly planner: AgentPlanner;
  protected readonly provider?: ModelProvider;
  protected readonly maxSteps: number;
  protected readonly stepTimeoutMs: number;
  protected readonly defaultContext?: AgentRunContext;
  protected readonly injectedCaps: Map<string, AuditCapability> | null;
  protected readonly nowFn: () => string;

  private readonly runs = new Map<string, AgentRun>();
  private readonly listeners = new Set<(event: AgentEvent, run: AgentRun) => void>();
  private readonly controllers = new Map<string, AbortController>();
  private readonly approvalExecutor: ApprovalExecutor;
  private capabilityIdsCache: Set<string> | null = null;
  private seq = 0;

  constructor(options: AgentRuntimeOptions = {}) {
    this.mode = options.mode ?? 'demo';
    this.maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
    this.stepTimeoutMs = options.stepTimeoutMs ?? 15000;
    this.defaultContext = options.context;
    this.nowFn = options.now ?? (() => new Date().toISOString());
    this.provider = options.provider;
    this.injectedCaps = options.capabilities ? new Map(options.capabilities.map(c => [c.id, c])) : null;
    this.planner = options.planner ?? new DemoPlanner();
    this.approvalExecutor = new ApprovalExecutor({ now: this.nowFn });
  }

  /* ---------------- 订阅与查询 ---------------- */

  subscribe(listener: (event: AgentEvent, run: AgentRun) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getRun(runId: string): AgentRun | undefined {
    return this.runs.get(runId);
  }

  getRuns(): AgentRun[] {
    return [...this.runs.values()];
  }

  getActiveRun(): AgentRun | undefined {
    const all = [...this.runs.values()];
    for (let i = all.length - 1; i >= 0; i -= 1) {
      if (ACTIVE_STATUSES.includes(all[i].status)) return all[i];
    }
    return undefined;
  }

  reset(): void {
    this.controllers.forEach(controller => {
      try {
        controller.abort();
      } catch {
        /* 已释放的 controller 忽略 */
      }
    });
    this.controllers.clear();
    this.runs.clear();
    this.approvalExecutor.reset();
    this.seq = 0;
  }

  /* ---------------- 运行入口 ---------------- */

  async start(prompt: string, context?: AgentRunContext): Promise<AgentRun> {
    const run = this.createRun(prompt, context);
    this.emit(run, {
      type: 'run.started',
      runId: run.id,
      prompt: run.prompt,
      at: this.nowFn()
    });

    if (!run.prompt.trim()) {
      this.transition(run, 'planning');
      this.failRun(run, { code: 'INVALID_INPUT', message: '任务内容不能为空', retryable: false });
      return run;
    }

    const controller = new AbortController();
    this.controllers.set(run.id, controller);
    try {
      const proceed = await this.beforeExecute(run);
      if (proceed === false) return run;
      if (run.status === 'cancelled' || controller.signal.aborted) return run;
      await this.executeRun(run, controller.signal);
    } catch (error) {
      if (run.status === 'cancelled') return run;
      this.failRun(run, { code: 'RUNTIME_ERROR', message: errorMessage(error), retryable: true });
    } finally {
      this.controllers.delete(run.id);
    }
    return run;
  }

  /** 子类钩子：模型态可用性检查等；返回 false 表示已产出终态，不再进入计划执行 */
  // 基类默认实现不依赖实例状态，子类覆盖
  // eslint-disable-next-line class-methods-use-this
  protected async beforeExecute(_run: AgentRun): Promise<boolean> {
    return true;
  }

  async retry(runId: string): Promise<AgentRun> {
    const oldRun = this.runs.get(runId);
    if (!oldRun) {
      throw new Error(`RUN_NOT_FOUND: ${runId}`);
    }
    return this.start(oldRun.prompt, oldRun.context ? { ...oldRun.context } : undefined);
  }

  cancel(runId?: string): boolean {
    const run = runId ? this.runs.get(runId) : this.getActiveRun();
    if (!run) return false;
    if (TERMINAL_STATUSES.includes(run.status)) return false;

    this.controllers.get(run.id)?.abort();

    if (
      run.pendingProposal &&
      (run.status === 'awaiting_confirm' || run.status === 'awaiting_approval')
    ) {
      this.approvalExecutor.cancel(run.pendingProposal.id, '用户取消');
      this.updateApprovalCard(run, run.pendingProposal, { state: 'cancelled' });
      const record = this.approvalExecutor.get(run.pendingProposal.id);
      if (record) run.approvals = [record];
      run.pendingProposal = undefined;
      run.summary = '已取消，未执行写操作。';
    } else {
      run.summary = '运行已取消，已保留已生成的块。';
    }

    this.transition(run, 'cancelled');
    this.emit(run, { type: 'run.cancelled', runId: run.id, at: this.nowFn() });
    this.finishMeta(run);
    return true;
  }

  /* ---------------- 审批操作 ---------------- */

  confirmProposal(runId: string): void {
    const run = this.requireRun(runId);
    const proposal = run.pendingProposal;
    if (run.status !== 'awaiting_confirm' || !proposal) return;

    const record = this.approvalExecutor.confirm(proposal.id);
    run.approvals = [record];
    this.updateApprovalCard(run, proposal, { state: 'confirmed' });
    this.transition(run, 'awaiting_approval');
  }

  async approveProposal(runId: string, approver?: string): Promise<AgentRun> {
    const run = this.requireRun(runId);
    const proposal = run.pendingProposal;
    if (!proposal) return run;

    // 并发重复审批：首次执行尚未结束时直接返回当前 run，不重复发事件、不再次 execute
    if (run.status === 'executing') return run;

    if (run.status !== 'awaiting_approval') {
      // 必须先 confirmProposal；非法状态下不执行写能力
      return run;
    }

    // 幂等重放：同一 idempotencyKey 已执行（含先前 run 重试产生的新提案）→ 绝不再次 execute、不新增 timeline/块
    if (this.approvalExecutor.hasExecuted(proposal.idempotencyKey)) {
      this.updateApprovalCard(run, proposal, { state: 'executed' });
      const cachedRecord = this.approvalExecutor.get(proposal.id);
      if (cachedRecord) run.approvals = [cachedRecord];
      run.pendingProposal = undefined;
      this.completeRun(run, '该写操作已执行过（幂等命中），未重复执行。');
      return run;
    }

    const capability = this.resolveCapability(proposal.capabilityId);
    if (!capability) {
      this.failRun(run, {
        code: 'PLAN_INVALID',
        message: `写能力未注册：${proposal.capabilityId}`,
        retryable: false
      });
      return run;
    }
    const step = run.plan.find(item => item.capabilityId === proposal.capabilityId);
    const stepId = step?.stepId ?? 's-write';
    const signal = this.controllers.get(run.id)?.signal;

    this.transition(run, 'executing');
    this.updateApprovalCard(run, proposal, { state: 'approved' });
    this.emit(run, {
      type: 'tool.started',
      runId: run.id,
      stepId,
      capabilityId: capability.id,
      at: this.nowFn()
    });

    let outcome;
    try {
      outcome = await this.approvalExecutor.approve(proposal.id, {
        approver,
        signal,
        executeWrite: async writeProposal => {
          // E-04：把实际审批人/申请人随写参数透传给能力，供其 timeline 六要素留痕
          const approvalRecord = this.approvalExecutor.get(writeProposal.id);
          const effectiveApprover = approver ?? approvalRecord?.approver ?? '当前审批人';
          const effectiveApplicant =
            run.context?.actor?.name ?? approvalRecord?.applicant ?? '当前申请人';
          return this.invokeCapability({
            capability,
            input: {
              ...writeProposal.params,
              idempotencyKey: writeProposal.idempotencyKey,
              approver: effectiveApprover,
              applicant: effectiveApplicant
            },
            run,
            signal
          });
        }
      });
    } catch (error) {
      this.updateApprovalCard(run, proposal, { state: 'failed' });
      this.failRun(run, {
        code: 'WRITE_FAILED',
        message: `写操作执行异常：${errorMessage(error)}`,
        retryable: true
      });
      return run;
    }

    if (!outcome.ok || !outcome.result) {
      this.updateApprovalCard(run, proposal, { state: 'failed' });
      this.failRun(run, {
        code: 'WRITE_FAILED',
        message: outcome.error ?? '写操作执行失败，可修正后重试',
        retryable: true
      });
      return run;
    }

    const result = outcome.result;
    this.emit(run, {
      type: 'tool.completed',
      runId: run.id,
      stepId,
      capabilityId: capability.id,
      result,
      at: this.nowFn()
    });
    mergeRefs(run, result.sourceRefs);
    this.upsertResultBlocks(run, stepId, result.blocks);
    this.ensureTimelineBlock(run, proposal, { result, approver });
    this.updateApprovalCard(run, proposal, { state: 'executed' });

    const record = this.approvalExecutor.get(proposal.id);
    if (record) run.approvals = [record];
    run.pendingProposal = undefined;

    this.completeRun(run, '审批通过并已执行（仅一次；前端演示内存态，刷新后复位），操作已留痕。');
    return run;
  }

  async rejectProposal(runId: string, reason?: string): Promise<AgentRun> {
    const run = this.requireRun(runId);
    const proposal = run.pendingProposal;
    if (!proposal) return run;
    if (run.status !== 'awaiting_confirm' && run.status !== 'awaiting_approval') {
      return run;
    }

    this.approvalExecutor.reject(proposal.id, reason);
    this.updateApprovalCard(run, proposal, { state: 'rejected' });
    const record = this.approvalExecutor.get(proposal.id);
    if (record) run.approvals = [record];
    run.pendingProposal = undefined;
    // v1.1 示例 B：用户拒绝 → run.completed（summary 说明未执行），不发 run.cancelled、不调写能力
    this.completeRun(run, reason ? `已拒绝，未执行写操作：${reason}` : '已拒绝，未执行写操作。');
    return run;
  }

  /* ---------------- 计划准备与步骤执行 ---------------- */

  private async executeRun(run: AgentRun, signal: AbortSignal): Promise<void> {
    const plan = await this.preparePlan(run, signal);
    if (!plan) return;

    // 计划步骤必须严格串行：能力顺序、WRITE 中断与块逐块渲染均依赖该顺序
    for (let index = 0; index < plan.length; index += 1) {
      if (signal.aborted) {
        this.cancel(run.id);
        return;
      }
      // eslint-disable-next-line no-await-in-loop
      const outcome = await this.executeStep(run, plan[index], signal);
      if (outcome === 'stop') return;
    }

    this.completeRun(run, `已完成 ${plan.length} 个分析步骤，结果见画布块。`);
  }

  /**
   * 构造多轮历史（B-F06）：最近 6 个前序 run 的 prompt/summary/计划能力/参数/表格行/块标题。
   * runtime 单例在同一工作台生命周期内保留全部 run；UI 注入的 context.historySummary 作为兜底文本。
   */
  private buildPlannerHistory(run: AgentRun): PlannerInput['history'] {
    const prior = [...this.runs.values()]
      .filter(item => item.id !== run.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-6);

    const entries: RuntimeHistoryEntry[] = prior.map(item => {
      const tableBlock = item.blocks.find(block => block.type === 'dataTable');
      return {
        prompt: item.prompt,
        summary: item.summary,
        capabilityIds: item.plan.map(step => step.capabilityId),
        steps: item.plan.map(step => ({ ...step, args: { ...step.args } })),
        args: item.plan[0] ? { ...item.plan[0].args } : {},
        rows: extractTableRows(tableBlock),
        blockTitles: item.blocks
          .map(block => block.title)
          .filter((title): title is string => Boolean(title)),
        status: item.status
      };
    });

    if (!entries.length) {
      const contextWithSummary = run.context as
        | (AgentRunContext & { historySummary?: unknown })
        | undefined;
      const historySummary = contextWithSummary?.historySummary;
      if (typeof historySummary === 'string' && historySummary.trim()) {
        entries.push({ prompt: historySummary, capabilityIds: [] });
      }
    }
    return entries as PlannerInput['history'];
  }

  /** 返回校验通过的计划；终态（失败/无匹配）已在内部处理时返回 null */
  private async preparePlan(run: AgentRun, signal: AbortSignal): Promise<AgentRun['plan'] | null> {
    this.transition(run, 'planning');

    const plannerInput: PlannerInput = {
      prompt: run.prompt,
      context: run.context,
      capabilities: this.listCapabilitySummaries(),
      history: this.buildPlannerHistory(run),
      signal
    };

    let plan: AgentRun['plan'];
    try {
      plan = await this.planner.plan(plannerInput);
    } catch (error) {
      // 取消优先：cancel() 已发 run.cancelled，之后不得再产生 notice/failed 事件
      if (signal.aborted || run.status === 'cancelled') return null;
      if (error instanceof PlannerError && error.code === 'NO_MATCH') {
        this.completeNoMatch(run);
        return null;
      }
      const code = error instanceof PlannerError ? error.code : 'PLAN_INVALID';
      this.failRun(run, {
        code,
        message: errorMessage(error),
        retryable: code !== 'PLAN_TOO_LONG'
      });
      return null;
    }

    if (signal.aborted || run.status === 'cancelled') return null;

    if (!Array.isArray(plan) || plan.length === 0) {
      this.completeNoMatch(run);
      return null;
    }

    const availableIds = this.listCapabilitySummaries().map(item => item.id);
    const validatedPlan = await this.validateAndRepairPlan(run, {
      plannerInput,
      plan,
      availableIds,
      signal
    });
    if (!validatedPlan) return null;

    run.plan = validatedPlan;
    if (run.meta) run.meta.stepCount = run.plan.length;
    this.emit(run, {
      type: 'plan.created',
      runId: run.id,
      plan: run.plan,
      at: this.nowFn()
    });
    return run.plan;
  }

  /** 校验计划；超长直接失败，其余非法计划在 planner 支持时修复 1 次；终态已写时返回 null */
  private async validateAndRepairPlan(
    run: AgentRun,
    options: {
      plannerInput: PlannerInput;
      plan: AgentRun['plan'];
      availableIds: string[];
      signal: AbortSignal;
    }
  ): Promise<AgentRun['plan'] | null> {
    const { plannerInput, plan, availableIds, signal } = options;
    let validation = validatePlan(plan, { maxSteps: this.maxSteps, availableIds });
    if (validation.ok && validation.plan) return validation.plan;

    if (validation.code === 'PLAN_TOO_LONG') {
      this.failRun(run, {
        code: 'PLAN_TOO_LONG',
        message: validation.errors.join('；'),
        retryable: false
      });
      return null;
    }

    // 仅当 planner 声明支持 repair 时，runtime 层再给 1 次修复机会
    if ((this.planner as { supportsRepair?: boolean }).supportsRepair === true) {
      const repairedValidation = await this.tryRepairPlan(plannerInput, validation, availableIds);
      if (repairedValidation?.ok && repairedValidation.plan) {
        validation = repairedValidation;
        if (run.meta) run.meta.repairedPlan = true;
      }
    }

    if (signal.aborted || run.status === 'cancelled') return null;

    if (!validation.ok || !validation.plan) {
      this.failRun(run, {
        code: validation.code ?? 'PLAN_INVALID',
        message: validation.errors.join('；'),
        retryable: true
      });
      return null;
    }
    return validation.plan;
  }

  /** runtime 层计划修复重试 1 次；planner 抛错时返回非法校验结果而非向外抛 */
  private async tryRepairPlan(
    plannerInput: PlannerInput,
    failedValidation: PlanValidationResult,
    availableIds: string[]
  ): Promise<PlanValidationResult> {
    try {
      const repaired = await this.planner.plan({
        ...plannerInput,
        repairHint: failedValidation.errors
      });
      return validatePlan(repaired, { maxSteps: this.maxSteps, availableIds });
    } catch (error) {
      return { ok: false, errors: [errorMessage(error)], code: 'PLAN_INVALID' };
    }
  }

  /** 执行单个步骤；'stop' 表示 run 已进入终态或等待审批，调用方必须停止循环 */
  private async executeStep(
    run: AgentRun,
    step: AgentRun['plan'][number],
    signal: AbortSignal
  ): Promise<'continue' | 'stop'> {
    const capability = this.resolveCapability(step.capabilityId);
    if (!capability) {
      this.failRun(run, {
        code: 'PLAN_INVALID',
        message: `能力未注册：${step.capabilityId}`,
        retryable: false
      });
      return 'stop';
    }

    // v1.1 B.2.1/B.3：仅 kind==='WRITE' 进入审批提案；非 WRITE 能力不得产生 actionProposal
    if (capability.kind === 'WRITE') {
      this.handleWriteStep(run, step, capability);
      return 'stop';
    }

    if (capability.requiresApproval === true) {
      this.failRun(run, {
        code: 'PLAN_INVALID',
        message: `能力 ${capability.id} 的 kind=${capability.kind} 非 WRITE，不得声明 requiresApproval 写提案`,
        retryable: false
      });
      return 'stop';
    }

    const inputCheck = validateCapabilityInput(capability, step.args);
    if (!inputCheck.ok) {
      this.failRun(run, {
        code: 'INVALID_INPUT',
        message: `能力 ${capability.id} 输入校验失败：${inputCheck.errors.join('；')}`,
        retryable: false
      });
      return 'stop';
    }

    this.transition(run, 'calling');
    this.emit(run, {
      type: 'tool.started',
      runId: run.id,
      stepId: step.stepId,
      capabilityId: capability.id,
      at: this.nowFn()
    });

    let result: CapabilityResult;
    try {
      result = await this.invokeCapability({ capability, input: step.args, run, signal });
    } catch (error) {
      if (signal.aborted || isAbortError(error)) {
        this.cancel(run.id);
        return 'stop';
      }
      const code = errorCode(error) === 'CAPABILITY_TIMEOUT' ? 'CAPABILITY_TIMEOUT' : 'CAPABILITY_ERROR';
      this.failRun(run, {
        code,
        message: `能力 ${capability.id} 执行失败：${errorMessage(error)}`,
        retryable: true
      });
      return 'stop';
    }

    // 能力在取消信号后才返回：立即停止，不得补发 tool.completed/block 事件
    if (signal.aborted) {
      this.cancel(run.id);
      return 'stop';
    }

    this.emit(run, {
      type: 'tool.completed',
      runId: run.id,
      stepId: step.stepId,
      capabilityId: capability.id,
      result,
      at: this.nowFn()
    });

    this.transition(run, 'streaming');
    mergeRefs(run, result.sourceRefs);
    this.upsertResultBlocks(run, step.stepId, result.blocks);
    return 'continue';
  }

  /* ---------------- WRITE 提案与审批卡 ---------------- */

  private handleWriteStep(
    run: AgentRun,
    step: AgentRun['plan'][number],
    capability: AuditCapability
  ): void {
    // 上下文补齐：S5 create 静态计划不含 findingId，从已产生结果（refs/表格行/建议动作）提取
    const mergedArgs: Record<string, unknown> = { ...step.args };
    const findingContext = extractFindingContext(run);
    if (!isNonEmpty(mergedArgs.findingId) && findingContext.findingId) {
      mergedArgs.findingId = findingContext.findingId;
    }
    // 用 remediation.suggest 产出的同问题建议参数补齐责任人/期限/措施等（仅补缺失键）
    if (findingContext.suggestionParams) {
      Object.entries(findingContext.suggestionParams).forEach(([key, value]) => {
        if (!isNonEmpty(mergedArgs[key]) && isNonEmpty(value)) mergedArgs[key] = value;
      });
    }

    // 缺少 findingId 不提前判死：仍生成 approvalCard 展示，审批执行时由能力返回 dataReady:false/失败
    const inputCheck = validateCapabilityInput(capability, mergedArgs);
    const blockingErrors = inputCheck.ok
      ? []
      : inputCheck.errors.filter(message => !/findingId/i.test(message));
    if (blockingErrors.length > 0) {
      this.failRun(run, {
        code: 'INVALID_INPUT',
        message: `写能力 ${capability.id} 输入校验失败：${blockingErrors.join('；')}`,
        retryable: false
      });
      return;
    }

    const proposal = buildActionProposal(capability.id, mergedArgs, {
      reason: step.reason,
      sourceRefs: [...run.sourceRefs]
    });
    this.normalizeProposal(proposal, capability, mergedArgs);

    const record = this.approvalExecutor.register(proposal, run.context?.actor?.name);
    run.approvals = [record];
    run.pendingProposal = proposal;

    const card = buildApprovalCard(run, step, proposal);
    this.upsertBlock(run, card);
    this.emit(run, {
      type: 'approval.required',
      runId: run.id,
      proposal,
      at: this.nowFn()
    });
    this.transition(run, 'awaiting_confirm');
  }

  private normalizeProposal(
    proposal: ReturnType<typeof buildActionProposal>,
    capability: AuditCapability,
    mergedArgs: Record<string, unknown>
  ): void {
    if (!proposal.id) proposal.id = `prop-${capability.id}-${this.seq}`;
    if (!proposal.params || typeof proposal.params !== 'object') proposal.params = { ...mergedArgs };
    if (!proposal.paramsPreview || Object.keys(proposal.paramsPreview).length === 0) {
      proposal.paramsPreview = buildParamsPreview(proposal.params);
    }
    if (!Array.isArray(proposal.sourceRefs)) proposal.sourceRefs = [];
    if (!proposal.idempotencyKey) {
      const findingId = typeof proposal.params.findingId === 'string' ? proposal.params.findingId : 'auto';
      proposal.idempotencyKey = `${capability.id}:${findingId}:${this.nowFn().slice(0, 10)}`;
    }
    if (!proposal.approvalRoute) proposal.approvalRoute = '/audit/remediation/dashboard';
    if (!proposal.actionLabel) proposal.actionLabel = capability.title;
    if (!proposal.riskLevel) proposal.riskLevel = 'MID';
  }

  private updateApprovalCard(
    run: AgentRun,
    proposal: NonNullable<AgentRun['pendingProposal']>,
    patch: Partial<ApprovalCardBlock['data']>
  ): void {
    const card = findApprovalCard(run, proposal);
    if (!card) return;
    card.data = { ...card.data, ...patch };
    this.upsertBlock(run, card);
  }

  private ensureTimelineBlock(
    run: AgentRun,
    proposal: NonNullable<AgentRun['pendingProposal']>,
    options: { result: CapabilityResult; approver?: string }
  ): void {
    const { result, approver } = options;
    const hasTimeline = (result.blocks ?? []).some(block => block.type === 'timeline');
    if (hasTimeline) return;

    const findingId =
      typeof proposal.params.findingId === 'string' ? proposal.params.findingId : undefined;
    const approvalRecord = this.approvalExecutor.get(proposal.id);
    const effectiveApprover = approver ?? approvalRecord?.approver ?? '当前审批人';
    const effectiveApplicant =
      run.context?.actor?.name ?? approvalRecord?.applicant ?? '当前申请人';
    // E-04 六要素：applicant/approver/at/objectId/action/result（actor/detail 保留兼容）
    const item = {
      at: this.nowFn(),
      actor: effectiveApprover,
      action: '审批通过并执行写操作',
      detail: `${proposal.actionLabel}；幂等键 ${proposal.idempotencyKey}`,
      objectId: findingId ?? proposal.sourceRefs[0]?.id,
      applicant: effectiveApplicant,
      approver: effectiveApprover,
      result: '审批通过并执行写操作（仅一次，幂等键已留痕）'
    };
    const timeline: TimelineBlock = {
      id: `blk-timeline-${run.id}-${proposal.id}`,
      type: 'timeline',
      version: '1',
      title: '操作留痕',
      dataReady: true,
      sourceRefs: proposal.sourceRefs,
      data: {
        // W4 将为 TimelineItem 增加 applicant/approver/result 可选字段；此处先按宽松结构写入
        items: [item] as unknown as TimelineBlock['data']['items']
      }
    };
    this.upsertBlock(run, timeline);
  }

  /* ---------------- 能力调用（超时/取消/上下文） ---------------- */

  private resolveCapability(id: string): AuditCapability | undefined {
    if (this.injectedCaps) return this.injectedCaps.get(id);
    return getCapability(id);
  }

  private listCapabilitySummaries(): PlannerInput['capabilities'] {
    const capabilities = this.injectedCaps
      ? [...this.injectedCaps.values()]
      : listCapabilities();
    return capabilities.map(capability => ({
      id: capability.id,
      title: capability.title,
      description: capability.description,
      kind: capability.kind
    }));
  }

  /** 已注册能力 ID 集合（动作校验用；注入能力时以注入表为准） */
  private availableCapabilityIds(): Set<string> {
    if (!this.capabilityIdsCache) {
      this.capabilityIdsCache = this.injectedCaps
        ? new Set(this.injectedCaps.keys())
        : new Set(listCapabilities().map(capability => capability.id));
    }
    return this.capabilityIdsCache;
  }

  private buildCapabilityContext(run: AgentRun, signal?: AbortSignal): CapabilityContext {
    const overrides: Partial<CapabilityContext> = {
      source: 'demo',
      now: this.nowFn,
      actor: run.context?.actor,
      locale: run.context?.locale,
      signal
    };
    try {
      return createDefaultCapabilityContext(overrides);
    } catch {
      return {
        source: 'demo',
        repo: undefined,
        now: this.nowFn,
        actor: run.context?.actor,
        locale: run.context?.locale,
        signal
      };
    }
  }

  private invokeCapability(options: {
    capability: AuditCapability;
    input: unknown;
    run: AgentRun;
    signal?: AbortSignal;
  }): Promise<CapabilityResult> {
    const { capability, input, run, signal } = options;
    const context = this.buildCapabilityContext(run, signal);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error(`能力 ${capability.id} 执行超过 ${this.stepTimeoutMs}ms 未返回`);
        (error as Error & { code?: string }).code = 'CAPABILITY_TIMEOUT';
        reject(error);
      }, this.stepTimeoutMs);
    });

    const abortPromise = new Promise<never>((_, reject) => {
      if (!signal) return;
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      signal.addEventListener(
        'abort',
        () => reject(new DOMException('Aborted', 'AbortError')),
        { once: true }
      );
    });

    return Promise.race([
      capability.execute(input, context),
      timeoutPromise,
      abortPromise
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  /* ---------------- 块/事件/终态 ---------------- */

  protected upsertBlock(run: AgentRun, rawBlock: AuditBlock): void {
    // v1.1 B.2.3：入画布前统一清洗动作（CAPABILITY/ROUTE/ASK 合法性），非法动作剔除
    const block = sanitizeBlockActions(rawBlock, {
      capabilityIds: this.availableCapabilityIds()
    });
    const index = run.blocks.findIndex(item => item.id === block.id);
    if (index >= 0) run.blocks[index] = block;
    else run.blocks.push(block);
    this.emit(run, { type: 'block.upsert', runId: run.id, block, at: this.nowFn() });
  }

  private upsertResultBlocks(
    run: AgentRun,
    stepId: string,
    blocks: AuditBlock[] | undefined
  ): void {
    (blocks ?? []).forEach((rawBlock, index) => {
      const block: AuditBlock =
        rawBlock && typeof rawBlock.id === 'string' && rawBlock.id
          ? rawBlock
          : { ...rawBlock, id: `blk-${run.id}-${stepId}-${index}` };
      mergeRefs(run, block.sourceRefs);
      this.upsertBlock(run, block);
    });
  }

  private emit(run: AgentRun, event: AgentEvent): void {
    const timestamped: AgentEvent =
      'at' in event && event.at ? event : ({ ...event, at: this.nowFn() } as AgentEvent);
    run.events.push(timestamped);
    run.updatedAt = this.nowFn();
    this.listeners.forEach(listener => {
      try {
        listener(timestamped, run);
      } catch {
        /* 订阅者异常不得影响运行时状态机 */
      }
    });
  }

  protected transition(run: AgentRun, to: AgentRunStatus): void {
    if (run.status === to) return;
    const from = run.status;
    run.status = to;
    run.updatedAt = this.nowFn();
    this.emit(run, {
      type: 'state.changed',
      runId: run.id,
      from,
      to,
      at: this.nowFn()
    });
  }

  private createRun(prompt: string, context?: AgentRunContext): AgentRun {
    const now = this.nowFn();
    this.seq += 1;
    const id = `run-${Date.now().toString(36)}-${this.seq.toString(36)}`;
    const mergedContext: AgentRunContext = {
      ...(this.defaultContext ?? {}),
      ...(context ?? {})
    };
    const meta: AgentRunMeta = {
      mode: this.mode,
      planner: this.planner.id,
      startedAt: now,
      ...(this.provider
        ? {
            provider: this.provider.id,
            model: this.provider.model,
            promptVersion: DEFAULT_PROMPT_VERSION
          }
        : {})
    };
    const run: AgentRun = {
      id,
      prompt: String(prompt ?? ''),
      status: 'idle',
      plan: [],
      events: [],
      blocks: [],
      sourceRefs: [],
      createdAt: now,
      updatedAt: now,
      context: mergedContext,
      meta,
      approvals: [],
      retryable: false
    };
    this.runs.set(id, run);
    return run;
  }

  private requireRun(runId: string): AgentRun {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    return run;
  }

  private finishMeta(run: AgentRun): void {
    run.updatedAt = this.nowFn();
    if (run.meta) {
      run.meta.completedAt = run.updatedAt;
      const started = Date.parse(run.meta.startedAt);
      if (!Number.isNaN(started)) run.meta.elapsedMs = Date.now() - started;
    }
  }

  private completeRun(run: AgentRun, summary: string): void {
    run.summary = summary;
    this.transition(run, 'completed');
    this.finishMeta(run);
    this.emit(run, {
      type: 'run.completed',
      runId: run.id,
      summary,
      at: this.nowFn()
    });
  }

  protected failRun(
    run: AgentRun,
    error: AgentRunError & { notice?: boolean }
  ): void {
    if (run.status === 'cancelled') return;
    run.error = { code: error.code, message: error.message, retryable: error.retryable };
    run.retryable = error.retryable;
    if (error.notice !== false) {
      this.upsertBlock(run, buildErrorNotice(run, error));
    }
    this.transition(run, 'failed');
    this.finishMeta(run);
    this.emit(run, {
      type: 'run.failed',
      runId: run.id,
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      at: this.nowFn()
    });
  }

  private completeNoMatch(run: AgentRun): void {
    const notice: NoticeBlock = {
      id: `blk-notice-${run.id}`,
      type: 'notice',
      version: '1',
      title: '未找到可执行能力',
      dataReady: false,
      sourceRefs: [],
      fallbackRoute: '/audit/dashboard',
      data: {
        level: 'info',
        text: `未在本地能力目录中匹配到可执行的审计任务（“${run.prompt.slice(0, 80)}”）。可换个说法，或打开全部 AI 页面继续操作。`,
        actions: [
          { id: 'legacy-dashboard', label: '打开全部 AI 页面', kind: 'ROUTE', route: '/audit/dashboard' },
          { id: 'legacy-special', label: '浏览专项目录', kind: 'ROUTE', route: '/audit/special/center' }
        ]
      }
    };
    const nextActions: NextActionsBlock = {
      id: `blk-next-${run.id}`,
      type: 'nextActions',
      version: '1',
      title: '建议下一步',
      dataReady: true,
      sourceRefs: [],
      data: {
        items: [
          { label: '查看全局概览', kind: 'CAPABILITY', capabilityId: 'audit.overview.get' },
          { label: '风险列表', kind: 'CAPABILITY', capabilityId: 'audit.risk.list' },
          { label: '专项目录', kind: 'ROUTE', route: '/audit/special/center' },
          { label: '全部 AI 页面', kind: 'ROUTE', route: '/audit/dashboard' }
        ]
      }
    };
    this.upsertBlock(run, notice);
    this.upsertBlock(run, nextActions);
    run.summary = '未匹配到可执行能力，已提供 AI 页面入口，未假装完成。';
    this.transition(run, 'completed');
    this.finishMeta(run);
    this.emit(run, {
      type: 'run.completed',
      runId: run.id,
      summary: run.summary,
      at: this.nowFn()
    });
  }
}

/* ------------------------------------------------------------------ */
/* ModelAgentRuntime：复用同一状态机，仅替换 planner/provider            */
/* ------------------------------------------------------------------ */

export class ModelAgentRuntime extends DemoAgentRuntime {
  private readonly modelProvider: ModelProvider;

  constructor(options: AgentRuntimeOptions = {}) {
    const provider = options.provider ?? createExternalModelProvider(undefined);
    super({
      ...options,
      mode: 'model',
      provider,
      planner:
        options.planner ??
        new ModelPlanner(provider, {
          maxSteps: options.maxSteps ?? DEFAULT_MAX_STEPS,
          promptVersion: DEFAULT_PROMPT_VERSION
        })
    });
    this.modelProvider = provider;
  }

  protected override async beforeExecute(run: AgentRun): Promise<boolean> {
    let available = false;
    try {
      available = this.modelProvider.available();
    } catch {
      available = false;
    }
    if (available) return true;

    this.transition(run, 'planning');
    const notice: NoticeBlock = {
      id: `blk-model-unavailable-${run.id}`,
      type: 'notice',
      version: '1',
      title: '模型服务暂不可用',
      dataReady: false,
      sourceRefs: [],
      fallbackRoute: '/audit/dashboard',
      data: {
        level: 'warn',
        text: `模型提供方 ${this.modelProvider.id}（${this.modelProvider.model}）当前不可用，未发起任何模型请求。已为你保留 AI 原生入口，可切换 Demo 模式或打开 AI 原生工作台继续工作。`,
        actions: [
          { id: 'legacy-dashboard', label: '打开全部 AI 页面', kind: 'ROUTE', route: '/audit/dashboard' },
          { id: 'legacy-special', label: '浏览专项目录', kind: 'ROUTE', route: '/audit/special/center' }
        ]
      }
    };
    const nextActions: NextActionsBlock = {
      id: `blk-model-next-${run.id}`,
      type: 'nextActions',
      version: '1',
      title: 'AI 页面入口',
      dataReady: true,
      sourceRefs: [],
      data: {
        items: [
          { label: '全部 AI 页面', kind: 'ROUTE', route: '/audit/dashboard' },
          { label: '专项目录', kind: 'ROUTE', route: '/audit/special/center' },
          { label: '我的任务', kind: 'CAPABILITY', capabilityId: 'audit.task.my' }
        ]
      }
    };
    this.upsertBlock(run, notice);
    this.upsertBlock(run, nextActions);
    this.failRun(run, {
      code: 'MODEL_UNAVAILABLE',
      message: `模型提供方 ${this.modelProvider.id} 不可用，请检查模型配置或切换 Demo 模式 / AI 原生工作台`,
      retryable: false,
      notice: false
    });
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* 工厂与默认单例（workspace 复用；reset 仅供测试）                       */
/* ------------------------------------------------------------------ */

export function createDemoAgentRuntime(options?: AgentRuntimeOptions): DemoAgentRuntime {
  return new DemoAgentRuntime(options);
}

export function createModelAgentRuntime(options?: AgentRuntimeOptions): ModelAgentRuntime {
  return new ModelAgentRuntime(options);
}

let defaultRuntime: DemoAgentRuntime | null = null;

export function getDefaultAgentRuntime(): DemoAgentRuntime {
  if (!defaultRuntime) {
    defaultRuntime = createDemoAgentRuntime();
  }
  return defaultRuntime;
}

export function resetDefaultAgentRuntime(): void {
  if (defaultRuntime) {
    defaultRuntime.reset();
    defaultRuntime = null;
  }
}

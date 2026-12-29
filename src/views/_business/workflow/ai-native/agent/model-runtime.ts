/**
 * 流程模块 Model Agent Runtime（Phase 3 适配层）：
 * 把后端 Agent Runtime `/workai/assistant/runs`（含 SSE 事件流、确认/取消、审批桥接、重试）
 * 映射为前端既有 `AgentRun` / `AgentEvent` / `WorkflowBlock` 协议，供工作台直接切换。
 *
 * 边界：
 * - 只做字段映射与协议状态机，不重算业务指标、不改写业务数据；后端未返回的块不补造业务块；
 * - approvalCard.state 与写操作留痕（timeline）由 runtime 按规范 B.2.3 / B.3 注入状态；
 * - L3 handoffOnly 能力在本地拦截并委托本地确定性 runtime 输出办理引导，绝不请求后端/网关；
 * - 后端不可用/超时/返回 AI_MODEL_* 时如实落入 run.error（retryable 按错误口径），不伪装成功。
 */
import type {
  ApprovalCardData,
  ApprovalCardState,
  TimelineItem,
  WorkflowBlock,
  WorkflowBlockAction
} from '../blocks/types';
import type { ActionProposal, CapabilityResult, WorkflowCapability } from '../capabilities/types';
import { listCapabilities } from '../capabilities/registry';
import { llmAdvisoryNotice, projectLlmAdvisoryBlocks } from '../capabilities/projection';
import { WORKFLOW_DEFAULT_CLASSIC_ROUTE, type WorkflowObjectRef } from '../semantic/objects';
import { DETERMINISTIC_PLANNER_ID } from './planner';
import { type WorkflowAgentRuntime, createWorkflowAgentRuntime } from './runtime';
import {
  mapViewPendingProposal,
  mapWireApprovals,
  mapWireError,
  mapWireEvent,
  mapWirePlan,
  mapWireStatus,
  mergeWireMeta
} from './runs-mapper';
import { workflowRunsTransport } from './runs-transport';
import {
  type ConfirmRunBody,
  type CreateRunBody,
  RUNS_ERROR_CODE,
  type WireRunView,
  WorkflowRunsError,
  type WorkflowRunsTransport
} from './runs-types';
import type {
  AgentEvent,
  AgentRun,
  AgentRunContext,
  AgentRunError,
  AgentRunListener,
  AgentRunMeta,
  AgentRunStatus,
  AgentStepState,
  ApprovalRecord
} from './types';

const TERMINAL_STATUSES: AgentRunStatus[] = ['completed', 'failed', 'cancelled'];
const WAITING_STATUSES: AgentRunStatus[] = ['awaiting_confirm', 'awaiting_approval'];
const SETTLED_STATUSES: AgentRunStatus[] = [...TERMINAL_STATUSES, ...WAITING_STATUSES];

export type WorkflowModelMode = 'auto' | 'model' | 'hybrid' | 'deterministic';

export interface WorkflowModelRuntimeOptions {
  transport?: WorkflowRunsTransport;
  now?: () => string;
  mode?: WorkflowModelMode;
  agent?: string;
  client?: string;
  context?: AgentRunContext;
  settleTimeoutMs?: number;
  startTimeoutMs?: number;
  streamRetryDelayMs?: number;
  maxStreamRetries?: number;
}

interface RunWaiter {
  run: AgentRun;
  check: () => boolean;
  resolve: (done: boolean) => void;
}

function isTerminal(status: AgentRunStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

function isAbortError(error: unknown): boolean {
  if (error instanceof WorkflowRunsError && error.code === RUNS_ERROR_CODE.aborted) return true;
  if (error instanceof DOMException && error.name === 'AbortError') return true;
  return error instanceof Error && error.name === 'AbortError';
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function approvalStateTitle(capabilityTitle: string, state: ApprovalCardState): string {
  switch (state) {
    case 'pending_confirmation':
      return `${capabilityTitle} · 待确认参数`;
    case 'pending_approval':
      return `${capabilityTitle} · 待人工审批`;
    case 'confirmed':
      return `${capabilityTitle} · 已确认，执行中`;
    case 'approved':
      return `${capabilityTitle} · 已审批，执行中`;
    case 'rejected':
      return `${capabilityTitle} · 已拒绝`;
    case 'cancelled':
      return `${capabilityTitle} · 已取消`;
    case 'executed':
      return `${capabilityTitle} · 已执行`;
    case 'failed':
      return `${capabilityTitle} · 执行失败`;
    case 'handoff':
      return `${capabilityTitle} · 需人工办理`;
    default:
      return `${capabilityTitle} · 审批`;
  }
}

function patchStepState(run: AgentRun, stepId: string, patch: Partial<AgentStepState>): void {
  if (!stepId) return;
  if (!run.stepStates) run.stepStates = {};
  const previous = run.stepStates[stepId] ?? { stepId, status: 'pending' as const };
  run.stepStates[stepId] = { ...previous, ...patch, stepId };
}

function readIntermediateApproval(raw: unknown): { required: number; reviewRound: number } | null {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const status = readString(record.status).toUpperCase();
  const required = typeof record.requiredApprovals === 'number' ? record.requiredApprovals : 1;
  const reviewRound = typeof record.reviewRound === 'number' ? record.reviewRound : 0;
  const waiting = ['PENDING', 'APPROVING', 'PARTIAL'].includes(status);
  if (!waiting || required <= 1 || reviewRound >= required) return null;
  return { required, reviewRound };
}

function patchApprovalRecord(run: AgentRun, proposal: ActionProposal, patch: Partial<ApprovalRecord>): ApprovalRecord {
  const list = run.approvals ?? [];
  let record = list.find(item => item.proposalId === proposal.id);
  if (!record) {
    record = { proposalId: proposal.id, capabilityId: proposal.capabilityId, state: 'pending' };
    list.push(record);
  }
  Object.assign(record, patch);
  const approvalId = approvalIdOf(proposal);
  if (approvalId && record.hitlId === undefined) record.hitlId = approvalId;
  run.approvals = list;
  return record;
}

function applyBlock(run: AgentRun, rawBlock: WorkflowBlock): void {
  const actions = Array.isArray(rawBlock.actions) ? rawBlock.actions.filter(action => isValidAction(action)) : [];
  const block: WorkflowBlock = {
    ...rawBlock,
    version: '1',
    dataReady: rawBlock.dataReady !== false,
    sourceRefs: Array.isArray(rawBlock.sourceRefs) ? rawBlock.sourceRefs : [],
    ...(actions.length ? { actions } : {}),
    fallbackRoute: rawBlock.fallbackRoute || WORKFLOW_DEFAULT_CLASSIC_ROUTE
  };
  const index = run.blocks.findIndex(item => item.id === block.id);
  if (index >= 0) run.blocks[index] = block;
  else run.blocks.push(block);
  mergeRefs(run, block.sourceRefs);
}

function normalizePrompt(text: string): string {
  return String(text ?? '')
    .trim()
    .toLowerCase();
}

function mergeApprovalRecords(existing: ApprovalRecord[] | undefined, incoming: ApprovalRecord[]): ApprovalRecord[] {
  const merged = [...(existing ?? [])];
  for (const record of incoming) {
    const index = merged.findIndex(item => item.proposalId === record.proposalId);
    if (index >= 0) {
      merged[index] = { ...merged[index], ...record };
    } else {
      merged.push(record);
    }
  }
  return merged;
}

function stepIdOf(run: AgentRun, proposal: ActionProposal): string {
  const planStep = run.plan.find(step => step.capabilityId === proposal.capabilityId);
  return proposal.stepId || (planStep ? planStep.stepId : '') || 's-write';
}

function approvalIdOf(proposal: ActionProposal): string {
  const raw = proposal.approvalId ?? proposal.hitlId;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return '';
}

function findApprovalIdInView(view: WireRunView, proposalId: string): string {
  const list = Array.isArray(view.approvals) ? view.approvals : [];
  for (const item of list) {
    const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
    if (record && readString(record.proposalId) === proposalId) {
      const status = readString(record.status).toUpperCase();
      if (!status || status === 'PENDING') {
        const id = readString(record.approvalId) || readString(record.id);
        if (id) return id;
      }
    }
  }
  return '';
}

function currentActorName(run: AgentRun): string {
  return run.context?.actor?.name || '当前用户';
}

function isValidAction(action: WorkflowBlockAction): boolean {
  if (!action || typeof action.id !== 'string' || typeof action.label !== 'string') return false;
  if (action.kind === 'ROUTE') {
    return typeof action.route === 'string' && action.route.startsWith('/') && !action.route.startsWith('//');
  }
  if (action.kind === 'CAPABILITY') {
    return typeof action.capabilityId === 'string' && listCapabilities().some(cap => cap.id === action.capabilityId);
  }
  if (action.kind === 'ASK') return typeof action.prompt === 'string' && action.prompt.trim().length > 0;
  if (action.kind === 'RETRY') return true;
  return false;
}

function applySourceRef(run: AgentRun, ref: WorkflowObjectRef): void {
  const existing = run.sourceRefs.find(item => item.type === ref.type && item.id === ref.id);
  if (!existing) {
    run.sourceRefs.push(ref);
    return;
  }
  if (ref.title && !existing.title) existing.title = ref.title;
  if (ref.route && !existing.route) existing.route = ref.route;
  if (ref.metricKey && !existing.metricKey) existing.metricKey = ref.metricKey;
}

function mergeRefs(run: AgentRun, refs: WorkflowObjectRef[] | undefined): void {
  for (const ref of refs ?? []) {
    if (ref && ref.id) applySourceRef(run, ref);
  }
}

function resetStepStatesForRetry(run: AgentRun): Record<string, AgentStepState> {
  const next: Record<string, AgentStepState> = {};
  for (const [stepId, state] of Object.entries(run.stepStates ?? {})) {
    next[stepId] =
      state.status === 'done' ? { ...state } : { stepId, status: 'pending', capabilityId: state.capabilityId };
  }
  return next;
}

function detectHandoffCapability(text: string): WorkflowCapability | null {
  const normalized = normalizePrompt(text);
  if (!normalized) return null;
  let best: { cap: WorkflowCapability; length: number } | null = null;
  const handoffCaps = listCapabilities().filter(cap => cap.handoffOnly);
  for (const cap of handoffCaps) {
    const candidates = [cap.id, cap.title, ...cap.keywords].map(item => normalizePrompt(item)).filter(Boolean);
    for (const candidate of candidates) {
      if (normalized.includes(candidate) && (!best || candidate.length > best.length)) {
        best = { cap, length: candidate.length };
      }
    }
  }
  return best ? best.cap : null;
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>(resolve => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (): void => {
      if (timer) clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}

function wrapError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(String(error));
}

export class WorkflowModelRuntime {
  readonly requestedMode: WorkflowModelMode;
  private readonly transport: WorkflowRunsTransport;
  private readonly agent: string;
  private readonly client: string;
  private readonly defaultContext?: AgentRunContext;
  private readonly nowFn: () => string;
  private readonly settleTimeoutMs: number;
  private readonly startTimeoutMs: number;
  private readonly streamRetryDelayMs: number;
  private readonly maxStreamRetries: number;
  private readonly runs = new Map<string, AgentRun>();
  private readonly aliases = new Map<string, string>();
  private readonly listeners = new Set<AgentRunListener>();
  private readonly controllers = new Map<string, AbortController>();
  private readonly lastEventIds = new Map<string, string>();
  private readonly streamTasks = new Map<string, Promise<void>>();
  private readonly terminalReceived = new Map<string, boolean>();
  private readonly finalizeChains = new Map<string, Promise<void>>();
  private readonly pendingSyncs = new Map<string, Promise<void>>();
  private readonly waiters = new Set<RunWaiter>();
  private readonly handoffByRunId = new Map<string, WorkflowAgentRuntime>();
  private handoffRuntime: WorkflowAgentRuntime | null = null;
  private seq = 0;

  constructor(options: WorkflowModelRuntimeOptions = {}) {
    this.transport = options.transport ?? workflowRunsTransport;
    this.requestedMode = options.mode ?? 'auto';
    this.agent = options.agent ?? 'workflow-copilot';
    this.client = options.client ?? 'workflow-web-4.0';
    this.defaultContext = options.context;
    this.nowFn = options.now ?? (() => new Date().toISOString());
    this.settleTimeoutMs = options.settleTimeoutMs ?? 20000;
    this.startTimeoutMs = options.startTimeoutMs ?? 20000;
    this.streamRetryDelayMs = options.streamRetryDelayMs ?? 150;
    this.maxStreamRetries = options.maxStreamRetries ?? 3;
  }

  get plannerId(): string {
    const all = this.getRuns();
    for (let i = all.length - 1; i >= 0; i -= 1) {
      const planner = all[i].meta?.planner;
      if (planner) return planner;
    }
    return this.requestedMode === 'model' ? 'llm-plan-v1' : DETERMINISTIC_PLANNER_ID;
  }

  subscribe(listener: AgentRunListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getRun(runId: string): AgentRun | undefined {
    const resolved = this.aliases.get(runId) ?? runId;
    return this.runs.get(resolved);
  }

  getRuns(): AgentRun[] {
    return Array.from(this.runs.values());
  }

  getActiveRun(): AgentRun | undefined {
    const all = this.getRuns();
    for (let i = all.length - 1; i >= 0; i -= 1) {
      if (!isTerminal(all[i].status)) return all[i];
    }
    return all.length ? all[all.length - 1] : undefined;
  }

  reset(): void {
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
    for (const waiter of Array.from(this.waiters)) waiter.resolve(false);
    this.waiters.clear();
    if (this.handoffRuntime) {
      this.handoffRuntime.reset();
      this.handoffRuntime = null;
    }
    this.handoffByRunId.clear();
    this.runs.clear();
    this.aliases.clear();
    this.lastEventIds.clear();
    this.terminalReceived.clear();
    this.finalizeChains.clear();
    this.pendingSyncs.clear();
    this.streamTasks.clear();
  }

  /* ---------------- 启动 / 取消 / 重试 ---------------- */

  async start(prompt: string, context?: AgentRunContext): Promise<AgentRun> {
    const text = String(prompt ?? '');
    const merged: AgentRunContext = { ...(this.defaultContext ?? {}), ...(context ?? {}) };
    const handoff = detectHandoffCapability(text);
    if (handoff) return this.startHandoff(text, merged);

    const run = this.createLocalRun(text, merged);
    const controller = new AbortController();
    this.controllers.set(run.id, controller);
    const localId = run.id;
    try {
      const body = this.buildCreateBody(text, merged, localId);
      const created = await this.transport.createRun(body, { signal: controller.signal });
      if (controller.signal.aborted) {
        this.finalizeCancelledLocal(run, '用户取消');
        return run;
      }
      const runCode = readString(created?.runId);
      if (!runCode) {
        this.failRunLocal(run, {
          code: 'AI_RUN_CREATE_INVALID',
          message: '后端未返回运行编号 runId，无法订阅事件流。',
          retryable: true
        });
        return run;
      }
      this.bindRunCode(run, runCode, controller);
      this.startStream(run, controller, runCode);
      await this.waitFor(run, () => SETTLED_STATUSES.includes(run.status), this.startTimeoutMs);
      await this.flushSyncs(run);
      if (!SETTLED_STATUSES.includes(run.status) && !this.terminalReceived.get(run.id)) {
        await this.reconcileView(run);
      }
      return this.getRun(run.id) ?? run;
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) {
        if (!isTerminal(run.status)) this.finalizeCancelledLocal(run, '用户取消');
        return run;
      }
      this.failFromError(run, error);
      return run;
    }
  }

  async cancel(runId?: string): Promise<boolean> {
    const run = runId ? this.getRun(runId) : this.getActiveRun();
    if (!run) return false;
    if (isTerminal(run.status)) return false;
    const delegated = this.handoffByRunId.get(run.id);
    if (delegated) {
      const ok = await delegated.cancel(run.id);
      this.notify(run);
      return ok;
    }
    if (!run.runCode) {
      this.controllers.get(run.id)?.abort();
      this.finalizeCancelledLocal(run, '用户取消');
      return true;
    }
    try {
      await this.transport.cancelRun(run.runCode, { reason: '用户取消' });
    } catch (error) {
      const view = await this.fetchViewQuietly(run);
      if (view && mapWireStatus(view.status) === 'cancelled') {
        await this.finalizeFromView(run, view);
        return true;
      }
      throw wrapError(error);
    }
    const settled = await this.waitFor(run, () => run.status === 'cancelled', Math.min(this.settleTimeoutMs, 5000));
    if (!settled && run.status !== 'cancelled') {
      const view = await this.fetchViewQuietly(run);
      if (view && mapWireStatus(view.status) === 'cancelled') await this.finalizeFromView(run, view);
      else this.finalizeCancelledLocal(run, '用户取消');
    }
    return true;
  }

  async retry(runId: string): Promise<AgentRun> {
    const oldRun = this.getRun(runId);
    if (!oldRun) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const delegated = this.handoffByRunId.get(oldRun.id);
    if (delegated) {
      const next = await delegated.retry(oldRun.id);
      this.registerDelegatedRun(next, delegated);
      this.notify(next);
      return this.getRun(next.id) ?? next;
    }
    if (oldRun.runCode && oldRun.status === 'failed') {
      try {
        const view = await this.transport.retryRun(oldRun.runCode);
        oldRun.error = undefined;
        oldRun.retryable = false;
        oldRun.summary = '';
        oldRun.pendingProposal = undefined;
        this.terminalReceived.delete(oldRun.id);
        if (view) this.mergeView(oldRun, view, false);
        oldRun.stepStates = resetStepStatesForRetry(oldRun);
        this.resetStatus(oldRun, 'planning');
        const controller = new AbortController();
        this.controllers.set(oldRun.id, controller);
        this.streamTasks.delete(oldRun.id);
        this.startStream(oldRun, controller, oldRun.runCode);
        await this.waitFor(oldRun, () => SETTLED_STATUSES.includes(oldRun.status), this.startTimeoutMs);
        await this.flushSyncs(oldRun);
        return oldRun;
      } catch (error) {
        const wrapped = wrapError(error);
        const status = error instanceof WorkflowRunsError ? error.status : 0;
        const code = error instanceof WorkflowRunsError ? error.code : '';
        if (status === 409) {
          throw new Error(`重试被后端拒绝（HTTP 409${code ? ` · ${code}` : ''}）：${wrapped.message}`, {
            cause: error
          });
        }
        throw new Error(`重试请求失败：${wrapped.message}`, { cause: error });
      }
    }
    // 已取消或未绑定后端 runCode 的运行：以同 prompt 重新发起（沿用本地重试语义）
    return this.start(oldRun.prompt, oldRun.context ? { ...oldRun.context } : undefined);
  }

  /* ---------------- 确认 / 审批 / 拒绝 ---------------- */

  async confirmProposal(runId: string): Promise<AgentRun> {
    const run = this.getRun(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const delegated = this.handoffByRunId.get(run.id);
    if (delegated) {
      const result = await delegated.confirmProposal(run.id);
      this.notify(result);
      return result;
    }
    const proposal = run.pendingProposal;
    if (!proposal) throw new Error('当前任务没有待确认的写操作提案。');
    if (run.status !== 'awaiting_confirm') throw new Error(`当前运行状态（${run.status}）不允许确认写操作。`);
    if (!run.runCode) throw new Error('运行尚未绑定后端运行编号，无法提交确认。');
    const proposalId = proposal.id;
    const stepId = proposal.stepId || stepIdOf(run, proposal);
    const body: ConfirmRunBody = {
      stepId,
      proposalId,
      decision: 'CONFIRM',
      idempotencyKey: proposal.idempotencyKey || `${proposal.capabilityId}:${run.runCode}:${stepId}`
    };
    try {
      const view = await this.transport.confirmRun(run.runCode, body);
      if (view && !isTerminal(run.status) && !this.terminalReceived.get(run.id)) {
        this.mergeView(run, view, false);
      }
      const settled = await this.waitFor(
        run,
        () =>
          ['awaiting_approval', ...TERMINAL_STATUSES].includes(run.status) ||
          (run.status === 'awaiting_confirm' && Boolean(run.pendingProposal) && run.pendingProposal!.id !== proposalId),
        this.settleTimeoutMs
      );
      if (!settled) {
        const view2 = await this.fetchViewQuietly(run);
        if (view2) await this.applyViewSettled(run, view2, 'awaiting_approval');
      }
      await this.flushSyncs(run);
      return run;
    } catch (error) {
      return this.recoverFromActionError(run, error);
    }
  }

  async approveProposal(runId: string, approver?: string): Promise<AgentRun> {
    const run = this.getRun(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const delegated = this.handoffByRunId.get(run.id);
    if (delegated) {
      const result = await delegated.approveProposal(run.id, approver);
      this.notify(result);
      return result;
    }
    if (isTerminal(run.status)) return run;
    if (run.status !== 'awaiting_approval') throw new Error(`当前运行状态（${run.status}）不允许审批通过。`);
    const proposal = run.pendingProposal;
    if (!proposal) throw new Error('当前任务没有待审批的写操作提案。');
    const approvalId = await this.resolveApprovalId(run, proposal);
    if (!approvalId) {
      this.failRunLocal(run, {
        code: 'APPROVAL_REQUIRED',
        message: '缺少审批单号（approvalId），无法提交审批；请刷新后重试。',
        retryable: true
      });
      return run;
    }
    proposal.approvalId = approvalId;
    proposal.hitlId = approvalId;
    try {
      const response = await this.transport.approveApproval(approvalId);
      const progress = readIntermediateApproval(response);
      if (progress) {
        return await this.handleIntermediateApproval(run, proposal, { approvalId, approver, progress });
      }
      const existing = run.approvals?.find(item => item.proposalId === proposal.id);
      if (!existing || existing.state !== 'executed') {
        patchApprovalRecord(run, proposal, {
          state: 'approved',
          approver: approver || currentActorName(run),
          hitlId: approvalId
        });
      }
      await this.settleAfterApprove(run);
      return run;
    } catch (error) {
      return this.recoverFromActionError(run, error);
    }
  }

  private async resolveApprovalId(run: AgentRun, proposal: ActionProposal): Promise<string> {
    const direct = approvalIdOf(proposal);
    if (direct) return direct;
    const view = await this.fetchViewQuietly(run);
    if (!view) return '';
    this.mergeView(run, view, false);
    const pending = mapViewPendingProposal(view);
    if (!pending) return '';
    run.pendingProposal = pending;
    return approvalIdOf(pending) || findApprovalIdInView(view, pending.id);
  }

  private async handleIntermediateApproval(
    run: AgentRun,
    proposal: ActionProposal,
    ctx: { approvalId: string; approver?: string; progress: { required: number; reviewRound: number } }
  ): Promise<AgentRun> {
    const { approvalId, progress } = ctx;
    const record = patchApprovalRecord(run, proposal, {
      state: 'awaiting_approval',
      approver: ctx.approver || currentActorName(run)
    });
    if (record.hitlId !== approvalId) record.hitlId = approvalId;
    this.updateApprovalCard(run, proposal, { state: 'pending_approval', hitlId: approvalId });
    run.summary = `已登记一级确认（审批单 ${approvalId}），还需 ${progress.required - progress.reviewRound} 位审批人复核。`;
    const view = await this.fetchViewQuietly(run);
    if (view) this.mergeView(run, view, false);
    this.notify(run);
    return run;
  }

  private async settleAfterApprove(run: AgentRun): Promise<void> {
    const settled = await this.waitFor(run, () => TERMINAL_STATUSES.includes(run.status), this.settleTimeoutMs);
    if (!settled && !this.terminalReceived.get(run.id)) {
      const view = await this.fetchViewQuietly(run);
      if (view) await this.applyViewSettled(run, view, 'awaiting_approval');
    }
    await this.flushSyncs(run);
  }

  async rejectProposal(runId: string, reason?: string): Promise<AgentRun> {
    const run = this.getRun(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const delegated = this.handoffByRunId.get(run.id);
    if (delegated) {
      const result = await delegated.rejectProposal(run.id, reason);
      this.notify(result);
      return result;
    }
    if (isTerminal(run.status)) return run;
    const proposal = run.pendingProposal;
    if (!proposal) throw new Error('当前任务没有可拒绝的确认/审批提案。');
    try {
      if (run.status === 'awaiting_confirm') {
        if (!run.runCode) throw new Error('运行尚未绑定后端运行编号，无法提交拒绝。');
        const stepId = proposal.stepId || stepIdOf(run, proposal);
        const body: ConfirmRunBody = {
          stepId,
          proposalId: proposal.id,
          decision: 'REJECT',
          idempotencyKey: proposal.idempotencyKey || `${proposal.capabilityId}:${run.runCode}:${stepId}`,
          comment: reason ?? ''
        };
        await this.transport.confirmRun(run.runCode, body);
        await this.waitFor(run, () => TERMINAL_STATUSES.includes(run.status), this.settleTimeoutMs);
      } else if (run.status === 'awaiting_approval') {
        let approvalId = approvalIdOf(proposal);
        if (!approvalId) {
          const view = await this.fetchViewQuietly(run);
          if (view) {
            this.mergeView(run, view, false);
            approvalId = findApprovalIdInView(view, proposal.id);
          }
        }
        if (!approvalId) {
          this.failRunLocal(run, {
            code: 'APPROVAL_REQUIRED',
            message: '缺少审批单号（approvalId），无法提交驳回；请刷新后重试。',
            retryable: true
          });
          return run;
        }
        proposal.approvalId = approvalId;
        proposal.hitlId = approvalId;
        await this.transport.rejectApproval(approvalId, reason ?? '');
        await this.waitFor(run, () => TERMINAL_STATUSES.includes(run.status), this.settleTimeoutMs);
      } else {
        throw new Error(`当前运行状态（${run.status}）不允许拒绝写操作。`);
      }
      if (!isTerminal(run.status) && !this.terminalReceived.get(run.id)) {
        const view = await this.fetchViewQuietly(run);
        if (view) await this.applyViewSettled(run, view, 'awaiting_approval');
      }
      await this.flushSyncs(run);
      return run;
    } catch (error) {
      return this.recoverFromActionError(run, error);
    }
  }

  /* ---------------- 内部：运行创建 / 事件流 ---------------- */

  private createLocalRun(prompt: string, context: AgentRunContext): AgentRun {
    const now = this.nowFn();
    this.seq += 1;
    const id = `run-local-${Date.now().toString(36)}-${this.seq.toString(36)}`;
    const mode: AgentRunMeta['mode'] = this.requestedMode === 'deterministic' ? 'deterministic' : this.requestedMode;
    const meta: AgentRunMeta = {
      mode,
      planner: mode === 'model' ? 'llm-plan-v1' : DETERMINISTIC_PLANNER_ID,
      promptVersion: 'workflow-copilot-plan-v1',
      startedAt: now,
      elapsedMs: 0,
      stepCount: 0,
      repairedPlan: false
    };
    if (mode !== 'deterministic') meta.requestedMode = mode;
    const run: AgentRun = {
      id,
      prompt,
      status: 'planning',
      plan: [],
      events: [],
      blocks: [],
      sourceRefs: [],
      createdAt: now,
      updatedAt: now,
      context,
      meta,
      approvals: [],
      retryable: false,
      stepStates: {}
    };
    this.runs.set(id, run);
    return run;
  }

  private bindRunCode(run: AgentRun, runCode: string, controller: AbortController): void {
    const localId = run.id;
    this.controllers.delete(localId);
    this.runs.delete(localId);
    run.id = runCode;
    run.runCode = runCode;
    this.runs.set(runCode, run);
    this.aliases.set(localId, runCode);
    this.controllers.set(runCode, controller);
  }

  private buildCreateBody(prompt: string, context: AgentRunContext, localId: string): CreateRunBody {
    const mode = this.requestedMode === 'deterministic' ? 'auto' : this.requestedMode;
    const body: CreateRunBody = {
      prompt,
      mode,
      agent: this.agent,
      client: this.client,
      clientRequestId: `wf-web-${localId}`
    };
    const ctx: Record<string, unknown> = {};
    if (context.routePath) ctx.routePath = context.routePath;
    if (context.locale) ctx.locale = context.locale;
    if (context.actor) ctx.actor = context.actor;
    if (context.objectRef) ctx.objectRef = context.objectRef;
    if (Object.keys(ctx).length) body.context = ctx;
    return body;
  }

  private startStream(run: AgentRun, controller: AbortController, runCode: string): void {
    if (this.streamTasks.has(run.id)) return;
    const task = this.streamLoop(run, runCode, controller)
      .catch(error => {
        if (controller.signal.aborted || isAbortError(error) || this.terminalReceived.get(run.id)) return;
        this.failFromError(run, error);
      })
      .finally(() => {
        this.streamTasks.delete(run.id);
      });
    this.streamTasks.set(run.id, task);
  }

  private streamActive(run: AgentRun, controller: AbortController): boolean {
    if (controller.signal.aborted) return false;
    if (this.terminalReceived.get(run.id)) return false;
    return !isTerminal(run.status);
  }

  private async streamLoop(run: AgentRun, runCode: string, controller: AbortController): Promise<void> {
    let attempt = 0;
    while (this.streamActive(run, controller)) {
      // eslint-disable-next-line no-await-in-loop
      const outcome = await this.streamOnce(run, { runCode, controller, attempt });
      if (outcome !== 'retry') return;
      attempt += 1;
      if (attempt > this.maxStreamRetries) {
        throw new WorkflowRunsError(0, RUNS_ERROR_CODE.streamClosed, '事件流已关闭且运行未结束，请重试或刷新。');
      }
      // eslint-disable-next-line no-await-in-loop
      await delay(this.streamRetryDelayMs * attempt, controller.signal);
    }
  }

  private async streamOnce(
    run: AgentRun,
    ctx: { runCode: string; controller: AbortController; attempt: number }
  ): Promise<'stop' | 'retry'> {
    const { runCode, controller, attempt } = ctx;
    try {
      await this.transport.streamRun(runCode, {
        lastEventId: this.lastEventIds.get(run.id),
        signal: controller.signal,
        onEvent: (frame, parsed) => {
          if (frame.id) this.lastEventIds.set(run.id, frame.id);
          this.onWireEvent(run, parsed);
        }
      });
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error) || this.terminalReceived.get(run.id)) return 'stop';
      const reconciled = await this.reconcileTerminalFromView(run);
      if (reconciled) return 'stop';
      if (attempt + 1 > this.maxStreamRetries) throw error;
      return 'retry';
    }
    if (controller.signal.aborted || this.terminalReceived.get(run.id)) return 'stop';
    const reconciled = await this.reconcileTerminalFromView(run);
    return reconciled ? 'stop' : 'retry';
  }

  private onWireEvent(run: AgentRun, parsed: unknown): void {
    const raw =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    if (!raw) return;
    const type = readString(raw.type);
    if (!type || type === 'state.changed') return;
    if (isTerminal(run.status)) return;
    const terminalEvent = type === 'run.completed' || type === 'run.failed' || type === 'run.cancelled';
    if (this.terminalReceived.get(run.id) && !terminalEvent) return;
    const mapped = mapWireEvent(raw, run.id, this.nowFn());
    if (mapped) this.dispatchWireEvent(run, mapped, raw);
  }

  private dispatchWireEvent(run: AgentRun, mapped: AgentEvent, raw: Record<string, unknown>): void {
    switch (mapped.type) {
      case 'run.started':
        this.emit(run, mapped);
        break;
      case 'plan.created':
        this.handlePlanCreated(run, mapped);
        break;
      case 'chain.resolved':
        this.handleChainResolved(run, mapped);
        break;
      case 'plan.degraded':
        this.handlePlanDegraded(run, mapped, raw);
        break;
      case 'tool.started':
        this.handleToolStarted(run, mapped);
        break;
      case 'tool.completed':
        this.handleToolCompleted(run, mapped);
        break;
      case 'block.upsert':
        applyBlock(run, mapped.block);
        this.emit(run, mapped);
        this.notify(run);
        break;
      case 'approval.required':
        this.handleApprovalRequired(run, mapped);
        break;
      case 'run.retry.requested':
        this.handleRetryRequested(run, mapped, raw);
        break;
      case 'run.completed':
        this.scheduleFinalize(run, 'completed', mapped);
        break;
      case 'run.failed':
        this.scheduleFinalize(run, 'failed', mapped);
        break;
      case 'run.cancelled':
        this.scheduleFinalize(run, 'cancelled', mapped);
        break;
      default:
        break;
    }
  }

  private handleChainResolved(run: AgentRun, event: Extract<AgentEvent, { type: 'chain.resolved' }>): void {
    patchStepState(run, event.stepId, {
      resolvedRefs: event.refs.map(ref => (ref.path ? `${ref.stepId}.${ref.path}` : ref.stepId))
    });
    this.emit(run, event);
  }

  private handlePlanDegraded(
    run: AgentRun,
    event: Extract<AgentEvent, { type: 'plan.degraded' }>,
    raw: Record<string, unknown>
  ): void {
    this.ensureMeta(run);
    if (run.meta) {
      run.meta.llmDegraded = true;
      run.meta.llmError = { code: event.code, message: event.message };
      const requested = readString(raw.requestedMode);
      if (requested) run.meta.requestedMode = requested;
    }
    this.emit(run, event);
    this.scheduleSync(run);
  }

  private handleToolStarted(run: AgentRun, event: Extract<AgentEvent, { type: 'tool.started' }>): void {
    patchStepState(run, event.stepId, {
      status: 'running',
      capabilityId: event.capabilityId,
      startedAt: event.at
    });
    if (run.pendingProposal) this.transition(run, 'executing');
    else if (['idle', 'planning', 'calling', 'streaming'].includes(run.status)) this.transition(run, 'calling');
    this.emit(run, event);
    this.notify(run);
  }

  private handleApprovalRequired(run: AgentRun, event: Extract<AgentEvent, { type: 'approval.required' }>): void {
    const proposal = event.proposal;
    run.pendingProposal = proposal;
    const approvalId = approvalIdOf(proposal);
    const waitingApproval = proposal.state === 'pending_approval';
    patchApprovalRecord(run, proposal, {
      state: waitingApproval ? 'awaiting_approval' : 'pending',
      ...(approvalId ? { hitlId: approvalId } : {})
    });
    const targetState: ApprovalCardState = waitingApproval ? 'pending_approval' : 'pending_confirmation';
    this.updateApprovalCard(run, proposal, {
      state: targetState,
      ...(approvalId ? { hitlId: approvalId } : {})
    });
    this.transition(run, waitingApproval ? 'awaiting_approval' : 'awaiting_confirm');
    this.emit(run, event);
    this.notify(run);
  }

  private handleRetryRequested(
    run: AgentRun,
    event: Extract<AgentEvent, { type: 'run.retry.requested' }>,
    raw: Record<string, unknown>
  ): void {
    this.ensureMeta(run);
    if (run.meta) {
      run.meta.retryOf = event.runCode;
      const startIndex = typeof raw.startIndex === 'number' ? raw.startIndex : undefined;
      if (startIndex !== undefined) run.meta.startIndex = startIndex;
    }
    this.emit(run, event);
    this.notify(run);
  }

  private handlePlanCreated(run: AgentRun, event: Extract<AgentEvent, { type: 'plan.created' }>): void {
    run.plan = event.plan;
    this.ensureMeta(run);
    if (run.meta) run.meta.stepCount = event.plan.length;
    for (const step of event.plan) {
      if (!run.stepStates || !run.stepStates[step.stepId]) {
        patchStepState(run, step.stepId, { status: 'pending', capabilityId: step.capabilityId });
      }
    }
    this.emit(run, event);
    this.scheduleSync(run);
    this.notify(run);
  }

  private handleToolCompleted(run: AgentRun, event: Extract<AgentEvent, { type: 'tool.completed' }>): void {
    const result = event.result;
    const stepId = event.stepId;
    const proposal = result.actionProposal ?? null;
    const pending = run.pendingProposal;
    const isWriteExecution =
      !proposal && Boolean(pending) && (pending!.stepId === stepId || pending!.capabilityId === event.capabilityId);

    this.emit(run, event);
    for (const block of result.blocks) applyBlock(run, block);
    mergeRefs(run, result.sourceRefs);
    if (result.rawResult !== undefined) {
      if (!run.stepResults) run.stepResults = {};
      run.stepResults[stepId] = result.rawResult;
    }
    this.appendLlmAdvisory(run, stepId, result);

    if (proposal) {
      run.pendingProposal = proposal;
      patchStepState(run, stepId, { status: 'running', capabilityId: event.capabilityId });
      patchApprovalRecord(run, proposal, { state: 'pending' });
    } else if (isWriteExecution && pending) {
      this.applyWriteExecution(run, event, pending);
    } else {
      patchStepState(run, stepId, { status: 'done', capabilityId: event.capabilityId, finishedAt: event.at });
      if (!isTerminal(run.status) && run.status !== 'awaiting_approval' && run.status !== 'awaiting_confirm') {
        this.transition(run, 'streaming');
      }
    }
    this.notify(run);
  }

  private applyWriteExecution(
    run: AgentRun,
    event: Extract<AgentEvent, { type: 'tool.completed' }>,
    pending: ActionProposal
  ): void {
    const at = event.at ?? this.nowFn();
    patchStepState(run, event.stepId, { status: 'done', capabilityId: event.capabilityId, finishedAt: at });
    this.updateApprovalCard(run, pending, { state: 'executed' });
    const record = patchApprovalRecord(run, pending, { state: 'executed', executedAt: at });
    const traceText = event.result.traceId ? `，调用链 ${event.result.traceId}` : '';
    this.appendTimeline(run, pending, {
      at,
      actor: run.context?.actor?.name || record.approver || '当前用户',
      action: `执行写操作 ${event.capabilityId}`,
      detail: `动作 ${event.capabilityId} 执行成功${traceText}。`
    });
    run.pendingProposal = undefined;
    if (!isTerminal(run.status)) this.transition(run, 'streaming');
  }

  private appendLlmAdvisory(run: AgentRun, stepId: string, result: CapabilityResult): void {
    if (!result.llm && !result.llmReview && !result.modelSuggestions) return;
    const blocks = projectLlmAdvisoryBlocks({
      runId: run.id,
      stepId,
      llm: result.llm ?? null,
      llmReview: result.llmReview ?? null,
      modelSuggestions: result.modelSuggestions ?? null,
      meta: run.meta
    });
    for (const block of blocks) this.upsertBlock(run, block);
    const llm = result.llm;
    if (llm && (llm.status === 'DEGRADED' || llm.status === 'SKIPPED')) {
      this.ensureMeta(run);
      if (run.meta) {
        if (llm.status === 'DEGRADED') {
          run.meta.llmDegraded = true;
          run.meta.llmError = { code: llm.code ?? undefined, message: llm.notice };
        } else {
          run.meta.llmSkipped = llm.code ?? 'AI_MODEL_UNAVAILABLE';
        }
      }
      this.emit(run, {
        type: 'plan.degraded',
        runId: run.id,
        code: llm.code ?? (llm.status === 'DEGRADED' ? 'AI_MODEL_DEGRADED' : 'AI_MODEL_SKIPPED'),
        message: llmAdvisoryNotice(llm),
        at: this.nowFn()
      });
    }
  }

  /* ---------------- 内部：终态对账 ---------------- */

  private scheduleFinalize(run: AgentRun, kind: 'completed' | 'failed' | 'cancelled', event: AgentEvent): void {
    if (this.terminalReceived.get(run.id)) return;
    this.terminalReceived.set(run.id, true);
    const previous = this.finalizeChains.get(run.id) ?? Promise.resolve();
    const task = previous.then(() => this.finalizeRun(run, kind, event)).catch(() => undefined);
    this.finalizeChains.set(run.id, task);
  }

  private async finalizeRun(
    run: AgentRun,
    kind: 'completed' | 'failed' | 'cancelled',
    event: AgentEvent
  ): Promise<void> {
    if (isTerminal(run.status)) return;
    if (run.runCode) {
      const view = await this.fetchViewQuietly(run);
      if (view) this.mergeView(run, view, false);
    }
    if (kind === 'completed') {
      const mapped = event as Extract<AgentEvent, { type: 'run.completed' }>;
      const summary = mapped.summary || run.summary || '';
      const pending = run.pendingProposal;
      const rejected = mapped.outcome === 'REJECTED' || /拒绝|驳回/.test(summary);
      if (pending) {
        const payload = { summary, at: mapped.at ?? this.nowFn() };
        if (rejected) this.markProposalRejected(run, pending, payload);
        else this.markProposalExecutedFromView(run, pending, payload);
      }
      run.pendingProposal = undefined;
      run.summary = summary;
      this.transition(run, 'completed');
      this.finishMeta(run);
      this.emit(run, mapped);
      this.notify(run);
    } else if (kind === 'failed') {
      const mapped = event as Extract<AgentEvent, { type: 'run.failed' }>;
      this.applyLocalFailure(run, {
        code: mapped.code,
        message: mapped.message,
        retryable: mapped.retryable
      });
      this.emit(run, mapped);
    } else {
      const mapped = event as Extract<AgentEvent, { type: 'run.cancelled' }>;
      const reason = mapped.reason || run.summary || '用户取消';
      const pending = run.pendingProposal;
      if (pending) {
        this.updateApprovalCard(run, pending, { state: 'cancelled' });
        patchApprovalRecord(run, pending, { state: 'cancelled' });
        this.appendTimeline(run, pending, {
          at: mapped.at ?? this.nowFn(),
          actor: currentActorName(run),
          action: `取消写操作 ${pending.capabilityId}`,
          detail: '用户取消，未执行写操作。'
        });
      }
      run.pendingProposal = undefined;
      run.summary = reason;
      this.transition(run, 'cancelled');
      this.finishMeta(run);
      this.emit(run, mapped);
      this.notify(run);
    }
    this.abortRunStream(run);
  }

  private async finalizeFromView(run: AgentRun, view: WireRunView): Promise<void> {
    if (isTerminal(run.status)) return;
    if (!this.terminalReceived.get(run.id)) this.terminalReceived.set(run.id, true);
    const status = mapWireStatus(view.status);
    this.mergeView(run, view, false);
    const at = this.nowFn();
    if (status === 'completed') {
      const summary = run.summary || '任务已完成';
      const outcome = /拒绝|驳回/.test(summary) ? 'REJECTED' : undefined;
      await this.finalizeRun(run, 'completed', { type: 'run.completed', runId: run.id, summary, outcome, at });
    } else if (status === 'failed') {
      const err = run.error || { code: 'AI_RUN_FAILED', message: '运行失败', retryable: false };
      await this.finalizeRun(run, 'failed', {
        type: 'run.failed',
        runId: run.id,
        code: err.code,
        message: err.message,
        retryable: err.retryable,
        at
      });
    } else if (status === 'cancelled') {
      const reason = run.summary || '用户取消';
      await this.finalizeRun(run, 'cancelled', { type: 'run.cancelled', runId: run.id, reason, at });
    }
  }

  /** 视图显示运行已进入等待/终态（POST 后 SSE 未及时到达时的对账）。 */
  private async applyViewSettled(run: AgentRun, view: WireRunView, fallbackWaiting: AgentRunStatus): Promise<void> {
    const status = mapWireStatus(view.status);
    this.mergeView(run, view, false);
    if (status && isTerminal(status)) {
      await this.finalizeFromView(run, view);
      return;
    }
    const pending = mapViewPendingProposal(view);
    if (pending) {
      run.pendingProposal = pending;
      const approvalId = approvalIdOf(pending);
      if (pending.state === 'pending_approval') {
        patchApprovalRecord(run, pending, {
          state: 'awaiting_approval',
          ...(approvalId ? { hitlId: approvalId } : {})
        });
        this.updateApprovalCard(run, pending, {
          state: 'pending_approval',
          ...(approvalId ? { hitlId: approvalId } : {})
        });
        this.transition(run, 'awaiting_approval');
      } else {
        this.updateApprovalCard(run, pending, { state: 'pending_confirmation' });
        this.transition(run, 'awaiting_confirm');
      }
    } else if (status && !isTerminal(status) && status !== run.status && !this.terminalReceived.get(run.id)) {
      const target = status === 'executing' || status === 'calling' ? fallbackWaiting : status;
      if (SETTLED_STATUSES.includes(target) || ['planning', 'calling', 'streaming', 'executing'].includes(target)) {
        this.transition(run, target);
      }
    }
    this.notify(run);
  }

  private async recoverFromActionError(run: AgentRun, error: unknown): Promise<AgentRun> {
    const wrapped = wrapError(error);
    const previousStatus = run.status;
    const view = await this.fetchViewQuietly(run);
    if (view) {
      const status = mapWireStatus(view.status);
      if (status && isTerminal(status)) {
        await this.finalizeFromView(run, view);
        return run;
      }
      this.mergeView(run, view, false);
      if (status && WAITING_STATUSES.includes(status) && status !== previousStatus) {
        // 幂等重放/其他端已推进：以视图为准收敛到新的等待态
        await this.applyViewSettled(run, view, status);
        return run;
      }
      if (status && !isTerminal(status) && status !== run.status && !this.terminalReceived.get(run.id)) {
        this.transition(run, status);
      }
    }
    if (!isTerminal(run.status)) {
      if (WAITING_STATUSES.includes(run.status)) {
        // 仍停留在等待态：保持现状，把真实错误交给工作台展示
      } else if (run.pendingProposal) {
        const target: AgentRunStatus =
          run.pendingProposal.state === 'pending_approval' ? 'awaiting_approval' : 'awaiting_confirm';
        this.transition(run, target);
      }
    }
    throw wrapped;
  }

  /* ---------------- 内部：视图对账 / 错误 / 块 ---------------- */

  private async fetchViewQuietly(run: AgentRun): Promise<WireRunView | null> {
    if (!run.runCode) return null;
    try {
      return await this.transport.getRun(run.runCode);
    } catch {
      return null;
    }
  }

  private async reconcileView(run: AgentRun): Promise<void> {
    const view = await this.fetchViewQuietly(run);
    if (view) await this.applyViewSettled(run, view, run.status === 'executing' ? 'executing' : 'awaiting_approval');
  }

  private async reconcileTerminalFromView(run: AgentRun): Promise<boolean> {
    if (!run.runCode) return false;
    const view = await this.fetchViewQuietly(run);
    if (!view) return false;
    const status = mapWireStatus(view.status);
    if (status && isTerminal(status)) {
      await this.finalizeFromView(run, view);
      return true;
    }
    return false;
  }

  private scheduleSync(run: AgentRun): void {
    const runCode = run.runCode;
    if (!runCode) return;
    const previous = this.pendingSyncs.get(run.id) ?? Promise.resolve();
    const task = previous
      .then(async () => {
        try {
          const view = await this.transport.getRun(runCode);
          if (view) this.mergeView(run, view, false);
        } catch {
          /* 对账失败不阻断事件流 */
        }
      })
      .catch(() => undefined);
    this.pendingSyncs.set(run.id, task);
  }

  private async flushSyncs(run: AgentRun): Promise<void> {
    const task = this.pendingSyncs.get(run.id);
    if (!task) return;
    try {
      await task;
    } catch {
      /* ignore */
    }
    this.pendingSyncs.delete(run.id);
  }

  private mergeView(run: AgentRun, view: WireRunView, applyStatus: boolean): void {
    if (!view) return;
    const viewPlan = mapWirePlan(view.plan);
    if (viewPlan.length && run.plan.length === 0) run.plan = viewPlan;
    if (typeof view.prompt === 'string' && view.prompt && !run.prompt) run.prompt = view.prompt;
    if (typeof view.summary === 'string' && view.summary) run.summary = view.summary;
    const mappedError = mapWireError(view.error);
    if (mappedError) {
      run.error = mappedError;
      run.retryable = mappedError.retryable;
    }
    this.ensureMeta(run);
    if (run.meta) run.meta = mergeWireMeta(run.meta, view.meta);
    const pending = mapViewPendingProposal(view);
    if (pending) run.pendingProposal = pending;
    const approvals = mapWireApprovals(view.approvals);
    if (approvals.length) run.approvals = mergeApprovalRecords(run.approvals, approvals);
    if (typeof view.updatedAt === 'string' && view.updatedAt) run.updatedAt = view.updatedAt;
    if (applyStatus) {
      const status = mapWireStatus(view.status);
      if (status && !isTerminal(status) && status !== run.status) this.transition(run, status);
    }
  }

  private ensureMeta(run: AgentRun): void {
    if (run.meta) return;
    const mode: AgentRunMeta['mode'] = this.requestedMode === 'deterministic' ? 'deterministic' : this.requestedMode;
    run.meta = {
      mode,
      planner: mode === 'model' ? 'llm-plan-v1' : DETERMINISTIC_PLANNER_ID,
      promptVersion: 'workflow-copilot-plan-v1',
      startedAt: run.createdAt
    };
  }

  private finishMeta(run: AgentRun): void {
    run.updatedAt = this.nowFn();
    if (!run.meta) return;
    run.meta.completedAt = run.updatedAt;
    const started = Date.parse(run.meta.startedAt);
    if (Number.isFinite(started)) run.meta.elapsedMs = Math.max(0, Date.now() - started);
  }

  private failFromError(run: AgentRun, error: unknown): void {
    const status = error instanceof WorkflowRunsError ? error.status : 0;
    const code =
      error instanceof WorkflowRunsError && error.code
        ? error.code
        : readString((error as { code?: string })?.code) || 'AI_RUN_REQUEST_FAILED';
    const message = errorMessage(error) || '运行请求失败';
    const retryable = status === 0 || status === 408 || status === 429 || status >= 500;
    this.failRunLocal(run, { code, message, retryable });
  }

  private failRunLocal(run: AgentRun, error: AgentRunError): void {
    if (isTerminal(run.status)) return;
    this.applyLocalFailure(run, error);
    this.terminalReceived.set(run.id, true);
    this.emit(run, {
      type: 'run.failed',
      runId: run.id,
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      at: this.nowFn()
    });
  }

  private applyLocalFailure(run: AgentRun, error: AgentRunError): void {
    if (isTerminal(run.status)) return;
    const at = this.nowFn();
    run.error = { code: error.code, message: error.message, retryable: error.retryable };
    run.retryable = error.retryable;
    const pending = run.pendingProposal;
    if (pending) {
      this.updateApprovalCard(run, pending, { state: 'failed' });
      patchApprovalRecord(run, pending, { state: 'failed', error: error.message });
      this.appendTimeline(run, pending, {
        at,
        actor: currentActorName(run),
        action: `写操作失败 ${pending.capabilityId}`,
        detail: `${error.code ? `[${error.code}] ` : ''}${error.message}`
      });
      run.pendingProposal = undefined;
    }
    if (run.stepStates) {
      for (const state of Object.values(run.stepStates)) {
        if (state.status === 'running') {
          state.status = 'failed';
          state.finishedAt = at;
          state.errorCode = error.code;
          state.errorMessage = error.message;
          state.retryable = error.retryable;
        }
      }
    }
    this.transition(run, 'failed');
    this.finishMeta(run);
    this.notify(run);
    this.abortRunStream(run);
  }

  private finalizeCancelledLocal(run: AgentRun, reason: string): void {
    if (isTerminal(run.status)) return;
    this.terminalReceived.set(run.id, true);
    const at = this.nowFn();
    const pending = run.pendingProposal;
    if (pending) {
      this.updateApprovalCard(run, pending, { state: 'cancelled' });
      patchApprovalRecord(run, pending, { state: 'cancelled' });
      this.appendTimeline(run, pending, {
        at,
        actor: currentActorName(run),
        action: `取消写操作 ${pending.capabilityId}`,
        detail: '用户取消，未执行写操作。'
      });
      run.pendingProposal = undefined;
    }
    run.summary = reason;
    this.transition(run, 'cancelled');
    this.finishMeta(run);
    this.emit(run, { type: 'run.cancelled', runId: run.id, reason, at });
    this.notify(run);
    this.abortRunStream(run);
  }

  private abortRunStream(run: AgentRun): void {
    const controller = this.controllers.get(run.id);
    if (controller && !controller.signal.aborted) controller.abort();
    this.controllers.delete(run.id);
  }

  private markProposalRejected(
    run: AgentRun,
    proposal: ActionProposal,
    payload: { summary: string; at: string }
  ): void {
    this.updateApprovalCard(run, proposal, { state: 'rejected' });
    patchApprovalRecord(run, proposal, { state: 'rejected', rejectedAt: payload.at });
    this.appendTimeline(run, proposal, {
      at: payload.at,
      actor: currentActorName(run),
      action: `拒绝写操作 ${proposal.capabilityId}`,
      detail: payload.summary || '已拒绝，未执行写操作。'
    });
  }

  private markProposalExecutedFromView(
    run: AgentRun,
    proposal: ActionProposal,
    payload: { summary: string; at: string }
  ): void {
    this.updateApprovalCard(run, proposal, { state: 'executed' });
    patchApprovalRecord(run, proposal, { state: 'executed', executedAt: payload.at });
    this.appendTimeline(run, proposal, {
      at: payload.at,
      actor: currentActorName(run),
      action: `执行写操作 ${proposal.capabilityId}`,
      detail: payload.summary || '写操作执行完成。'
    });
  }

  /* ---------------- 内部：审批卡 / 留痕 / 步骤 / 事件 ---------------- */

  private updateApprovalCard(run: AgentRun, proposal: ActionProposal, patch: Partial<ApprovalCardData>): void {
    const card = run.blocks.find(
      block =>
        block.type === 'approvalCard' &&
        (block.id === `blk-${proposal.id}` || block.data?.idempotencyKey === proposal.idempotencyKey)
    );
    if (!card) return;
    const nextData = { ...card.data, ...patch } as ApprovalCardData;
    const actionLabel = card.data?.actionLabel ? String(card.data.actionLabel) : proposal.actionLabel;
    const nextCard: WorkflowBlock = {
      ...card,
      title: approvalStateTitle(actionLabel, nextData.state),
      data: nextData as unknown as Record<string, unknown>
    };
    this.upsertBlock(run, nextCard);
  }

  private appendTimeline(run: AgentRun, proposal: ActionProposal, item: TimelineItem): void {
    const id = `blk-wf-approval-timeline-${run.id}`;
    const existing = run.blocks.find(block => block.id === id);
    const items = existing && Array.isArray(existing.data?.items) ? [...(existing.data.items as TimelineItem[])] : [];
    items.push(item);
    const block: WorkflowBlock = {
      id,
      type: 'timeline',
      version: '1',
      title: '操作留痕',
      dataReady: true,
      sourceRefs: [...proposal.sourceRefs],
      fallbackRoute: proposal.approvalRoute || WORKFLOW_DEFAULT_CLASSIC_ROUTE,
      data: { items }
    };
    this.upsertBlock(run, block);
  }

  private upsertBlock(run: AgentRun, block: WorkflowBlock): void {
    applyBlock(run, block);
    this.emit(run, { type: 'block.upsert', runId: run.id, block, at: this.nowFn() });
  }

  /* ---------------- 内部：L3 handoff 本地拦截 ---------------- */

  private ensureHandoffRuntime(): WorkflowAgentRuntime {
    if (!this.handoffRuntime) {
      // 仅暴露 handoffOnly 能力：混合 prompt（如「查看待办并审批通过」）也只会落到办理引导，绝不触达只读/写网关。
      const handoffCapabilities = listCapabilities().filter(cap => cap.handoffOnly);
      const runtime = createWorkflowAgentRuntime({ capabilities: handoffCapabilities });
      runtime.subscribe((event, run) => {
        for (const listener of this.listeners) {
          try {
            listener(event, run);
          } catch {
            /* 订阅者异常不得影响运行时状态机 */
          }
        }
        this.notify(run);
      });
      this.handoffRuntime = runtime;
    }
    return this.handoffRuntime;
  }

  private registerDelegatedRun(run: AgentRun, runtime: WorkflowAgentRuntime): void {
    this.runs.set(run.id, run);
    this.aliases.set(run.id, run.id);
    this.handoffByRunId.set(run.id, runtime);
  }

  private async startHandoff(text: string, context: AgentRunContext): Promise<AgentRun> {
    const runtime = this.ensureHandoffRuntime();
    const pending = runtime.start(text, context);
    const localRuns = runtime.getRuns();
    const run = localRuns[localRuns.length - 1];
    if (run) this.registerDelegatedRun(run, runtime);
    const settled = await pending.catch(() => undefined);
    const result = run ? (runtime.getRun(run.id) ?? run) : settled;
    if (result) this.notify(result);
    return result as AgentRun;
  }

  /* ---------------- 内部：事件 / 状态机 / 等待 ---------------- */

  private emit(run: AgentRun, event: AgentEvent): void {
    const timestamped: AgentEvent = 'at' in event && event.at ? event : ({ ...event, at: this.nowFn() } as AgentEvent);
    run.events.push(timestamped);
    run.updatedAt = this.nowFn();
    for (const listener of this.listeners) {
      try {
        listener(timestamped, run);
      } catch {
        /* 订阅者异常不得影响运行时状态机 */
      }
    }
  }

  private transition(run: AgentRun, to: AgentRunStatus): void {
    if (run.status === to) return;
    if (isTerminal(run.status)) return;
    const from = run.status;
    run.status = to;
    run.updatedAt = this.nowFn();
    this.emit(run, { type: 'state.changed', runId: run.id, from, to, at: this.nowFn() });
    this.notify(run);
  }

  private resetStatus(run: AgentRun, to: AgentRunStatus): void {
    if (run.status === to) return;
    const from = run.status;
    run.status = to;
    run.updatedAt = this.nowFn();
    this.emit(run, { type: 'state.changed', runId: run.id, from, to, at: this.nowFn() });
    this.notify(run);
  }

  private notify(run: AgentRun): void {
    for (const waiter of Array.from(this.waiters)) {
      if (waiter.run === run && waiter.check()) waiter.resolve(true);
    }
  }

  private waitFor(run: AgentRun, predicate: () => boolean, timeoutMs: number): Promise<boolean> {
    if (predicate()) return Promise.resolve(true);
    return new Promise<boolean>(resolve => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const waiter: RunWaiter = {
        run,
        check: predicate,
        resolve: (done: boolean) => {
          if (timer) clearTimeout(timer);
          this.waiters.delete(waiter);
          resolve(done);
        }
      };
      timer = setTimeout(() => waiter.resolve(false), timeoutMs);
      this.waiters.add(waiter);
    });
  }
}

export function createWorkflowModelRuntime(options: WorkflowModelRuntimeOptions = {}): WorkflowModelRuntime {
  return new WorkflowModelRuntime(options);
}

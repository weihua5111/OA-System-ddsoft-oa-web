/**
 * 流程域 Agent Runtime（纯 TS，不依赖 Vue/DOM）。
 *
 * 状态机：idle → planning → calling → streaming →
 *   (awaiting_confirm → awaiting_approval → executing) → completed | failed | cancelled
 * 事件流：run.started / plan.created / tool.started / tool.completed / block.upsert /
 *   approval.required / run.completed / run.failed / run.cancelled / state.changed。
 *
 * 写操作全部经真实 Action Gateway：
 * - L1/L2（agent_allowed=true）：确认参数 → /action/invoke（网关可返回 PENDING_CONFIRMATION 确认单）
 *   → 人工审批 /action/hitl/{hitlId}/confirm → 同 requestKey + confirmCode 重放 → 仅执行一次；
 * - L3（agent_allowed=false）：handoffOnly，只生成审批卡与经典页深链，绝不调用 /action/invoke。
 */
import {
  WORKFLOW_CLASSIC_ROUTES,
  WORKFLOW_DEFAULT_CLASSIC_ROUTE,
  type WorkflowObjectRef,
  withHandoffQuery
} from '../semantic/objects';
import type {
  ApprovalCardData,
  ApprovalCardState,
  NoticeData,
  TimelineItem,
  WorkflowBlock,
  WorkflowBlockAction
} from '../blocks/types';
import type { ActionProposal, CapabilityResult, WorkflowCapability } from '../capabilities/types';
import {
  WorkflowActionError,
  type WorkflowHitlResult,
  type WorkflowInvokeResult,
  confirmWorkflowHitl,
  createWorkflowRequestKey,
  executeCapability,
  invokeWriteForConfirmation,
  invokeWriteWithConfirmCode,
  parseWorkflowActionError
} from '../capabilities/executor';
import { projectWriteResult } from '../capabilities/projection';
import { getCapability, listCapabilities } from '../capabilities/registry';
import {
  DEFAULT_MAX_STEPS,
  type PlanValidationResult,
  createDeterministicWorkflowPlanner,
  validatePlan
} from './planner';
import type {
  AgentEvent,
  AgentPlanStep,
  AgentPlanner,
  AgentRun,
  AgentRunContext,
  AgentRunError,
  AgentRunListener,
  AgentRunMeta,
  AgentRunStatus,
  AgentRuntimeOptions,
  ApprovalRecord,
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

function isCancelled(run: AgentRun): boolean {
  return run.status === 'cancelled';
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function abortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

function mergeRefs(run: AgentRun, refs: WorkflowObjectRef[] | undefined): void {
  for (const ref of refs ?? []) {
    const valid = Boolean(ref && ref.id);
    if (valid && !run.sourceRefs.some(item => item.type === ref.type && item.id === ref.id)) {
      run.sourceRefs.push(ref);
    }
  }
}

function normalizeActionError(error: unknown, fallbackCode: string): WorkflowActionError {
  if (error instanceof WorkflowActionError) return error;
  return new WorkflowActionError(fallbackCode, errorMessage(error), true);
}

function missingRequiredInputs(capability: WorkflowCapability, args: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const input of capability.inputs) {
    const value = args[input.name];
    const empty = value === undefined || value === null || (typeof value === 'string' && !value.trim());
    if (input.required && empty) errors.push(`请填写「${input.label}」`);
  }
  return errors;
}

function patchApprovalRecord(run: AgentRun, proposal: ActionProposal, patch: Partial<ApprovalRecord>): ApprovalRecord {
  const list = run.approvals ?? [];
  let record = list.find(item => item.proposalId === proposal.id);
  if (!record) {
    record = { proposalId: proposal.id, capabilityId: proposal.capabilityId, state: 'pending' };
    list.push(record);
  }
  Object.assign(record, patch);
  run.approvals = list;
  return record;
}

function stepIdOf(run: AgentRun, proposal: ActionProposal): string {
  return run.plan.find(item => item.capabilityId === proposal.capabilityId)?.stepId ?? 's-write';
}

function hasExecuted(run: AgentRun, proposal: ActionProposal): boolean {
  return Boolean(run.approvals?.some(item => item.proposalId === proposal.id && item.state === 'executed'));
}

function buildParamsPreview(
  capability: WorkflowCapability,
  params: Record<string, unknown>
): Record<string, string | number | boolean> {
  const preview: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    const empty = value === undefined || value === null || value === '';
    if (!empty) {
      const label = capability.inputs.find(input => input.name === key)?.label || key;
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        preview[label] = value;
      } else {
        try {
          preview[label] = JSON.stringify(value);
        } catch {
          preview[label] = String(value);
        }
      }
    }
  }
  // 对声明顺序做稳定排序展示
  const ordered: Record<string, string | number | boolean> = {};
  for (const input of capability.inputs) {
    if (preview[input.label] !== undefined) ordered[input.label] = preview[input.label];
  }
  for (const key of Object.keys(preview)) {
    if (ordered[key] === undefined) ordered[key] = preview[key];
  }
  return ordered;
}

function riskLevelOf(capability: WorkflowCapability): 'LOW' | 'MID' | 'HIGH' {
  if (capability.riskLevel >= 3) return 'HIGH';
  if (capability.riskLevel === 2) return 'MID';
  return 'LOW';
}

function approvalRouteOf(capability: WorkflowCapability, params: Record<string, unknown>): string {
  const extra: Record<string, string> = {};
  if (typeof params.taskId === 'string' && params.taskId) extra.taskId = params.taskId;
  if (typeof params.instId === 'string' && params.instId) extra.instId = params.instId;
  if (params.id !== undefined && params.id !== null && params.id !== '') extra.id = String(params.id);
  if (typeof params.bizKey === 'string' && params.bizKey) extra.bizKey = params.bizKey;
  return withHandoffQuery(capability.fallbackRoute, extra);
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

interface CompleteWriteSuccessOptions {
  stepId: string;
  proposal: ActionProposal;
  approver?: string;
  res: WorkflowInvokeResult;
}

export class WorkflowAgentRuntime {
  readonly mode = 'deterministic' as const;
  private readonly planner: AgentPlanner;
  private readonly capabilities: WorkflowCapability[];
  private readonly defaultContext?: AgentRunContext;
  private readonly maxSteps: number;
  private readonly stepTimeoutMs: number;
  private readonly nowFn: () => string;
  private readonly runs = new Map<string, AgentRun>();
  private readonly listeners = new Set<AgentRunListener>();
  private readonly controllers = new Map<string, AbortController>();
  private seq = 0;

  constructor(options: AgentRuntimeOptions = {}) {
    this.planner = options.planner ?? createDeterministicWorkflowPlanner();
    this.capabilities = options.capabilities ?? listCapabilities();
    this.defaultContext = options.context;
    this.maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
    this.stepTimeoutMs = options.stepTimeoutMs ?? 15000;
    this.nowFn = options.now ?? (() => new Date().toISOString());
  }

  get plannerId(): string {
    return this.planner.id;
  }

  subscribe(listener: AgentRunListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getRun(runId: string): AgentRun | undefined {
    return this.runs.get(runId);
  }

  getRuns(): AgentRun[] {
    return Array.from(this.runs.values());
  }

  getActiveRun(): AgentRun | undefined {
    const all = this.getRuns();
    for (let i = all.length - 1; i >= 0; i -= 1) {
      if (!TERMINAL_STATUSES.includes(all[i].status)) return all[i];
    }
    return all.length ? all[all.length - 1] : undefined;
  }

  reset(): void {
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
    this.runs.clear();
  }

  /* ---------------- 启动 / 取消 / 重试 ---------------- */

  async start(prompt: string, context?: AgentRunContext): Promise<AgentRun> {
    const run = this.createRun(prompt, context);
    const controller = new AbortController();
    this.controllers.set(run.id, controller);
    this.emit(run, { type: 'run.started', runId: run.id, prompt: run.prompt, at: this.nowFn() });
    try {
      await this.executeRun(run, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted && !isCancelled(run)) {
        this.failRun(run, {
          code: 'RUNTIME_ERROR',
          message: `运行时异常：${errorMessage(error)}`,
          retryable: true
        });
      }
    } finally {
      this.controllers.delete(run.id);
      this.finishMeta(run);
    }
    return run;
  }

  async cancel(runId?: string): Promise<boolean> {
    const run = runId ? this.runs.get(runId) : this.getActiveRun();
    if (!run) return false;
    if (TERMINAL_STATUSES.includes(run.status)) return false;

    this.controllers.get(run.id)?.abort();

    if (run.pendingProposal && (run.status === 'awaiting_confirm' || run.status === 'awaiting_approval')) {
      const proposal = run.pendingProposal;
      this.updateApprovalCard(run, proposal, { state: 'cancelled' });
      patchApprovalRecord(run, proposal, { state: 'cancelled' });
      this.appendTimeline(run, proposal, {
        at: this.nowFn(),
        actor: run.context?.actor?.name || '当前用户',
        action: `取消写操作 ${proposal.capabilityId}`,
        detail: '用户取消，未执行写操作。'
      });
      run.pendingProposal = undefined;
      run.summary = '已取消，未执行写操作。';
    } else {
      run.summary = '运行已取消，已保留已生成的块。';
    }

    this.transition(run, 'cancelled');
    this.finishMeta(run);
    this.emit(run, { type: 'run.cancelled', runId: run.id, at: this.nowFn() });
    return true;
  }

  async retry(runId: string): Promise<AgentRun> {
    const oldRun = this.runs.get(runId);
    if (!oldRun) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    return this.start(oldRun.prompt, oldRun.context ? { ...oldRun.context } : undefined);
  }

  /* ---------------- 确认 / 审批 / 拒绝 ---------------- */

  async confirmProposal(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal;
    if (!proposal || run.status !== 'awaiting_confirm') return run;
    const capability = this.resolveCapability(proposal.capabilityId);
    if (!capability) {
      this.failRun(run, {
        code: 'PLAN_INVALID',
        message: `写能力未注册：${proposal.capabilityId}`,
        retryable: false
      });
      return run;
    }
    const stepId = stepIdOf(run, proposal);
    this.emit(run, {
      type: 'tool.started',
      runId: run.id,
      stepId,
      capabilityId: capability.id,
      at: this.nowFn()
    });

    let res: WorkflowInvokeResult;
    try {
      res = await invokeWriteForConfirmation(capability, proposal.params, proposal.idempotencyKey);
    } catch (error) {
      if (!isCancelled(run)) {
        this.markWriteFailure(run, proposal, {
          error: normalizeActionError(error, 'ACTION_INVOKE_ERROR')
        });
      }
      return run;
    }
    if (isCancelled(run)) return run;

    if (res.status === 'PENDING_CONFIRMATION' && res.hitlId !== undefined && res.hitlId !== null) {
      this.enterPendingApproval(run, proposal, res);
      return run;
    }

    if (res.status === 'SUCCESS') {
      patchApprovalRecord(run, proposal, { state: 'confirmed', confirmedAt: this.nowFn() });
      this.updateApprovalCard(run, proposal, { state: 'confirmed' });
      this.transition(run, 'executing');
      this.completeWriteSuccess(run, capability, { stepId, proposal, res });
      return run;
    }

    const message = res.message || `动作 ${capability.id} 返回状态 ${res.status}`;
    this.updateApprovalCard(run, proposal, { state: 'failed' });
    patchApprovalRecord(run, proposal, { state: 'failed', error: message });
    this.failRun(run, {
      code: res.code || res.status || 'ACTION_FAILED',
      message,
      retryable: true
    });
    return run;
  }

  async approveProposal(runId: string, approver?: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal;
    if (!proposal || run.status !== 'awaiting_approval') return run;
    if (proposal.hitlId === undefined || proposal.hitlId === null) {
      this.failRun(run, {
        code: 'APPROVAL_REQUIRED',
        message: '缺少确认单号，无法提交人工审批，请重新发起或前往经典页面办理。',
        retryable: false
      });
      return run;
    }
    if (hasExecuted(run, proposal)) {
      this.updateApprovalCard(run, proposal, { state: 'executed' });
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

    const stepId = stepIdOf(run, proposal);
    this.transition(run, 'executing');
    this.updateApprovalCard(run, proposal, { state: 'approved' });
    patchApprovalRecord(run, proposal, {
      state: 'approved',
      approver: approver || run.context?.actor?.name || '当前审批人',
      approvedAt: this.nowFn()
    });
    this.emit(run, {
      type: 'tool.started',
      runId: run.id,
      stepId,
      capabilityId: capability.id,
      at: this.nowFn()
    });

    const confirmState = await this.confirmHitlStep(run, proposal);
    if (confirmState !== 'approved') return run;
    await this.replayApprovedWrite(run, capability, { stepId, proposal, approver });
    return run;
  }

  private markWriteFailure(
    run: AgentRun,
    proposal: ActionProposal,
    failure: { error: WorkflowActionError; displayMessage?: string }
  ): void {
    const { error, displayMessage } = failure;
    this.updateApprovalCard(run, proposal, { state: 'failed' });
    patchApprovalRecord(run, proposal, { state: 'failed', error: error.message });
    this.failRun(run, {
      code: error.code,
      message: displayMessage || error.message,
      retryable: error.retryable
    });
  }

  private enterPendingApproval(run: AgentRun, proposal: ActionProposal, res: WorkflowInvokeResult): void {
    proposal.hitlId = res.hitlId;
    proposal.confirmCode = String(res.confirmCode ?? '');
    proposal.dualReviewRequired = Boolean(res.dualReviewRequired);
    proposal.state = 'pending_approval';
    if (res.risk === 'LOW' || res.risk === 'MID' || res.risk === 'HIGH') proposal.riskLevel = res.risk;
    this.updateApprovalCard(run, proposal, {
      state: 'pending_approval',
      hitlId: proposal.hitlId,
      confirmCode: proposal.confirmCode,
      dualReviewRequired: proposal.dualReviewRequired,
      riskLevel: proposal.riskLevel,
      expireTime: res.expireTime ? String(res.expireTime) : undefined
    });
    patchApprovalRecord(run, proposal, {
      state: 'awaiting_approval',
      hitlId: proposal.hitlId,
      confirmedAt: this.nowFn()
    });
    this.emit(run, { type: 'approval.required', runId: run.id, proposal, at: this.nowFn() });
    this.transition(run, 'awaiting_approval');
  }

  private async confirmHitlStep(
    run: AgentRun,
    proposal: ActionProposal
  ): Promise<'cancelled' | 'failed' | 'waiting' | 'approved'> {
    let confirmed: WorkflowHitlResult;
    try {
      confirmed = await confirmWorkflowHitl(
        proposal.hitlId as number | string,
        'APPROVE',
        Boolean(proposal.dualReviewRequired)
      );
    } catch (error) {
      if (isCancelled(run)) return 'cancelled';
      const normalized = normalizeActionError(error, 'CONFIRM_FAILED');
      this.markWriteFailure(run, proposal, {
        error: normalized,
        displayMessage: `确认失败：${normalized.message}`
      });
      return 'failed';
    }
    if (isCancelled(run)) return 'cancelled';
    if (confirmed.state !== 'APPROVED') {
      // 双人复核等场景：一级确认已登记，等待其他审批人完成二级复核，不重复执行写操作
      this.updateApprovalCard(run, proposal, { state: 'pending_approval' });
      patchApprovalRecord(run, proposal, { state: 'awaiting_approval' });
      this.transition(run, 'awaiting_approval');
      run.summary = `已登记一级确认（${confirmed.state || 'WAIT_DUAL_REVIEW'}），等待其他审批人完成二级复核。`;
      return 'waiting';
    }
    return 'approved';
  }

  private async replayApprovedWrite(
    run: AgentRun,
    capability: WorkflowCapability,
    options: { stepId: string; proposal: ActionProposal; approver?: string }
  ): Promise<void> {
    const { proposal } = options;
    let res: WorkflowInvokeResult;
    try {
      res = await invokeWriteWithConfirmCode(capability, proposal.params, {
        requestKey: proposal.idempotencyKey,
        confirmCode: proposal.confirmCode || ''
      });
    } catch (error) {
      if (!isCancelled(run)) {
        this.markWriteFailure(run, proposal, {
          error: normalizeActionError(error, 'ACTION_CONFIRM_ERROR')
        });
      }
      return;
    }
    if (isCancelled(run)) return;
    this.handleApprovedWriteResult(run, capability, { ...options, res });
  }

  private handleApprovedWriteResult(
    run: AgentRun,
    capability: WorkflowCapability,
    options: { stepId: string; proposal: ActionProposal; approver?: string; res: WorkflowInvokeResult }
  ): void {
    const { proposal, res } = options;
    if (res.status === 'SUCCESS') {
      this.completeWriteSuccess(run, capability, { ...options, res });
      return;
    }
    if (res.status === 'FAILED') {
      const message = res.message || `动作 ${capability.id} 执行被拒绝`;
      this.updateApprovalCard(run, proposal, { state: 'failed' });
      patchApprovalRecord(run, proposal, { state: 'failed', error: message });
      this.failRun(run, {
        code: res.code || 'ACTION_FAILED',
        message: `动作 ${capability.id} 执行失败：${message}（可前往经典页面手动处理或重试，系统不会自动重试写操作）`,
        retryable: true
      });
      return;
    }
    this.updateApprovalCard(run, proposal, { state: 'failed' });
    this.failRun(run, {
      code: res.code || res.status || 'ACTION_UNKNOWN',
      message: `确认后仍返回状态 ${res.status}，请前往经典页面核对调用单。`,
      retryable: false
    });
  }

  async rejectProposal(runId: string, reason?: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal;
    if (!proposal) return run;
    if (run.status !== 'awaiting_confirm' && run.status !== 'awaiting_approval') return run;

    if (proposal.hitlId !== undefined && proposal.hitlId !== null) {
      try {
        await confirmWorkflowHitl(proposal.hitlId, 'REJECT');
      } catch (error) {
        if (isCancelled(run)) return run;
        const parsed = parseWorkflowActionError(error);
        const message = `拒绝确认失败：${parsed.message}`;
        this.updateApprovalCard(run, proposal, { state: 'failed' });
        patchApprovalRecord(run, proposal, { state: 'failed', error: message });
        this.failRun(run, {
          code: parsed.code || 'REJECT_FAILED',
          message,
          retryable: true
        });
        return run;
      }
    }
    if (isCancelled(run)) return run;

    this.updateApprovalCard(run, proposal, { state: 'rejected' });
    patchApprovalRecord(run, proposal, { state: 'rejected', rejectedAt: this.nowFn() });
    this.appendTimeline(run, proposal, {
      at: this.nowFn(),
      actor: run.context?.actor?.name || '当前用户',
      action: `拒绝写操作 ${proposal.capabilityId}`,
      detail: reason ? `已拒绝，未执行写操作：${reason}` : '已拒绝，未执行写操作。'
    });
    run.pendingProposal = undefined;
    this.completeRun(run, reason ? `已拒绝，未执行写操作：${reason}` : '已拒绝，未执行写操作。');
    return run;
  }

  /* ---------------- 计划准备与步骤执行 ---------------- */

  private async executeRun(run: AgentRun, signal: AbortSignal): Promise<void> {
    const plan = await this.preparePlan(run, signal);
    if (!plan) return;
    for (const step of plan) {
      if (signal.aborted || isCancelled(run)) return;
      // eslint-disable-next-line no-await-in-loop
      const outcome = await this.executeStep(run, step, signal);
      if (outcome === 'stop') return;
    }
    this.completeRun(run, `已完成 ${plan.length} 个能力步骤，结果见画布块。`);
  }

  private async preparePlan(run: AgentRun, signal: AbortSignal): Promise<AgentPlanStep[] | null> {
    this.transition(run, 'planning');
    const plannerInput: PlannerInput = {
      prompt: run.prompt,
      context: run.context,
      capabilities: this.capabilities.map(item => ({
        id: item.id,
        title: item.title,
        description: item.description,
        kind: item.kind
      })),
      history: this.buildPlannerHistory(run),
      signal
    };

    let plan: AgentPlanStep[];
    try {
      plan = await this.planner.plan(plannerInput);
    } catch (error) {
      if (!signal.aborted && !isCancelled(run)) {
        this.failRun(run, {
          code: 'PLAN_INVALID',
          message: `规划失败：${errorMessage(error)}`,
          retryable: true
        });
      }
      return null;
    }
    if (signal.aborted || isCancelled(run)) return null;
    if (!Array.isArray(plan) || plan.length === 0) {
      this.completeNoMatch(run);
      return null;
    }

    const availableIds = this.capabilities.map(item => item.id);
    const validation = await this.validateOrRepairPlan(run, {
      plannerInput,
      rawPlan: plan,
      availableIds,
      signal
    });
    if (!validation) return null;
    if (!validation.ok || !validation.plan) {
      this.failRun(run, {
        code: validation.code || 'PLAN_INVALID',
        message: validation.errors.join('；') || '计划校验失败',
        retryable: validation.code !== 'PLAN_TOO_LONG'
      });
      return null;
    }
    run.plan = validation.plan;
    if (run.meta) run.meta.stepCount = run.plan.length;
    this.emit(run, { type: 'plan.created', runId: run.id, plan: run.plan, at: this.nowFn() });
    return run.plan;
  }

  private async validateOrRepairPlan(
    run: AgentRun,
    options: {
      plannerInput: PlannerInput;
      rawPlan: AgentPlanStep[];
      availableIds: string[];
      signal: AbortSignal;
    }
  ): Promise<PlanValidationResult | null> {
    const { plannerInput, rawPlan, availableIds, signal } = options;
    let validation = validatePlan(rawPlan, { maxSteps: this.maxSteps, availableIds });
    if (!validation.ok && validation.code !== 'PLAN_TOO_LONG' && this.plannerSupportsRepair()) {
      try {
        const repaired = await this.planner.plan({
          ...plannerInput,
          repairHint: validation.errors
        });
        const repairedValidation = validatePlan(repaired, { maxSteps: this.maxSteps, availableIds });
        if (repairedValidation.ok) {
          validation = repairedValidation;
          if (run.meta) run.meta.repairedPlan = true;
        }
      } catch (error) {
        if (signal.aborted || isCancelled(run)) return null;
        validation = {
          ok: false,
          errors: [...validation.errors, errorMessage(error)],
          code: 'PLAN_INVALID'
        };
      }
    }
    if (signal.aborted || isCancelled(run)) return null;
    return validation;
  }

  private plannerSupportsRepair(): boolean {
    const planner = this.planner as { supportsRepair?: boolean };
    return planner.supportsRepair !== false;
  }

  private async executeStep(run: AgentRun, step: AgentPlanStep, signal: AbortSignal): Promise<'continue' | 'stop'> {
    const capability = this.resolveCapability(step.capabilityId);
    if (!capability) {
      this.failRun(run, {
        code: 'PLAN_INVALID',
        message: `能力未注册：${step.capabilityId}`,
        retryable: false
      });
      return 'stop';
    }

    if (capability.kind === 'WRITE' && !capability.handoffOnly) {
      this.handleWriteStep(run, step, capability);
      return 'stop';
    }

    if (capability.kind === 'READ') {
      const guard = this.assertReadInput(run, capability, step.args);
      if (!guard) return 'stop';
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
      result = await this.runCapability(capability, step.args, signal);
    } catch (error) {
      if (signal.aborted || isAbortError(error) || isCancelled(run)) return 'stop';
      const normalized =
        error instanceof WorkflowActionError
          ? error
          : new WorkflowActionError(
              (error as { code?: string })?.code === 'CAPABILITY_TIMEOUT' ? 'CAPABILITY_TIMEOUT' : 'CAPABILITY_ERROR',
              errorMessage(error),
              true
            );
      this.failRun(run, {
        code: normalized.code,
        message: normalized.message,
        retryable: normalized.retryable
      });
      return 'stop';
    }
    if (signal.aborted || isCancelled(run)) return 'stop';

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

  private assertReadInput(run: AgentRun, capability: WorkflowCapability, args: Record<string, unknown>): boolean {
    const errors = missingRequiredInputs(capability, args);
    if (errors.length === 0) return true;
    this.failRun(run, {
      code: 'INVALID_INPUT',
      message: `能力 ${capability.id} 输入校验失败：${errors.join('；')}（可前往经典页面继续办理）`,
      retryable: false
    });
    return false;
  }

  private runCapability(
    capability: WorkflowCapability,
    args: Record<string, unknown>,
    signal: AbortSignal
  ): Promise<CapabilityResult> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error(`能力 ${capability.id} 执行超过 ${this.stepTimeoutMs}ms 未返回`);
        (error as Error & { code?: string }).code = 'CAPABILITY_TIMEOUT';
        reject(error);
      }, this.stepTimeoutMs);
    });
    const abortPromise = new Promise<never>((_, reject) => {
      if (signal.aborted) {
        reject(abortError());
        return;
      }
      signal.addEventListener('abort', () => reject(abortError()), { once: true });
    });
    return Promise.race([executeCapability(capability, args), timeoutPromise, abortPromise]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  /* ---------------- WRITE 提案与审批卡 ---------------- */

  private handleWriteStep(run: AgentRun, step: AgentPlanStep, capability: WorkflowCapability): void {
    // 与只读一致：必填入参前置校验；缺失不臆造，明确失败并给出经典页出口
    const errors = missingRequiredInputs(capability, step.args);
    if (errors.length > 0) {
      this.failRun(run, {
        code: 'INVALID_INPUT',
        message: `能力 ${capability.id} 输入校验失败：${errors.join('；')}（可前往经典页面继续办理）`,
        retryable: false
      });
      return;
    }

    const params = { ...step.args };
    const approvalRoute = approvalRouteOf(capability, params);
    const proposal: ActionProposal = {
      id: `prop-${run.id}-${step.stepId}`,
      capabilityId: capability.id,
      actionLabel: capability.title,
      params,
      paramsPreview: buildParamsPreview(capability, params),
      riskLevel: riskLevelOf(capability),
      approvalRoute,
      idempotencyKey: createWorkflowRequestKey(capability.id),
      state: 'pending_confirmation',
      sourceRefs: [...run.sourceRefs],
      reason: step.reason
    };
    run.pendingProposal = proposal;
    run.approvals = [
      {
        proposalId: proposal.id,
        capabilityId: capability.id,
        state: 'pending',
        applicant: run.context?.actor?.name || '当前用户'
      }
    ];

    const card: WorkflowBlock = {
      id: `blk-wf-approval-${run.id}-${step.stepId}`,
      type: 'approvalCard',
      version: '1',
      title: approvalStateTitle(capability.title, 'pending_confirmation'),
      dataReady: true,
      notice: step.reason,
      sourceRefs: [...run.sourceRefs],
      fallbackRoute: approvalRoute,
      data: {
        capabilityId: capability.id,
        actionLabel: capability.title,
        paramsPreview: proposal.paramsPreview,
        riskLevel: proposal.riskLevel,
        approvalRoute,
        idempotencyKey: proposal.idempotencyKey,
        state: 'pending_confirmation',
        reason: step.reason
      } satisfies ApprovalCardData
    };
    this.upsertBlock(run, card);
    this.emit(run, { type: 'approval.required', runId: run.id, proposal, at: this.nowFn() });
    this.transition(run, 'awaiting_confirm');
  }

  private completeWriteSuccess(
    run: AgentRun,
    capability: WorkflowCapability,
    options: CompleteWriteSuccessOptions
  ): void {
    const { stepId, proposal, res, approver } = options;
    const projected = projectWriteResult(capability, proposal.params, res.result ?? {});
    this.emit(run, {
      type: 'tool.completed',
      runId: run.id,
      stepId,
      capabilityId: capability.id,
      result: projected,
      at: this.nowFn()
    });
    this.transition(run, 'streaming');
    mergeRefs(run, projected.sourceRefs);
    this.upsertResultBlocks(run, stepId, projected.blocks);
    this.updateApprovalCard(run, proposal, { state: 'executed' });
    const invocationText =
      res.invocationId !== undefined && res.invocationId !== null ? `，调用单 ${res.invocationId}` : '';
    const replayText = res.idempotentReplay ? '（幂等重放）' : '';
    const record = patchApprovalRecord(run, proposal, {
      state: 'executed',
      executedAt: this.nowFn(),
      approver: approver || run.approvals?.[0]?.approver
    });
    this.appendTimeline(run, proposal, {
      at: this.nowFn(),
      actor: approver || record?.approver || run.context?.actor?.name || '当前用户',
      action: `执行写操作 ${capability.id}`,
      detail: `动作 ${capability.id} 执行成功${invocationText}${replayText}。`
    });
    run.pendingProposal = undefined;
    this.completeRun(run, `动作 ${capability.id} 已执行完成${invocationText}${replayText}，操作已留痕。`);
  }

  private updateApprovalCard(run: AgentRun, proposal: ActionProposal, patch: Partial<ApprovalCardData>): void {
    const card = run.blocks.find(
      block => block.type === 'approvalCard' && block.data?.idempotencyKey === proposal.idempotencyKey
    );
    if (!card) return;
    const nextData = { ...card.data, ...patch } as ApprovalCardData;
    const nextCard: WorkflowBlock = {
      ...card,
      title: approvalStateTitle(
        card.data?.actionLabel ? String(card.data.actionLabel) : proposal.actionLabel,
        nextData.state
      ),
      data: nextData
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
      fallbackRoute: proposal.approvalRoute,
      data: { items }
    };
    this.upsertBlock(run, block);
  }

  /* ---------------- 块 / 事件 / 终态 ---------------- */

  private upsertBlock(run: AgentRun, rawBlock: WorkflowBlock): void {
    const block = this.sanitizeBlock(rawBlock);
    const index = run.blocks.findIndex(item => item.id === block.id);
    if (index >= 0) run.blocks[index] = block;
    else run.blocks.push(block);
    this.emit(run, { type: 'block.upsert', runId: run.id, block, at: this.nowFn() });
  }

  private upsertResultBlocks(run: AgentRun, stepId: string, blocks: WorkflowBlock[] | undefined): void {
    (blocks ?? []).forEach((rawBlock, index) => {
      const block: WorkflowBlock =
        rawBlock && typeof rawBlock.id === 'string' && rawBlock.id
          ? rawBlock
          : { ...rawBlock, id: `blk-${run.id}-${stepId}-${index}` };
      mergeRefs(run, block.sourceRefs);
      this.upsertBlock(run, block);
    });
  }

  private sanitizeBlock(block: WorkflowBlock): WorkflowBlock {
    const actions = Array.isArray(block.actions) ? block.actions.filter(action => this.isValidAction(action)) : [];
    const sourceRefs = Array.isArray(block.sourceRefs) ? block.sourceRefs : [];
    return {
      ...block,
      version: '1',
      dataReady: block.dataReady !== false,
      sourceRefs,
      actions,
      fallbackRoute: block.fallbackRoute || WORKFLOW_DEFAULT_CLASSIC_ROUTE
    };
  }

  private isValidAction(action: WorkflowBlockAction): boolean {
    if (!action || typeof action.id !== 'string' || typeof action.label !== 'string') return false;
    if (action.kind === 'ROUTE') {
      return typeof action.route === 'string' && action.route.startsWith('/') && !action.route.startsWith('//');
    }
    if (action.kind === 'CAPABILITY') {
      return typeof action.capabilityId === 'string' && Boolean(this.resolveCapability(action.capabilityId));
    }
    if (action.kind === 'ASK') return typeof action.prompt === 'string' && action.prompt.trim().length > 0;
    return false;
  }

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
    if (TERMINAL_STATUSES.includes(run.status)) return;
    const from = run.status;
    run.status = to;
    run.updatedAt = this.nowFn();
    this.emit(run, { type: 'state.changed', runId: run.id, from, to, at: this.nowFn() });
  }

  private completeRun(run: AgentRun, summary: string): void {
    if (TERMINAL_STATUSES.includes(run.status)) return;
    run.summary = summary;
    this.transition(run, 'completed');
    this.finishMeta(run);
    this.emit(run, { type: 'run.completed', runId: run.id, summary, at: this.nowFn() });
  }

  private failRun(run: AgentRun, error: AgentRunError): void {
    if (TERMINAL_STATUSES.includes(run.status)) return;
    run.error = { code: error.code, message: error.message, retryable: error.retryable };
    run.retryable = error.retryable;
    const noticeData: NoticeData = {
      level: 'error',
      text: `${error.code ? `[${error.code}] ` : ''}${error.message}`
    };
    const capability = run.plan.length ? this.resolveCapability(run.plan[0].capabilityId) : undefined;
    const errorBlock: WorkflowBlock = {
      id: `blk-wf-error-${run.id}`,
      type: 'notice',
      version: '1',
      title: '执行未完成',
      dataReady: false,
      notice: noticeData.text,
      sourceRefs: [...run.sourceRefs],
      fallbackRoute: capability?.fallbackRoute || WORKFLOW_DEFAULT_CLASSIC_ROUTE,
      actions: [
        {
          id: `${run.id}-error-classic`,
          label: '打开经典页面',
          kind: 'ROUTE',
          route: capability?.fallbackRoute || WORKFLOW_DEFAULT_CLASSIC_ROUTE
        }
      ],
      data: noticeData as unknown as Record<string, unknown>
    };
    this.upsertBlock(run, errorBlock);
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
    const noticeText = `未在已登记能力中匹配到可执行任务（“${run.prompt.slice(0, 80)}”）。可换个说法，或前往传统流程页面办理。`;
    const noticeData: NoticeData = { level: 'info', text: noticeText };
    const notice: WorkflowBlock = {
      id: `blk-wf-nomatch-notice-${run.id}`,
      type: 'notice',
      version: '1',
      title: '未找到可执行能力',
      dataReady: false,
      notice: noticeText,
      sourceRefs: [],
      fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
      data: noticeData as unknown as Record<string, unknown>
    };
    const nextActions: WorkflowBlock = {
      id: `blk-wf-nomatch-next-${run.id}`,
      type: 'nextActions',
      version: '1',
      title: '建议下一步',
      dataReady: true,
      sourceRefs: [],
      fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
      data: {
        items: [
          { label: '查看我的待办', kind: 'CAPABILITY', capabilityId: 'workflow.todo.list' },
          { label: '查看我发起的流程', kind: 'CAPABILITY', capabilityId: 'workflow.initiated.list' },
          { label: '打开待办任务页', kind: 'ROUTE', route: WORKFLOW_CLASSIC_ROUTES.task },
          { label: '打开审批中心', kind: 'ROUTE', route: WORKFLOW_CLASSIC_ROUTES.approval }
        ]
      }
    };
    this.upsertBlock(run, notice);
    this.upsertBlock(run, nextActions);
    run.summary = '未匹配到可执行能力，已提供传统视图入口，未假装完成。';
    this.transition(run, 'completed');
    this.finishMeta(run);
    this.emit(run, { type: 'run.completed', runId: run.id, summary: run.summary, at: this.nowFn() });
  }

  private createRun(prompt: string, context?: AgentRunContext): AgentRun {
    const now = this.nowFn();
    this.seq += 1;
    const id = `run-wf-${Date.now().toString(36)}-${this.seq.toString(36)}`;
    const meta: AgentRunMeta = {
      mode: 'deterministic',
      planner: this.planner.id,
      promptVersion: 'workflow-planner-v1',
      startedAt: now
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
      context: { ...(this.defaultContext ?? {}), ...(context ?? {}) },
      meta,
      approvals: [],
      retryable: false
    };
    this.runs.set(id, run);
    return run;
  }

  private buildPlannerHistory(current: AgentRun): PlannerInput['history'] {
    return this.getRuns()
      .filter(item => item.id !== current.id)
      .slice(-6)
      .map(item => ({
        prompt: item.prompt,
        summary: item.summary,
        capabilityIds: item.plan.map(step => step.capabilityId)
      }));
  }

  private resolveCapability(id: string): WorkflowCapability | undefined {
    return this.capabilities.find(item => item.id === id) || getCapability(id);
  }

  private finishMeta(run: AgentRun): void {
    run.updatedAt = this.nowFn();
    if (!run.meta) return;
    run.meta.completedAt = run.updatedAt;
    const started = Date.parse(run.meta.startedAt);
    if (!Number.isNaN(started)) run.meta.elapsedMs = Math.max(0, Date.parse(run.updatedAt) - started);
  }
}

export function createWorkflowAgentRuntime(options: AgentRuntimeOptions = {}): WorkflowAgentRuntime {
  return new WorkflowAgentRuntime(options);
}

export { ACTIVE_STATUSES as WORKFLOW_ACTIVE_RUN_STATUSES, TERMINAL_STATUSES as WORKFLOW_TERMINAL_RUN_STATUSES };

// 20261229-chenweihua：费控 Agent Runtime（纯 TS，状态机 + 事件流，不依赖 Vue/DOM）。
// 写链路：提案（approvalCard）→ 确认 → 审批 → 幂等执行一次 → 留痕；拒绝/取消零写入；
// 同 idempotencyKey 重放直接返回首次结果，不重复执行。
import type { ExpenseBlock } from '../blocks/types';
import type { ActionProposal } from '../capabilities/types';
import { executeCapability } from '../capabilities/executor';
import { getExpenseCapability, listExpenseCapabilities } from '../capabilities/registry';
import { executeWriteCapability } from '../capabilities/write';
import { EXPENSE_ROUTES } from '../semantic/links';
import type { ExpenseObjectRef } from '../semantic/objects';
import { type IdempotencyStore, buildTimelineBlock, createMemoryIdempotencyStore } from './approval';
import { EXPENSE_DEFAULT_MAX_STEPS, validateExpensePlan } from './planner';
import { demoPlannerProvider } from './providers/demo-provider';
import { makeRuntimeNotice } from './runtime-blocks';
import type {
  AgentEvent,
  AgentPlanStep,
  AgentRun,
  AgentRunError,
  AgentRunStatus,
  PlannerInput,
  PlannerProvider
} from './types';

export interface AgentRuntimeOptions {
  provider?: PlannerProvider;
  idempotencyStore?: IdempotencyStore;
  nowFn?: () => string;
  idFn?: () => string;
  timeoutMs?: number;
  applicant?: string;
  approver?: string;
}

const PAUSED: AgentRunStatus[] = ['awaiting_confirm', 'awaiting_approval'];
const TERMINAL: AgentRunStatus[] = ['completed', 'failed', 'cancelled'];

function isPaused(status: AgentRunStatus): boolean {
  return PAUSED.includes(status);
}

function isTerminal(status: AgentRunStatus): boolean {
  return TERMINAL.includes(status);
}

function withTimeout<T>(task: Promise<T>, timeoutMs: number): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return task;
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const error = new Error(`执行超时（超过 ${timeoutMs}ms），请重试或前往传统视图办理。`);
      (error as Error & { code?: string }).code = 'AGENT_TIMEOUT';
      reject(error);
    }, timeoutMs);
    task.then(
      value => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function errorRecordOf(error: unknown, fallbackCode: string): AgentRunError {
  if (error && typeof error === 'object') {
    const e = error as { code?: unknown; message?: unknown; retryable?: unknown };
    const code = typeof e.code === 'string' && e.code ? e.code : fallbackCode;
    const message = typeof e.message === 'string' && e.message ? e.message : '执行失败';
    const retryable = typeof e.retryable === 'boolean' ? e.retryable : code !== 'MODEL_PROVIDER_NOT_READY';
    return { code, message, retryable };
  }
  return { code: fallbackCode, message: typeof error === 'string' ? error : '执行失败', retryable: true };
}

export class ExpenseAgentRuntime {
  private readonly runs = new Map<string, AgentRun>();
  private readonly listeners = new Set<() => void>();
  private readonly provider: PlannerProvider;
  private readonly store: IdempotencyStore;
  private readonly nowFn: () => string;
  private readonly idFn: () => string;
  private readonly timeoutMs: number;
  private readonly applicant: string;
  private readonly approver: string;

  constructor(options: AgentRuntimeOptions = {}) {
    this.provider = options.provider ?? demoPlannerProvider;
    this.store = options.idempotencyStore ?? createMemoryIdempotencyStore();
    this.nowFn = options.nowFn ?? (() => new Date().toISOString());
    this.idFn = options.idFn ?? (() => `exp-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    this.timeoutMs = options.timeoutMs ?? 20000;
    this.applicant = options.applicant ?? '当前用户';
    this.approver = options.approver ?? '当前用户（审批人）';
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emitChange(): void {
    for (const listener of this.listeners) listener();
  }

  private emit(run: AgentRun, event: Omit<AgentEvent, 'runId' | 'at'>): void {
    run.events.push({ ...event, runId: run.id, at: this.nowFn() });
    run.updatedAt = this.nowFn();
    this.emitChange();
  }

  private transition(run: AgentRun, status: AgentRunStatus): void {
    run.status = status;
    run.updatedAt = this.nowFn();
    this.emitChange();
  }

  private meta(): { demo: boolean; engineLabel: string } {
    return { demo: this.provider.mode === 'demo', engineLabel: this.provider.engineLabel };
  }

  private appendBlocks(run: AgentRun, blocks: ExpenseBlock[], sourceRefs: ExpenseObjectRef[]): void {
    run.blocks.push(...blocks);
    const merged = new Map<string, ExpenseObjectRef>();
    for (const ref of [...run.sourceRefs, ...sourceRefs]) merged.set(`${ref.type}:${ref.id}`, ref);
    run.sourceRefs = Array.from(merged.values());
    this.emit(run, {
      type: 'block.upsert',
      blocks,
      capabilityId: blocks[0]?.data.capabilityId as string | undefined
    });
  }

  private updateApprovalCard(run: AgentRun, key: string, state: ActionProposal['state']): void {
    const blockId = `blk-approval-${key}`;
    run.blocks = run.blocks.map(block => (block.id === blockId ? { ...block, data: { ...block.data, state } } : block));
    this.emitChange();
  }

  getRun(id: string): AgentRun | undefined {
    return this.runs.get(id);
  }

  getRuns(): AgentRun[] {
    return Array.from(this.runs.values());
  }

  start(prompt: string, context: Partial<PlannerInput> = {}): Promise<AgentRun> {
    const text = prompt.trim();
    const input: PlannerInput = { prompt: text, routePath: context.routePath };
    const meta = this.meta();
    const run: AgentRun = {
      id: this.idFn(),
      prompt: text,
      routePath: context.routePath,
      status: 'idle',
      plannerId: this.provider.id,
      engineLabel: meta.engineLabel,
      demo: meta.demo,
      plan: [],
      stepIndex: 0,
      events: [],
      blocks: [],
      sourceRefs: [],
      approvals: [],
      summary: '',
      createdAt: this.nowFn(),
      updatedAt: this.nowFn()
    };
    this.runs.set(run.id, run);
    this.emit(run, { type: 'run.started', message: text });
    this.transition(run, 'planning');
    return this.execute(run, input);
  }

  private async execute(run: AgentRun, input: PlannerInput): Promise<AgentRun> {
    let rawPlan: AgentPlanStep[];
    try {
      rawPlan = this.provider.plan(input);
    } catch (error) {
      this.failWithError(run, error, 'PLAN_FAILED');
      return run;
    }
    const validation = validateExpensePlan(rawPlan, {
      maxSteps: EXPENSE_DEFAULT_MAX_STEPS,
      availableIds: listExpenseCapabilities().map(item => item.id)
    });
    if (!validation.ok || !validation.plan) {
      this.failRun(run, {
        code: validation.code || 'PLAN_INVALID',
        message: validation.errors.join('；'),
        retryable: false
      });
      return run;
    }
    run.plan = validation.plan;
    this.emit(run, { type: 'plan.created', message: `生成 ${run.plan.length} 步计划` });
    if (!run.plan.length) {
      this.appendBlocks(
        run,
        [
          makeRuntimeNotice({
            id: `blk-run-${run.id}-noplan`,
            text: '未匹配到已登记的费控能力，请尝试左侧快捷任务，或前往传统页面办理。',
            level: 'warn',
            fallbackRoute: EXPENSE_ROUTES.dashboard
          })
        ],
        []
      );
      this.failRun(run, {
        code: 'PLAN_NO_MATCH',
        message: '未匹配到已登记的费控语义能力；可前往传统视图完成全部费控操作。',
        retryable: false
      });
      return run;
    }
    this.transition(run, 'calling');
    await this.advance(run);
    this.finishIfDone(run);
    return run;
  }

  private async advance(run: AgentRun): Promise<void> {
    await run.plan.reduce(async (previous, step, index) => {
      await previous;
      if (isPaused(run.status) || isTerminal(run.status)) return;
      if (index !== run.stepIndex) return;
      await this.runStep(run, step, index);
    }, Promise.resolve());
  }

  private finishIfDone(run: AgentRun): void {
    if (isTerminal(run.status) || isPaused(run.status)) return;
    if (run.pendingProposal) {
      run.summary = '写操作已生成审批提案，等待人工确认与审批，批准前不会执行业务写入。';
      this.emitChange();
      return;
    }
    this.completeRun(run, run.summary || '任务已完成；数值与来源引用均来自费控 semantic 指标口径。');
  }

  private async runStep(run: AgentRun, step: AgentPlanStep, index: number): Promise<void> {
    const capability = getExpenseCapability(step.capabilityId);
    if (!capability) {
      this.failRun(run, {
        code: 'CAPABILITY_NOT_FOUND',
        message: `能力未注册：${step.capabilityId}`,
        retryable: false
      });
      return;
    }
    this.emit(run, { type: 'tool.started', stepId: step.stepId, capabilityId: capability.id });
    if (capability.kind === 'WRITE') {
      await this.startWriteStep(run, step, capability.id);
      return;
    }
    try {
      const result = await withTimeout(executeCapability(capability.id, step.args, this.meta()), this.timeoutMs);
      this.appendBlocks(run, result.blocks, result.sourceRefs);
      run.summary = result.notice || run.summary;
      this.emit(run, { type: 'tool.completed', stepId: step.stepId, capabilityId: capability.id });
      run.stepIndex = index + 1;
      this.transition(run, 'streaming');
    } catch (error) {
      this.failWithError(run, error, 'CAPABILITY_FAILED');
    }
  }

  private async startWriteStep(run: AgentRun, step: AgentPlanStep, capabilityId: string): Promise<void> {
    try {
      const result = await withTimeout(executeCapability(capabilityId, step.args, this.meta()), this.timeoutMs);
      this.appendBlocks(run, result.blocks, result.sourceRefs);
      const proposal = result.actionProposal;
      if (!proposal) {
        this.failRun(run, { code: 'PROPOSAL_MISSING', message: '写能力未返回审批提案', retryable: false });
        return;
      }
      run.approvals.push(proposal);
      run.pendingProposal = proposal;
      run.summary = '写操作已生成审批提案，确认并批准前不会执行业务写入。';
      this.emit(run, { type: 'approval.required', stepId: step.stepId, capabilityId, proposal });
      this.transition(run, 'awaiting_confirm');
    } catch (error) {
      this.failWithError(run, error, 'PROPOSAL_FAILED');
    }
  }

  /** 人工确认提案（申请人确认）：pending_confirmation → pending_approval。 */
  async confirmProposal(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal;
    if (!proposal || run.status !== 'awaiting_confirm') return run;
    const capability = getExpenseCapability(proposal.capabilityId);
    if (capability?.requiresApproval === false) return this.approveProposal(runId);
    proposal.state = 'pending_approval';
    this.updateApprovalCard(run, proposal.idempotencyKey, 'pending_approval');
    this.emit(run, { type: 'proposal.confirmed', proposal });
    run.summary = '提案已确认，等待审批人批准执行（批准前零写入）。';
    this.transition(run, 'awaiting_approval');
    return run;
  }

  /** 人工审批并执行：批准后按 idempotencyKey 只执行一次；已执行过的 key 直接返回首次结果。 */
  async approveProposal(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal;
    if (!proposal || !PAUSED.includes(run.status)) return run;
    const capability = getExpenseCapability(proposal.capabilityId);
    if (!capability) {
      this.failRun(run, {
        code: 'CAPABILITY_NOT_FOUND',
        message: `能力未注册：${proposal.capabilityId}`,
        retryable: false
      });
      return run;
    }
    if (run.status === 'awaiting_confirm') {
      proposal.state = 'pending_approval';
      this.updateApprovalCard(run, proposal.idempotencyKey, 'pending_approval');
    }
    this.transition(run, 'executing');
    const cached = this.store.get(proposal.idempotencyKey);
    if (cached) {
      this.finishReplay(run, {
        proposal,
        title: capability.title,
        summary: cached.summary,
        resultId: cached.resultId
      });
      return run;
    }
    try {
      const result = await withTimeout(executeWriteCapability(capability.id, proposal.params), this.timeoutMs);
      const executedAt = this.nowFn();
      this.store.set({
        key: proposal.idempotencyKey,
        capabilityId: capability.id,
        summary: result.summary,
        resultId: result.resultId,
        objectType: result.objectType,
        objectTitle: result.objectTitle,
        targetRoute: result.targetRoute,
        executedAt
      });
      proposal.state = 'approved';
      this.updateApprovalCard(run, proposal.idempotencyKey, 'approved');
      run.pendingProposal = undefined;
      const timeline = buildTimelineBlock({
        id: `blk-timeline-${proposal.idempotencyKey}`,
        proposal,
        capabilityTitle: capability.title,
        summary: result.summary,
        resultId: result.resultId,
        executedAt,
        applicant: this.applicant,
        approver: this.approver,
        replay: false
      });
      this.appendBlocks(run, [...result.blocks, timeline], result.sourceRefs);
      this.emit(run, { type: 'tool.completed', capabilityId: capability.id, message: result.summary });
      run.summary = `${capability.title}已执行一次并留痕：${result.summary}`;
      run.stepIndex += 1;
      this.transition(run, 'streaming');
      await this.advance(run);
      this.finishIfDone(run);
    } catch (error) {
      this.failWithError(run, error, 'WRITE_EXECUTION_FAILED');
    }
    return run;
  }

  private finishReplay(
    run: AgentRun,
    input: { proposal: ActionProposal; title: string; summary: string; resultId: string }
  ): void {
    const { proposal, title, summary, resultId } = input;
    const executedAt = this.nowFn();
    proposal.state = 'approved';
    this.updateApprovalCard(run, proposal.idempotencyKey, 'approved');
    run.pendingProposal = undefined;
    const notice = makeRuntimeNotice({
      id: `blk-replay-${proposal.idempotencyKey}`,
      text: `幂等重放：该提案（${proposal.idempotencyKey}）已执行过，返回首次执行结果，未重复写入。首次结果：${summary}`,
      level: 'info',
      fallbackRoute: proposal.approvalRoute
    });
    const timeline = buildTimelineBlock({
      id: `blk-timeline-replay-${proposal.idempotencyKey}`,
      proposal,
      capabilityTitle: title,
      summary,
      resultId,
      executedAt,
      applicant: this.applicant,
      approver: this.approver,
      replay: true
    });
    this.appendBlocks(run, [notice, timeline], []);
    run.summary = `幂等重放：返回首次执行结果，未重复执行。${summary}`;
    run.stepIndex += 1;
    this.transition(run, 'streaming');
    this.finishIfDone(run);
  }

  /** 人工拒绝：提案标记 rejected，不执行任何写操作。 */
  async rejectProposal(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal;
    if (!proposal) return run;
    proposal.state = 'rejected';
    this.updateApprovalCard(run, proposal.idempotencyKey, 'rejected');
    run.pendingProposal = undefined;
    run.summary = '人工已拒绝该写提案，未产生业务写入。';
    this.emit(run, { type: 'run.cancelled', message: run.summary });
    this.transition(run, 'cancelled');
    return run;
  }

  /** 取消任务：进行中/待确认的提案标记 cancelled，不产生业务写入。 */
  async cancel(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run || isTerminal(run.status)) return run as AgentRun;
    if (run.pendingProposal) {
      const proposal = run.pendingProposal;
      proposal.state = 'cancelled';
      this.updateApprovalCard(run, proposal.idempotencyKey, 'cancelled');
      run.pendingProposal = undefined;
    }
    run.summary = '任务已取消，未产生业务写入。';
    this.emit(run, { type: 'run.cancelled', message: run.summary });
    this.transition(run, 'cancelled');
    return run;
  }

  retry(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) return Promise.reject(new Error(`RUN_NOT_FOUND: ${runId}`));
    return this.start(run.prompt, { prompt: run.prompt, routePath: run.routePath });
  }

  private completeRun(run: AgentRun, summary: string): void {
    run.summary = summary;
    this.transition(run, 'completed');
    this.emit(run, { type: 'run.completed', message: summary });
  }

  private failRun(run: AgentRun, error: AgentRunError): void {
    run.error = error;
    run.summary = error.message;
    this.transition(run, 'failed');
    this.emit(run, { type: 'run.failed', code: error.code, message: error.message });
  }

  private failWithError(run: AgentRun, error: unknown, fallbackCode: string): void {
    const record = errorRecordOf(error, fallbackCode);
    this.appendBlocks(
      run,
      [
        makeRuntimeNotice({
          id: `blk-run-${run.id}-error-${run.events.length}`,
          text: `${record.message}（可前往传统页面完成办理）`,
          level: 'error',
          fallbackRoute: EXPENSE_ROUTES.dashboard
        })
      ],
      []
    );
    this.failRun(run, record);
  }
}

export function createExpenseAgentRuntime(options: AgentRuntimeOptions = {}): ExpenseAgentRuntime {
  return new ExpenseAgentRuntime(options);
}

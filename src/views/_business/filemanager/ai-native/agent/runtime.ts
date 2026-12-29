/**
 * 文件域 Agent Runtime（20261228-chenweihua）。
 * 依赖：planner / capabilities / semantic / blocks；被依赖：workspace。
 * 约束：状态机与事件流符合前端 4.0 §5；写操作在确认/审批通过前零业务写入，
 * 所有写调用携带同一 requestKey，网关确认与幂等闸门是唯一执行权威。
 */
import { FILEMANAGER_DEFAULT_CLASSIC_ROUTE, type FileObjectRef } from '../semantic/objects';
import type { FilemanagerBlock } from '../blocks/types';
import { getFileCapability } from '../capabilities/registry';
import {
  FileActionError,
  confirmFileHitl,
  createFileRequestKey,
  executeReadFileCapability,
  invokeFileWriteForConfirmation,
  invokeFileWriteWithConfirmCode,
  normalizeFileActionError
} from '../capabilities/executor';
import { buildHandoffResult, buildWriteProposal, projectWriteResult } from '../capabilities/projection';
import {
  buildApprovalBlockForRuntime,
  makeNoticeBlockForRuntime
} from './runtime-helpers';
import { filemanagerPlanner } from './planner';
import type {
  AgentEvent,
  AgentPlanStep,
  AgentRun,
  AgentRunError,
  AgentRuntimeOptions,
  PlannerInput
} from './types';

type StoredProposal = NonNullable<AgentRun['pendingProposal']> & {
  hitlId?: number | string;
  confirmCode?: string;
  dualReviewRequired?: boolean;
};

function isTerminal(status: AgentRun['status']): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
}

export class FilemanagerAgentRuntime {
  private readonly runs = new Map<string, AgentRun>();
  private readonly listeners = new Set<() => void>();
  private readonly planner: NonNullable<AgentRuntimeOptions['planner']>;
  private readonly nowFn: () => string;
  private readonly idFn: () => string;

  constructor(private readonly options: AgentRuntimeOptions = {}) {
    // 参数属性在字段初始化之后赋值，因此依赖 options 的默认项必须在构造函数内确定
    this.planner = options.planner ?? filemanagerPlanner;
    this.nowFn = options.nowFn ?? (() => new Date().toISOString());
    this.idFn = options.idFn ?? (() => `fm-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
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

  private transition(run: AgentRun, status: AgentRun['status']): void {
    run.status = status;
    run.updatedAt = this.nowFn();
    this.emitChange();
  }

  private appendBlocks(run: AgentRun, blocks: FilemanagerBlock[], sourceRefs: FileObjectRef[]): void {
    run.blocks.push(...blocks);
    const merged = new Map<string, FileObjectRef>();
    for (const ref of [...run.sourceRefs, ...sourceRefs]) merged.set(`${ref.type}:${ref.id}`, ref);
    run.sourceRefs = Array.from(merged.values());
    this.emit(run, { type: 'block.upsert', blocks, capabilityId: blocks[0]?.data.capabilityId as string | undefined });
    this.emitChange();
  }

  getRun(id: string): AgentRun | undefined {
    return this.runs.get(id);
  }

  getRuns(): AgentRun[] {
    return Array.from(this.runs.values());
  }

  start(prompt: string, context: PlannerInput = { prompt }): Promise<AgentRun> {
    const text = prompt.trim();
    const input: PlannerInput = { ...context, prompt: text };
    const run: AgentRun = {
      id: this.idFn(),
      prompt: text,
      status: 'idle',
      plannerId: this.planner.id,
      plan: [],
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
    const plan = this.planner.plan(input);
    run.plan = plan;
    this.emit(run, { type: 'plan.created', message: `生成 ${plan.length} 步计划` });
    if (!plan.length) {
      const notice = makeNoticeBlockForRuntime({
        id: `blk-fm-${run.id}-no-plan`,
        text: '未匹配到已登记的文件能力，请尝试「查询我的文件」「查看文件详情 id=1」或到传统视图办理。',
        level: 'warn',
        fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE
      });
      this.appendBlocks(run, [notice], []);
      this.failRun(run, {
        code: 'PLAN_NO_MATCH',
        message: '未匹配到已登记的语义能力；可前往传统视图完成全部文件操作。',
        retryable: false
      });
      return run;
    }
    this.transition(run, 'calling');
    // 顺序执行计划步骤；写操作确认会中断后续步骤，避免并发写入
    await plan.reduce(async (previous, step) => {
      await previous;
      if (isTerminal(run.status)) return;
      await this.runStep(run, step);
    }, Promise.resolve());
    if (!isTerminal(run.status) && run.status !== 'awaiting_confirm' && run.status !== 'awaiting_approval') {
      run.summary = run.pendingProposal
        ? '写操作已提交人工确认，批准前不会执行业务写入。'
        : '任务已完成；数值与来源引用均来自后端 Action。';
      this.completeRun(run, run.summary);
    }
    return run;
  }

  private async runStep(run: AgentRun, step: AgentPlanStep): Promise<void> {
    const capability = getFileCapability(step.capabilityId);
    if (!capability) {
      this.failRun(run, { code: 'CAPABILITY_NOT_FOUND', message: `能力未注册：${step.capabilityId}`, retryable: false });
      return;
    }
    this.emit(run, { type: 'tool.started', stepId: step.stepId, capabilityId: capability.id });
    if (capability.handoffOnly) {
      const result = buildHandoffResult(capability, step.args);
      this.appendBlocks(run, result.blocks, result.sourceRefs);
      if (result.actionProposal) {
        run.approvals.push(result.actionProposal);
        run.pendingProposal = result.actionProposal;
        this.emit(run, { type: 'approval.required', proposal: result.actionProposal });
      }
      this.transition(run, 'awaiting_approval');
      return;
    }
    if (capability.kind === 'READ') {
      try {
        const result = await executeReadFileCapability(capability, step.args);
        this.appendBlocks(run, result.blocks, result.sourceRefs);
        if (result.notice) run.summary = result.notice;
        this.emit(run, { type: 'tool.completed', stepId: step.stepId, capabilityId: capability.id });
        this.transition(run, 'streaming');
      } catch (error) {
        this.failRun(run, normalizeFileActionError(error, 'READ_ACTION_FAILED'));
      }
      return;
    }
    await this.submitWrite(run, step, capability.id);
  }

  private async submitWrite(run: AgentRun, step: AgentPlanStep, capabilityId: string): Promise<void> {
    const capability = getFileCapability(capabilityId);
    if (!capability) return;
    const requestKey = createFileRequestKey(capability.id);
    const proposal = buildWriteProposal({ capability, args: step.args, requestKey }) as StoredProposal;
    run.approvals.push(proposal);
    run.pendingProposal = proposal;
    this.emit(run, { type: 'approval.required', proposal });
    this.transition(run, 'awaiting_confirm');
    try {
      const res = await invokeFileWriteForConfirmation(capability, step.args, requestKey);
      if (res.status === 'PENDING_CONFIRMATION' && res.hitlId !== undefined && res.hitlId !== null) {
        proposal.hitlId = res.hitlId;
        proposal.confirmCode = res.confirmCode;
        proposal.dualReviewRequired = Boolean(res.dualReviewRequired);
        if (res.confirmCard) proposal.confirmCard = res.confirmCard as Record<string, unknown>;
        proposal.state = 'pending_approval';
        this.appendBlocks(run, [buildApprovalBlockForRuntime(proposal, res.confirmCard as Record<string, unknown> | undefined)], proposal.sourceRefs);
        this.transition(run, 'awaiting_approval');
        return;
      }
      if (res.status === 'SUCCESS') {
        proposal.state = 'approved';
        run.pendingProposal = undefined;
        this.finishWrite({ run, capability, args: step.args, rawResult: res.result });
        return;
      }
      const message = res.message || `动作 ${capability.id} 返回状态 ${res.status}`;
      this.failRun(run, new FileActionError(res.code || res.status || 'ACTION_FAILED', message, true));
    } catch (error) {
      this.failRun(run, normalizeFileActionError(error, 'ACTION_INVOKE_ERROR'));
    }
  }

  private finishWrite(context: {
    run: AgentRun;
    capability: NonNullable<ReturnType<typeof getFileCapability>>;
    args: Record<string, unknown>;
    rawResult: unknown;
  }): void {
    const { run, capability, args, rawResult } = context;
    const result = projectWriteResult(capability, args, rawResult);
    this.appendBlocks(run, result.blocks, result.sourceRefs);
    this.emit(run, { type: 'tool.completed', capabilityId: capability.id });
    this.transition(run, 'streaming');
    this.completeRun(run, `${capability.title}已通过网关执行。`);
  }

  async approveProposal(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal as StoredProposal | undefined;
    if (!proposal || !['awaiting_confirm', 'awaiting_approval'].includes(run.status)) return run;
    const capability = getFileCapability(proposal.capabilityId);
    if (!capability) {
      this.failRun(run, { code: 'CAPABILITY_NOT_FOUND', message: `能力未注册：${proposal.capabilityId}`, retryable: false });
      return run;
    }
    if (proposal.handoff) {
      this.transition(run, 'cancelled');
      run.summary = 'L4 写操作已引导至传统视图人工办理，工作台未执行写入。';
      return run;
    }
    if (proposal.hitlId === undefined || proposal.hitlId === null) {
      this.transition(run, 'awaiting_confirm');
      return run;
    }
    this.transition(run, 'executing');
    try {
      const confirmed = await confirmFileHitl(proposal.hitlId, 'APPROVE', Boolean(proposal.dualReviewRequired));
      if (confirmed.state !== 'APPROVED') {
        proposal.state = 'pending_approval';
        this.transition(run, 'awaiting_approval');
        run.summary = '已登记一级确认，等待其他审批人完成二级复核，未执行业务写入。';
        return run;
      }
      proposal.state = 'approved';
      const res = await invokeFileWriteWithConfirmCode(capability, proposal.params, {
        requestKey: proposal.idempotencyKey,
        confirmCode: proposal.confirmCode || ''
      });
      if (res.status !== 'SUCCESS') {
        const message = res.message || `动作返回状态 ${res.status}`;
        this.failRun(run, new FileActionError(res.code || res.status || 'ACTION_FAILED', message, true));
        return run;
      }
      run.pendingProposal = undefined;
      this.finishWrite({ run, capability, args: proposal.params, rawResult: res.result });
    } catch (error) {
      this.failRun(run, normalizeFileActionError(error, 'ACTION_CONFIRM_ERROR'));
    }
    return run;
  }

  async rejectProposal(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    const proposal = run.pendingProposal as StoredProposal | undefined;
    if (proposal?.hitlId !== undefined && proposal.hitlId !== null) {
      try {
        await confirmFileHitl(proposal.hitlId, 'REJECT', Boolean(proposal.dualReviewRequired));
      } catch {
        // 拒绝失败不执行写，按取消收尾，不掩盖业务状态
      }
    }
    if (proposal) {
      proposal.state = 'rejected';
      run.pendingProposal = undefined;
    }
    this.transition(run, 'cancelled');
    run.summary = '人工已拒绝该写提案，未产生业务写入。';
    this.emit(run, { type: 'run.cancelled', message: run.summary });
    return run;
  }

  async cancel(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run || isTerminal(run.status)) return run as AgentRun;
    if (run.pendingProposal) {
      const proposal = run.pendingProposal as StoredProposal;
      proposal.state = 'cancelled';
      if (proposal.hitlId !== undefined && proposal.hitlId !== null) {
        await confirmFileHitl(proposal.hitlId, 'REJECT', Boolean(proposal.dualReviewRequired)).catch(() => undefined);
      }
      run.pendingProposal = undefined;
    }
    this.transition(run, 'cancelled');
    run.summary = '任务已取消，未产生业务写入。';
    this.emit(run, { type: 'run.cancelled', message: run.summary });
    return run;
  }

  retry(runId: string): Promise<AgentRun> {
    const run = this.runs.get(runId);
    if (!run) return Promise.reject(new Error(`RUN_NOT_FOUND: ${runId}`));
    return this.start(run.prompt, { prompt: run.prompt, routePath: run.events[0]?.message });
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
}

export function createFilemanagerAgentRuntime(options: AgentRuntimeOptions = {}): FilemanagerAgentRuntime {
  return new FilemanagerAgentRuntime(options);
}

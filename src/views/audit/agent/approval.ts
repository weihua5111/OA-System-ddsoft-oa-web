/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 —— 写操作审批队列与幂等执行器（纯 TS）。
 *
 * 职责：
 * - 管理 ApprovalRecord 状态流转：pending → confirmed → awaiting_approval → approved → executed；
 *   拒绝/取消进入 rejected/cancelled，且【绝不】调用写能力；
 * - 以 idempotencyKey 维护已执行集合与执行结果，同一提案/同一幂等键只执行一次，重放返回原结果；
 * - 不 import Vue / DOM，可被 Node 契约测试直接验证。
 */
import type { ActionProposal, CapabilityResult } from '../capabilities/types';
import type { ApprovalRecord } from './types';

export type ApprovalExecuteFn = (
  proposal: ActionProposal,
  signal?: AbortSignal
) => Promise<CapabilityResult>;

export interface ApprovalExecutorOptions {
  now?: () => string;
  /** 可选：构造时绑定写执行函数；approve 时也可按次传入覆盖 */
  executeWrite?: ApprovalExecuteFn;
}

export interface ApprovalOutcome {
  ok: boolean;
  duplicated: boolean;
  record: ApprovalRecord;
  result?: CapabilityResult;
  error?: string;
  code?: string;
}

interface ExecutedEntry {
  proposalId: string;
  result: CapabilityResult;
  executedAt: string;
}

const TERMINAL_STATES = new Set(['approved', 'rejected', 'cancelled', 'executed', 'failed']);
const DECIDABLE_STATES = new Set(['pending', 'confirmed', 'awaiting_approval']);

export class ApprovalExecutor {
  private readonly records = new Map<string, ApprovalRecord>();
  /** idempotencyKey → 首次执行结果（幂等重放） */
  private readonly executed = new Map<string, ExecutedEntry>();
  private readonly nowFn: () => string;
  private readonly defaultExecuteWrite?: ApprovalExecuteFn;

  constructor(options: ApprovalExecutorOptions = {}) {
    this.nowFn = options.now ?? (() => new Date().toISOString());
    this.defaultExecuteWrite = options.executeWrite;
  }

  private now(): string {
    return this.nowFn();
  }

  /** 登记一条待审批提案（runtime 构造 approvalCard 时调用） */
  register(proposal: ActionProposal, applicant?: string): ApprovalRecord {
    const existing = this.records.get(proposal.id);
    if (existing) return existing;
    const record: ApprovalRecord = {
      proposal,
      state: 'pending',
      applicant: applicant ?? proposal.sourceRefs?.[0]?.id
    };
    this.records.set(proposal.id, record);
    return record;
  }

  get(proposalId: string): ApprovalRecord | undefined {
    return this.records.get(proposalId);
  }

  list(): ApprovalRecord[] {
    return [...this.records.values()];
  }

  hasExecuted(idempotencyKey: string): boolean {
    return this.executed.has(idempotencyKey);
  }

  getExecution(idempotencyKey: string): ExecutedEntry | undefined {
    return this.executed.get(idempotencyKey);
  }

  executedKeys(): string[] {
    return [...this.executed.keys()];
  }

  /** 确认参数：pending → awaiting_approval（卡片展示态同步为 confirmed） */
  confirm(proposalId: string): ApprovalRecord {
    const record = this.requireRecord(proposalId);
    if (record.state === 'pending' || record.state === 'confirmed') {
      record.state = 'awaiting_approval';
      record.confirmedAt = this.now();
    }
    return record;
  }

  /**
   * 审批通过并执行（仅一次）。
   * - 幂等键已执行：直接返回首次结果（duplicated=true），不再调用 executeWrite；
   * - 拒绝/取消态：返回 INVALID_STATE，绝不执行；
   * - 能力失败：记录 state='failed' 与 error，允许 runtime 重试（重试走新提案或重放由 runtime 决定）。
   */
  async approve(
    proposalId: string,
    options: { approver?: string; executeWrite?: ApprovalExecuteFn; signal?: AbortSignal } = {}
  ): Promise<ApprovalOutcome> {
    const { approver, executeWrite, signal } = options;
    const record = this.requireRecord(proposalId);
    const proposal = record.proposal;

    const cached = this.executed.get(proposal.idempotencyKey);
    if (cached) {
      record.state = 'executed';
      record.executedAt = cached.executedAt;
      return { ok: true, duplicated: true, record, result: cached.result };
    }

    if (record.state === 'rejected' || record.state === 'cancelled') {
      return {
        ok: false,
        duplicated: false,
        record,
        code: 'PROPOSAL_REJECTED',
        error: '提案已拒绝或取消，不能执行写操作'
      };
    }
    if (record.state === 'executed' || record.state === 'approved') {
      // 状态已推进但幂等表缺失（理论不应发生）：保守拒绝重复执行
      return {
        ok: false,
        duplicated: false,
        record,
        code: 'ALREADY_PROCESSED',
        error: '提案已处理，禁止重复执行'
      };
    }
    if (!DECIDABLE_STATES.has(record.state)) {
      return {
        ok: false,
        duplicated: false,
        record,
        code: 'INVALID_STATE',
        error: `当前审批状态 ${record.state} 不允许审批执行`
      };
    }

    const writer = executeWrite ?? this.defaultExecuteWrite;
    if (typeof writer !== 'function') {
      return {
        ok: false,
        duplicated: false,
        record,
        code: 'NO_EXECUTOR',
        error: '未提供写能力执行函数'
      };
    }

    record.state = 'approved';
    record.approver = approver ?? record.approver ?? '当前审批人';
    record.approvedAt = this.now();

    try {
      const result = await writer(proposal, signal);
      // 成功后才写入幂等集合：失败不占位，允许可重试失败后重新审批执行
      this.executed.set(proposal.idempotencyKey, {
        proposalId: proposal.id,
        result,
        executedAt: this.now()
      });
      record.state = 'executed';
      record.executedAt = this.now();
      record.error = undefined;
      return { ok: true, duplicated: false, record, result };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      record.state = 'failed';
      record.error = message;
      return { ok: false, duplicated: false, record, code: 'WRITE_FAILED', error: message };
    }
  }

  /** 拒绝：仅 pending/confirmed/awaiting_approval 可拒绝；绝不调用写能力 */
  reject(proposalId: string, reason?: string): ApprovalRecord {
    const record = this.requireRecord(proposalId);
    if (TERMINAL_STATES.has(record.state) && record.state !== 'failed') {
      return record;
    }
    record.state = 'rejected';
    record.rejectedAt = this.now();
    if (reason) record.error = reason;
    return record;
  }

  /** 取消（用户在确认/审批阶段取消）：绝不调用写能力 */
  cancel(proposalId: string, reason?: string): ApprovalRecord {
    const record = this.requireRecord(proposalId);
    if (TERMINAL_STATES.has(record.state) && record.state !== 'failed') {
      return record;
    }
    record.state = 'cancelled';
    record.rejectedAt = this.now();
    if (reason) record.error = reason;
    return record;
  }

  /** 测试/重置用：清空全部记录与幂等集合 */
  reset(): void {
    this.records.clear();
    this.executed.clear();
  }

  private requireRecord(proposalId: string): ApprovalRecord {
    const record = this.records.get(proposalId);
    if (!record) {
      throw new Error(`ApprovalRecord 不存在：${proposalId}`);
    }
    return record;
  }
}

export function createApprovalExecutor(options?: ApprovalExecutorOptions): ApprovalExecutor {
  return new ApprovalExecutor(options);
}

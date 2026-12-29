/**
 * 可脚本化假 `/workai/assistant/runs` 传输层：用于 WorkflowModelRuntime / 工作台单测。
 * 支持事件按 seq 追加、SSE 断线/关闭/重连（Last-Event-ID 续传）、操作钩子与调用记录。
 */
import type {
  CancelRunBody,
  ConfirmRunBody,
  CreateRunBody,
  RunRequestOptions,
  SseCallbackFrame,
  StreamRunOptions,
  WireRunView,
  WorkflowRunsTransport
} from '../../agent/runs-types';
import { WorkflowRunsError } from '../../agent/runs-types';

export interface RecordedEvent {
  seq: number;
  event: Record<string, unknown>;
}

export interface StreamRecord {
  runCode: string;
  lastEventId?: string;
}

export interface FakeRunHooks {
  onCreate?: (
    body: CreateRunBody,
    fake: FakeRunsTransport
  ) => Promise<WireRunView | undefined> | WireRunView | undefined;
  onGet?: (runCode: string, fake: FakeRunsTransport) => Promise<WireRunView | undefined> | WireRunView | undefined;
  onConfirm?: (
    runCode: string,
    body: ConfirmRunBody,
    fake: FakeRunsTransport
  ) => Promise<WireRunView | undefined> | WireRunView | undefined;
  onCancel?: (
    runCode: string,
    body: CancelRunBody,
    fake: FakeRunsTransport
  ) => Promise<WireRunView | undefined> | WireRunView | undefined;
  onRetry?: (runCode: string, fake: FakeRunsTransport) => Promise<WireRunView | undefined> | WireRunView | undefined;
  onApprove?: (
    approvalId: string,
    fake: FakeRunsTransport
  ) => Promise<Record<string, unknown> | undefined> | Record<string, unknown> | undefined;
  onReject?: (
    approvalId: string,
    reason: string,
    fake: FakeRunsTransport
  ) => Promise<Record<string, unknown> | undefined> | Record<string, unknown> | undefined;
  onStreamOpen?: (callIndex: number, runCode: string, fake: FakeRunsTransport) => void;
}

interface StreamWaiter {
  runCode: string;
  deliver: () => void;
  done: () => void;
}

export class FakeRunsTransport implements WorkflowRunsTransport {
  hooks: FakeRunHooks = {};
  createCalls: CreateRunBody[] = [];
  getCalls: string[] = [];
  confirmCalls: Array<{ runCode: string; body: ConfirmRunBody }> = [];
  cancelCalls: Array<{ runCode: string; body: CancelRunBody }> = [];
  retryCalls: string[] = [];
  approveCalls: string[] = [];
  rejectCalls: Array<{ approvalId: string; reason: string }> = [];
  streamCalls: StreamRecord[] = [];
  views = new Map<string, WireRunView>();
  totalCalls = 0;
  private events = new Map<string, RecordedEvent[]>();
  private seqs = new Map<string, number>();
  private closed = new Set<string>();
  private streamErrors = new Map<string, Error[]>();
  private waiters = new Set<StreamWaiter>();
  private runSeq = 0;

  reset(): void {
    this.hooks = {};
    this.createCalls = [];
    this.getCalls = [];
    this.confirmCalls = [];
    this.cancelCalls = [];
    this.retryCalls = [];
    this.approveCalls = [];
    this.rejectCalls = [];
    this.streamCalls = [];
    this.views.clear();
    this.totalCalls = 0;
    this.events.clear();
    this.seqs.clear();
    this.closed.clear();
    this.streamErrors.clear();
    this.waiters.clear();
    this.runSeq = 0;
  }

  setView(runCode: string, patch: Partial<WireRunView>): void {
    const current = this.views.get(runCode) ?? { runId: runCode, status: 'planning' };
    this.views.set(runCode, { ...current, ...patch });
  }

  emit(runCode: string, event: Record<string, unknown>, options: { closeStream?: boolean } = {}): number {
    const list = this.events.get(runCode) ?? [];
    const seq = (this.seqs.get(runCode) ?? 0) + 1;
    this.seqs.set(runCode, seq);
    list.push({ seq, event });
    this.events.set(runCode, list);
    this.closed.delete(runCode);
    if (options.closeStream) this.closed.add(runCode);
    this.wake(runCode);
    return seq;
  }

  closeStream(runCode: string): void {
    this.closed.add(runCode);
    this.wake(runCode);
  }

  failNextStream(runCode: string, error: Error): void {
    const list = this.streamErrors.get(runCode) ?? [];
    list.push(error);
    this.streamErrors.set(runCode, list);
  }

  private wake(runCode: string): void {
    for (const waiter of Array.from(this.waiters)) {
      if (waiter.runCode === runCode) waiter.deliver();
    }
  }

  async createRun(body: CreateRunBody, _options?: RunRequestOptions): Promise<WireRunView> {
    this.totalCalls += 1;
    this.createCalls.push(body);
    if (this.hooks.onCreate) {
      const result = await this.hooks.onCreate(body, this);
      if (result) {
        if (result.runId) this.setView(result.runId, result);
        return result;
      }
    }
    this.runSeq += 1;
    const runCode = `RUN-FAKE-${this.runSeq}`;
    this.setView(runCode, { runId: runCode, status: 'planning', prompt: body.prompt });

    return { runId: runCode, status: 'planning', eventsUrl: `/workai/assistant/runs/${runCode}/events` };
  }

  async getRun(runCode: string, _options?: RunRequestOptions): Promise<WireRunView> {
    this.totalCalls += 1;
    this.getCalls.push(runCode);
    if (this.hooks.onGet) {
      const result = await this.hooks.onGet(runCode, this);
      if (result) return result;
    }

    return this.views.get(runCode) ?? { runId: runCode, status: 'planning' };
  }

  async confirmRun(runCode: string, body: ConfirmRunBody, _options?: RunRequestOptions): Promise<WireRunView> {
    this.totalCalls += 1;
    this.confirmCalls.push({ runCode, body });
    if (this.hooks.onConfirm) {
      const result = await this.hooks.onConfirm(runCode, body, this);
      if (result) return result;
    }

    return this.views.get(runCode) ?? { runId: runCode, status: 'awaiting_confirm' };
  }

  async cancelRun(runCode: string, body: CancelRunBody, _options?: RunRequestOptions): Promise<WireRunView> {
    this.totalCalls += 1;
    this.cancelCalls.push({ runCode, body });
    if (this.hooks.onCancel) {
      const result = await this.hooks.onCancel(runCode, body, this);
      if (result) return result;
    }

    return this.views.get(runCode) ?? { runId: runCode, status: 'cancelled' };
  }

  async retryRun(runCode: string, _options?: RunRequestOptions): Promise<WireRunView> {
    this.totalCalls += 1;
    this.retryCalls.push(runCode);
    if (this.hooks.onRetry) {
      const result = await this.hooks.onRetry(runCode, this);
      if (result) return result;
    }

    return this.views.get(runCode) ?? { runId: runCode, status: 'planning' };
  }

  async approveApproval(approvalId: string, _options?: RunRequestOptions): Promise<Record<string, unknown>> {
    this.totalCalls += 1;
    this.approveCalls.push(approvalId);
    if (this.hooks.onApprove) {
      const result = await this.hooks.onApprove(approvalId, this);
      if (result) return result;
    }

    return { status: 'APPROVED', approvalId, requiredApprovals: 1, reviewRound: 1 };
  }

  async rejectApproval(
    approvalId: string,
    reason: string,
    _options?: RunRequestOptions
  ): Promise<Record<string, unknown>> {
    this.totalCalls += 1;
    this.rejectCalls.push({ approvalId, reason });
    if (this.hooks.onReject) {
      const result = await this.hooks.onReject(approvalId, reason, this);
      if (result) return result;
    }

    return { status: 'REJECTED', approvalId, rejectReason: reason };
  }

  streamRun(runCode: string, options: StreamRunOptions): Promise<void> {
    this.totalCalls += 1;
    const callIndex = this.streamCalls.length + 1;
    this.streamCalls.push({ runCode, lastEventId: options.lastEventId });
    const queuedErrors = this.streamErrors.get(runCode);
    if (queuedErrors && queuedErrors.length) {
      const error = queuedErrors.shift() as Error;
      return Promise.reject(error);
    }
    this.hooks.onStreamOpen?.(callIndex, runCode, this);
    return new Promise<void>((resolve, reject) => {
      if (options.signal?.aborted) {
        resolve();
        return;
      }
      let cursor = Number(options.lastEventId || 0) || 0;
      let settled = false;
      let onAbort: () => void = () => undefined;
      let waiter: StreamWaiter;
      const cleanup = (): void => {
        settled = true;
        options.signal?.removeEventListener('abort', onAbort);
        this.waiters.delete(waiter);
      };
      onAbort = (): void => {
        cleanup();
        resolve();
      };
      waiter = {
        runCode,
        deliver: () => {
          if (settled) return;
          try {
            const list = this.events.get(runCode) ?? [];
            for (const item of list) {
              if (item.seq > cursor) {
                cursor = item.seq;
                const frame: SseCallbackFrame = {
                  id: String(item.seq),
                  event: 'message',
                  data: JSON.stringify(item.event)
                };
                options.onEvent(frame, item.event);
              }
            }
            if (this.closed.has(runCode) && !(this.events.get(runCode) ?? []).some(item => item.seq > cursor)) {
              cleanup();
              resolve();
            }
          } catch (error) {
            cleanup();
            reject(error instanceof Error ? error : new Error(String(error)));
          }
        },
        done: () => {
          cleanup();
          resolve();
        }
      };
      this.waiters.add(waiter);
      options.signal?.addEventListener('abort', onAbort, { once: true });
      waiter.deliver();
    });
  }
}

export const fakeTransport = new FakeRunsTransport();

/** 生成一个合法 approvalCard 块（与后端 AiRunBlockComposer 输出结构一致）。 */
export function approvalCardBlock(
  proposal: Record<string, unknown>,
  state = 'pending_confirmation'
): Record<string, unknown> {
  const id = String(proposal.id ?? 'prop-s1');
  return {
    id: `blk-${id}`,
    type: 'approvalCard',
    version: '1',
    title: `待确认操作：${String(proposal.actionLabel ?? proposal.capabilityId ?? '写操作')}`,
    dataReady: true,
    sourceRefs: Array.isArray(proposal.sourceRefs) ? proposal.sourceRefs : [],
    fallbackRoute: '/workflow/workflow/task',
    data: {
      capabilityId: proposal.capabilityId,
      actionLabel: proposal.actionLabel,
      paramsPreview: proposal.paramsPreview ?? {},
      riskLevel: proposal.riskLevel ?? 'MID',
      approvalRoute: proposal.approvalRoute ?? '/workflow/workflow/task',
      idempotencyKey: proposal.idempotencyKey,
      state,
      reason: proposal.reason ?? '',
      ...(proposal.approvalId ? { hitlId: proposal.approvalId } : {})
    }
  };
}

/** 生成一个合法数据表块。 */
export function dataTableBlock(): Record<string, unknown> {
  return {
    id: 'blk-wf-list-table',
    type: 'dataTable',
    version: '1',
    title: '待办列表',
    dataReady: true,
    sourceRefs: [{ type: 'workflowTask', id: 'T-1', route: '/workflow/workflow/task' }],
    fallbackRoute: '/workflow/workflow/task',
    actions: [{ id: 'blk-wf-list-classic', label: '打开经典页面', kind: 'ROUTE', route: '/workflow/workflow/task' }],
    data: {
      columns: [{ key: 'taskName', label: '任务名称' }],
      rows: [{ taskName: '请假审批' }],
      pagination: { page: 1, pageSize: 10, total: 1 }
    }
  };
}

export function createTransportError(status: number, code: string, message: string): WorkflowRunsError {
  return new WorkflowRunsError(status, code, message);
}

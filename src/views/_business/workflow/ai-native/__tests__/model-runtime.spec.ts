import { beforeEach, describe, expect, it } from 'vitest';
import { type WorkflowModelRuntime, createWorkflowModelRuntime } from '../agent/model-runtime';
import type { AgentEvent, AgentRun } from '../agent/types';
import type { CapabilityResult } from '../capabilities/types';
import {
  FakeRunsTransport,
  approvalCardBlock,
  createTransportError,
  dataTableBlock
} from './helpers/fake-runs-transport';

const PROPOSAL = {
  id: 'prop-s1',
  stepId: 's1',
  capabilityId: 'workflow.instance.start',
  actionLabel: '发起流程',
  params: { title: '工作台发起测试' },
  paramsPreview: { title: '工作台发起测试' },
  riskLevel: 'MID',
  approvalRoute: '/workflow/workflow/task',
  idempotencyKey: 'rk-1',
  state: 'pending_confirmation',
  sourceRefs: []
};

function makeRuntime(
  fake: FakeRunsTransport,
  patch: { mode?: 'auto' | 'model' | 'hybrid'; maxStreamRetries?: number } = {}
) {
  return createWorkflowModelRuntime({
    transport: fake,
    mode: patch.mode,
    maxStreamRetries: patch.maxStreamRetries,
    streamRetryDelayMs: 1,
    startTimeoutMs: 800,
    settleTimeoutMs: 800
  });
}

function emitReadSuccess(fake: FakeRunsTransport, runCode: string): void {
  const table = dataTableBlock();
  fake.setView(runCode, {
    runId: runCode,
    status: 'completed',
    prompt: '查看我的待办',
    summary: '共 1 条待办',
    meta: { mode: 'auto', planner: 'workflow-deterministic-rule-v1', promptVersion: 'workflow-copilot-plan-v1' }
  });
  fake.emit(runCode, { type: 'run.started', prompt: '查看我的待办' });
  fake.emit(runCode, {
    type: 'plan.created',
    plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: '查询待办' }]
  });
  fake.emit(runCode, { type: 'tool.started', stepId: 's1', capabilityId: 'workflow.todo.list' });
  fake.emit(runCode, {
    type: 'tool.completed',
    stepId: 's1',
    capabilityId: 'workflow.todo.list',
    result: {
      blocks: [table],
      sourceRefs: [{ type: 'workflowTask', id: 'T-1', title: '请假审批', route: '/workflow/workflow/task' }],
      dataReady: true,
      data: { count: 1 },
      actionProposal: null,
      traceId: 'TRACE-1',
      demo: false
    }
  });
  fake.emit(runCode, { type: 'block.upsert', block: table });
  fake.emit(runCode, { type: 'run.completed', summary: '共 1 条待办', outcome: 'SUCCESS' });
}

function emitConfirmProposal(fake: FakeRunsTransport, runCode: string): void {
  const proposal = { ...PROPOSAL };
  const card = approvalCardBlock(proposal, 'pending_confirmation');
  fake.setView(runCode, {
    runId: runCode,
    status: 'awaiting_confirm',
    prompt: '发起流程',
    pendingProposal: proposal,
    meta: { mode: 'auto', planner: 'workflow-deterministic-rule-v1' }
  });
  fake.emit(runCode, { type: 'run.started', prompt: '发起流程' });
  fake.emit(runCode, {
    type: 'plan.created',
    plan: [{ stepId: 's1', capabilityId: 'workflow.instance.start', args: {}, reason: '写操作' }]
  });
  fake.emit(runCode, { type: 'tool.started', stepId: 's1', capabilityId: 'workflow.instance.start' });
  fake.emit(runCode, {
    type: 'tool.completed',
    stepId: 's1',
    capabilityId: 'workflow.instance.start',
    result: { blocks: [card], sourceRefs: [], dataReady: false, actionProposal: proposal, demo: false }
  });
  fake.emit(runCode, { type: 'approval.required', proposal });
  fake.emit(runCode, { type: 'block.upsert', block: card });
}

function emitApprovalWaiting(fake: FakeRunsTransport, runCode: string, proposalPatch: Record<string, unknown> = {}) {
  const baseProposal = { ...PROPOSAL, ...proposalPatch };
  const waitingProposal = { ...baseProposal, state: 'pending_approval' };
  const card = approvalCardBlock(baseProposal, 'pending_confirmation');
  fake.setView(runCode, {
    runId: runCode,
    status: 'awaiting_approval',
    prompt: '发起流程',
    pendingProposal: waitingProposal,
    meta: { mode: 'auto', planner: 'workflow-deterministic-rule-v1' }
  });
  fake.emit(runCode, { type: 'run.started', prompt: '发起流程' });
  fake.emit(runCode, {
    type: 'plan.created',
    plan: [{ stepId: 's1', capabilityId: 'workflow.instance.start', args: {}, reason: '写操作' }]
  });
  fake.emit(runCode, { type: 'tool.started', stepId: 's1', capabilityId: 'workflow.instance.start' });
  fake.emit(runCode, {
    type: 'tool.completed',
    stepId: 's1',
    capabilityId: 'workflow.instance.start',
    result: { blocks: [card], sourceRefs: [], dataReady: false, actionProposal: baseProposal, demo: false }
  });
  fake.emit(runCode, { type: 'block.upsert', block: card });
  fake.emit(runCode, { type: 'approval.required', proposal: waitingProposal });
}

function emitApprovalRequired(fake: FakeRunsTransport, runCode: string, proposalPatch: Record<string, unknown>): void {
  const proposal = { ...PROPOSAL, ...proposalPatch, state: 'pending_approval' };
  fake.setView(runCode, { status: 'awaiting_approval', pendingProposal: proposal });
  fake.emit(runCode, { type: 'approval.required', proposal });
}

function findCard(run: AgentRun) {
  return run.blocks.find(block => block.type === 'approvalCard');
}

let fake: FakeRunsTransport;

beforeEach(() => {
  fake = new FakeRunsTransport();
});

describe('WorkflowModelRuntime：读链路与元数据映射', () => {
  it('提交 /runs 请求、绑定 runCode、映射计划/块/来源引用/步骤与元数据', async () => {
    fake.hooks.onCreate = () => {
      emitReadSuccess(fake, 'RUN-1');
      return { runId: 'RUN-1', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    const pending = runtime.start('查看我的待办', {
      routePath: '/workflow/workflow/workspace',
      actor: { id: 'u1', name: '张三' }
    });
    const localRun = runtime.getRuns().at(-1)!;
    const localId = localRun.id;
    expect(localId).toMatch(/^run-local-/);
    const run = await pending;

    expect(fake.createCalls[0]).toMatchObject({
      prompt: '查看我的待办',
      mode: 'auto',
      agent: 'workflow-copilot',
      client: 'workflow-web-4.0',
      context: { routePath: '/workflow/workflow/workspace', actor: { id: 'u1', name: '张三' } }
    });
    expect(fake.createCalls[0].clientRequestId).toBe(`wf-web-${localId}`);
    expect(run.id).toBe('RUN-1');
    expect(runtime.getRun(localId)).toBe(run);
    expect(run.runCode).toBe('RUN-1');
    expect(run.status).toBe('completed');
    expect(run.plan).toHaveLength(1);
    expect(run.blocks.filter(block => block.type === 'dataTable')).toHaveLength(1);
    expect(run.sourceRefs).toEqual([
      { type: 'workflowTask', id: 'T-1', title: '请假审批', route: '/workflow/workflow/task' }
    ]);
    expect(run.stepStates?.s1.status).toBe('done');
    expect(run.stepResults?.s1).toEqual({ count: 1 });
    expect(run.meta).toMatchObject({
      mode: 'auto',
      planner: 'workflow-deterministic-rule-v1',
      stepCount: 1
    });
    expect(run.summary).toBe('共 1 条待办');
    expect(runtime.plannerId).toBe('workflow-deterministic-rule-v1');
    const types = run.events.map(event => event.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'run.started',
        'plan.created',
        'tool.started',
        'tool.completed',
        'block.upsert',
        'run.completed'
      ])
    );
    expect(fake.streamCalls[0]).toMatchObject({ runCode: 'RUN-1' });
  });

  it('非法块按规范降级为提示块并记录降级计数', async () => {
    fake.hooks.onCreate = () => {
      fake.setView('RUN-BAD', { status: 'completed' });
      fake.emit('RUN-BAD', { type: 'run.started', prompt: 'x' });
      fake.emit('RUN-BAD', {
        type: 'plan.created',
        plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list' }]
      });
      fake.emit('RUN-BAD', {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.todo.list',
        result: {
          blocks: [{ id: 'blk-bad', type: 'mystery', dataReady: true, data: {} }],
          dataReady: true,
          demo: false
        }
      });
      fake.emit('RUN-BAD', { type: 'run.completed', summary: '含降级块' });
      return { runId: 'RUN-BAD', status: 'planning' };
    };
    const run = await makeRuntime(fake).start('x');
    expect(run.blocks).toHaveLength(1);
    expect(run.blocks[0]).toMatchObject({ id: 'blk-wf-invalid-blk-bad', type: 'notice', dataReady: false });
    expect(run.blocks[0].notice).toContain('不符合受控块协议');
    const completed = run.events.find(event => event.type === 'tool.completed') as Extract<
      AgentEvent,
      { type: 'tool.completed' }
    >;
    expect((completed.result as CapabilityResult & { fallbackBlockCount?: number }).fallbackBlockCount).toBe(1);
  });

  it('model 模式与 hybrid 降级如实映射 provider/model/requestedMode/llmError', async () => {
    fake.hooks.onCreate = () => {
      fake.setView('RUN-M', {
        status: 'completed',
        meta: {
          mode: 'model',
          planner: 'llm-plan-v1',
          provider: 'deepseek',
          model: 'deepseek-chat',
          promptVersion: 'workflow-copilot-plan-v1',
          repairedPlan: false,
          stepCount: 1
        }
      });
      fake.emit('RUN-M', {
        type: 'plan.created',
        plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: '模型规划' }]
      });
      fake.emit('RUN-M', {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.todo.list',
        result: { blocks: [dataTableBlock()], dataReady: true, demo: false }
      });
      fake.emit('RUN-M', { type: 'run.completed', summary: '模型规划完成' });
      return { runId: 'RUN-M', status: 'planning' };
    };
    const modelRuntime = makeRuntime(fake, { mode: 'model' });
    const run = await modelRuntime.start('查看我的待办');
    expect(fake.createCalls[0].mode).toBe('model');
    expect(run.meta).toMatchObject({
      mode: 'model',
      planner: 'llm-plan-v1',
      provider: 'deepseek',
      model: 'deepseek-chat',
      repairedPlan: false
    });
    expect(modelRuntime.plannerId).toBe('llm-plan-v1');

    fake.reset();
    fake.hooks.onCreate = () => {
      fake.setView('RUN-H', {
        status: 'completed',
        meta: {
          mode: 'hybrid',
          requestedMode: 'hybrid',
          planner: 'workflow-deterministic-rule-v1',
          llmDegraded: true,
          llmError: { code: 'AI_MODEL_TIMEOUT', message: '模型超时，已降级' }
        }
      });
      fake.emit('RUN-H', {
        type: 'plan.degraded',
        code: 'AI_MODEL_TIMEOUT',
        message: '模型超时，已降级',
        requestedMode: 'hybrid'
      });
      fake.emit('RUN-H', {
        type: 'plan.created',
        plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: '降级规划' }]
      });
      fake.emit('RUN-H', { type: 'run.completed', summary: '降级完成' });
      return { runId: 'RUN-H', status: 'planning' };
    };
    const hybridRuntime = makeRuntime(fake, { mode: 'hybrid' });
    const hybridRun = await hybridRuntime.start('查看我的待办');
    expect(fake.createCalls[0].mode).toBe('hybrid');
    expect(hybridRun.meta).toMatchObject({
      mode: 'hybrid',
      requestedMode: 'hybrid',
      planner: 'workflow-deterministic-rule-v1',
      llmDegraded: true
    });
    expect(hybridRun.meta?.llmError).toEqual({ code: 'AI_MODEL_TIMEOUT', message: '模型超时，已降级' });
    expect(hybridRun.events.some(event => event.type === 'plan.degraded')).toBe(true);
  });

  it('链式计划：stepStates / stepResults / chain.resolved 引用与多步来源引用', async () => {
    fake.hooks.onCreate = () => {
      fake.setView('RUN-C', {
        status: 'completed',
        summary: '两步完成',
        meta: { mode: 'auto', planner: 'workflow-deterministic-rule-v1', stepCount: 2 }
      });
      fake.emit('RUN-C', { type: 'run.started', prompt: '查看待办并看详情' });
      fake.emit('RUN-C', {
        type: 'plan.created',
        plan: [
          { stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: '查待办' },
          { stepId: 's2', capabilityId: 'workflow.inst.detail', args: {}, reason: '查详情', dependsOn: ['s1'] }
        ]
      });
      fake.emit('RUN-C', { type: 'tool.started', stepId: 's1', capabilityId: 'workflow.todo.list' });
      fake.emit('RUN-C', {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.todo.list',
        result: {
          blocks: [dataTableBlock()],
          sourceRefs: [{ type: 'workflowTask', id: 'T-1' }],
          dataReady: true,
          data: { todos: [{ taskId: 'T-1' }] },
          actionProposal: null,
          demo: false
        }
      });
      fake.emit('RUN-C', {
        type: 'chain.resolved',
        stepId: 's2',
        resolved: [{ stepId: 's1', path: 'todos[0].taskId' }]
      });
      fake.emit('RUN-C', { type: 'tool.started', stepId: 's2', capabilityId: 'workflow.inst.detail' });
      fake.emit('RUN-C', {
        type: 'tool.completed',
        stepId: 's2',
        capabilityId: 'workflow.inst.detail',
        result: {
          blocks: [],
          sourceRefs: [{ type: 'workflowInstance', id: 'INST-1', route: '/workflow/workflow/mine' }],
          dataReady: true,
          data: { instance: { instId: 'INST-1' } },
          actionProposal: null,
          demo: false
        }
      });
      fake.emit('RUN-C', { type: 'run.completed', summary: '两步完成', outcome: 'SUCCESS' });
      return { runId: 'RUN-C', status: 'planning' };
    };
    const run = await makeRuntime(fake).start('查看待办并看详情');
    expect(run.plan).toHaveLength(2);
    expect(run.stepStates).toMatchObject({
      s1: { status: 'done' },
      s2: { status: 'done', resolvedRefs: ['s1.todos[0].taskId'] }
    });
    expect(run.stepResults?.s1).toEqual({ todos: [{ taskId: 'T-1' }] });
    expect(run.stepResults?.s2).toEqual({ instance: { instId: 'INST-1' } });
    expect(run.sourceRefs.some(ref => ref.type === 'workflowTask' && ref.id === 'T-1')).toBe(true);
    expect(run.sourceRefs.some(ref => ref.type === 'workflowInstance' && ref.id === 'INST-1')).toBe(true);
    const resolved = run.events.find(event => event.type === 'chain.resolved') as Extract<
      AgentEvent,
      { type: 'chain.resolved' }
    >;
    expect(resolved.refs).toEqual([{ stepId: 's1', path: 'todos[0].taskId' }]);
  });
});

describe('WorkflowModelRuntime：L2 写操作确认/审批/拒绝/取消', () => {
  it('确认参数 → approval.required(approvalId) → 审批通过 → 执行一次 → 完成并留痕', async () => {
    fake.hooks.onCreate = () => {
      emitConfirmProposal(fake, 'RUN-W');
      return { runId: 'RUN-W', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    const started = await runtime.start('发起流程 标题：工作台发起测试 procKey=demo');
    expect(started.status).toBe('awaiting_confirm');
    expect(started.pendingProposal?.id).toBe('prop-s1');
    expect(findCard(started)?.data?.state).toBe('pending_confirmation');
    expect(started.approvals?.[0]).toMatchObject({ proposalId: 'prop-s1', state: 'pending' });

    fake.hooks.onConfirm = (runCode, _body, transport) => {
      emitApprovalRequired(transport, runCode, { approvalId: '9001' });
      return { runId: runCode, status: 'awaiting_approval' };
    };
    const confirmed = await runtime.confirmProposal('RUN-W');
    expect(fake.confirmCalls).toHaveLength(1);
    expect(fake.confirmCalls[0].body).toEqual({
      stepId: 's1',
      proposalId: 'prop-s1',
      decision: 'CONFIRM',
      idempotencyKey: 'rk-1'
    });
    expect(confirmed.status).toBe('awaiting_approval');
    expect(confirmed.pendingProposal).toMatchObject({ approvalId: '9001', state: 'pending_approval' });
    expect(findCard(confirmed)?.data?.state).toBe('pending_approval');
    expect(findCard(confirmed)?.data?.hitlId).toBe('9001');

    fake.hooks.onApprove = (approvalId, transport) => {
      const execNotice = {
        id: 'blk-wf-exec-notice',
        type: 'notice',
        version: '1',
        title: '发起流程已执行',
        dataReady: true,
        notice: '流程实例 INST-9 已创建',
        sourceRefs: [{ type: 'D3WorkflowInstance', id: 'INST-9', route: '/workflow/workflow/mine' }],
        fallbackRoute: '/workflow/workflow/mine',
        data: { level: 'success', text: '流程实例 INST-9 已创建' }
      };
      transport.setView('RUN-W', {
        status: 'completed',
        summary: '流程已发起',
        pendingProposal: null,
        meta: { mode: 'auto', planner: 'workflow-deterministic-rule-v1' }
      });
      transport.emit('RUN-W', { type: 'tool.started', stepId: 's1', capabilityId: 'workflow.instance.start' });
      transport.emit('RUN-W', {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.instance.start',
        result: {
          blocks: [execNotice],
          sourceRefs: [{ type: 'D3WorkflowInstance', id: 'INST-9', route: '/workflow/workflow/mine' }],
          dataReady: true,
          data: { instId: 'INST-9' },
          actionProposal: null,
          traceId: 'TRACE-9',
          demo: false
        }
      });
      transport.emit('RUN-W', { type: 'block.upsert', block: execNotice });
      transport.emit('RUN-W', { type: 'run.completed', summary: '流程已发起', outcome: 'SUCCESS' });
      return { status: 'APPROVED', approvalId, requiredApprovals: 1, reviewRound: 1 };
    };
    const approved = await runtime.approveProposal('RUN-W', '李四');
    expect(fake.approveCalls).toEqual(['9001']);
    expect(approved.status).toBe('completed');
    expect(approved.pendingProposal).toBeUndefined();
    expect(findCard(approved)?.data?.state).toBe('executed');
    expect(findCard(approved)?.title).toContain('已执行');
    const timeline = approved.blocks.find(block => block.type === 'timeline');
    expect(timeline?.title).toBe('操作留痕');
    const items = timeline?.data?.items as Array<{ action: string }>;
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items[0].action).toContain('执行写操作');
    expect(approved.blocks.some(block => block.id === 'blk-wf-exec-notice')).toBe(true);
    expect(approved.sourceRefs).toEqual([{ type: 'workflowInstance', id: 'INST-9', route: '/workflow/workflow/mine' }]);
    expect(approved.approvals?.[0]).toMatchObject({ proposalId: 'prop-s1', state: 'executed' });
    expect(approved.stepStates?.s1.status).toBe('done');
    expect(approved.events.filter(event => event.type === 'tool.completed')).toHaveLength(2);
  });

  it('待确认拒绝：POST confirm REJECT，零执行并留痕', async () => {
    fake.hooks.onCreate = () => {
      emitConfirmProposal(fake, 'RUN-R');
      return { runId: 'RUN-R', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    await runtime.start('发起流程');
    fake.hooks.onConfirm = (runCode, _body, transport) => {
      transport.setView(runCode, {
        status: 'completed',
        summary: '用户拒绝，未执行：发起流程',
        pendingProposal: null
      });
      transport.emit(runCode, { type: 'run.completed', summary: '用户拒绝，未执行：发起流程', outcome: 'REJECTED' });
      return { runId: runCode, status: 'completed' };
    };
    const rejected = await runtime.rejectProposal('RUN-R', '不要了');
    expect(fake.confirmCalls[0].body).toEqual({
      stepId: 's1',
      proposalId: 'prop-s1',
      decision: 'REJECT',
      idempotencyKey: 'rk-1',
      comment: '不要了'
    });
    expect(rejected.status).toBe('completed');
    expect(rejected.pendingProposal).toBeUndefined();
    expect(findCard(rejected)?.data?.state).toBe('rejected');
    expect(findCard(rejected)?.title).toContain('已拒绝');
    const timeline = rejected.blocks.find(block => block.type === 'timeline');
    const items = timeline?.data?.items as Array<{ action: string; detail: string }>;
    expect(items[0].action).toContain('拒绝写操作');
    expect(items[0].detail).toContain('用户拒绝');
    expect(rejected.blocks.some(block => block.id === 'blk-wf-exec-notice')).toBe(false);
  });

  it('待审批拒绝：POST /workai/my/approvals/{id}/reject 并标记驳回', async () => {
    fake.hooks.onCreate = () => {
      emitApprovalWaiting(fake, 'RUN-RA', { approvalId: '9002' });
      return { runId: 'RUN-RA', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    const started = await runtime.start('发起流程');
    expect(started.status).toBe('awaiting_approval');
    fake.hooks.onReject = (approvalId, reason, transport) => {
      transport.setView('RUN-RA', {
        status: 'completed',
        summary: '审批被驳回，未执行「发起流程」',
        pendingProposal: null
      });
      transport.emit('RUN-RA', {
        type: 'run.completed',
        summary: '审批被驳回，未执行「发起流程」',
        outcome: 'REJECTED'
      });
      return { status: 'REJECTED', approvalId, rejectReason: reason };
    };
    const rejected = await runtime.rejectProposal('RUN-RA', '不合规');
    expect(fake.rejectCalls).toEqual([{ approvalId: '9002', reason: '不合规' }]);
    expect(rejected.status).toBe('completed');
    expect(findCard(rejected)?.data?.state).toBe('rejected');
    expect(rejected.summary).toContain('审批被驳回');
  });

  it('待确认取消：POST cancel 后置为已取消并更新审批卡与留痕', async () => {
    fake.hooks.onCreate = () => {
      emitConfirmProposal(fake, 'RUN-X');
      return { runId: 'RUN-X', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    await runtime.start('发起流程');
    fake.hooks.onCancel = (runCode, _body, transport) => {
      transport.setView(runCode, { status: 'cancelled', summary: '用户取消', pendingProposal: null });
      transport.emit(runCode, { type: 'run.cancelled', reason: '用户取消' });
      return { runId: runCode, status: 'cancelled' };
    };
    const ok = await runtime.cancel('RUN-X');
    expect(ok).toBe(true);
    expect(fake.cancelCalls).toEqual([{ runCode: 'RUN-X', body: { reason: '用户取消' } }]);
    const run = runtime.getRun('RUN-X')!;
    expect(run.status).toBe('cancelled');
    expect(run.pendingProposal).toBeUndefined();
    expect(findCard(run)?.data?.state).toBe('cancelled');
    expect(findCard(run)?.title).toContain('已取消');
    expect(run.summary).toBe('用户取消');
    const timeline = run.blocks.find(block => block.type === 'timeline');
    expect((timeline?.data?.items as Array<{ action: string }>)[0].action).toContain('取消写操作');
  });

  it('创建请求未返回前取消：本地终态取消，不发起事件流', async () => {
    fake.hooks.onCreate = () =>
      new Promise(resolve => {
        setTimeout(() => resolve({ runId: 'RUN-SLOW', status: 'planning' }), 20);
      });
    const runtime = makeRuntime(fake);
    const pending = runtime.start('查看我的待办');
    const local = runtime.getRuns().at(-1)!;
    expect(local.runCode).toBeUndefined();
    const ok = await runtime.cancel(local.id);
    expect(ok).toBe(true);
    expect(local.status).toBe('cancelled');
    const resolved = await pending;
    expect(resolved.status).toBe('cancelled');
    expect(fake.streamCalls).toHaveLength(0);
  });

  it('审批失败：保持待审批状态并把真实错误抛给工作台', async () => {
    fake.hooks.onCreate = () => {
      emitApprovalWaiting(fake, 'RUN-AF', { approvalId: 'A-2' });
      return { runId: 'RUN-AF', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    await runtime.start('发起流程');
    fake.hooks.onApprove = () => {
      throw createTransportError(500, 'AI_APPROVAL_FAILED', '审批服务异常');
    };
    await expect(runtime.approveProposal('RUN-AF')).rejects.toThrow('审批服务异常');
    const run = runtime.getRun('RUN-AF')!;
    expect(run.status).toBe('awaiting_approval');
    expect(run.error).toBeUndefined();
    expect(run.pendingProposal?.id).toBe('prop-s1');
    expect(findCard(run)?.data?.state).toBe('pending_approval');
    expect(fake.approveCalls).toHaveLength(1);
  });

  it('确认接口报错但视图已推进到待审批：按视图幂等收敛不抛错', async () => {
    fake.hooks.onCreate = () => {
      emitConfirmProposal(fake, 'RUN-IDEM');
      return { runId: 'RUN-IDEM', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    await runtime.start('发起流程');
    fake.hooks.onConfirm = () => {
      fake.setView('RUN-IDEM', {
        status: 'awaiting_approval',
        pendingProposal: { ...PROPOSAL, state: 'pending_approval', approvalId: '9005' },
        approvals: [{ id: '9005', proposalId: 'prop-s1', toolCode: 'workflow.instance.start', status: 'PENDING' }]
      });
      throw createTransportError(409, 'AI_RUN_CONFLICT', '重复确认');
    };
    const result = await runtime.confirmProposal('RUN-IDEM');
    expect(result.status).toBe('awaiting_approval');
    expect(result.pendingProposal).toMatchObject({ approvalId: '9005' });
    expect(findCard(result)?.data?.state).toBe('pending_approval');
    expect(findCard(result)?.data?.hitlId).toBe('9005');
    expect(result.approvals?.[0]).toMatchObject({ hitlId: '9005', state: 'awaiting_approval' });
  });

  it('缺少 approvalId 时不调用审批接口，本地失败为 APPROVAL_REQUIRED', async () => {
    fake.hooks.onCreate = () => {
      emitApprovalWaiting(fake, 'RUN-NA');
      return { runId: 'RUN-NA', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    const started = await runtime.start('发起流程');
    expect(started.status).toBe('awaiting_approval');
    expect(started.pendingProposal?.approvalId).toBeUndefined();
    const run = await runtime.approveProposal('RUN-NA');
    expect(run.status).toBe('failed');
    expect(run.error).toMatchObject({ code: 'APPROVAL_REQUIRED', retryable: true });
    expect(fake.approveCalls).toHaveLength(0);
  });

  it('L4 多人审批：一级返回 intermediate 保持待审批，二级通过后执行一次', async () => {
    fake.hooks.onCreate = () => {
      emitApprovalWaiting(fake, 'RUN-L4', { approvalId: 'A-1' });
      return { runId: 'RUN-L4', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    await runtime.start('发起流程');
    let round = 0;
    fake.hooks.onApprove = (approvalId, transport) => {
      round += 1;
      if (round === 1) {
        transport.setView('RUN-L4', {
          status: 'awaiting_approval',
          pendingProposal: { ...PROPOSAL, state: 'pending_approval', approvalId: 'A-1' }
        });
        return { status: 'PENDING', approvalId, requiredApprovals: 2, reviewRound: 1 };
      }
      transport.setView('RUN-L4', { status: 'completed', summary: '审批通过并执行', pendingProposal: null });
      transport.emit('RUN-L4', {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.instance.start',
        result: {
          blocks: [],
          sourceRefs: [],
          dataReady: true,
          data: { instId: 'INST-2' },
          actionProposal: null,
          traceId: 'T2',
          demo: false
        }
      });
      transport.emit('RUN-L4', { type: 'run.completed', summary: '审批通过并执行', outcome: 'SUCCESS' });
      return { status: 'APPROVED', approvalId, requiredApprovals: 2, reviewRound: 2 };
    };
    const first = await runtime.approveProposal('RUN-L4', '审批人甲');
    expect(first.status).toBe('awaiting_approval');
    expect(first.summary).toBe('已登记一级确认（审批单 A-1），还需 1 位审批人复核。');
    expect(findCard(first)?.data?.state).toBe('pending_approval');
    expect(first.pendingProposal?.approvalId).toBe('A-1');
    const second = await runtime.approveProposal('RUN-L4', '审批人乙');
    expect(fake.approveCalls).toEqual(['A-1', 'A-1']);
    expect(second.status).toBe('completed');
    expect(findCard(second)?.data?.state).toBe('executed');
    const executions = second.events.filter(
      event => event.type === 'tool.completed' && event.result.actionProposal === null
    );
    expect(executions).toHaveLength(1);
    expect(second.events.filter(event => event.type === 'tool.completed')).toHaveLength(2);
  });
});

describe('WorkflowModelRuntime：失败 / 重试 / SSE 重连', () => {
  it('run.failed 后 POST retry 复用 runCode、带 Last-Event-ID 续传并成功', async () => {
    fake.hooks.onCreate = () => {
      fake.setView('RUN-F', {
        runId: 'RUN-F',
        status: 'failed',
        error: { code: 'AI_MODEL_TIMEOUT', message: '模型规划超时', retryable: true },
        meta: { mode: 'auto', planner: 'workflow-deterministic-rule-v1' }
      });
      fake.emit('RUN-F', {
        type: 'plan.created',
        plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list' }]
      });
      fake.emit('RUN-F', {
        type: 'run.failed',
        code: 'AI_MODEL_TIMEOUT',
        message: '模型规划超时',
        retryable: true
      });
      return { runId: 'RUN-F', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    const failed = await runtime.start('查看我的待办');
    expect(failed.status).toBe('failed');
    expect(failed.error).toMatchObject({ code: 'AI_MODEL_TIMEOUT', retryable: true });
    expect(failed.stepStates?.s1.status).toBe('pending');

    fake.hooks.onRetry = runCode => {
      fake.setView(runCode, {
        status: 'completed',
        summary: '重试成功',
        error: null,
        meta: {
          mode: 'auto',
          planner: 'workflow-deterministic-rule-v1',
          retryOf: 'RUN-F',
          startIndex: 0,
          stepCount: 1
        }
      });
      fake.emit(runCode, { type: 'run.retry', retryOf: 'RUN-F', startIndex: 0, retryCount: 1 });
      fake.emit(runCode, {
        type: 'plan.created',
        plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: '重试' }]
      });
      fake.emit(runCode, {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.todo.list',
        result: { blocks: [dataTableBlock()], sourceRefs: [], dataReady: true, demo: false }
      });
      fake.emit(runCode, { type: 'run.completed', summary: '重试成功', outcome: 'SUCCESS' });
      return { runId: runCode, status: 'planning' };
    };
    const retried = await runtime.retry('RUN-F');
    expect(fake.retryCalls).toEqual(['RUN-F']);
    expect(fake.streamCalls).toHaveLength(2);
    expect(fake.streamCalls[1].lastEventId).toBe('2');
    expect(retried.status).toBe('completed');
    expect(retried.error).toBeUndefined();
    expect(retried.summary).toBe('重试成功');
    expect(retried.meta).toMatchObject({ retryOf: 'RUN-F', startIndex: 0 });
    expect(retried.events.some(event => event.type === 'run.retry.requested' && event.runCode === 'RUN-F')).toBe(true);
    expect(retried.events.filter(event => event.type === 'plan.created')).toHaveLength(2);
  });

  it('retry 返回 409 时包装中文错误且不伪装成功', async () => {
    fake.hooks.onCreate = () => {
      fake.setView('RUN-409', {
        status: 'failed',
        error: { code: 'AI_MODEL_TIMEOUT', message: '超时', retryable: true }
      });
      fake.emit('RUN-409', { type: 'run.failed', code: 'AI_MODEL_TIMEOUT', message: '超时', retryable: true });
      return { runId: 'RUN-409', status: 'planning' };
    };
    const runtime = makeRuntime(fake);
    await runtime.start('查看我的待办');
    fake.hooks.onRetry = () => {
      throw createTransportError(409, 'AI_RUN_NOT_RETRYABLE', '当前运行状态不允许重试');
    };
    await expect(runtime.retry('RUN-409')).rejects.toThrow(/HTTP 409 · AI_RUN_NOT_RETRYABLE/);
    expect(fake.retryCalls).toEqual(['RUN-409']);
    const run = runtime.getRun('RUN-409')!;
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('AI_MODEL_TIMEOUT');
  });

  it('SSE 提前关闭按 Last-Event-ID 重连且不重复 run.started', async () => {
    fake.hooks.onCreate = () => ({ runId: 'RUN-S', status: 'planning' });
    fake.hooks.onStreamOpen = (callIndex, runCode, transport) => {
      if (callIndex === 1) {
        transport.emit(runCode, { type: 'run.started', prompt: '查看我的待办' });
        transport.emit(runCode, {
          type: 'plan.created',
          plan: [{ stepId: 's1', capabilityId: 'workflow.todo.list' }]
        });
        transport.closeStream(runCode);
      } else {
        transport.setView(runCode, { status: 'completed', summary: '完成' });
        transport.emit(runCode, {
          type: 'tool.completed',
          stepId: 's1',
          capabilityId: 'workflow.todo.list',
          result: { blocks: [dataTableBlock()], sourceRefs: [], dataReady: true, demo: false }
        });
        transport.emit(runCode, { type: 'run.completed', summary: '完成' });
      }
    };
    const runtime = makeRuntime(fake);
    const run = await runtime.start('查看我的待办');
    expect(fake.streamCalls).toHaveLength(2);
    expect(fake.streamCalls[0].lastEventId).toBeUndefined();
    expect(fake.streamCalls[1].lastEventId).toBe('2');
    expect(run.status).toBe('completed');
    expect(run.events.filter(event => event.type === 'run.started')).toHaveLength(1);
    expect(run.events.filter(event => event.type === 'plan.created')).toHaveLength(1);
  });

  it('SSE 重连耗尽：失败为 AI_RUN_STREAM_CLOSED 且不补造业务块', async () => {
    fake.hooks.onCreate = () => ({ runId: 'RUN-E', status: 'planning' });
    fake.hooks.onStreamOpen = (_callIndex, runCode, transport) => {
      transport.closeStream(runCode);
    };
    const runtime = makeRuntime(fake, { maxStreamRetries: 1 });
    const run = await runtime.start('查看我的待办');
    expect(run.status).toBe('failed');
    expect(run.error).toMatchObject({ code: 'AI_RUN_STREAM_CLOSED', retryable: true });
    expect(fake.streamCalls).toHaveLength(2);
    expect(run.blocks).toHaveLength(0);
  });

  it('创建运行失败：错误如实进 run.error，不补造块也不发起事件流', async () => {
    fake.hooks.onCreate = () => {
      throw createTransportError(503, 'AI_RUN_UNAVAILABLE', '运行服务暂不可用');
    };
    const run = await makeRuntime(fake).start('查看我的待办');
    expect(run.status).toBe('failed');
    expect(run.error).toEqual({ code: 'AI_RUN_UNAVAILABLE', message: '运行服务暂不可用', retryable: true });
    expect(run.blocks).toHaveLength(0);
    expect(fake.createCalls).toHaveLength(1);
    expect(fake.streamCalls).toHaveLength(0);
    expect(run.events.some(event => event.type === 'run.failed')).toBe(true);

    fake.hooks.onCreate = () => {
      throw createTransportError(403, 'ACTION_FORBIDDEN', '无权限查看待办');
    };
    const forbidden = await makeRuntime(fake).start('查看我的待办');
    expect(forbidden.error).toMatchObject({ code: 'ACTION_FORBIDDEN', retryable: false });
    expect(forbidden.blocks).toHaveLength(0);
  });
});

describe('WorkflowModelRuntime：L3 handoff 本地拦截（零后端调用）', () => {
  it('handoff 能力在本地委托确定性 runtime 并输出办理引导', async () => {
    const runtime = makeRuntime(fake);
    const run = await runtime.start('审批通过 taskId=T-1');
    expect(fake.totalCalls).toBe(0);
    expect(run.status).toBe('completed');
    const card = findCard(run);
    expect(card?.data?.state).toBe('handoff');
    expect(card?.data?.handoff).toBe(true);
    expect(run.blocks.some(block => block.type === 'nextActions')).toBe(true);
    expect(runtime.getRuns()).toHaveLength(1);
    expect(runtime.getRun(run.id)).toBe(run);
  });

  it('混合 prompt（只读 + 审批）fail-closed 走 handoff，绝不触达 /runs 或 Action 网关', async () => {
    const runtime = makeRuntime(fake);
    const run = await runtime.start('查看我的待办并审批通过 taskId=T-1');
    expect(fake.totalCalls).toBe(0);
    const card = findCard(run);
    expect(card?.data?.state).toBe('handoff');
    expect(card?.data?.capabilityId).toBe('workflow.task.approve');
  });

  it('委托 run 的取消/重试操作转发给本地 runtime', async () => {
    const runtime: WorkflowModelRuntime = makeRuntime(fake);
    const run = await runtime.start('审批通过');
    expect(fake.totalCalls).toBe(0);
    const again = await runtime.retry(run.id);
    expect(fake.totalCalls).toBe(0);
    expect(again.prompt).toContain('审批通过');
    // 本地 handoff 运行已终态：取消返回 false 且仍零后端调用
    const cancelled = await runtime.cancel(again.id);
    expect(cancelled).toBe(false);
    expect(runtime.getRun(again.id)?.status).toBe('completed');
    expect(fake.totalCalls).toBe(0);
  });
});

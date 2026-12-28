import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWorkflowAgentRuntime } from '../agent/runtime';
import type { AgentRun } from '../agent/types';
import type { WorkflowBlock } from '../blocks/types';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  createActionRequestKey: vi.fn((action: string) => `rk-${action}-${Math.random().toString(36).slice(2, 8)}`)
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  confirmActionHitl: mocks.confirmActionHitl,
  createActionRequestKey: mocks.createActionRequestKey
}));

const TODO_SUCCESS = {
  status: 'SUCCESS',
  action: 'workflow.todo.list',
  invocationId: 101,
  result: {
    count: 1,
    todos: [
      {
        taskId: 'T-1',
        taskName: '请假审批',
        processInstanceId: 'INST-1',
        businessType: 'leave',
        businessKey: 'L-1',
        createTime: '2026-12-28 10:00:00'
      }
    ],
    dataReady: true,
    notice: '',
    sourceRefs: []
  }
};

function blocksOf(run: AgentRun, type?: WorkflowBlock['type']): WorkflowBlock[] {
  return type ? run.blocks.filter(block => block.type === type) : run.blocks;
}

describe('WorkflowAgentRuntime：只读链路（真实 /action/invoke → 块）', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
  });

  it('查看我的待办 → 经真实 invokeAction → 投影块 → 事件流完整', async () => {
    mocks.invokeAction.mockResolvedValueOnce(TODO_SUCCESS);
    const runtime = createWorkflowAgentRuntime();
    const received: string[] = [];
    runtime.subscribe(event => received.push(event.type));

    const run = await runtime.start('查看我的待办');

    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    const call = mocks.invokeAction.mock.calls[0][0];
    expect(call.action).toBe('workflow.todo.list');
    expect(call.args).toEqual({});
    expect(typeof call.requestKey).toBe('string');
    expect(call.requestKey).toMatch(/^rk-workflow\.todo\.list-/);

    expect(run.status).toBe('completed');
    expect(run.error).toBeUndefined();
    expect(run.meta?.mode).toBe('deterministic');
    expect(run.meta?.planner).toBe('workflow-deterministic-rule-v1');
    expect(blocksOf(run, 'kpiGrid')).toHaveLength(1);
    expect(blocksOf(run, 'dataTable')).toHaveLength(1);
    expect(run.sourceRefs.some(ref => ref.type === 'workflowTask' && ref.id === 'T-1')).toBe(true);

    const eventTypes = run.events.map(event => event.type);
    expect(eventTypes[0]).toBe('run.started');
    for (const required of [
      'plan.created',
      'tool.started',
      'tool.completed',
      'block.upsert',
      'run.completed',
      'state.changed'
    ]) {
      expect(eventTypes).toContain(required);
    }
    expect(eventTypes[eventTypes.length - 1]).toBe('run.completed');
    expect(received).toContain('run.completed');
    const completedState = run.events.find(event => event.type === 'state.changed' && event.to === 'completed');
    expect(completedState).toBeTruthy();
  });

  it('我已办 5 条 → done.list 带 limit 参数', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'SUCCESS',
      invocationId: 102,
      result: {
        count: 1,
        items: [
          {
            taskId: 'T-9',
            taskName: '报销审批',
            processInstanceId: 'INST-9',
            status: 'APPROVED',
            endTime: '2026-12-27 09:00:00'
          }
        ],
        dataReady: true,
        sourceRefs: []
      }
    });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('我已办 5 条');
    expect(mocks.invokeAction.mock.calls[0][0]).toMatchObject({
      action: 'workflow.done.list',
      args: { limit: 5 }
    });
    expect(run.status).toBe('completed');
    expect(blocksOf(run, 'dataTable')[0].data.rows).toHaveLength(1);
  });

  it('查看流程详情 → inst.detail 带 instId', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'SUCCESS',
      invocationId: 103,
      result: {
        instance: {
          instId: 'INST-5',
          name: '出差申请',
          processName: '出差流程',
          sn: 'SN-5',
          starter: '张三',
          status: 'RUNNING',
          currentStepName: '部门审批',
          startTime: '2026-12-28 09:00:00'
        },
        steps: [],
        opinions: [],
        dataReady: true,
        sourceRefs: []
      }
    });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('查看流程详情 instId=INST-5');
    expect(mocks.invokeAction.mock.calls[0][0]).toMatchObject({
      action: 'workflow.inst.detail',
      args: { instId: 'INST-5' }
    });
    expect(run.status).toBe('completed');
    expect(blocksOf(run, 'timeline')).toHaveLength(1);
  });

  it('缺少必填 instId → INVALID_INPUT，不调用网关', async () => {
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('查看流程详情');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('INVALID_INPUT');
    expect(run.error?.message).toContain('流程实例 ID');
    expect(blocksOf(run, 'notice').some(block => block.data.level === 'error')).toBe(true);
  });

  it('网关返回 FAILED → run.failed 如实回显错误码与原因', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'FAILED',
      code: 'ACTION_FORBIDDEN',
      message: '无权限查看该流程'
    });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('查看流程详情 instId=INST-403');
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('ACTION_FORBIDDEN');
    expect(run.error?.message).toContain('无权限查看该流程');
    expect(run.error?.retryable).toBe(true);
    expect(run.events.some(event => event.type === 'run.failed')).toBe(true);
  });

  it('抛错（响应体 msg 优先）→ 解析错误码；失败后 retry 生成新 run 且成功', async () => {
    mocks.invokeAction
      .mockRejectedValueOnce({ response: { data: { msg: '[ACTION_TIMEOUT] 网关调用超时' } } })
      .mockResolvedValueOnce(TODO_SUCCESS);
    const runtime = createWorkflowAgentRuntime();
    const first = await runtime.start('查看我的待办');
    expect(first.status).toBe('failed');
    expect(first.error?.code).toBe('ACTION_TIMEOUT');
    expect(first.error?.message).toContain('网关调用超时');

    const second = await runtime.retry(first.id);
    expect(second.id).not.toBe(first.id);
    expect(second.status).toBe('completed');
    expect(runtime.getRuns()).toHaveLength(2);
  });

  it('单能力超时 → CAPABILITY_TIMEOUT，retryable=true', async () => {
    mocks.invokeAction.mockImplementationOnce(() => new Promise(() => {}));
    const runtime = createWorkflowAgentRuntime({ stepTimeoutMs: 20 });
    const run = await runtime.start('查看我的待办');
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('CAPABILITY_TIMEOUT');
    expect(run.error?.retryable).toBe(true);
  });

  it('未匹配到已登记能力 → 不调用网关，输出 notice + nextActions 并如实说未匹配', async () => {
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('今天天气怎么样');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(run.status).toBe('completed');
    expect(run.summary).toContain('未匹配');
    expect(blocksOf(run, 'notice')).toHaveLength(1);
    expect(blocksOf(run, 'notice')[0].dataReady).toBe(false);
    expect(blocksOf(run, 'nextActions')).toHaveLength(1);
  });

  it('非法计划（未注册能力）不执行，最多修复 1 次后明确失败', async () => {
    const plan = vi.fn(() => [{ stepId: 's1', capabilityId: 'not.registered', args: {}, reason: '非法' }]);
    const runtime = createWorkflowAgentRuntime({ planner: { id: 'invalid-planner', plan } });
    const run = await runtime.start('任意请求');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(plan).toHaveBeenCalledTimes(2);
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('PLAN_INVALID');
    expect(run.error?.message).toContain('未注册能力');
  });
});

describe('WorkflowAgentRuntime：L2 写操作（确认单 → 审批 → 仅执行一次）', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
  });

  it('发起流程 → 提案(awaiting_confirm) → 确认得确认单(awaiting_approval) → 审批执行一次 → 拒绝重复执行', async () => {
    mocks.invokeAction
      .mockResolvedValueOnce({
        status: 'PENDING_CONFIRMATION',
        risk: 'MID',
        invocationId: 301,
        hitlId: 9001,
        confirmCode: 'CC-9001',
        dualReviewRequired: false,
        expireTime: '2026-12-29T00:00:00Z'
      })
      .mockResolvedValueOnce({
        status: 'SUCCESS',
        action: 'workflow.instance.start',
        invocationId: 302,
        idempotentReplay: false,
        result: { success: true, instId: 'INST-NEW-1', sn: 'SN-NEW-1', status: 'RUNNING' }
      });
    mocks.confirmActionHitl.mockResolvedValueOnce({
      hitlId: 9001,
      action: 'workflow.instance.start',
      state: 'APPROVED'
    });

    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程 标题：出差申请 procKey=travel');

    // 1) 提案阶段：不调用网关
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(run.status).toBe('awaiting_confirm');
    expect(run.pendingProposal?.capabilityId).toBe('workflow.instance.start');
    expect(run.pendingProposal?.params).toEqual({ title: '出差申请', procKey: 'travel' });
    const card01 = blocksOf(run, 'approvalCard')[0];
    expect(card01.data.state).toBe('pending_confirmation');
    expect(run.events.some(event => event.type === 'approval.required')).toBe(true);

    // 2) 确认参数：首次 /action/invoke 返回 PENDING_CONFIRMATION 确认单
    await runtime.confirmProposal(run.id);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    const firstCall = mocks.invokeAction.mock.calls[0][0];
    expect(firstCall.action).toBe('workflow.instance.start');
    expect(firstCall.args).toEqual({ title: '出差申请', procKey: 'travel' });
    expect(firstCall.requestKey).toBe(run.pendingProposal?.idempotencyKey);
    expect(firstCall.confirmCode).toBeUndefined();
    expect(run.status).toBe('awaiting_approval');
    expect(run.pendingProposal?.hitlId).toBe(9001);
    expect(run.pendingProposal?.confirmCode).toBe('CC-9001');
    const card02 = blocksOf(run, 'approvalCard')[0];
    expect(card02.data.state).toBe('pending_approval');
    expect(card02.data.hitlId).toBe(9001);
    expect(card02.notice).toBeTruthy();

    // 3) 审批通过：confirmActionHitl → 携带 confirmCode 重放同一 requestKey → 执行仅一次
    await runtime.approveProposal(run.id, '审批人甲');
    expect(mocks.confirmActionHitl).toHaveBeenCalledTimes(1);
    expect(mocks.confirmActionHitl.mock.calls[0].slice(0, 3)).toEqual([9001, 'APPROVE', false]);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    const secondCall = mocks.invokeAction.mock.calls[1][0];
    expect(secondCall.requestKey).toBe(firstCall.requestKey);
    expect(secondCall.confirmCode).toBe('CC-9001');
    expect(run.status).toBe('completed');
    expect(run.pendingProposal).toBeUndefined();
    expect(blocksOf(run, 'approvalCard')[0].data.state).toBe('executed');
    expect(blocksOf(run, 'timeline').length).toBeGreaterThanOrEqual(1);
    const timeline = blocksOf(run, 'timeline')[0];
    expect((timeline.data.items as Array<{ action: string }>)[0].action).toContain('workflow.instance.start');
    expect(run.sourceRefs.some(ref => ref.type === 'workflowInstance' && ref.id === 'INST-NEW-1')).toBe(true);
    expect(run.summary).toContain('已执行完成');
    expect(run.approvals?.[0].state).toBe('executed');

    // 4) 再次审批：已是终态，绝不重复执行
    await runtime.approveProposal(run.id, '审批人甲');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    expect(mocks.confirmActionHitl).toHaveBeenCalledTimes(1);
  });

  it('待确认阶段直接拒绝：不调用网关、不产生写入', async () => {
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程 标题：取消前拒绝 procKey=demo');
    expect(run.status).toBe('awaiting_confirm');
    await runtime.rejectProposal(run.id, '参数不对');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(mocks.confirmActionHitl).not.toHaveBeenCalled();
    expect(run.status).toBe('completed');
    expect(run.summary).toContain('已拒绝');
    expect(blocksOf(run, 'approvalCard')[0].data.state).toBe('rejected');
    expect(run.pendingProposal).toBeUndefined();
  });

  it('待审批阶段拒绝：调用 /action/hitl/{hitlId}/confirm REJECT，不重放 invoke', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      hitlId: 9002,
      confirmCode: 'CC-9002',
      dualReviewRequired: true,
      risk: 'MID'
    });
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 9002, state: 'REJECTED' });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程 标题：待审批拒绝 procKey=demo');
    await runtime.confirmProposal(run.id);
    expect(run.status).toBe('awaiting_approval');

    await runtime.rejectProposal(run.id);
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(9002, 'REJECT', false);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(run.status).toBe('completed');
    expect(blocksOf(run, 'approvalCard')[0].data.state).toBe('rejected');
    expect(blocksOf(run, 'timeline')).toHaveLength(1);
  });

  it('待审批阶段取消：不调用确认单接口、不执行写入，保留已生成块', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      hitlId: 9003,
      confirmCode: 'CC-9003',
      risk: 'MID'
    });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程 标题：待审批取消 procKey=demo');
    await runtime.confirmProposal(run.id);
    expect(run.status).toBe('awaiting_approval');

    const cancelled = await runtime.cancel(run.id);
    expect(cancelled).toBe(true);
    expect(run.status).toBe('cancelled');
    expect(run.pendingProposal).toBeUndefined();
    expect(blocksOf(run, 'approvalCard')[0].data.state).toBe('cancelled');
    expect(run.events.some(event => event.type === 'run.cancelled')).toBe(true);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(run.summary).toContain('未执行写操作');
  });

  it('双人复核场景：一级确认返回 WAIT_DUAL_REVIEW 时不执行写操作，回到 awaiting_approval', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      hitlId: 9004,
      confirmCode: 'CC-9004',
      dualReviewRequired: true,
      risk: 'MID'
    });
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 9004, state: 'WAIT_DUAL_REVIEW' });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程 标题：双人复核 procKey=demo');
    await runtime.confirmProposal(run.id);
    await runtime.approveProposal(run.id, '一级审批人');
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(9004, 'APPROVE', true);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(run.status).toBe('awaiting_approval');
    expect(run.summary).toContain('二级复核');
    expect(blocksOf(run, 'approvalCard')[0].data.state).toBe('pending_approval');
  });

  it('审批确认过期 → 如实失败并提示不会自动重试写操作', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      hitlId: 9005,
      confirmCode: 'CC-9005',
      risk: 'MID'
    });
    mocks.confirmActionHitl.mockRejectedValueOnce({
      response: { data: { msg: '[ACTION_CONFIRM_EXPIRED] 确认单已过期' } }
    });
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程 标题：过期确认 procKey=demo');
    await runtime.confirmProposal(run.id);
    await runtime.approveProposal(run.id);
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('ACTION_CONFIRM_EXPIRED');
    expect(run.error?.message).toContain('确认单已过期');
    expect(run.error?.message).toContain('不会自动重试写操作');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(blocksOf(run, 'approvalCard')[0].data.state).toBe('failed');
  });

  it('写能力缺少必填参数 → INVALID_INPUT，不生成提案也不调用网关', async () => {
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('发起流程');
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('INVALID_INPUT');
    expect(run.error?.message).toContain('申请标题');
    expect(run.pendingProposal).toBeUndefined();
    expect(mocks.invokeAction).not.toHaveBeenCalled();
  });
});

describe('WorkflowAgentRuntime：L3 handoffOnly（agent_allowed=false）', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
  });

  it('审批通过 → 只输出 approvalCard(state=handoff) + nextActions，绝不调用 /action/invoke', async () => {
    const runtime = createWorkflowAgentRuntime();
    const run = await runtime.start('审批通过 taskId=T-1 意见：同意');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(mocks.confirmActionHitl).not.toHaveBeenCalled();
    expect(run.status).toBe('completed');
    expect(run.pendingProposal).toBeUndefined();
    const card = blocksOf(run, 'approvalCard')[0];
    expect(card.data.state).toBe('handoff');
    expect(card.data.capabilityId).toBe('workflow.task.approve');
    expect(card.data.approvalRoute).toContain('/workflow/workflow/approval?aiHandoff=1');
    expect(card.data.approvalRoute).toContain('taskId=T-1');
    expect(blocksOf(run, 'nextActions')).toHaveLength(1);
    expect(blocksOf(run, 'notice').some(block => String(block.data.text).includes('/action/invoke'))).toBe(true);
    expect(run.events.some(event => event.type === 'approval.required')).toBe(false);
  });

  it('发布流程模型 / 流程实例转办 同样不触网', async () => {
    const runtime = createWorkflowAgentRuntime();
    const publish = await runtime.start('发布流程模型 id=12');
    expect(publish.status).toBe('completed');
    expect(blocksOf(publish, 'approvalCard')[0].data.state).toBe('handoff');
    expect(blocksOf(publish, 'approvalCard')[0].data.capabilityId).toBe('d30101.publish');

    const transfer = await runtime.start('流程实例转办 id=5 转给 20');
    expect(transfer.status).toBe('completed');
    expect(blocksOf(transfer, 'approvalCard')[0].data.capabilityId).toBe('d30102.transfer');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
  });
});

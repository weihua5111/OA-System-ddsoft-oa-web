import { nextTick } from 'vue';
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WorkflowAiWorkspace from '../workspace/WorkflowAiWorkspace.vue';
import { approvalCardBlock, createTransportError, dataTableBlock, fakeTransport } from './helpers/fake-runs-transport';
import type { FakeRunsTransport } from './helpers/fake-runs-transport';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  createActionRequestKey: vi.fn((action: string) => `rk-${action}-${Math.random().toString(36).slice(2, 8)}`),
  push: vi.fn(() => Promise.resolve())
}));

const routeState = {
  path: '/workflow/workflow/workspace',
  fullPath: '/workflow/workflow/workspace',
  query: {},
  params: {}
};

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: mocks.push })
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  confirmActionHitl: mocks.confirmActionHitl,
  createActionRequestKey: mocks.createActionRequestKey
}));

vi.mock('../agent/runs-transport', async () => {
  const helper = await import('./helpers/fake-runs-transport');
  return {
    workflowRunsTransport: helper.fakeTransport,
    createWorkflowRunsTransport: () => helper.fakeTransport
  };
});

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

let wrapper: VueWrapper | null = null;

async function settle(): Promise<void> {
  await flushPromises();
  await nextTick();
  await flushPromises();
  await nextTick();
}

function mountWorkspace(): VueWrapper {
  wrapper = mount(WorkflowAiWorkspace);
  return wrapper;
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

describe('WorkflowAiWorkspace：欢迎区 / 快捷任务 / 兜底入口', () => {
  beforeEach(() => {
    fakeTransport.reset();
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('首屏展示欢迎语、快捷任务与输入框', () => {
    const w = mountWorkspace();
    expect(w.text()).toContain('你好，我可以帮你办理流程');
    expect(w.findAll('.wfaw-quick-btn').length).toBe(11);
    for (const id of [
      'quick-todo',
      'quick-prefill',
      'quick-precheck',
      'quick-brief',
      'quick-route',
      'quick-post-status'
    ]) {
      expect(w.find(`.wfaw-quick-btn[data-quick-id="${id}"]`).exists(), id).toBe(true);
    }
    expect(w.find('.wfaw-input').exists()).toBe(true);
    expect(w.find('.wfaw-sidebar').exists()).toBe(true);
    expect(w.find('.wfaw-context').exists()).toBe(true);
    expect(fakeTransport.totalCalls).toBe(0);
  });
});

describe('WorkflowAiWorkspace：Model Runtime 驱动的运行与块渲染', () => {
  beforeEach(() => {
    fakeTransport.reset();
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('点击「查看我的待办」→ POST /runs 消费事件流 → 渲染块/阶段/最近任务与 Planner', async () => {
    fakeTransport.hooks.onCreate = body => {
      const runCode = 'RUN-WS-1';
      emitReadSuccess(fakeTransport, runCode);
      expect(body.prompt).toBe('查看我的待办');
      return { runId: runCode, status: 'planning' };
    };
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-todo"]').trigger('click');
    await settle();

    expect(fakeTransport.createCalls).toHaveLength(1);
    expect(fakeTransport.createCalls[0]).toMatchObject({
      prompt: '查看我的待办',
      mode: 'auto',
      agent: 'workflow-copilot',
      client: 'workflow-web-4.0'
    });
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(w.find('.wf-block[data-block-type="dataTable"]').exists()).toBe(true);
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已完成');
    expect(w.findAll('.wfaw-session')).toHaveLength(1);
    expect(w.text()).toContain('请假审批');
    expect(w.find('.wfaw-context').text()).toContain('workflow-deterministic-rule-v1');
  });

  it('L3 快捷任务「审批通过（转人工）」本地 handoff，不调用 /runs 与 Action 网关', async () => {
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-approve"]').trigger('click');
    await settle();

    expect(fakeTransport.totalCalls).toBe(0);
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(mocks.confirmActionHitl).not.toHaveBeenCalled();
    const card = w.find('.wf-block[data-block-type="approvalCard"]');
    expect(card.exists()).toBe(true);
    expect(
      card.attributes('data-approval-state') ?? card.find('[data-approval-state]').attributes('data-approval-state')
    ).toBe('handoff');
    expect(card.text()).toContain('去经典页面办理');
    expect(card.text()).not.toContain('确认参数并提交');
    expect(w.find('.wf-block[data-block-type="nextActions"]').exists()).toBe(true);
  });

  it('L2 写操作：等待确认参数 → 点击拒绝 → confirm REJECT 完成且不执行写入', async () => {
    fakeTransport.hooks.onCreate = () => {
      emitConfirmProposal(fakeTransport, 'RUN-WS-2');
      return { runId: 'RUN-WS-2', status: 'planning' };
    };
    fakeTransport.hooks.onConfirm = (runCode, _body, transport) => {
      transport.setView(runCode, {
        status: 'completed',
        summary: '用户拒绝，未执行：发起流程',
        pendingProposal: null
      });
      transport.emit(runCode, { type: 'run.completed', summary: '用户拒绝，未执行：发起流程', outcome: 'REJECTED' });
      return { runId: runCode, status: 'completed' };
    };
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-start"]').trigger('click');
    await settle();

    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('等待确认参数');
    let card = w.find('.wf-block[data-block-type="approvalCard"]');
    expect(card.attributes('data-block-ready')).toBe('true');
    expect(card.find('[data-approval-state="pending_confirmation"]').exists()).toBe(true);
    expect(card.text()).toContain('确认参数并提交');
    expect(card.text()).toContain('拒绝');
    expect(w.find('.wfaw-context').text()).toContain('workflow.instance.start');

    const rejectBtn = card.findAll('button').find(btn => btn.text() === '拒绝')!;
    await rejectBtn.trigger('click');
    await settle();
    expect(fakeTransport.confirmCalls).toHaveLength(1);
    expect(fakeTransport.confirmCalls[0].body).toEqual({
      stepId: 's1',
      proposalId: 'prop-s1',
      decision: 'REJECT',
      idempotencyKey: 'rk-1',
      comment: ''
    });
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(mocks.confirmActionHitl).not.toHaveBeenCalled();
    card = w.find('.wf-block[data-block-type="approvalCard"]');
    expect(card.find('[data-approval-state="rejected"]').exists()).toBe(true);
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已完成');
    expect(w.text()).toContain('用户拒绝，未执行：发起流程');
  });

  it('待确认提案可取消：POST cancel 后状态变为已取消且不触网', async () => {
    fakeTransport.hooks.onCreate = () => {
      emitConfirmProposal(fakeTransport, 'RUN-WS-3');
      return { runId: 'RUN-WS-3', status: 'planning' };
    };
    fakeTransport.hooks.onCancel = (runCode, _body, transport) => {
      transport.setView(runCode, { status: 'cancelled', summary: '用户取消', pendingProposal: null });
      transport.emit(runCode, { type: 'run.cancelled', reason: '用户取消' });
      return { runId: runCode, status: 'cancelled' };
    };
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-start"]').trigger('click');
    await settle();
    const cancelBtn = w.find('button[aria-label="取消当前任务"]');
    expect(cancelBtn.exists()).toBe(true);
    await cancelBtn.trigger('click');
    await settle();
    expect(fakeTransport.cancelCalls).toHaveLength(1);
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已取消');
    expect(w.find('.wf-block[data-block-type="approvalCard"] [data-approval-state="cancelled"]').exists()).toBe(true);
  });

  it('运行失败展示错误与重试出口，重试后成功', async () => {
    let calls = 0;
    fakeTransport.hooks.onCreate = () => {
      calls += 1;
      if (calls === 1) throw createTransportError(403, 'ACTION_FORBIDDEN', '无权限查看待办');
      emitReadSuccess(fakeTransport, 'RUN-WS-4');
      return { runId: 'RUN-WS-4', status: 'planning' };
    };
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-todo"]').trigger('click');
    await settle();
    const errorBox = w.find('[data-testid="wfaw-error"]');
    expect(errorBox.exists()).toBe(true);
    expect(errorBox.text()).toContain('ACTION_FORBIDDEN');
    expect(errorBox.text()).toContain('无权限查看待办');

    const retryBtn = w.find('[data-testid="wfaw-retry"]');
    expect(retryBtn.exists()).toBe(true);
    await retryBtn.trigger('click');
    await settle();
    expect(fakeTransport.createCalls).toHaveLength(2);
    expect(w.find('[data-testid="wfaw-error"]').exists()).toBe(false);
    expect(w.find('.wf-block[data-block-type="dataTable"]').exists()).toBe(true);
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已完成');
  });
});

describe('WorkflowAiWorkspace：命令面板（Ctrl+K）', () => {
  beforeEach(() => {
    fakeTransport.reset();
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('Ctrl+K 打开面板，搜索过滤，Enter 执行快捷任务（handoff 零触网），Esc 关闭', async () => {
    const w = mountWorkspace();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    await nextTick();
    expect(w.find('.wfaw-palette').exists()).toBe(true);

    const input = w.find('.wfaw-palette-input');
    await input.setValue('审批通过');
    await nextTick();
    const itemLabels = w.findAll('.wfaw-palette-item').map(item => item.text());
    expect(itemLabels.length).toBeGreaterThan(0);
    expect(itemLabels[0]).toContain('审批通过');

    await input.trigger('keydown', { key: 'Enter' });
    await settle();
    expect(w.find('.wfaw-palette').exists()).toBe(false);
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(fakeTransport.totalCalls).toBe(0);
    expect(w.find('.wf-block[data-block-type="approvalCard"]').exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    await nextTick();
    expect(w.find('.wfaw-palette').exists()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(w.find('.wfaw-palette').exists()).toBe(false);
  });
});

import { nextTick } from 'vue';
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WorkflowAiWorkspace from '../workspace/WorkflowAiWorkspace.vue';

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

const TODO_SUCCESS = {
  status: 'SUCCESS',
  action: 'workflow.todo.list',
  invocationId: 501,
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

function findButton(w: VueWrapper, text: string) {
  return w.findAll('button').find(btn => btn.text().trim() === text);
}

describe('WorkflowAiWorkspace：欢迎区 / 快捷任务 / 兜底入口', () => {
  const openSpy = vi.fn();
  const originalOpen = window.open;

  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
    openSpy.mockReset();
    // 20261229-chenweihua：经典入口改为 window.open 新窗口打开，测试桩替换浏览器原生 open
    window.open = openSpy as unknown as typeof window.open;
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    window.open = originalOpen;
  });

  it('首屏展示欢迎语、快捷任务、输入框与全部流程页面入口', () => {
    const w = mountWorkspace();
    expect(w.text()).toContain('你好，我可以帮你办理流程');
    expect(w.findAll('.wfaw-quick-btn').length).toBe(6);
    expect(w.find('.wfaw-input').exists()).toBe(true);
    expect(w.find('.wfaw-sidebar').exists()).toBe(true);
    expect(w.find('.wfaw-context').exists()).toBe(true);
    expect(findButton(w, '全部流程页面')).toBeTruthy();
  });

  it('全部流程页面列出既有经典路由，点击菜单项在新窗口无导航打开，不覆盖当前窗口', async () => {
    const w = mountWorkspace();
    await findButton(w, '全部流程页面')!.trigger('click');
    const items = w.findAll('.wfaw-pages-item');
    expect(items.length).toBeGreaterThanOrEqual(6);
    const labels = items.map(item => item.text());
    expect(labels.some(text => text.includes('待办任务'))).toBe(true);
    await items[0].trigger('click');
    expect(openSpy).toHaveBeenCalledWith(`${window.location.origin}/workflow/workflow/task?_full=1`, '_blank');
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('侧栏经典页面入口在新窗口无导航打开，不覆盖当前窗口', async () => {
    const w = mountWorkspace();
    const link = w.findAll('.wfaw-link-btn').find(btn => btn.text() === '待办任务')!;
    await link.trigger('click');
    expect(openSpy).toHaveBeenCalledWith(`${window.location.origin}/workflow/workflow/task?_full=1`, '_blank');
    expect(mocks.push).not.toHaveBeenCalled();
  });
});

describe('WorkflowAiWorkspace：真实 Action 运行与块渲染', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('点击「查看我的待办」→ 调用真实 invokeAction → 渲染块与完成状态 → 记录最近任务', async () => {
    mocks.invokeAction.mockResolvedValueOnce(TODO_SUCCESS);
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-todo"]').trigger('click');
    await settle();

    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(mocks.invokeAction.mock.calls[0][0]).toMatchObject({ action: 'workflow.todo.list', args: {} });
    expect(w.find('.wf-block[data-block-type="kpiGrid"]').exists()).toBe(true);
    expect(w.find('.wf-block[data-block-type="dataTable"]').exists()).toBe(true);
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已完成');
    expect(w.findAll('.wfaw-session')).toHaveLength(1);
    expect(w.text()).toContain('请假审批');
    expect(w.text()).toContain('workflow-deterministic-rule-v1');
  });

  it('表格行操作「查看详情」通过 ask 再次驱动 inst.detail 查询', async () => {
    mocks.invokeAction.mockResolvedValueOnce(TODO_SUCCESS).mockResolvedValueOnce({
      status: 'SUCCESS',
      invocationId: 502,
      result: {
        instance: {
          instId: 'INST-1',
          name: '请假审批',
          processName: '请假流程',
          sn: 'SN-1',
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
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-todo"]').trigger('click');
    await settle();
    const detailBtn = w
      .findAll('.wf-block[data-block-type="dataTable"] tbody button')
      .find(btn => btn.text() === '查看详情')!;
    await detailBtn.trigger('click');
    await settle();
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    expect(mocks.invokeAction.mock.calls[1][0]).toMatchObject({
      action: 'workflow.inst.detail',
      args: { instId: 'INST-1' }
    });
    expect(w.find('.wf-block[data-block-type="timeline"]').exists()).toBe(true);
    expect(w.findAll('.wfaw-session')).toHaveLength(2);
  });

  it('L3 快捷任务「审批通过（转人工）」不触发 invokeAction，只渲染 handoff 审批卡与经典页引导', async () => {
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-approve"]').trigger('click');
    await settle();

    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(mocks.confirmActionHitl).not.toHaveBeenCalled();
    const card = w.find('.wf-block[data-block-type="approvalCard"]');
    expect(card.exists()).toBe(true);
    expect(
      card.attributes('data-approval-state') ?? card.find('[data-approval-state]').attributes('data-approval-state')
    ).toBe('handoff');
    expect(card.text()).toContain('去经典页面办理');
    expect(card.text()).not.toContain('确认参数并提交');
    expect(card.text()).not.toContain('审批通过并执行');
    expect(w.find('.wf-block[data-block-type="nextActions"]').exists()).toBe(true);
  });

  it('L2 写操作快捷任务：生成确认单提案（不触网），点击拒绝后不执行写入', async () => {
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-start"]').trigger('click');
    await settle();

    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('等待确认参数');
    let card = w.find('.wf-block[data-block-type="approvalCard"]');
    expect(card.attributes('data-block-ready')).toBe('true');
    expect(card.find('[data-approval-state="pending_confirmation"]').exists()).toBe(true);
    expect(card.text()).toContain('确认参数并提交');
    expect(card.text()).toContain('拒绝');
    // 上下文检查器展示待确认提案
    expect(w.find('.wfaw-context').text()).toContain('workflow.instance.start');

    const rejectBtn = card.findAll('button').find(btn => btn.text() === '拒绝')!;
    await rejectBtn.trigger('click');
    await settle();
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(mocks.confirmActionHitl).not.toHaveBeenCalled();
    card = w.find('.wf-block[data-block-type="approvalCard"]');
    expect(card.find('[data-approval-state="rejected"]').exists()).toBe(true);
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已完成');
    expect(w.text()).toContain('已拒绝，未执行写操作');
  });

  it('待确认提案可取消：状态变为已取消且不触网', async () => {
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-start"]').trigger('click');
    await settle();
    const cancelBtn = w.find('button[aria-label="取消当前任务"]');
    expect(cancelBtn.exists()).toBe(true);
    await cancelBtn.trigger('click');
    await settle();
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已取消');
    expect(w.find('.wf-block[data-block-type="approvalCard"] [data-approval-state="cancelled"]').exists()).toBe(true);
  });

  it('网关失败时展示错误与重试出口，重试后成功', async () => {
    mocks.invokeAction
      .mockResolvedValueOnce({ status: 'FAILED', code: 'ACTION_FORBIDDEN', message: '无权限查看待办' })
      .mockResolvedValueOnce(TODO_SUCCESS);
    const w = mountWorkspace();
    await w.find('.wfaw-quick-btn[data-quick-id="quick-todo"]').trigger('click');
    await settle();
    const errorBox = w.find('[data-testid="wfaw-error"]');
    expect(errorBox.exists()).toBe(true);
    expect(errorBox.text()).toContain('ACTION_FORBIDDEN');
    expect(errorBox.text()).toContain('无权限查看待办');

    const retryBtn = errorBox.findAll('button').find(btn => btn.text() === '重试')!;
    await retryBtn.trigger('click');
    await settle();
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    expect(w.find('[data-testid="wfaw-error"]').exists()).toBe(false);
    expect(w.find('.wf-block[data-block-type="dataTable"]').exists()).toBe(true);
    expect(w.find('[data-testid="wfaw-stage"]').text()).toBe('已完成');
  });
});

describe('WorkflowAiWorkspace：命令面板（Ctrl+K）', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('Ctrl+K 打开面板，搜索过滤，Enter 执行快捷任务，Esc 关闭', async () => {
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
    expect(w.find('.wf-block[data-block-type="approvalCard"]').exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    await nextTick();
    expect(w.find('.wfaw-palette').exists()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(w.find('.wfaw-palette').exists()).toBe(false);
  });
});

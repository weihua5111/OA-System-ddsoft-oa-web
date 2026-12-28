/**
 * workbench/index.vue —— 派单工作台（待受理/待派单/超时预警三 Tab + 派单面板 + 催办）。
 *
 * 为什么这些用例值得存在：
 *   - Tab 取值直接决定后端 status 过滤：切 Tab 必须重置到第 1 页并关掉上一个单的派单面板，
 *     否则会把上一单的候选带到新 Tab 下，造成「派错单」。
 *   - 派单面板走的是**只读**的 /dispatch/candidates；候选命中原因由后端聚合，前端只展示。
 *     这里断言调用参数形状（orderId 走 params）与手动派单的 body。
 *   - 每个写接口都有三条路径（成功 / res.error / reject），失败必须保留面板让派单员重试，
 *     不能静默关掉。四个防御性守卫（无面板/无转派目标/无催办目标/无 taskId）UI 上不可达，
 *     直接调用以固化早退契约。
 *   - 页签文案要走配置兜底（wb_ 前缀），未配置的键不能把内部键名渲染到界面。
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/workbench/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchWorkbenchPending: vi.mocked(rsv.fetchWorkbenchPending),
    fetchDispatchCandidates: vi.mocked(rsv.fetchDispatchCandidates),
    manualDispatch: vi.mocked(rsv.manualDispatch),
    transferOrder: vi.mocked(rsv.transferOrder),
    urgeWorkbenchTask: vi.mocked(rsv.urgeWorkbenchTask),
    acceptOrder: vi.mocked(rsv.acceptOrder),
    autoDispatch: vi.mocked(rsv.autoDispatch)
  };
}

// 预热模块图：SFC 及其依赖首次 transform 很重，放在模块加载期完成，
// 避免第一个用例顶到 10s testTimeout；helper 里的 import 即为缓存命中。
await import('@/views/_business/reservation/workbench/index.vue');
await import('@/service/api/reservation');

/** 打开某一行的派单面板（行内最后一个按钮是「派单」） */
async function openPanel(wrapper: Awaited<ReturnType<typeof mountPage>>, rowIndex = 0) {
  await wrapper.findAll('.rsv-wb__row-inner')[rowIndex].findAll('.n-button').at(-1)!.trigger('click');
  await flushPromises();
}

function buttonByText(wrapper: Awaited<ReturnType<typeof mountPage>>, text: string) {
  return wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === text);
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
  // 只清调用记录；各用例自行设置实现，避免在 hook 里动态 import 触发模块 transform 超时
  vi.clearAllMocks();
});

describe('workbench 派单工作台', () => {
  it('挂载即按默认 Tab 拉待办；行内按数据决定超时标签与催办按钮', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk(
        [
          {
            id: 'o1',
            orderNo: 'R1',
            serviceName: '上门维修',
            applicantName: '张三',
            deptName: '后勤',
            slaResolveAt: '2026-10-09 12:00',
            taskId: 't1'
          },
          { id: 'o2', orderNo: 'R2', serviceName: '会议室', createTime: 'x' }
        ],
        2
      ) as never
    );

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, tab: 'pending_dispatch' });
    const rows = wrapper.findAll('.rsv-wb__row');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('上门维修');
    expect(rows[0].text()).toContain('R1');
    // 每行都有状态标签；仅第一行带 slaResolveAt → 额外预警标签；只有带 taskId 才有催办
    expect(rows[0].findComponent({ name: 'NTag' }).exists()).toBe(true);
    expect(rows[1].findComponent({ name: 'NTag' }).exists()).toBe(true);
    expect(rows[0].find('.rsv-wb__row-acts').findComponent({ name: 'NTag' }).exists()).toBe(true);
    expect(rows[1].find('.rsv-wb__row-acts').findComponent({ name: 'NTag' }).exists()).toBe(false);
    expect(buttonByText(rows[0], '催办')).toBeTruthy();
    expect(buttonByText(rows[1], '催办')).toBeUndefined();
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);

    // 三个 Tab 文案走配置档，不是内部键名
    const panes = wrapper.findAllComponents({ name: 'NTabPane' });
    expect(panes.map(p => p.props('tab'))).toEqual(['待受理', '待派单', '超时预警']);

    wrapper.unmount();
  });

  it('列表为空渲染空态；响应缺 rows/total 时回落 [] 与 0，页码分母兜底为 1', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(ok({}) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAll('.rsv-wb__row')).toHaveLength(0);
    expect(wrapper.find('.rsv-wb__pager').text()).toContain('1 / 1');

    wrapper.unmount();
  });

  it('响应 data 为 null 时同样回落为空表', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    wrapper.unmount();
  });

  it('待办接口 reject 时吞异常、清空列表并留日志', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockRejectedValue(new Error('net'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[workbench] load failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    wrapper.unmount();
  });

  it('切换 Tab 重置到第 1 页、重新拉取并关闭已打开的派单面板', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(ok([]) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(true);

    a.fetchWorkbenchPending.mockClear();
    // NTabs stub 固定派发 update:value
    await wrapper.find('.n-tabs__switch').trigger('click');
    await flushPromises();

    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, tab: '__next__' });
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(false);
    wrapper.unmount();
  });

  it('打开面板拉只读候选并展示命中原因；点候选派单成功后关面板并刷新', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(
      ok([
        { userId: 'u1', userName: '李四', loadToday: 3, matchReason: '能力匹配' },
        { userId: 'u2', userName: '王五', loadToday: 1, matchReason: '负载最低' }
      ]) as never
    );
    a.manualDispatch.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);

    expect(a.fetchDispatchCandidates).toHaveBeenCalledWith('o1');
    expect(wrapper.find('.rsv-wb__panel-title').text()).toBe('R1');
    const cands = wrapper.findAll('.rsv-wb__cand');
    expect(cands).toHaveLength(2);
    expect(cands[0].text()).toContain('李四');
    expect(cands[0].text()).toContain('能力匹配');
    expect(cands[0].text()).toContain('3');

    a.fetchWorkbenchPending.mockClear();
    await cands[0].find('.n-button').trigger('click');
    await flushPromises();

    expect(a.manualDispatch).toHaveBeenCalledWith({ orderId: 'o1', providerUserId: 'u1' });
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(false);
    expect(a.fetchWorkbenchPending).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('候选加载中展示 NSpin，返回空 data 时回落空候选', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    let release: (v: unknown) => void = () => {};
    a.fetchDispatchCandidates.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);
    expect(wrapper.findComponent({ name: 'NSpin' }).exists()).toBe(true);

    release(ok(null));
    await flushPromises();
    expect(wrapper.findComponent({ name: 'NSpin' }).exists()).toBe(false);
    expect(wrapper.findAll('.rsv-wb__cand')).toHaveLength(0);
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(true);

    wrapper.unmount();
  });

  it('候选接口 reject 时吞异常、候选清空但面板仍在', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockRejectedValue(new Error('boom'));

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);

    expect(errSpy).toHaveBeenCalledWith('[workbench] load candidates failed:', expect.any(Error));
    expect(wrapper.findAll('.rsv-wb__cand')).toHaveLength(0);
    wrapper.unmount();
  });

  it('派单业务错误不关面板；接口 reject 进 catch 留日志', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(
      ok([{ userId: 'u1', userName: 'x', loadToday: 0, matchReason: 'r' }]) as never
    );
    a.manualDispatch.mockResolvedValue(fail('conflict') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);

    await wrapper.find('.rsv-wb__cand .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(true);

    a.manualDispatch.mockRejectedValue(new Error('net'));
    await wrapper.find('.rsv-wb__cand .n-button').trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[workbench] dispatch failed:', expect.any(Error));
    wrapper.unmount();
  });

  it('未打开面板时派单早退（防御性守卫）', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    // UI 上派单按钮只在面板内渲染，这里直接调用以固化「无面板不打接口」的契约
    await (wrapper.vm as unknown as { dispatchTo: (id: string) => Promise<void> }).dispatchTo('u1');

    expect(a.manualDispatch).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('转派：展开表单填目标与原因后提交成功，关面板并刷新', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(ok([]) as never);
    a.transferOrder.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);

    // 再点一次可收起，覆盖 showTransfer 双向切换
    await wrapper.find('.rsv-wb__transfer-btn').trigger('click');
    expect(wrapper.find('.rsv-wb__transfer').exists()).toBe(true);
    await wrapper.find('.rsv-wb__transfer-btn').trigger('click');
    expect(wrapper.find('.rsv-wb__transfer').exists()).toBe(false);
    await wrapper.find('.rsv-wb__transfer-btn').trigger('click');

    const inputs = wrapper.findAll('.rsv-wb__transfer .n-input');
    await inputs[0].setValue('u9');
    await inputs[1].setValue('手上有空');
    await wrapper.find('.rsv-wb__transfer .n-button').trigger('click');
    await flushPromises();

    expect(a.transferOrder).toHaveBeenCalledWith({ orderId: 'o1', toUserId: 'u9', reason: '手上有空' });
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(false);
    wrapper.unmount();
  });

  it('转派未填目标时早退，不打接口', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(ok([]) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);
    await wrapper.find('.rsv-wb__transfer-btn').trigger('click');
    await wrapper.find('.rsv-wb__transfer .n-button').trigger('click');
    await flushPromises();

    expect(a.transferOrder).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('转派业务错误保持面板；reject 进 catch 留日志', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(ok([]) as never);
    a.transferOrder.mockResolvedValue(fail('no permission') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);
    await wrapper.find('.rsv-wb__transfer-btn').trigger('click');
    await wrapper.findAll('.rsv-wb__transfer .n-input')[0].setValue('u9');
    await wrapper.find('.rsv-wb__transfer .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(true);

    a.transferOrder.mockRejectedValue(new Error('net'));
    await wrapper.find('.rsv-wb__transfer .n-button').trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[workbench] transfer failed:', expect.any(Error));
    wrapper.unmount();
  });

  it('未打开面板时转派早退（防御性守卫）', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await (wrapper.vm as unknown as { doTransfer: () => Promise<void> }).doTransfer();

    expect(a.transferOrder).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('催办：行内打开弹窗，填原因确认成功后关闭', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's', taskId: 't1' }], 1) as never
    );
    a.urgeWorkbenchTask.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await buttonByText(wrapper, '催办')!.trigger('click');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(true);
    expect(wrapper.find('.rsv-wb__urge-tip').text()).toContain('R1');

    await wrapper.find('.rsv-wb__urge-input').setValue('请尽快处理');
    await buttonByText(wrapper, '确认')!.trigger('click');
    await flushPromises();

    expect(a.urgeWorkbenchTask).toHaveBeenCalledWith('t1', '请尽快处理');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);
    wrapper.unmount();
  });

  it('催办业务错误保持弹窗；reject 进 catch 且 finally 复位 loading', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's', taskId: 't1' }], 1) as never
    );
    a.urgeWorkbenchTask.mockResolvedValue(fail('locked') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await buttonByText(wrapper, '催办')!.trigger('click');
    await buttonByText(wrapper, '确认')!.trigger('click');
    await flushPromises();
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(true);

    a.urgeWorkbenchTask.mockRejectedValue(new Error('net'));
    await buttonByText(wrapper, '确认')!.trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[workbench] urge failed:', expect.any(Error));
    // finally 里复位 loading：按钮不应卡在 loading
    expect(buttonByText(wrapper, '确认')!.props('loading')).toBe(false);
    wrapper.unmount();
  });

  it('催办守卫：无目标或缺 taskId 时早退，不打接口', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    const vm = wrapper.vm as unknown as {
      confirmUrge: () => Promise<void>;
      openUrge: (o: Record<string, unknown>) => void;
    };

    await vm.confirmUrge(); // 无催办目标
    vm.openUrge({ id: 'o1', orderNo: 'R1', serviceName: 's' }); // 有目标但无 taskId
    await vm.confirmUrge();

    expect(a.urgeWorkbenchTask).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('弹窗取消按钮与关闭事件都会清空催办目标', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's', taskId: 't1' }], 1) as never
    );

    const wrapper = await mountPage();
    await flushPromises();
    const modal = wrapper.findComponent({ name: 'NModal' });

    await buttonByText(wrapper, '催办')!.trigger('click');
    expect(modal.props('show')).toBe(true);

    // update:show=true 不清目标（只有关闭才清）
    modal.vm.$emit('update:show', true);
    await flushPromises();
    expect(modal.props('show')).toBe(true);

    // 取消按钮
    await buttonByText(wrapper, '取消预约')!.trigger('click');
    await flushPromises();
    expect(modal.props('show')).toBe(false);

    // 关闭事件
    await buttonByText(wrapper, '催办')!.trigger('click');
    modal.vm.$emit('update:show', false);
    await flushPromises();
    expect(modal.props('show')).toBe(false);

    wrapper.unmount();
  });

  it('分页：首页禁「上一页」、末页禁「下一页」，翻页携带页码重新拉取', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();
    const prev = () => wrapper.findAll('.rsv-wb__pager .n-button')[0];
    const next = () => wrapper.findAll('.rsv-wb__pager .n-button')[1];

    expect(prev().attributes('disabled')).toBeDefined();
    expect(next().attributes('disabled')).toBeUndefined();

    await next().trigger('click');
    await flushPromises();
    await next().trigger('click');
    await flushPromises(); // 第 3 页 = 末页（ceil(25/10)=3）
    expect(wrapper.find('.rsv-wb__pager').text()).toContain('3 / 3');
    expect(next().attributes('disabled')).toBeDefined();

    a.fetchWorkbenchPending.mockClear();
    await prev().trigger('click');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 2, pageSize: 10, tab: 'pending_dispatch' });
    expect(prev().attributes('disabled')).toBeUndefined();
    wrapper.unmount();
  });

  it('面板右上角关闭按钮清空面板', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(ok([]) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(true);

    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text() === '×')!
      .trigger('click');
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(false);
    wrapper.unmount();
  });

  it('页签文案走 wb_ 配置档；未配置的 tab 回落原始键名', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    const vm = wrapper.vm as unknown as { tabName: (tab: string) => string };

    expect(vm.tabName('pending_accept')).toBe('待受理');
    // 未配置 → t('nav', tab) 原样返回，不能把 wb_ 前缀键泄漏到界面
    expect(vm.tabName('unknown_tab')).toBe('unknown_tab');
    wrapper.unmount();
  });

  it('受理成功刷新；驳回需填原因并按 accepted:false + comment 提交', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's', status: 'submitted' }], 1) as never
    );
    a.acceptOrder.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();
    a.fetchWorkbenchPending.mockClear();

    await buttonByText(wrapper, '受理')!.trigger('click');
    await flushPromises();
    expect(a.acceptOrder).toHaveBeenCalledWith({ id: 'o1', accepted: true });
    expect(a.fetchWorkbenchPending).toHaveBeenCalledTimes(1);

    await buttonByText(wrapper, '驳回')!.trigger('click');
    expect(wrapper.find('.rsv-wb__reject-input').exists()).toBe(true);
    // 未填原因不发请求
    await buttonByText(wrapper, '确认驳回')!.trigger('click');
    await flushPromises();
    expect(a.acceptOrder).toHaveBeenCalledTimes(1);

    await wrapper.find('.rsv-wb__reject-input').setValue('信息不全');
    await buttonByText(wrapper, '确认驳回')!.trigger('click');
    await flushPromises();
    expect(a.acceptOrder).toHaveBeenLastCalledWith({ id: 'o1', accepted: false, comment: '信息不全' });
    expect(a.fetchWorkbenchPending).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('受理与驳回接口 reject 时进 catch 留日志且不卡加载态', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's', status: 'submitted' }], 1) as never
    );
    a.acceptOrder.mockReset().mockRejectedValueOnce(new Error('net'));

    const wrapper = await mountPage();
    await flushPromises();

    await buttonByText(wrapper, '受理')!.trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[workbench] accept failed:', expect.any(Error));

    a.acceptOrder.mockReset().mockRejectedValueOnce(new Error('net2'));
    await buttonByText(wrapper, '驳回')!.trigger('click');
    await wrapper.find('.rsv-wb__reject-input').setValue('信息不全');
    await buttonByText(wrapper, '确认驳回')!.trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[workbench] reject failed:', expect.any(Error));
    expect(wrapper.find('.rsv-wb__reject-input').exists()).toBe(true);
    wrapper.unmount();
  });

  it('自动派单按 outcome 提示并刷新；业务错误时保留面板', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    a.fetchDispatchCandidates.mockResolvedValue(ok([]) as never);
    a.autoDispatch.mockResolvedValueOnce(fail('rule down') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await openPanel(wrapper);
    await wrapper.find('.rsv-wb__auto').trigger('click');
    await flushPromises();
    expect(a.autoDispatch).toHaveBeenCalledWith('o1');
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(true);

    a.fetchWorkbenchPending.mockClear();
    a.autoDispatch.mockResolvedValueOnce(ok({ outcome: 'assigned', providerName: '李四' }) as never);
    await wrapper.find('.rsv-wb__auto').trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-wb__panel').exists()).toBe(false);
    expect(a.fetchWorkbenchPending).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('行内「查看详情」跳详情；搜索带 keyword，清空后去掉 keyword', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([{ id: 'o1', orderNo: 'R1', serviceName: 's' }], 1) as never);
    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-wb__detail').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=o1');

    a.fetchWorkbenchPending.mockClear();
    await wrapper.find('.rsv-wb__search').setValue('维修');
    await buttonByText(wrapper, '查询')!.trigger('click');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({
      pageNum: 1,
      pageSize: 10,
      tab: 'pending_dispatch',
      keyword: '维修'
    });

    await buttonByText(wrapper, '清空')!.trigger('click');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, tab: 'pending_dispatch' });
    wrapper.unmount();
  });

  it('KPI 并发统计三个页签数量，并展示在统计卡', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockImplementation(((params: { tab: string }) => {
      const totals: Record<string, number> = { pending_accept: 4, pending_dispatch: 7, sla_warn: 2 };
      return Promise.resolve(pageOk([], totals[params.tab] ?? 0));
    }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 1, tab: 'pending_accept' });
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 1, tab: 'sla_warn' });
    const stats = wrapper.findAll('.rsv-wb__kpi');
    expect(stats).toHaveLength(3);
    expect(stats[0].find('.rsv-stat__value').text()).toBe('4');
    expect(stats[1].find('.rsv-stat__value').text()).toBe('7');
    expect(stats[2].find('.rsv-stat__value').text()).toBe('2');
    wrapper.unmount();
  });
});

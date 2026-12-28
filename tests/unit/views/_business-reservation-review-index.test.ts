/**
 * reservation/review/index.vue —— 评价页。
 *
 * 覆盖点：
 *   - 挂载默认五星、5 个快捷标签、提交按钮文案走门户兜底
 *   - 打分/文本/匿名开关/标签多选回写并原样带进 submitReview payload
 *   - 提交成功进入反馈态（不自动跳转），可返回订单详情 / 再评一条
 *   - URL 无 orderId 回落空串；未带 orderId 时拉取 result_confirmed/completed 订单并可选择跳转
 *   - 业务错误（res.error）拦截并展示错误文案；接口 reject 吞异常、留日志且不跳转
 *   - submitting 守卫防重入；带 orderId 时拉详情展示服务信息，失败容错；订单列表失败/空态
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/review/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const { routerBack, routerPush } = await import('./reservation-harness');
  return {
    submitReview: vi.mocked(rsv.submitReview),
    fetchOrderDetail: vi.mocked(rsv.fetchOrderDetail),
    fetchOrderPage: vi.mocked(rsv.fetchOrderPage),
    routerBack,
    routerPush
  };
}

/** 快捷标签 chip 组件（按所在容器过滤，避免与订单状态 StatusTag 里的 NTag 混淆） */
function tagChips(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  return wrapper.findAllComponents({ name: 'NTag' }).filter(t => t.element.closest('.rsv-review__tags'));
}

function submitButton(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  return wrapper.findComponent({ name: 'NButton' });
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  // API spy 是模块级单例，不清调用记录会跨用例累加
  vi.clearAllMocks();
  errSpy.mockClear();
});

// 预热：把首次 SFC transform 成本挪出用例，否则首个用例会撞 10s testTimeout
beforeAll(async () => {
  await import('@/views/_business/reservation/review/index.vue');
}, 60_000);

describe('review 评价页', () => {
  it('挂载即渲染默认五星、五个快捷标签与「评价」按钮（文案走门户兜底）', async () => {
    routeState.query.orderId = 'O1';
    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NRate' }).props('value')).toBe(5);
    expect(tagChips(wrapper)).toHaveLength(5);
    expect(wrapper.find('.rsv-review__score-text').text()).toBe('非常满意');
    // t('action','review') → booking 兜底档的「评价」
    expect(submitButton(wrapper).text()).toBe('评价');
  });

  it('打分/文本/匿名开关/标签都回写本地状态，并原样带进提交 payload', async () => {
    routeState.query.orderId = 'O2';
    const { submitReview, routerBack, routerPush } = await api();
    submitReview.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    wrapper.findComponent({ name: 'NRate' }).vm.$emit('update:value', 4);
    await flushPromises();
    expect(wrapper.find('.rsv-review__score-text').text()).toBe('满意');

    await wrapper.find('.n-input').setValue('很满意');
    await wrapper.find('.n-switch').setValue(true);

    // 同一标签点两次：先加入再移除（覆盖 toggleTag 的 if 分支）；
    // 另一个标签点一次：覆盖 else 分支
    const tags = tagChips(wrapper);
    tags[0].vm.$emit('update:checked');
    tags[0].vm.$emit('update:checked');
    tags[1].vm.$emit('update:checked');
    await flushPromises();

    await submitButton(wrapper).trigger('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledWith({
      orderId: 'O2',
      score: 4,
      tags: ['响应及时'],
      content: '很满意',
      anonymous: true
    });
    // 成功进入反馈态，不再自动 router.back
    expect(routerBack).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-review__done').exists()).toBe(true);
    expect(wrapper.text()).toContain('评价已提交');
    expect(wrapper.text()).toContain('本次评分');

    // 反馈态「返回订单详情」跳回订单详情
    const backBtn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '返回订单详情')!;
    await backBtn.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=O2');
  });

  it('点击 NTag 的 update:checked 也能切换标签（真实 NaiveUI 事件路径）', async () => {
    routeState.query.orderId = 'O2b';
    const { submitReview } = await api();
    submitReview.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const tags = tagChips(wrapper);
    tags[0].vm.$emit('update:checked');
    tags[2].vm.$emit('update:checked');
    await flushPromises();
    await submitButton(wrapper).trigger('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledWith(expect.objectContaining({ tags: ['服务专业', '环境整洁'] }));
  });

  it('URL 上没有 orderId 时回落空串，不会把 undefined 发给后端', async () => {
    const { submitReview, fetchOrderPage } = await api();
    submitReview.mockResolvedValue(ok(null) as never);
    fetchOrderPage.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await submitButton(wrapper).trigger('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledWith(expect.objectContaining({ orderId: '' }));
  });

  it('提交接口抛错时吞掉异常、留日志、展示错误文案且不进入成功态', async () => {
    routeState.query.orderId = 'O3';
    const { submitReview, routerBack } = await api();
    submitReview.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await submitButton(wrapper).trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[review] submit failed:', expect.any(Error));
    expect(routerBack).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-review__done').exists()).toBe(false);
    expect(wrapper.find('.rsv-review__error').text()).toContain('500');
  });

  it('提交进行中重入被 submitting 守卫拦住，只发一次请求', async () => {
    routeState.query.orderId = 'O4';
    const { submitReview } = await api();
    let release: (v: unknown) => void = () => {};
    submitReview.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();
    const btn = submitButton(wrapper);
    // 第一次点击后 submitting=true，stub 会渲染成 disabled，DOM 点击不再冒泡，
    // 所以从实例派发来验证「守卫拦得住」这条分支
    btn.vm.$emit('click');
    await flushPromises();
    btn.vm.$emit('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
    expect(submitReview).toHaveBeenCalledTimes(1);
  });

  it('业务错误（res.error）被拦截：展示错误文案、保留表单且不进入成功态', async () => {
    routeState.query.orderId = 'O5';
    const { submitReview, routerBack } = await api();
    submitReview.mockResolvedValue(fail('duplicated') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await submitButton(wrapper).trigger('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledTimes(1);
    expect(routerBack).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-review__done').exists()).toBe(false);
    expect(wrapper.find('.rsv-review__error').text()).toBe('duplicated');
    // 表单仍在，便于直接重试
    expect(wrapper.find('.n-input').exists()).toBe(true);
  });

  it('带 orderId 时拉详情展示服务名/单号/状态，失败容错不阻塞评价', async () => {
    routeState.query.orderId = 'O6';
    const { fetchOrderDetail } = await api();
    fetchOrderDetail.mockResolvedValue(
      ok({
        id: 'O6',
        serviceName: '上门维修',
        orderNo: 'R20261020001',
        status: 'completed',
        slotTime: '2026-10-20T09:00:00'
      }) as never
    );

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchOrderDetail).toHaveBeenCalledWith('O6');
    const orderPanel = wrapper.find('.rsv-review__order-info');
    expect(orderPanel.exists()).toBe(true);
    expect(orderPanel.text()).toContain('上门维修');
    expect(orderPanel.text()).toContain('R20261020001');
    expect(orderPanel.text()).toContain('2026-10-20T09:00');
    expect(wrapper.text()).toContain('已完成');

    // 详情接口失败：只降级为未获取到订单信息，表单照常可用
    fetchOrderDetail.mockRejectedValueOnce(new Error('404'));
    routeState.query.orderId = 'O7';
    const w2 = await mountPage();
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[review] load order failed:', expect.any(Error));
    expect(w2.text()).toContain('未获取到订单信息（订单 O7）');
    expect(w2.findComponent({ name: 'NRate' }).exists()).toBe(true);
  });

  it('未带 orderId 时拉取待评价与已完成订单，去重后按选择带 orderId 重进', async () => {
    const { fetchOrderPage, routerPush } = await api();
    fetchOrderPage.mockImplementation((params: { status?: string }) => {
      if (params.status === 'result_confirmed') {
        return Promise.resolve(pageOk([{ id: 'A', orderNo: 'NO-A', serviceName: 'A服务' }], 1) as never);
      }
      return Promise.resolve(
        pageOk(
          [
            { id: 'B', orderNo: 'NO-B', serviceName: 'B服务' },
            { id: 'A', orderNo: 'NO-A', serviceName: 'A服务' }
          ],
          2
        ) as never
      );
    });

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, status: 'result_confirmed' });
    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, status: 'completed' });
    const select = wrapper.findComponent({ name: 'NSelect' });
    const options = select.props('options') as Array<{ label: string; value: string }>;
    // 同一订单在两个状态接口里都出现，按 id 去重
    expect(options.map(o => o.value)).toEqual(['A', 'B']);
    expect(options[0].label).toBe('NO-A · A服务');
    expect(wrapper.text()).toContain('仅展示状态为「待评价」或「已完成」的订单');

    select.vm.$emit('update:value', 'B');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/review', query: { orderId: 'B' } });

    // 空值不触发跳转
    routerPush.mockClear();
    select.vm.$emit('update:value', '');
    expect(routerPush).not.toHaveBeenCalled();
  });

  it('可评价订单列表为空展示空态，加载失败展示错误与重新加载', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.text()).toContain('暂无可评价订单');

    fetchOrderPage.mockRejectedValueOnce(new Error('500'));
    routeState.query = {};
    const w2 = await mountPage();
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[review] load orders failed:', expect.any(Error));
    expect(w2.text()).toContain('可评价订单加载失败');

    fetchOrderPage.mockClear();
    fetchOrderPage.mockResolvedValue(pageOk([{ id: 'C', orderNo: 'NO-C', serviceName: 'C服务' }], 1) as never);
    await w2.find('.rsv-review__linkbtn').trigger('click');
    await flushPromises();
    expect(fetchOrderPage).toHaveBeenCalledTimes(2);
    expect(w2.text()).toContain('仅展示状态为「待评价」或「已完成」的订单');
  });

  it('文字评价限制 500 字并实时计数；成功后可「再评一条」重置表单', async () => {
    routeState.query.orderId = 'O8';
    const { submitReview } = await api();
    submitReview.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const longText = '好'.repeat(520);
    await wrapper.find('.n-input').setValue(longText);
    await flushPromises();
    expect(wrapper.find('.rsv-review__counter').text()).toBe('500/500');
    expect((wrapper.find('.n-input').element as HTMLTextAreaElement).value).toHaveLength(500);

    await submitButton(wrapper).trigger('click');
    await flushPromises();
    expect(submitReview).toHaveBeenCalledWith(expect.objectContaining({ content: '好'.repeat(500) }));
    expect(wrapper.find('.rsv-review__done').exists()).toBe(true);

    const again = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '再评一条')!;
    await again.trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-review__done').exists()).toBe(false);
    expect(wrapper.findComponent({ name: 'NRate' }).props('value')).toBe(5);
    expect((wrapper.find('.n-input').element as HTMLTextAreaElement).value).toBe('');
  });

  it('未带 orderId 提交成功后的反馈按钮文案为「返回上一页」并调用 router.back', async () => {
    const { submitReview, fetchOrderPage, routerBack } = await api();
    submitReview.mockResolvedValue(ok(null) as never);
    fetchOrderPage.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.text()).toContain('未选择订单时提交无法关联到具体服务');
    await submitButton(wrapper).trigger('click');
    await flushPromises();

    const backBtn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '返回上一页')!;
    await backBtn.trigger('click');
    expect(routerBack).toHaveBeenCalledTimes(1);
  });
});

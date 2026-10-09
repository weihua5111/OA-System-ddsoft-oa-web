/**
 * reservation/review/index.vue —— 评价页。
 *
 * 为什么值得单测：
 *   本页 setup 里读 `route.query.orderId` 作为提交主键，任何入口（订单详情「去评价」）
 *   都靠它定位订单；若 orderId 回落成 undefined 就会 400。星级/标签/匿名开关是
 *   纯本地状态，只有真正 emit 才能验证它们被带进 submitReview 的 payload。
 *
 * 覆盖点：
 *   - orderId 有值 / 无值（`?? ''` 两条分支）
 *   - 标签 toggle 的加/删两条路径
 *   - 打分、文本框、匿名开关的 update:value 回写
 *   - 提交成功 → router.back()；提交抛错 → 吞异常留日志且不跳转
 *   - submitting 守卫：提交中重入只发一次请求
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, resetRouter, routeState } from './reservation-harness';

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
  const { routerBack } = await import('./reservation-harness');
  return { submitReview: vi.mocked(rsv.submitReview), routerBack };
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
  it('挂载即渲染默认五星、五个标签与「评价」按钮（文案走门户兜底）', async () => {
    routeState.query.orderId = 'O1';
    const wrapper = await mountPage();

    expect(wrapper.findComponent({ name: 'NRate' }).props('value')).toBe(5);
    expect(wrapper.findAllComponents({ name: 'NTag' })).toHaveLength(5);
    // t('action','review') → booking 兜底档的「评价」
    expect(wrapper.findComponent({ name: 'NButton' }).text()).toBe('评价');
  });

  it('打分/文本/匿名开关/标签都回写本地状态，并原样带进提交 payload', async () => {
    routeState.query.orderId = 'O2';
    const { submitReview, routerBack } = await api();
    submitReview.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();

    wrapper.findComponent({ name: 'NRate' }).vm.$emit('update:value', 4);
    await wrapper.find('.n-input').setValue('很满意');
    await wrapper.find('.n-switch').setValue(true);

    // 同一标签点两次：先加入再移除（覆盖 toggleTag 的 if 分支）；
    // 另一个标签点一次：覆盖 else 分支
    const tags = wrapper.findAllComponents({ name: 'NTag' });
    tags[0].vm.$emit('update:checked');
    tags[0].vm.$emit('update:checked');
    tags[1].vm.$emit('update:checked');
    await flushPromises();

    await wrapper.findComponent({ name: 'NButton' }).trigger('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledWith({
      orderId: 'O2',
      score: 4,
      tags: ['★★'],
      content: '很满意',
      anonymous: true
    });
    expect(routerBack).toHaveBeenCalledTimes(1);
  });

  it('URL 上没有 orderId 时回落空串，不会把 undefined 发给后端', async () => {
    const { submitReview } = await api();
    submitReview.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await wrapper.findComponent({ name: 'NButton' }).trigger('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledWith(expect.objectContaining({ orderId: '' }));
  });

  it('提交接口抛错时吞掉异常、留日志且不跳转（防 Uncaught in promise）', async () => {
    routeState.query.orderId = 'O3';
    const { submitReview, routerBack } = await api();
    submitReview.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await wrapper.findComponent({ name: 'NButton' }).trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[review] submit failed:', expect.any(Error));
    expect(routerBack).not.toHaveBeenCalled();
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
    const btn = wrapper.findComponent({ name: 'NButton' });
    // 第一次点击后 submitting=true，stub 会渲染成 disabled，DOM 点击不再冒泡，
    // 所以从实例派发来验证「守卫拦得住」这条分支
    btn.vm.$emit('click');
    await flushPromises();
    btn.vm.$emit('click');
    await flushPromises();

    expect(submitReview).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('业务错误（res.error）当前实现不拦截，仍按成功跳转', async () => {
    // 本页契约是「提交后返回」，错误由后端页面级处理；用 fail() 固化这一行为，
    // 避免后续改动无声改变跳转语义
    routeState.query.orderId = 'O5';
    const { submitReview, routerBack } = await api();
    submitReview.mockResolvedValue(fail('duplicated') as never);

    const wrapper = await mountPage();
    await wrapper.findComponent({ name: 'NButton' }).trigger('click');
    await flushPromises();

    expect(routerBack).toHaveBeenCalledTimes(1);
  });
});

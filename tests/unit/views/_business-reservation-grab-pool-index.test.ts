/**
 * reservation/grab-pool/index.vue —— 抢单池页。
 *
 * 为什么值得单测：
 *   本页有两个独立时钟——1s 的倒计时心跳与 30s 的池子刷新；倒计时到 0 必须
 *   同时禁用抢单按钮，否则用户会在已过期的单子上空点。claim 的守卫（防重复点击）、
 *   成功/失败都刷新列表、断网保留旧列表，都是审计修复过的行为，必须固化。
 *
 * 覆盖点：
 *   - load 成功（data 有值 / null 回落 []）、reject 进 catch 且不清屏
 *   - tick 对「有 remainSec」递减并 clamp 到 0，「无 remainSec」原样保留
 *   - fmt 的 `typeof sec !== 'number'` 回落 '--' 与 mm:ss 补零
 *   - claim 的 claimingId 守卫、成功提示（$message 注入 / 未注入）、
 *     业务错误不提示、reject 进 catch，且最终都重拉列表
 *   - onUnmounted 清掉两个 interval（卸载后不再有请求）
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, messageStub, mountRsv, ok, resetNotifiers, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

/** remainSec 覆盖三种形态：正常递减 / 已归零 / 后端未回（undefined） */
const POOL: Api.Reservation.GrabPoolItem[] = [
  { orderId: 'g1', orderNo: 'NO1', serviceName: '空调保养', slotTime: '10:00', grabDeadline: 'd1', remainSec: 65 },
  { orderId: 'g2', orderNo: 'NO2', serviceName: '保洁', slotTime: '11:00', grabDeadline: 'd2', remainSec: 0 },
  // 类型声明 remainSec 必填，但审计修复正是为「后端漏字段」兜底，这里显式构造缺失值
  {
    orderId: 'g3',
    orderNo: 'NO3',
    serviceName: '维修',
    slotTime: '12:00',
    grabDeadline: 'd3',
    remainSec: undefined as unknown as number
  }
];

async function mountPage() {
  const mod = await import('@/views/_business/reservation/grab-pool/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return { fetchGrabPool: vi.mocked(rsv.fetchGrabPool), claimGrab: vi.mocked(rsv.claimGrab) };
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  resetNotifiers();
  vi.clearAllMocks();
  errSpy.mockClear();
  vi.useFakeTimers();
});

// 预热：把首次 SFC transform 成本挪出用例，否则首个用例会撞 10s testTimeout
beforeAll(async () => {
  await import('@/views/_business/reservation/grab-pool/index.vue');
}, 60_000);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('grab-pool 抢单池页', () => {
  it('挂载即按 limit=50 拉池子，倒计时/类型/禁用态都对', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchGrabPool).toHaveBeenCalledWith(50);
    const tags = wrapper.findAllComponents({ name: 'NTag' });
    // 65s → 01:05；0 → 00:00；undefined → --
    expect(tags.map(t => t.text())).toEqual(['01:05', '00:00', '--']);
    // 归零的单子标灰，其余警示色
    expect(tags.map(t => t.props('type'))).toEqual(['warning', 'default', 'warning']);

    const buttons = wrapper.findAllComponents({ name: 'NButton' });
    expect(buttons[0].props('disabled')).toBe(false);
    // remainSec === 0 → 禁用抢单
    expect(buttons[1].props('disabled')).toBe(true);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);
  });

  it('心跳每秒递减倒计时，归零被 clamp 住、缺字段的行原样保留', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await vi.advanceTimersByTimeAsync(1000);
    await flushPromises();

    const tags = wrapper.findAllComponents({ name: 'NTag' });
    expect(tags[0].text()).toBe('01:04'); // 65 - 1
    expect(tags[1].text()).toBe('00:00'); // Math.max(0, -1) 兜住，不会出现负数
    expect(tags[2].text()).toBe('--'); // 无 remainSec 不做本地臆造
  });

  it('30s 刷新定时器会重新拉池子', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);

    await mountPage();
    await flushPromises();
    expect(fetchGrabPool).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30_000);
    await flushPromises();
    expect(fetchGrabPool).toHaveBeenCalledTimes(2);
  });

  it('抢单成功：提示「抢单」并立刻重拉池子（拿后端真值）', async () => {
    vi.stubGlobal('$message', messageStub);
    const { fetchGrabPool, claimGrab } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);
    claimGrab.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect(claimGrab).toHaveBeenCalledWith('g1');
    expect(messageStub.success).toHaveBeenCalledWith('抢单');
    expect(fetchGrabPool).toHaveBeenCalledTimes(2);
  });

  it('抢单成功但全局 $message 未注入时静默通过（可选链短路）', async () => {
    // 免登页/嵌入式宿主里 window.$message 可能不存在，不能因此抛错
    const { fetchGrabPool, claimGrab } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);
    claimGrab.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect(claimGrab).toHaveBeenCalledWith('g1');
    expect(fetchGrabPool).toHaveBeenCalledTimes(2);
  });

  it('抢单返回业务错误（已被抢走）时不弹成功提示，但同样刷新列表', async () => {
    vi.stubGlobal('$message', messageStub);
    const { fetchGrabPool, claimGrab } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);
    claimGrab.mockResolvedValue(fail('已被抢走') as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect(messageStub.success).not.toHaveBeenCalled();
    expect(fetchGrabPool).toHaveBeenCalledTimes(2);
  });

  it('抢单接口抛错进 catch 留日志，finally 复位 claimingId 后仍刷新', async () => {
    const { fetchGrabPool, claimGrab } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);
    claimGrab.mockRejectedValue(new Error('net'));

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[grab-pool] claim failed:', expect.any(Error));
    expect(fetchGrabPool).toHaveBeenCalledTimes(2);
    // claimingId 复位 → 按钮恢复可点
    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('disabled')).toBe(false);
  });

  it('抢单进行中重入被 claimingId 守卫拦住，只发一次请求', async () => {
    const { fetchGrabPool, claimGrab } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);
    let release: (v: unknown) => void = () => {};
    claimGrab.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();

    const btn = wrapper.findAllComponents({ name: 'NButton' })[0];
    // 首次点击后 claimingId 命中该行，按钮变 disabled，需从实例派发
    btn.vm.$emit('click');
    await flushPromises();
    btn.vm.$emit('click');
    await flushPromises();

    expect(claimGrab).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('池子接口 reject 时保留空列表、留日志且不冒泡', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockRejectedValue(new Error('offline'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[grab-pool] load failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('池子接口 data 为 null 时回落空数组', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAllComponents({ name: 'NCard' })).toHaveLength(0);
  });

  it('刷新按钮重拉池子；KPI 展示可抢/即将截止/已截止/平均剩余', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const stats = wrapper.findAll('.rsv-stat');
    expect(stats).toHaveLength(4);
    expect(stats[0].find('.rsv-stat__value').text()).toBe('3');
    expect(stats[1].find('.rsv-stat__value').text()).toBe('0');
    expect(stats[2].find('.rsv-stat__value').text()).toBe('1');
    expect(stats[3].find('.rsv-stat__value').text()).toBe('00:33');

    fetchGrabPool.mockClear();
    await wrapper.find('.rsv-grab__refresh').trigger('click');
    await flushPromises();
    expect(fetchGrabPool).toHaveBeenCalledWith(50);
  });

  it('卸载后两个定时器都被清掉，不再发起请求', async () => {
    const { fetchGrabPool } = await api();
    fetchGrabPool.mockResolvedValue(ok(POOL) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(fetchGrabPool).toHaveBeenCalledTimes(1);

    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(60_000);
    await flushPromises();
    expect(fetchGrabPool).toHaveBeenCalledTimes(1);
  });
});

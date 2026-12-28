/**
 * queue-screen/index.vue —— 排队叫号大屏。
 *
 * 这个页面的关键契约有三条，都值得单独立用例：
 *   1. 只调一次 `fetchQueueList()`，前端按 status 分三列（waiting/calling/passed），
 *      而不是像旧实现那样按 Tab 拉三次拿回同一份全量单；
 *   2. 断网（res.error / reject / 空响应）时必须**保留上次数据不清屏**，只挂离线标记，
 *      大屏挂在墙上没人去点刷新，清屏等于事故；
 *   3. 每 5 秒轮询，卸载必须 clearInterval，否则路由切走后定时器还在跑。
 *
 * 三列的条数上限（5/20/10）也顺带断言，防止以后有人手滑改大导致大屏溢出。
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

// 单文件首次 transform + 环境启动可能 10s+，放宽超时避免冷启动被判超时
vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 });

// 模块级只 spyOn 一次；beforeEach 里 mockClear，避免上一个用例的调用记录残留
const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/queue-screen/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const fn = vi.mocked(rsv.fetchQueueList);
  // mockReset 清掉上个用例留下的实现，避免 default mockResolvedValue 泄漏到本用例
  fn.mockReset();
  return { fetchQueueList: fn };
}

/** 造一条队列票号 */
function ticket(id: string, status: string, extra: Record<string, unknown> = {}) {
  return { id, ticketNo: `T${id}`, status, ...extra };
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
  // 只接管 setInterval/clearInterval，让 flushPromises 依赖的 setImmediate 仍是真实的
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('queue-screen 排队叫号大屏', () => {
  it('一次拉全量后按 status 分三列，超出上限截断；windowId 优先、queueType 兜底、都没有显示 --', async () => {
    const a = await api();
    const callingRows = [
      ticket('c1', 'calling', { windowId: 'W1' }),
      // 无 windowId 时回落 queueType
      ticket('c2', 'calling', { queueType: 'Q2' }),
      // 两者都没有 → '--'
      ticket('c3', 'calling'),
      ticket('c4', 'calling'),
      ticket('c5', 'calling'),
      ticket('c6', 'calling')
    ];
    const waitingRows = Array.from({ length: 21 }, (_, i) =>
      i === 0 ? ticket(`w${i}`, 'waiting', { queueType: 'Q1' }) : ticket(`w${i}`, 'waiting')
    );
    const passedRows = Array.from({ length: 11 }, (_, i) => ticket(`p${i}`, 'passed'));
    vi.mocked(a.fetchQueueList).mockResolvedValue(ok([...callingRows, ...waitingRows, ...passedRows]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 契约：只发一次请求，且不带参数
    expect(a.fetchQueueList).toHaveBeenCalledTimes(1);
    expect(a.fetchQueueList).toHaveBeenCalledWith();

    const cols = wrapper.findAll('.rsv-qs__col');
    expect(wrapper.findAll('.rsv-qs__calling')).toHaveLength(5); // 6 → 截断到 CALLING_LIMIT
    expect(cols[1].findAll('.rsv-qs__row')).toHaveLength(20); // 21 → WAITING_LIMIT
    expect(cols[2].findAll('.rsv-qs__row')).toHaveLength(10); // 11 → PASSED_LIMIT

    // 成功时不应有离线标记
    expect(wrapper.find('.rsv-qs__offline').exists()).toBe(false);

    const names = wrapper.findAll('.rsv-qs__name').map(n => n.text());
    expect(names).toContain('W1');
    expect(names).toContain('Q2');
    expect(names).toContain('--');

    // 文案走 COMMON_COPY 兜底链
    expect(wrapper.text()).toContain('排队叫号');
  });

  it('响应 data 为 null 时按空列表回落，三列各自渲染空态', async () => {
    const a = await api();
    vi.mocked(a.fetchQueueList).mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.rsv-qs__blank')).toHaveLength(3);
    expect(wrapper.find('.rsv-qs__offline').exists()).toBe(false);
  });

  it('轮询失败时挂离线标记但保留上一次数据，绝不清屏', async () => {
    const a = await api();
    vi.mocked(a.fetchQueueList).mockResolvedValueOnce(ok([ticket('c1', 'calling', { windowId: 'W1' })]) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.findAll('.rsv-qs__calling')).toHaveLength(1);
    expect(wrapper.find('.rsv-qs__offline').exists()).toBe(false);

    // 下一轮业务错误
    vi.mocked(a.fetchQueueList).mockResolvedValueOnce(fail('down') as never);
    await vi.advanceTimersByTimeAsync(5000);
    await flushPromises();

    expect(wrapper.find('.rsv-qs__offline').exists()).toBe(true);
    // 旧数据仍在，大屏不会变白
    expect(wrapper.findAll('.rsv-qs__calling')).toHaveLength(1);
  });

  it('接口 reject（flatRequest 会 re-throw）时进 catch：挂离线并留日志', async () => {
    const a = await api();
    vi.mocked(a.fetchQueueList).mockRejectedValue(new Error('net down'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[queue-screen] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-qs__offline').exists()).toBe(true);
    expect(wrapper.findAll('.rsv-qs__blank')).toHaveLength(3);
  });

  it('响应为 undefined（无 data 无 error）也按失败处理', async () => {
    const a = await api();
    vi.mocked(a.fetchQueueList).mockResolvedValue(undefined as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find('.rsv-qs__offline').exists()).toBe(true);
  });

  it('刷新按钮重拉列表；叫号/过号/重新排队分别调用对应接口并刷新', async () => {
    const a = await api();
    const rsv = await import('@/service/api/reservation');
    const call = vi.mocked(rsv.callQueue);
    const pass = vi.mocked(rsv.passQueue);
    call.mockReset().mockResolvedValue(ok(null) as never);
    pass.mockReset().mockResolvedValue(ok(null) as never);
    vi.mocked(a.fetchQueueList).mockResolvedValue(
      ok([
        ticket('c1', 'calling', { windowId: 'W1' }),
        ticket('w1', 'waiting', { windowId: 'W2' }),
        ticket('p1', 'passed', { windowId: 'W3' })
      ]) as never
    );

    const wrapper = await mountPage();
    await flushPromises();

    const refreshBtn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text().includes('刷新'));
    await refreshBtn!.trigger('click');
    await flushPromises();
    expect(a.fetchQueueList).toHaveBeenCalledTimes(2);

    await wrapper.find('.rsv-qs__col:nth-child(2) .rsv-qs__row-act').trigger('click');
    await flushPromises();
    expect(call).toHaveBeenCalledWith({ ticketNo: 'Tw1', windowId: 'W2' });

    const callingBtns = wrapper.findAll('.rsv-qs__calling .n-button');
    await callingBtns[0].trigger('click');
    await flushPromises();
    expect(pass).toHaveBeenCalledWith({ ticketNo: 'Tc1', policy: 'void' });

    await wrapper.findAll('.rsv-qs__calling .n-button')[1].trigger('click');
    await flushPromises();
    expect(pass).toHaveBeenLastCalledWith({ ticketNo: 'Tc1', policy: 'requeue' });

    await wrapper.find('.rsv-qs__col--passed .rsv-qs__row-act').trigger('click');
    await flushPromises();
    expect(pass).toHaveBeenLastCalledWith({ ticketNo: 'Tp1', policy: 'requeue' });
  });

  it('每 5 秒轮询一次；组件卸载后 clearInterval 停止轮询', async () => {
    const a = await api();
    vi.mocked(a.fetchQueueList).mockResolvedValue(ok([]) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(a.fetchQueueList).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(5000);
    await flushPromises();
    expect(a.fetchQueueList).toHaveBeenCalledTimes(2);

    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(5000);
    await flushPromises();
    // 卸载后定时器被清掉，不再请求
    expect(a.fetchQueueList).toHaveBeenCalledTimes(2);
  });
});

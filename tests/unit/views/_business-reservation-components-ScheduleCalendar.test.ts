/**
 * ScheduleCalendar.vue —— 受约人「我的日程」日历。
 * 覆盖：四 tab 并行拉取 + 并集去重、事件字段组装（状态色命中/未命中、endTime 缺省）、
 * 点事件跳详情（无 id 不跳）、拉取失败清空、空态。
 *
 * 等待策略：`load()` 里是 Promise.all + 一次赋值，微任务要跑几轮才落定，
 * 单次 nextTick 不够；统一用「等 3 次调用 + flushPromises」把状态等稳。
 */
import { h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as rsvApi from '@/service/api/reservation';
import ScheduleCalendar from '@/views/_business/reservation/components/ScheduleCalendar.vue';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@fullcalendar/vue3', () => ({
  default: {
    name: 'FullCalendar',
    props: ['options'],
    setup: () => () => h('div', { class: 'fc' })
  }
}));
vi.mock('@fullcalendar/daygrid', () => ({ default: { name: 'dayGrid' } }));
vi.mock('@fullcalendar/timegrid', () => ({ default: { name: 'timeGrid' } }));
vi.mock('@fullcalendar/interaction', () => ({ default: { name: 'interaction' } }));

const order = (over: Record<string, unknown> = {}) => ({
  id: 'o1',
  orderNo: 'RSV1',
  serviceName: '会议室',
  status: 'assigned',
  slotTime: '2026-10-09 09:00:00',
  endTime: '2026-10-09 10:00:00',
  ...over
});

function optionsOf(wrapper: ReturnType<typeof mountRsv>) {
  return wrapper.findComponent({ name: 'FullCalendar' }).props('options') as {
    events: Array<Record<string, unknown>>;
    eventClick: (i: { event: { id?: string } }) => void;
  };
}

/** 等 load() 的 Promise.all 全部落定并完成渲染 */
async function settle(wrapper: ReturnType<typeof mountRsv>) {
  await vi.waitFor(() => expect(rsvApi.fetchWorkbenchPending).toHaveBeenCalledTimes(3));
  await flushPromises();
  await flushPromises();
  await wrapper.vm.$nextTick();
}

beforeEach(() => {
  resetRouter();
  vi.mocked(rsvApi.fetchWorkbenchPending).mockReset();
});

describe('ScheduleCalendar', () => {
  it('并行拉三个待办 tab，合并去重后铺到日历上', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending)
      .mockResolvedValueOnce(pageOk([order({ id: 'a' })]))
      .mockResolvedValueOnce(pageOk([order({ id: 'a' }), order({ id: 'b', status: 'servicing' })]))
      .mockResolvedValueOnce(pageOk([order({ id: 'c' })]));

    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);

    const tabs = vi.mocked(rsvApi.fetchWorkbenchPending).mock.calls.map(c => (c[0] as { tab: string }).tab);
    expect(tabs).toEqual(['pending_confirm', 'pending_service', 'serving']);
    expect(optionsOf(wrapper).events.map(e => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('响应缺 rows / data 为 null 时按空数组处理', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending)
      .mockResolvedValueOnce(ok(null) as never)
      .mockResolvedValueOnce(ok({}) as never)
      .mockResolvedValueOnce(pageOk([order({ id: 'z' })]));

    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);
    expect(optionsOf(wrapper).events.map(e => e.id)).toEqual(['z']);
  });

  it('无 slotTime 的订单不进日历', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending)
      .mockResolvedValueOnce(pageOk([order({ id: 'a', slotTime: '' }), order({ id: 'b' })]))
      .mockResolvedValueOnce(pageOk([]))
      .mockResolvedValueOnce(pageOk([]));

    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);
    expect(optionsOf(wrapper).events.map(e => e.id)).toEqual(['b']);
  });

  it('事件字段：标题带时刻、endTime 缺省回落 slotTime、状态色命中与未命中', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending)
      .mockResolvedValueOnce(
        pageOk([
          order({ id: 'a', status: 'assigned', endTime: undefined }),
          order({ id: 'b', status: 'servicing' }),
          order({ id: 'c', status: 'unknown_status' })
        ])
      )
      .mockResolvedValueOnce(pageOk([]))
      .mockResolvedValueOnce(pageOk([]));

    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);

    const [a, b, c] = optionsOf(wrapper).events;
    expect(a.title).toBe('会议室 09:00');
    expect(a.start).toBe('2026-10-09 09:00:00');
    expect(a.end).toBe('2026-10-09 09:00:00'); // endTime 缺省 → slotTime
    expect(a.backgroundColor).toBe('#3a6df0'); // assigned 命中色表
    expect(b.backgroundColor).toBe('#f59e0b'); // servicing 命中色表
    expect(c.backgroundColor).toBe('#94a3b8'); // 未命中 → 兜底色
    expect(a.extendedProps).toEqual({ status: 'assigned', orderNo: 'RSV1' });
  });

  it('点事件跳订单详情；无 id 时不跳', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending).mockResolvedValue(pageOk([order()]));
    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);

    optionsOf(wrapper).eventClick({ event: { id: 'o1' } });
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=o1');

    routerPush.mockClear();
    optionsOf(wrapper).eventClick({ event: {} });
    expect(routerPush).not.toHaveBeenCalled();
  });

  it('拉取抛错：清空事件并渲染空态', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending)
      .mockRejectedValueOnce(new Error('net'))
      .mockResolvedValueOnce(pageOk([]))
      .mockResolvedValueOnce(pageOk([]));

    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);
    expect(optionsOf(wrapper).events).toEqual([]);
    expect(wrapper.find('.rsv-sched__empty').exists()).toBe(true);
  });

  it('接口返回业务错误（resolve 带 error）时同样清空', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending)
      .mockResolvedValueOnce(fail('500') as never)
      .mockResolvedValueOnce(pageOk([]))
      .mockResolvedValueOnce(pageOk([]));

    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);
    expect(optionsOf(wrapper).events).toEqual([]);
  });

  it('日历配置：月视图、周一为首日、中文、三个插件', async () => {
    vi.mocked(rsvApi.fetchWorkbenchPending).mockResolvedValue(pageOk([]));
    const wrapper = mountRsv(ScheduleCalendar);
    await settle(wrapper);
    const opts = wrapper.findComponent({ name: 'FullCalendar' }).props('options') as Record<string, unknown>;
    expect(opts.initialView).toBe('dayGridMonth');
    expect(opts.firstDay).toBe(1);
    expect(opts.locale).toBe('zh-cn');
    expect((opts.plugins as unknown[]).length).toBe(3);
    expect(routeState.query).toEqual({});
  });
});

/**
 * detail/index.vue —— 服务详情页。
 *
 * 覆盖点：
 *   - 挂载并行拉详情/资源/今日起 7 日时段；接口参数形状（serviceId 走查询、本地时区日期区间）
 *   - 服务 Hero 文案与徽标、详情/摘要回落「暂无服务说明」
 *   - 资源卡：名称/类型/标签/状态渲染，点选选中态，直接带 resourceId 跳下单
 *   - 时段区：运行时配置就绪才渲染 SlotCalendar；quota 模式展示名额说明；空日提示
 *   - 多日切换：默认日无时段时自动切到首个有时段的日期；切换日期只展示当日 slots
 *   - 主 CTA：立即预约 / 周期预约 / 返回广场 / 带所选时段去预约 的跳转 URL 拼装
 *   - 规则摘要：流程开关、凭证类型、签到方式、改期规则、SLA 摘要与缺省文案
 *   - 无 serviceId：不发详情/运行时请求，展示服务选择器并跳转详情
 *   - 加载失败（reject / 业务错误）进入失败态并可重试
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, localDateStr } from '@/hooks/reservation';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const TODAY = localDateStr();
const TOMORROW = localDateStr(addDays(new Date(), 1));
let svcSeq = 0;

/** day/remain 走可选配置对象，保持参数不超过 3 个 */
function mkSlot(
  id: string,
  times: { start: string; end: string },
  opts: { day?: string; remain?: number } = {}
): Api.Reservation.Slot {
  const day = opts.day ?? TODAY;
  const remain = opts.remain ?? 3;
  return {
    id,
    serviceId: 'svc-1',
    resourceId: 'r1',
    resourceName: '诊室A',
    slotTime: `${day} ${times.start}:00`,
    endTime: `${day} ${times.end}:00`,
    capacity: 5,
    bookedCount: 5 - remain,
    remain
  };
}

const SLOT = mkSlot('sl-1', { start: '09:00', end: '09:30' });

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

function btnByText(wrapper: Wrapper, text: string) {
  return wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text().includes(text));
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/detail/index.vue');
  return mountRsv(mod.default);
}

/** 每个用例重置全部接口 spy：默认「详情空、资源空、时段空、运行时未就绪」 */
async function api() {
  const rsv = await import('@/service/api/reservation');
  const detail = vi.mocked(rsv.fetchServiceDetail);
  const resources = vi.mocked(rsv.fetchResources);
  const slots = vi.mocked(rsv.fetchSlots);
  const runtime = vi.mocked(rsv.fetchServiceRuntimeConfig);
  const catalog = vi.mocked(rsv.fetchServiceCatalog);
  detail.mockReset().mockResolvedValue(ok(null) as never);
  resources.mockReset().mockResolvedValue(pageOk([]) as never);
  slots.mockReset().mockResolvedValue(ok([]) as never);
  runtime.mockReset().mockResolvedValue(ok(null) as never);
  catalog.mockReset().mockResolvedValue(pageOk([]) as never);
  return { detail, resources, slots, runtime, catalog };
}

async function mountLoaded(
  over: {
    service?: Record<string, unknown>;
    runtime?: Record<string, unknown> | null;
    resources?: Array<Record<string, unknown>>;
    slots?: Api.Reservation.Slot[];
  } = {}
) {
  const a = await api();
  svcSeq += 1;
  const svcId = `svc-d-${svcSeq}`;
  routeState.query = { serviceId: svcId };
  a.detail.mockResolvedValue(
    ok({ id: svcId, name: '会议室预约', description: '支持全天候预约', bizForm: 'booking', ...over.service }) as never
  );
  a.resources.mockResolvedValue(pageOk(over.resources ?? []) as never);
  a.slots.mockResolvedValue(ok(over.slots ?? []) as never);
  a.runtime.mockResolvedValue(ok(over.runtime === undefined ? { slotMode: 'interval' } : over.runtime) as never);
  const wrapper = await mountPage();
  await flushPromises();
  return { a, wrapper, svcId };
}

describe('detail 服务详情页', () => {
  it('挂载并行拉详情/资源/未来 7 日时段，参数形状正确并渲染 Hero 与资源卡', async () => {
    const { a, wrapper, svcId } = await mountLoaded({
      service: { sceneId: 'scene-meeting', slotMode: 'interval', resourceType: 'asset', summary: '会议室摘要' },
      resources: [
        {
          id: 'r1',
          name: '资源A',
          summary: 'sa',
          resourceKind: 'room',
          resourceType: 'asset',
          status: 'enabled',
          tagNames: ['容纳 12 人', '视频会议']
        },
        { id: 'r2', name: '资源B', summary: 'sb', resourceKind: 'person', resourceType: 'person', status: 'disabled' }
      ],
      slots: [SLOT],
      runtime: { slotMode: 'interval' }
    });

    expect(a.detail).toHaveBeenCalledWith(svcId);
    expect(a.resources).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, serviceId: svcId });
    const end = localDateStr(addDays(new Date(), 6));
    // 日期必须是本地时区，不能用 UTC
    expect(a.slots).toHaveBeenCalledWith({ serviceId: svcId, dateFrom: TODAY, dateTo: end });
    expect(a.runtime).toHaveBeenCalledWith(svcId);

    expect(wrapper.find('.hero__title').text()).toBe('会议室预约');
    expect(wrapper.find('.hero__desc').text()).toBe('支持全天候预约');
    // 场景/形态/时段模式/资源语义徽标
    expect(wrapper.find('.hero__badges').text()).toContain('会议空间预约');
    expect(wrapper.find('.hero__badges').text()).toContain('会议室预约');
    expect(wrapper.find('.hero__badges').text()).toContain('时段预约');
    expect(wrapper.find('.hero__badges').text()).toContain('空间设备');

    expect(wrapper.findAll('.res-card')).toHaveLength(2);
    expect(wrapper.find('.res-card').text()).toContain('资源A');
    expect(wrapper.find('.res-card').text()).toContain('场地');
    expect(wrapper.find('.res-card').text()).toContain('可用');
    expect(wrapper.find('.res-card').text()).toContain('容纳 12 人');
    expect(wrapper.findAll('.res-card')[1].text()).toContain('人员');
    expect(wrapper.findAll('.res-card')[1].text()).toContain('停用');

    // 初始没有选中资源
    expect(wrapper.find('.res-card.is-active').exists()).toBe(false);
    await wrapper.findAll('.res-card__pick')[1].trigger('click');
    const active = wrapper.findAll('.res-card.is-active');
    expect(active).toHaveLength(1);
    expect(active[0].text()).toContain('资源B');
    expect(active[0].text()).toContain('已选为本次预约资源');
    // 非 quota 且配置就绪 → 渲染时段日历
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(true);
  });

  it('详情无描述时展示兜底说明；资源为空出空态；时段空日提示切换日期', async () => {
    const { wrapper } = await mountLoaded({
      service: { name: '简易服务', description: '', summary: '' },
      resources: [],
      slots: []
    });

    expect(wrapper.find('.hero__title').text()).toBe('简易服务');
    expect(wrapper.find('.hero__desc').text()).toBe('暂无服务说明');
    expect(wrapper.findAll('.res-card')).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无可选资源');
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('当日暂无可约时段');
  });

  it('详情/资源/时段的 data 缺省回落：detail 为 null 时进入失败态，资源 rows 缺失回落空数组', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-2' };
    a.detail.mockResolvedValue(ok(null) as never);
    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.text()).toContain('服务详情加载失败');

    // 资源 rows 缺失、时段 data 为 null → 均回落为空数组，页面仍正常渲染
    routeState.query = { serviceId: 'svc-2' };
    a.detail.mockResolvedValue(ok({ id: 'svc-2', name: '简易服务' }) as never);
    a.resources.mockResolvedValue(ok({}) as never);
    a.slots.mockResolvedValue(ok(null) as never);
    a.runtime.mockResolvedValue(ok({ slotMode: 'interval' }) as never);
    const wrapper2 = await mountPage();
    await flushPromises();
    expect(wrapper2.find('.hero__title').text()).toBe('简易服务');
    expect(wrapper2.findAll('.res-card')).toHaveLength(0);
    expect(wrapper2.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
  });

  it('slotMode 为 quota 时隐藏时段日历并展示名额预约说明', async () => {
    const { wrapper } = await mountLoaded({
      service: { name: '名额服务', slotMode: 'quota' },
      runtime: { slotMode: 'quota' }
    });

    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('名额预约');
    expect(wrapper.text()).toContain('无需选择具体时段');
  });

  it('运行时配置未就绪时不渲染时段日历，展示占位提示', async () => {
    const { wrapper } = await mountLoaded({ runtime: null, slots: [SLOT] });

    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('可约时段暂未加载');
    expect(wrapper.text()).toContain('服务规则加载中');
  });

  it('今天无时段但明天有时段时自动切到明天，切换日期只保留当日时段', async () => {
    const tomorrowSlot = mkSlot('sl-t', { start: '14:00', end: '14:30' }, { day: TOMORROW });
    const { wrapper } = await mountLoaded({ slots: [tomorrowSlot], runtime: { slotMode: 'interval' } });

    const cal = wrapper.findComponent({ name: 'SlotCalendar' });
    expect(cal.props('slots')).toHaveLength(1);
    expect(cal.props('slots')[0].id).toBe('sl-t');
    expect(wrapper.findAll('.slots-day.active')[0].text()).toContain('明天');

    // 切回今天（无时段）→ 显示空态
    await wrapper.findAll('.slots-day')[0].trigger('click');
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('当日暂无可约时段');
  });

  it('goBook：未选时段/资源时只带 serviceId；选了后带 slotId 与 resourceId', async () => {
    const { wrapper, svcId } = await mountLoaded({
      resources: [{ id: 'r1', name: '资源A', summary: 's' }],
      slots: [SLOT],
      runtime: { slotMode: 'interval' }
    });

    btnByText(wrapper, '立即预约')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith(`/reservation/book?serviceId=${svcId}`);

    routerPush.mockReset();
    await wrapper.find('.res-card__pick').trigger('click');
    await wrapper.find('.rsv-slotcal__cell').trigger('click');
    await flushPromises();
    expect(wrapper.find('.slots-foot__tip').text()).toContain(TODAY);
    btnByText(wrapper, '立即预约')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith(`/reservation/book?serviceId=${svcId}&slotId=sl-1&resourceId=r1`);
  });

  it('带所选时段去预约按钮未选禁用，选中后可跳转；预约该资源直接带 resourceId 下单', async () => {
    const { wrapper, svcId } = await mountLoaded({
      resources: [{ id: 'r1', name: '资源A', summary: 's' }],
      slots: [SLOT],
      runtime: { slotMode: 'interval' }
    });

    expect(btnByText(wrapper, '带所选时段去预约')!.props('disabled')).toBe(true);
    await wrapper.find('.rsv-slotcal__cell').trigger('click');
    await flushPromises();
    expect(btnByText(wrapper, '带所选时段去预约')!.props('disabled')).toBe(false);

    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(true);
    await wrapper.find('.res-card__foot .n-button').trigger('click');
    expect(routerPush).toHaveBeenCalledWith(`/reservation/book?serviceId=${svcId}&slotId=sl-1&resourceId=r1`);
  });

  it('周期预约与返回广场跳转', async () => {
    const { wrapper, svcId } = await mountLoaded();

    btnByText(wrapper, '周期预约')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith(`/reservation/recurring?serviceId=${svcId}`);

    btnByText(wrapper, '返回广场')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation');
  });

  it('规则摘要：流程开关、凭证、签到、改期与 SLA 摘要均取自运行时真实字段', async () => {
    const { wrapper } = await mountLoaded({
      runtime: {
        slotMode: 'interval',
        needAccept: true,
        needPay: true,
        needReview: false,
        autoIssueCredential: true,
        credentialType: 'registration_ticket',
        checkinMode: 'qrcode',
        allowReschedule: true,
        rescheduleDeadlineMin: 60,
        rescheduleLimit: 2,
        sla: { clockType: 'dual', firstResponseMin: 30, resolveMin: 240, prio: 'high' }
      }
    });

    const text = wrapper.find('.rules').text();
    expect(text).toContain('受理审核');
    expect(text).toContain('在线支付');
    expect(text).not.toContain('服务评价');
    expect(text).toContain('报名电子票');
    expect(text).toContain('自动签发');
    expect(text).toContain('扫码签到');
    expect(text).toContain('支持改期（开始前 60 分钟截止，最多 2 次）');
    expect(text).toContain('首次响应 · 30 分钟');
    expect(text).toContain('处理时限 · 240 分钟');
    expect(text).toContain('优先级 · 高');
    expect(text).toContain('计时方式 · 双时钟');
  });

  it('规则摘要缺省分支：无开关/未配置凭证/不支持改期/无 SLA', async () => {
    const { wrapper } = await mountLoaded({
      runtime: {
        slotMode: 'interval',
        needAccept: false,
        autoIssueCredential: false,
        checkinMode: 'manual',
        allowReschedule: false
      }
    });

    const text = wrapper.find('.rules').text();
    expect(text).toContain('未启用额外流程节点');
    expect(text).toContain('未配置凭证');
    expect(text).toContain('人工签到');
    expect(text).toContain('不支持改期');
    expect(text).not.toContain('SLA 时限');
  });

  it('无 serviceId 时不发详情/运行时请求，展示服务选择器并可跳转', async () => {
    const a = await api();
    a.catalog.mockResolvedValue(pageOk([{ id: 'svc-9', name: '会议室预约' }]) as never);
    const wrapper = await mountPage();
    await flushPromises();

    expect(a.detail).not.toHaveBeenCalled();
    expect(a.runtime).not.toHaveBeenCalled();
    expect(a.catalog).toHaveBeenCalledWith({ pageNum: 1, pageSize: 100 });
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('请选择要查看的服务');

    await wrapper.find('select.n-select').setValue('svc-9');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/detail', query: { serviceId: 'svc-9' } });
  });

  it('无 serviceId 时服务列表加载失败：提示错误并支持重新加载', async () => {
    const a = await api();
    a.catalog.mockRejectedValueOnce(new Error('net'));
    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[detail] load service options failed:', expect.any(Error));
    expect(wrapper.text()).toContain('服务列表加载失败');

    a.catalog.mockResolvedValue(pageOk([{ id: 'svc-9', name: '会议室预约' }]) as never);
    await btnByText(wrapper, '重新加载')!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).not.toContain('服务列表加载失败');
    expect(wrapper.text()).toContain('请选择要查看的服务');

    await btnByText(wrapper, '返回服务广场')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation');
  });

  it('任一接口 reject 时整批失败进 catch：留日志、展示失败态，重试后恢复', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-err' };
    a.detail.mockRejectedValueOnce(new Error('500'));
    a.resources.mockResolvedValue(pageOk([]) as never);
    a.slots.mockResolvedValue(ok([]) as never);
    a.runtime.mockResolvedValue(ok({ slotMode: 'interval' }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[detail] load failed:', expect.any(Error));
    expect(wrapper.text()).toContain('服务详情加载失败');
    expect(wrapper.findAll('.res-card')).toHaveLength(0);

    a.detail.mockResolvedValue(ok({ id: 'svc-err', name: '恢复服务' }) as never);
    await btnByText(wrapper, '重新加载')!.vm.$emit('click');
    await flushPromises();
    expect(wrapper.find('.hero__title').text()).toBe('恢复服务');
  });

  it('详情业务错误（res.error）同样进入失败态并留日志', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-404' };
    a.detail.mockResolvedValue(fail('服务不存在') as never);
    a.resources.mockResolvedValue(pageOk([]) as never);
    a.slots.mockResolvedValue(ok([]) as never);
    a.runtime.mockResolvedValue(ok({ slotMode: 'interval' }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[detail] load failed:', expect.any(Error));
    expect(wrapper.text()).toContain('服务详情加载失败');
  });
});

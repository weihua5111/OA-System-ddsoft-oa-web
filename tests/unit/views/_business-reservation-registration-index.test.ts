/**
 * registration/index.vue —— 活动报名 + 我的报名 / 电子票页。
 *
 * 覆盖点：
 *   - 挂载并行拉 signup 活动目录与 signup 订单列表，参数形状 { pageNum: 1, pageSize: 50, bizForm: 'signup' }
 *   - 活动区：ServiceCard 渲染、open→详情、book→下单、空态、业务错误/异常重试
 *   - 报名记录：概览统计（报名数/待参加/已完成/已取消）、富卡片字段（服务名/单号/时段/报名人/状态）
 *   - 列表加载中骨架、空态（data null / rows 缺失回落）、业务错误提示（不抛错）、reject 日志与重试
 *   - 电子票：点击出示打开面板（服务名/单号/报名人/static_inline 二维码），选中高亮，关闭按钮
 *   - cancelled/rejected 不可出示电子票：warning 提示且不打开面板，卡片标注不可出示
 *   - 查看详情跳订单详情、刷新按钮重新拉取两个接口
 */
import { defineComponent, h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fail,
  messageStub,
  mountRsv,
  ok,
  pageOk,
  resetNotifiers,
  resetRouter,
  routerPush
} from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

/** QrDisplay 属 components/ 子组件（不在本目录覆盖率口径内），stub 出 props 断言透传契约 */
const QrStub = defineComponent({
  name: 'QrDisplay',
  props: {
    orderId: { type: String, default: '' },
    qrMode: { type: String, default: '' },
    refreshSec: { type: Number, default: 0 }
  },
  setup: () => () => h('div', { class: 'stub-qr' })
});

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

const activity = (over: Record<string, unknown> = {}) => ({
  id: 'svc-4',
  name: '新员工入职培训',
  bizForm: 'signup',
  sceneId: 'scene-training',
  slotMode: 'session',
  resourceType: 'virtual',
  summary: '每月一期，入职必修课程',
  description: '涵盖企业文化、规章制度、办公系统使用等内容。',
  ...over
});

const order = (over: Record<string, unknown> = {}) => ({
  id: 'ord-1',
  orderNo: 'NO-1',
  bizForm: 'signup',
  status: 'confirmed',
  serviceName: '年度体检',
  applicantName: '张三',
  slotTime: '2026-10-09 09:00',
  createTime: '2026-10-01 10:00',
  ...over
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/registration/index.vue');
  return mountRsv(mod.default, { global: { stubs: { QrDisplay: QrStub } } });
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const catalog = vi.mocked(rsv.fetchServiceCatalog);
  const orders = vi.mocked(rsv.fetchOrderPage);
  catalog.mockReset().mockResolvedValue(pageOk([]) as never);
  orders.mockReset().mockResolvedValue(pageOk([]) as never);
  return { catalog, orders };
}

async function mountWith(
  over: {
    services?: Array<Record<string, unknown>>;
    rows?: Array<Record<string, unknown>>;
  } = {}
) {
  const a = await api();
  a.catalog.mockResolvedValue(pageOk(over.services ?? []) as never);
  a.orders.mockResolvedValue(pageOk(over.rows ?? []) as never);
  const wrapper = await mountPage();
  await flushPromises();
  return { ...a, wrapper };
}

function actionBtn(wrapper: Wrapper, rowIndex: number, text: string) {
  const row = wrapper.findAll('.rsv-reg__row')[rowIndex];
  return row.findAllComponents({ name: 'NButton' }).find(b => b.text().trim() === text)!;
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
  resetNotifiers();
  (window as unknown as { $message?: unknown }).$message = messageStub;
});

describe('registration 活动报名 + 我的报名 / 电子票页', () => {
  it('挂载并行拉 signup 活动与报名记录，渲染活动卡、概览统计与报名富卡片', async () => {
    const { wrapper, catalog, orders } = await mountWith({
      services: [activity(), activity({ id: 'svc-5', name: '产品发布会报名' })],
      rows: [
        order({ id: 'ord-1', orderNo: 'NO-1', status: 'confirmed', serviceName: '年度体检' }),
        order({
          id: 'ord-2',
          orderNo: 'NO-2',
          status: 'completed',
          serviceName: '读书会',
          slotTime: '2026-10-01 14:00'
        }),
        order({ id: 'ord-3', orderNo: 'NO-3', status: 'cancelled', serviceName: '运动会' }),
        order({ id: 'ord-4', orderNo: 'NO-4', status: 'rejected', serviceName: '摄影课' })
      ]
    });

    expect(catalog).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, bizForm: 'signup' });
    expect(orders).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, bizForm: 'signup' });

    // 活动区：ServiceCard 展示
    expect(wrapper.findAllComponents({ name: 'ServiceCard' })).toHaveLength(2);
    expect(wrapper.text()).toContain('新员工入职培训');
    expect(wrapper.text()).toContain('产品发布会报名');

    // 概览统计：报名数 4 / 待参加 1（confirmed）/ 已完成 1 / 已取消 1
    const stats = wrapper.findAll('.rsv-stat').map(s => s.text());
    expect(stats).toHaveLength(4);
    expect(stats[0]).toContain('报名数');
    expect(stats[0]).toContain('4');
    expect(stats[1]).toContain('待参加');
    expect(stats[1]).toContain('1');
    expect(stats[2]).toContain('已完成');
    expect(stats[2]).toContain('1');
    expect(stats[3]).toContain('已取消');
    expect(stats[3]).toContain('1');

    // 报名卡片字段
    const rowEls = wrapper.findAll('.rsv-reg__row');
    expect(rowEls).toHaveLength(4);
    expect(rowEls[0].text()).toContain('年度体检');
    expect(rowEls[0].text()).toContain('NO-1');
    expect(rowEls[0].text()).toContain('2026-10-09 09:00');
    expect(rowEls[0].text()).toContain('张三');
    expect(wrapper.findAllComponents({ name: 'StatusTag' }).length).toBeGreaterThanOrEqual(4);
    // 未出示电子票前面板不渲染
    expect(wrapper.find('.rsv-reg__ticket-panel').exists()).toBe(false);
  });

  it('活动卡：点击卡片打开详情，点击报名按钮跳转下单页', async () => {
    const { wrapper } = await mountWith({ services: [activity()] });

    await wrapper.find('.rsv-svc').trigger('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/detail', query: { serviceId: 'svc-4' } });

    routerPush.mockReset();
    const svc = wrapper.findComponent({ name: 'ServiceCard' });
    svc
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '立即报名')!
      .vm.$emit('click');
    await flushPromises();
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/book', query: { serviceId: 'svc-4' } });
  });

  it('活动与报名记录为空时分别展示空态', async () => {
    const { wrapper } = await mountWith({ services: [], rows: [] });

    expect(wrapper.text()).toContain('暂无可报名活动');
    expect(wrapper.text()).toContain('暂无报名记录');
    expect(wrapper.findAll('.rsv-reg__row')).toHaveLength(0);
  });

  it('加载中展示骨架，data 为 null / rows 缺失时回落空数组', async () => {
    const a = await api();
    let releaseCatalog: (v: unknown) => void = () => {};
    let releaseOrders: (v: unknown) => void = () => {};
    a.catalog.mockImplementation(
      () =>
        new Promise(r => {
          releaseCatalog = r;
        })
    );
    a.orders.mockImplementation(
      () =>
        new Promise(r => {
          releaseOrders = r;
        })
    );
    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.findAll('.n-skeleton').length).toBeGreaterThan(0);

    releaseCatalog(ok({ rows: [activity()] }));
    releaseOrders(ok(null));
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'ServiceCard' })).toHaveLength(1);
    expect(wrapper.text()).toContain('暂无报名记录');

    // res.data 存在但 rows 缺失 → 回落 []
    a.orders.mockResolvedValue(ok({}) as never);
    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '刷新')!
      .trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('暂无报名记录');
  });

  it('报名记录业务错误（res.error）：展示错误提示且不抛异常，可重新加载恢复', async () => {
    const a = await api();
    a.catalog.mockResolvedValue(pageOk([]) as never);
    a.orders.mockResolvedValue(fail('500') as never);
    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('报名记录加载失败');

    a.orders.mockResolvedValue(pageOk([order()]) as never);
    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '重新加载')!
      .trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.rsv-reg__row')).toHaveLength(1);
  });

  it('报名记录接口 reject：进 catch 留日志并展示错误态', async () => {
    const a = await api();
    a.catalog.mockResolvedValue(pageOk([]) as never);
    a.orders.mockRejectedValue(new Error('offline'));
    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[registration] load failed:', expect.any(Error));
    expect(wrapper.text()).toContain('报名记录加载失败');
    expect(wrapper.findAll('.rsv-reg__row')).toHaveLength(0);
  });

  it('活动目录业务错误与 reject 均展示错误态并可重试', async () => {
    const a = await api();
    a.catalog.mockResolvedValue(fail('500') as never);
    a.orders.mockResolvedValue(pageOk([]) as never);
    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.text()).toContain('活动列表加载失败');
    expect(errSpy).not.toHaveBeenCalled();

    a.catalog.mockRejectedValue(new Error('offline'));
    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '重新加载')!
      .trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[registration] services load failed:', expect.any(Error));
    expect(wrapper.text()).toContain('活动列表加载失败');

    a.catalog.mockResolvedValue(pageOk([activity()]) as never);
    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '重新加载')!
      .trigger('click');
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'ServiceCard' })).toHaveLength(1);
  });

  it('点某一行「出示电子票」打开面板：服务名/单号/报名人/static_inline 二维码，选中高亮，可关闭', async () => {
    const { wrapper } = await mountWith({
      rows: [order({ orderNo: 'NO-9', applicantName: '李四' }), order({ id: 'ord-2', serviceName: '读书会' })]
    });

    await actionBtn(wrapper, 0, '出示电子票').trigger('click');
    await flushPromises();

    const panel = wrapper.find('.rsv-reg__ticket-panel');
    expect(panel.exists()).toBe(true);
    expect(panel.find('h3').text()).toBe('年度体检');
    expect(wrapper.find('.rsv-reg__no').text()).toBe('NO-9');
    expect(panel.text()).toContain('报名人 李四');
    expect(wrapper.findAll('.rsv-reg__row')[0].classes()).toContain('is-active');
    expect(wrapper.findAll('.rsv-reg__row')[1].classes()).not.toContain('is-active');

    const qr = wrapper.findComponent(QrStub);
    // 电子票是内联静态码：orderId 取订单 id，模式固定 static_inline（离线也能显示）
    expect(qr.props('orderId')).toBe('ord-1');
    expect(qr.props('qrMode')).toBe('static_inline');

    // 关闭按钮收起面板并取消高亮
    const closeBtn = panel.findAllComponents({ name: 'NButton' }).find(b => b.text().trim() === '关闭')!;
    await closeBtn.trigger('click');
    expect(wrapper.find('.rsv-reg__ticket-panel').exists()).toBe(false);
    expect(wrapper.findAll('.rsv-reg__row')[0].classes()).not.toContain('is-active');
  });

  it('cancelled / rejected 不可出示电子票：warning 提示、不打开面板，卡片标注不可出示', async () => {
    const { wrapper } = await mountWith({
      rows: [
        order({ id: 'ord-c', status: 'cancelled', orderNo: 'NO-C' }),
        order({ id: 'ord-r', status: 'rejected', orderNo: 'NO-R' })
      ]
    });

    expect(wrapper.findAll('.rsv-chip--danger').filter(c => c.text().includes('不可出示电子票'))).toHaveLength(2);

    await actionBtn(wrapper, 0, '出示电子票').trigger('click');
    expect(messageStub.warning).toHaveBeenCalledWith('该报名已取消或驳回，无法出示电子票');
    expect(wrapper.find('.rsv-reg__ticket-panel').exists()).toBe(false);

    await actionBtn(wrapper, 1, '出示电子票').trigger('click');
    expect(messageStub.warning).toHaveBeenCalledTimes(2);
    expect(wrapper.find('.rsv-reg__ticket-panel').exists()).toBe(false);
  });

  it('「查看详情」跳订单详情；刷新按钮重新拉取活动与报名', async () => {
    const { wrapper, catalog, orders } = await mountWith({ services: [activity()], rows: [order()] });

    await actionBtn(wrapper, 0, '查看详情').trigger('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/order-detail', query: { id: 'ord-1' } });

    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '刷新')!
      .trigger('click');
    await flushPromises();
    expect(catalog).toHaveBeenCalledTimes(2);
    expect(orders).toHaveBeenCalledTimes(2);
  });

  it('返回广场按钮跳转服务广场', async () => {
    const { wrapper } = await mountWith();
    await wrapper
      .findAllComponents({ name: 'NButton' })
      .find(b => b.text().trim() === '返回广场')!
      .trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation');
  });
});

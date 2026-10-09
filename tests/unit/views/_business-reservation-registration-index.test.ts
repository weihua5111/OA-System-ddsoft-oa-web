/**
 * registration/index.vue —— 我的报名 / 电子票页。
 *
 * 覆盖点：
 *   - 挂载即按 signup 形态拉订单列表，参数形状 { pageNum, pageSize, bizForm:'signup' } 不可错
 *   - rows 三条回落：res.data.rows 正常 / res.data 为 null / res.data 为 {}（rows 缺失）
 *   - 接口 reject 进 catch：清空列表并留日志（审计补的防 Uncaught 分支）
 *   - 空列表出 NEmpty，有列表不出
 *   - 点某一行打开电子票面板：服务名/单号渲染、内联二维码走 static_inline（离线可显示）
 */
import { defineComponent, h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter } from './reservation-harness';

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

const order = (over: Record<string, unknown> = {}) => ({
  id: 'ord-1',
  serviceName: '年度体检',
  slotTime: '2026-10-09 09:00',
  status: 'confirmed',
  orderNo: 'NO-1',
  ...over
});

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/registration/index.vue');
  return mountRsv(mod.default, { global: { stubs: { QrDisplay: QrStub } } });
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const spy = vi.mocked(rsv.fetchOrderPage);
  spy.mockReset();
  spy.mockResolvedValue(pageOk([]) as never);
  return spy;
}

describe('registration 我的报名 / 电子票页', () => {
  it('挂载即按 signup 形态拉列表，每行渲染服务名/时段/状态', async () => {
    const fetchOrderPage = await api();
    fetchOrderPage.mockResolvedValue(pageOk([order(), order({ id: 'ord-2', serviceName: '读书会' })]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, bizForm: 'signup' });
    expect(wrapper.findAll('.rsv-reg__row')).toHaveLength(2);
    expect(wrapper.text()).toContain('年度体检');
    expect(wrapper.text()).toContain('读书会');
    // 有数据时不该出空态
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);
    // 未点行，电子票面板不渲染
    expect(wrapper.find('.rsv-reg__ticket-panel').exists()).toBe(false);
  });

  it('列表为空时出 NEmpty', async () => {
    const fetchOrderPage = await api();
    fetchOrderPage.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAll('.rsv-reg__row')).toHaveLength(0);
  });

  it('业务错误（res.data 为 null）时按 [] 回落，不抛异常', async () => {
    const fetchOrderPage = await api();
    fetchOrderPage.mockResolvedValue(fail('500') as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    // 业务错误走的是 res.data?.rows ?? []，不是 catch
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('res.data 存在但 rows 缺失时同样回落 []', async () => {
    const fetchOrderPage = await api();
    fetchOrderPage.mockResolvedValue(ok({}) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('接口 reject 进 catch：清空列表并留日志', async () => {
    const fetchOrderPage = await api();
    fetchOrderPage.mockRejectedValue(new Error('offline'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[registration] load failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('点某一行打开电子票：面板展示服务名与单号，二维码走 static_inline', async () => {
    const fetchOrderPage = await api();
    fetchOrderPage.mockResolvedValue(pageOk([order({ orderNo: 'NO-9' })]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-reg__row').trigger('click');

    const panel = wrapper.find('.rsv-reg__ticket-panel');
    expect(panel.exists()).toBe(true);
    expect(panel.find('h3').text()).toBe('年度体检');
    expect(wrapper.find('.rsv-reg__no').text()).toBe('NO-9');

    const qr = wrapper.findComponent(QrStub);
    // 电子票是内联静态码：orderId 取订单 id，模式固定 static_inline（离线也能显示）
    expect(qr.props('orderId')).toBe('ord-1');
    expect(qr.props('qrMode')).toBe('static_inline');
  });
});

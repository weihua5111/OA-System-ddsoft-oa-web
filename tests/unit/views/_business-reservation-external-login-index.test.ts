/**
 * external-login/index.vue —— 外部人员免登页。
 *
 * 覆盖点：
 *   - sendCode 早退（手机号为空不打接口）与成功置 sent（按钮 disabled 防重发）
 *   - sendCode reject 进 catch：不置 sent，按钮仍可点
 *   - login 早退：手机号或验证码任一为空都不请求
 *   - 登录成功：token 必须留存并随 fetchExternalOrders 一起带上（后端已强制校验 token，
 *     只带 mobile 会被判越权，手机号可枚举能拉到他人单据）—— 这是安全契约，必须断言
 *   - login 返回空 token 时回落 ''，单据为空时回落 []
 *   - login / orders reject 进 catch 留日志
 *   - orders 非空渲染订单列表、为空不渲染
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const MOBILE = '13800000000';
const CODE = '1234';

const externalOrder = (over: Record<string, unknown> = {}) => ({
  id: 'ext-1',
  serviceName: '访客登记',
  slotTime: '2026-10-09 10:00',
  status: 'confirmed',
  ...over
});

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/external-login/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const sendExternalCode = vi.mocked(rsv.sendExternalCode);
  const externalLogin = vi.mocked(rsv.externalLogin);
  const fetchExternalOrders = vi.mocked(rsv.fetchExternalOrders);
  sendExternalCode.mockReset().mockResolvedValue(ok(null) as never);
  externalLogin.mockReset().mockResolvedValue(ok('tok') as never);
  fetchExternalOrders.mockReset().mockResolvedValue(ok([]) as never);
  return { sendExternalCode, externalLogin, fetchExternalOrders };
}

/** NButton 顺序：[0] 获取验证码、[1] 登录 */
function buttons(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  return wrapper.findAllComponents({ name: 'NButton' });
}

async function fill(wrapper: Awaited<ReturnType<typeof mountPage>>, mobile: string, code: string) {
  const inputs = wrapper.findAll('.n-input');
  await inputs[0].setValue(mobile);
  await inputs[1].setValue(code);
}

describe('external-login 外部人员免登页', () => {
  it('手机号为空时点「获取验证码」早退；输入后按手机号发码并置 sent 防重发', async () => {
    const a = await api();
    const wrapper = await mountPage();

    await buttons(wrapper)[0].trigger('click');
    expect(a.sendExternalCode).not.toHaveBeenCalled();

    await wrapper.findAll('.n-input')[0].setValue(MOBILE);
    await buttons(wrapper)[0].trigger('click');
    await flushPromises();

    expect(a.sendExternalCode).toHaveBeenCalledWith(MOBILE);
    // 发码成功后按钮 disabled，避免重复请求
    expect(buttons(wrapper)[0].props('disabled')).toBe(true);
  });

  it('发码 reject 进 catch：不置 sent，按钮保持可点', async () => {
    const a = await api();
    a.sendExternalCode.mockRejectedValue(new Error('smtp down'));
    const wrapper = await mountPage();

    await wrapper.findAll('.n-input')[0].setValue(MOBILE);
    await buttons(wrapper)[0].trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[external-login] sendCode failed:', expect.any(Error));
    expect(buttons(wrapper)[0].props('disabled')).toBe(false);
  });

  it('登录早退：手机号或验证码任一为空都不请求', async () => {
    const a = await api();
    const wrapper = await mountPage();

    // 两者都空
    await buttons(wrapper)[1].trigger('click');
    expect(a.externalLogin).not.toHaveBeenCalled();

    // 只填手机号，验证码仍空
    await wrapper.findAll('.n-input')[0].setValue(MOBILE);
    await buttons(wrapper)[1].trigger('click');
    expect(a.externalLogin).not.toHaveBeenCalled();
  });

  it('登录成功：token 留存并随单据请求一起带上，渲染订单列表', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue(ok('tok-1') as never);
    a.fetchExternalOrders.mockResolvedValue(ok([externalOrder()]) as never);
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(a.externalLogin).toHaveBeenCalledWith({ mobile: MOBILE, code: CODE });
    // 安全契约：必须带 token，只带 mobile 会被后端判越权
    expect(a.fetchExternalOrders).toHaveBeenCalledWith(MOBILE, 'tok-1');
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(true);
    expect(wrapper.findAll('.rsv-ext__orders .n-card')).toHaveLength(1);
    expect(wrapper.text()).toContain('访客登记');
  });

  it('登录返回空 token、单据为空时分别回落 "" 与 []，不渲染订单区', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue(ok(null) as never);
    a.fetchExternalOrders.mockResolvedValue(ok(null) as never);
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(a.fetchExternalOrders).toHaveBeenCalledWith(MOBILE, '');
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
  });

  it('登录 reject 进 catch：留日志且不渲染订单区', async () => {
    const a = await api();
    a.externalLogin.mockRejectedValue(new Error('401'));
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[external-login] login failed:', expect.any(Error));
    expect(a.fetchExternalOrders).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
  });

  it('登录成功但查单据 reject：同样进 catch 留日志', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue(ok('tok-2') as never);
    a.fetchExternalOrders.mockRejectedValue(new Error('timeout'));
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[external-login] login failed:', expect.any(Error));
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
  });
});

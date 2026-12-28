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

describe('external-login 外部人员免登页 · 倒计时/提示/刷新/退出', () => {
  const messageSpy = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    destroyAll: vi.fn()
  };

  beforeEach(() => {
    messageSpy.success.mockClear();
    messageSpy.error.mockClear();
    (window as unknown as { $message: typeof messageSpy }).$message = messageSpy;
  });

  it('发码成功进入 60s 倒计时并禁用按钮，倒计时结束恢复可点', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const a = await api();
      const wrapper = await mountPage();
      await wrapper.findAll('.n-input')[0].setValue(MOBILE);
      await buttons(wrapper)[0].trigger('click');
      await flushPromises();

      expect(a.sendExternalCode).toHaveBeenCalledWith(MOBILE);
      expect(buttons(wrapper)[0].props('disabled')).toBe(true);
      expect(buttons(wrapper)[0].text()).toBe('60s 后重发');
      expect(messageSpy.success).toHaveBeenCalled();

      vi.advanceTimersByTime(1000);
      await flushPromises();
      expect(buttons(wrapper)[0].text()).toBe('59s 后重发');

      vi.advanceTimersByTime(59000);
      await flushPromises();
      expect(buttons(wrapper)[0].text()).toBe('获取验证码');
      expect(buttons(wrapper)[0].props('disabled')).toBe(false);

      // 倒计时期间再次点击不会重复发码
      await buttons(wrapper)[0].trigger('click');
      await flushPromises();
      expect(a.sendExternalCode).toHaveBeenCalledTimes(2);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('发码业务错误不进入倒计时：展示错误提示并保持可重发', async () => {
    const a = await api();
    a.sendExternalCode.mockResolvedValue({
      data: null,
      error: new Error('发送过于频繁'),
      response: undefined
    } as never);
    const wrapper = await mountPage();

    await wrapper.findAll('.n-input')[0].setValue(MOBILE);
    await buttons(wrapper)[0].trigger('click');
    await flushPromises();

    expect(messageSpy.error).toHaveBeenCalledWith('发送过于频繁');
    expect(wrapper.find('.rsv-ext__error').text()).toBe('发送过于频繁');
    expect(buttons(wrapper)[0].props('disabled')).toBe(false);
    expect(wrapper.text()).toContain('获取验证码');
  });

  it('登录业务错误：提示文案、不查单据、不进入订单区，按钮复位可重试', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue({ data: null, error: new Error('验证码错误'), response: undefined } as never);
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(a.fetchExternalOrders).not.toHaveBeenCalled();
    expect(messageSpy.error).toHaveBeenCalledWith('验证码错误');
    expect(wrapper.find('.rsv-ext__error').text()).toBe('验证码错误');
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
    expect(buttons(wrapper)[1].props('disabled')).toBe(false);
  });

  it('登录进行中重入被 loggingIn 守卫拦住，只发一次登录请求', async () => {
    const a = await api();
    let release: (v: unknown) => void = () => {};
    a.externalLogin.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    const wrapper = await mountPage();
    await fill(wrapper, MOBILE, CODE);

    const loginBtn = buttons(wrapper)[1];
    loginBtn.vm.$emit('click');
    await flushPromises();
    loginBtn.vm.$emit('click');
    await flushPromises();

    expect(a.externalLogin).toHaveBeenCalledTimes(1);
    expect(loginBtn.props('loading')).toBe(true);

    release(ok('tok-9'));
    await flushPromises();
    expect(a.fetchExternalOrders).toHaveBeenCalledWith(MOBILE, 'tok-9');
    expect(wrapper.text()).toContain('我的预约单');
  });

  it('登录后展示脱敏手机号、单号/时段/形态/凭证类型，并可退出重新登录', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue(ok('tok-1') as never);
    a.fetchExternalOrders.mockResolvedValue(
      ok([
        externalOrder({
          orderNo: 'EXT-001',
          bizForm: 'signup',
          slotTime: '2026-10-09 10:00:00',
          credential: { credentialType: 'visitor_pass', qrMode: 'dynamic', status: 'valid' }
        })
      ]) as never
    );
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(wrapper.find('.rsv-ext__masked').text()).toBe('138****0000');
    const cardText = wrapper.find('.rsv-ext__orders .n-card').text();
    expect(cardText).toContain('访客登记');
    expect(cardText).toContain('EXT-001');
    expect(cardText).toContain('2026-10-09 10:00');
    expect(cardText).toContain('报名');
    expect(cardText).toContain('访客通行证');

    // 退出登录回到表单态，可重新登录
    const logoutBtn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '退出登录')!;
    await logoutBtn.trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
    expect(wrapper.text()).toContain('手机号验证码登录');
    expect(buttons(wrapper)[0].text()).toBe('获取验证码');
  });

  it('登录后刷新单据复用查单接口并提示成功；刷新失败展示错误且不崩', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue(ok('tok-1') as never);
    a.fetchExternalOrders.mockResolvedValue(ok([externalOrder()]) as never);
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();
    expect(a.fetchExternalOrders).toHaveBeenCalledTimes(1);

    const refreshBtn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '刷新状态')!;
    await refreshBtn.trigger('click');
    await flushPromises();
    expect(a.fetchExternalOrders).toHaveBeenCalledTimes(2);
    expect(a.fetchExternalOrders).toHaveBeenLastCalledWith(MOBILE, 'tok-1');
    expect(messageSpy.success).toHaveBeenCalledWith('单据已刷新');

    a.fetchExternalOrders.mockRejectedValueOnce(new Error('timeout'));
    await refreshBtn.trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-ext__error').text()).toBe('刷新失败，请稍后重试');
    expect(wrapper.findAll('.rsv-ext__orders .n-card')).toHaveLength(1);

    // 刷新业务错误：显示后端文案并保留空列表
    a.fetchExternalOrders.mockResolvedValueOnce({
      data: null,
      error: new Error('查询过于频繁'),
      response: undefined
    } as never);
    const headRefresh = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '刷新')!;
    await headRefresh.trigger('click');
    await flushPromises();
    expect(a.fetchExternalOrders).toHaveBeenCalledTimes(4);
    expect(wrapper.find('.rsv-ext__error').text()).toBe('查询过于频繁');
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
    expect(wrapper.text()).toContain('暂无关联单据');
  });

  it('登录成功但查单业务错误：进入登录后空态并展示错误文案', async () => {
    const a = await api();
    a.externalLogin.mockResolvedValue(ok('tok-3') as never);
    a.fetchExternalOrders.mockResolvedValue({
      data: null,
      error: new Error('缺少查询凭证'),
      response: undefined
    } as never);
    const wrapper = await mountPage();

    await fill(wrapper, MOBILE, CODE);
    await buttons(wrapper)[1].trigger('click');
    await flushPromises();

    expect(messageSpy.error).toHaveBeenCalledWith('缺少查询凭证');
    expect(wrapper.find('.rsv-ext__error').text()).toBe('缺少查询凭证');
    expect(wrapper.find('.rsv-ext__orders').exists()).toBe(false);
    expect(wrapper.text()).toContain('暂无关联单据');
  });
});

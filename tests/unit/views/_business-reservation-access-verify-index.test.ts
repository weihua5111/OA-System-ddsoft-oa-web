/**
 * access-verify/index.vue —— 门禁核验端（扫码/刷证 → 放行绿/拒绝红）。
 *
 * 覆盖点（按源码分支逐条对齐）：
 *   - 四态渲染：待机 / 核验中 / 放行 / 拒绝（含整屏 is-allow / is-deny 类）
 *   - 早退守卫：token 空、纯空白、以及「核验进行中」重入
 *   - 模式判定：18 位证件号走 idcard（token 置 undefined、idNo 传值），其余走 qrcode
 *   - gateId 空串不传（`gateId.value || undefined` 两侧）
 *   - 三条响应路径：成功 / 业务错误形状（error 非对象、error 无 message）/ 网络 reject
 *   - 拒绝原因取值链：后端 reason → 请求层 message → '--'，绝不出空提示
 *   - 放行且有 orderId 时自动出场核销 + 安排复位定时器；缺 orderId 不核销
 *   - 回车才核验（其它按键不触发）；卸载时清理定时器
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, resetRouter } from './reservation-harness';

/**
 * 页面把 NInput 实例存进 `tokenInput` ref 并在 onMounted 调 `focus()`；
 * 共享 stub 未 expose focus，直接调用会抛错。这里在原 stub 基础上补一个可调用的 focus，
 * 其余 props/emits 行为完全复用，避免重复实现。
 */
vi.mock('naive-ui', async () => {
  const harness = await import('./reservation-harness');
  const base = harness.naiveStubs.NInput as {
    name: string;
    props: string[];
    emits: string[];
    setup: (p: unknown, ctx: unknown) => unknown;
  };
  return {
    ...harness.naiveStubs,
    NInput: {
      name: 'NInput',
      props: base.props,
      emits: base.emits,
      setup(p: unknown, ctx: { expose: (o: Record<string, unknown>) => void }) {
        ctx.expose({ focus: vi.fn() });
        return base.setup(p, ctx);
      }
    }
  };
});
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

// 同一 spy 实例跨用例复用，beforeEach 只清记录（重复 spyOn 会残留上一用例的调用）
const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');

async function mountPage() {
  const mod = await import('@/views/_business/reservation/access-verify/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    accessVerify: vi.mocked(rsv.accessVerify),
    accessCheckout: vi.mocked(rsv.accessCheckout),
    fetchOrderDetail: vi.mocked(rsv.fetchOrderDetail)
  };
}

type W = Awaited<ReturnType<typeof mountPage>>;

/** 隐藏的 token 输入框（扫码枪/读卡器回传的入口） */
function tokenInput(w: W) {
  return w.find('.rsv-av__input');
}
/** 右上角闸机号输入框 */
function gateInput(w: W) {
  return w.find('.rsv-av__gate-input');
}
/** 抓取放行后自动复位用的 5s 定时器回调 */
function resetCallback() {
  return setTimeoutSpy.mock.calls.find(c => c[1] === 5000)?.[0] as (() => void) | undefined;
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
  setTimeoutSpy.mockClear();
  clearTimeoutSpy.mockClear();
  vi.clearAllMocks();
});

describe('access-verify 门禁核验端', () => {
  it('初始为待机态，闸机标签走门户文案（不泄漏 gate 内部键）', async () => {
    const w = await mountPage();
    await flushPromises();

    expect(w.find('.rsv-av__state--idle').text()).toBe('--');
    expect(w.classes()).not.toContain('is-allow');
    expect(w.classes()).not.toContain('is-deny');
    expect(w.text()).toContain('闸机');
    expect(w.text()).not.toContain('gate');
  });

  it('回车核验（qrcode）：参数形状正确，放行后自动出场核销并复位', async () => {
    const a = await api();
    a.accessVerify.mockResolvedValue(ok({ allow: true, reason: 'ok', orderId: 'o1' }) as never);
    a.accessCheckout.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();

    // 先填闸机号：gateId 非空时必须原样带上
    await gateInput(w).setValue('G1');
    await tokenInput(w).setValue('TICKET-1');
    // 非回车键不触发核验
    await tokenInput(w).trigger('keyup', { key: 'a' });
    await flushPromises();
    expect(a.accessVerify).not.toHaveBeenCalled();

    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(a.accessVerify).toHaveBeenCalledWith({
      token: 'TICKET-1',
      idNo: undefined,
      gateId: 'G1',
      verifyMode: 'qrcode',
      deviceIp: ''
    });
    // 放行：整屏变绿 + 大字勾
    expect(w.classes()).toContain('is-allow');
    expect(w.find('.rsv-av__state--allow').exists()).toBe(true);
    // 自动出场核销带上同一闸机号
    expect(a.accessCheckout).toHaveBeenCalledWith({ orderId: 'o1', gateId: 'G1' });
    // 输入框被清空，等待下一位
    expect((tokenInput(w).element as HTMLTextAreaElement).value).toBe('');

    // 5s 后自动复位到待机态
    const cb = resetCallback();
    expect(cb).toBeTypeOf('function');
    cb!();
    await flushPromises();
    expect(w.find('.rsv-av__state--idle').exists()).toBe(true);
  });

  it('18 位证件号走 idcard 模式（token 置 undefined、idNo 传值），gateId 空时不传', async () => {
    const a = await api();
    // allow=true 但缺 orderId → 不安排出场核销（`result.value.orderId` 假分支）
    a.accessVerify.mockResolvedValue(ok({ allow: true, reason: 'ok' }) as never);

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('123456789012345678');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(a.accessVerify).toHaveBeenCalledWith({
      token: undefined,
      idNo: '123456789012345678',
      gateId: undefined,
      verifyMode: 'idcard',
      deviceIp: ''
    });
    expect(w.classes()).toContain('is-allow');
    // 无 orderId：不做出场核销，也不安排复位定时器
    expect(a.accessCheckout).not.toHaveBeenCalled();
    expect(resetCallback()).toBeUndefined();
  });

  it('拒绝时展示后端 reason 且整屏变红', async () => {
    const a = await api();
    a.accessVerify.mockResolvedValue(ok({ allow: false, reason: '凭证已过期' }) as never);

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('TICKET-2');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(w.classes()).toContain('is-deny');
    expect(w.find('.rsv-av__state--deny').text()).toContain('凭证已过期');
    expect(a.accessCheckout).not.toHaveBeenCalled();
  });

  it('token 为空或纯空白时回车早退，不打接口', async () => {
    const a = await api();

    const w = await mountPage();
    await flushPromises();

    // 空串
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();
    // 纯空白（trim 后为空）
    await tokenInput(w).setValue('   ');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(a.accessVerify).not.toHaveBeenCalled();
    expect(w.find('.rsv-av__state--idle').exists()).toBe(true);
  });

  it('核验进行中重入被 verifying 守卫拦住，且期间展示「核验中」态', async () => {
    const a = await api();
    let release: (v: unknown) => void = () => {};
    a.accessVerify.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('TICKET-3');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    // 挂起期间处于 verifying 态
    expect(w.find('.rsv-av__state--wait').text()).toBe('...');

    // 再次回车：raw 非空但 verifying=true → 早退
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();
    expect(a.accessVerify).toHaveBeenCalledTimes(1);

    release(ok({ allow: false, reason: 'no' }));
    await flushPromises();
    expect(w.find('.rsv-av__state--deny').exists()).toBe(true);
  });

  it('接口 reject（Error）时取 message 作为拒绝原因', async () => {
    const a = await api();
    a.accessVerify.mockRejectedValue(new Error('网络超时'));

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('TICKET-4');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(w.classes()).toContain('is-deny');
    expect(w.find('.rsv-av__state--deny').text()).toContain('网络超时');
  });

  it('reject 非 Error（null）时回落默认提示，绝不出空原因', async () => {
    const a = await api();
    a.accessVerify.mockRejectedValue(null);

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('TICKET-5');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    // `(e)?.message` 走右侧（e 为 null 短路）→ `?? '核验请求失败'`
    expect(w.find('.rsv-av__state--deny').text()).toContain('核验请求失败');
  });

  it('业务错误形状异常时拒绝原因回落 --（error 非对象 / error 无 message）', async () => {
    const a = await api();

    const w = await mountPage();
    await flushPromises();

    // error 是字符串：`typeof res.error === 'object'` 走假分支
    a.accessVerify.mockResolvedValue({ data: null, error: 'oops' } as never);
    await tokenInput(w).setValue('T1');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();
    expect(w.find('.rsv-av__state--deny').text()).toContain('--');

    // error 是对象但无 message 字段：`'message' in res.error` 走假分支
    a.accessVerify.mockResolvedValue({ data: null, error: {} } as never);
    await tokenInput(w).setValue('T2');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();
    expect(w.find('.rsv-av__state--deny').text()).toContain('--');
  });

  it('未挂载时即调用 focus，卸载时清理复位定时器', async () => {
    const a = await api();
    a.accessVerify.mockResolvedValue(ok({ allow: true, reason: 'ok', orderId: 'o9' }) as never);
    a.accessCheckout.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('TICKET-6');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();
    expect(resetCallback()).toBeTypeOf('function');

    w.unmount();
    // onUnmounted 必须清掉复位定时器，避免离开页面后仍持有旧引用
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('放行后展示订单信息与脱敏最近记录，支持手动出场核销', async () => {
    const a = await api();
    a.accessVerify.mockResolvedValue(ok({ allow: true, reason: 'ok', orderId: 'o1' }) as never);
    a.accessCheckout.mockResolvedValue(ok(null) as never);
    a.fetchOrderDetail.mockResolvedValue(
      ok({ orderNo: 'R1', serviceName: '保洁', applicantName: '张三', slotTime: '2026-10-09 10:00' }) as never
    );

    const w = await mountPage();
    await flushPromises();

    await tokenInput(w).setValue('TICKET-ABCDEFGHIJ');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(a.fetchOrderDetail).toHaveBeenCalledWith('o1');
    const orderBox = w.find('.rsv-av__order');
    expect(orderBox.text()).toContain('R1');
    expect(orderBox.text()).toContain('保洁');
    expect(orderBox.text()).toContain('张三');
    expect(w.find('.rsv-av__checked').text()).toContain('已自动出场核销');

    // 最近核验记录：凭证脱敏 + 统计累加
    const rec = w.find('.rsv-av__record');
    expect(rec.exists()).toBe(true);
    expect(rec.text()).toContain('TICK****GHIJ');
    const stats = w.findAll('.rsv-av__stat');
    expect(stats[0].text()).toContain('1');
    expect(stats[1].text()).toContain('1');
    expect(stats[2].text()).toContain('0');

    // 手动再次出场核销
    a.accessCheckout.mockClear();
    const checkoutBtn = w.findAllComponents({ name: 'NButton' }).find(b => b.text() === '出场核销');
    await checkoutBtn!.trigger('click');
    await flushPromises();
    expect(a.accessCheckout).toHaveBeenCalledWith({ orderId: 'o1', gateId: undefined });
  });

  it('放行后订单详情拉取失败时安全兜底，不影响放行结果', async () => {
    const a = await api();
    a.accessVerify.mockResolvedValue(ok({ allow: true, reason: 'ok', orderId: 'o1' }) as never);
    a.accessCheckout.mockResolvedValue(ok(null) as never);
    a.fetchOrderDetail.mockRejectedValue(new Error('detail down'));

    const w = await mountPage();
    await flushPromises();
    await tokenInput(w).setValue('TICKET-7');
    await tokenInput(w).trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[access-verify] load order failed:', expect.any(Error));
    expect(w.classes()).toContain('is-allow');
    expect(w.find('.rsv-av__order').text()).toContain('o1'); // 回落展示 orderId
  });
});

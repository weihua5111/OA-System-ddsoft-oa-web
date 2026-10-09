/**
 * QrDisplay.vue —— 二维码凭证展示。
 * 覆盖：dynamic 定时换码 + 倒计时 + 失败降级、static_inline 直接展示、
 * 后端 dynamicRefreshSec 生效（且换码后不被 props 默认值打回）、
 * 二维码渲染异常降级为空、卸载清定时器。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as rsvApi from '@/service/api/reservation';
import QrDisplay from '@/views/_business/reservation/components/QrDisplay.vue';
import { fail, mountRsv, ok } from './reservation-harness';

const qr = vi.hoisted(() => ({ shouldThrow: false }));

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@/locales', () => ({ default: { global: { t: (k: string) => `i18n:${k}` } } }));
vi.mock('beautify-qrcode', () => ({
  encodeData: () => ({ encoded: true }),
  rendererRect: () => {
    if (qr.shouldThrow) throw new Error('render failed');
    return '<svg/>';
  }
}));

const credential = (over: Record<string, unknown> = {}) => ({
  orderId: 'o1',
  qrMode: 'dynamic',
  qrUrl: 'https://x/landing',
  dynamicRefreshSec: 5,
  validTo: '2026-10-09 12:00',
  ...over
});

beforeEach(() => {
  vi.useFakeTimers();
  qr.shouldThrow = false;
  vi.mocked(rsvApi.fetchCredential).mockReset();
  vi.mocked(rsvApi.refreshQr).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('QrDisplay', () => {
  it('dynamic：凭证里的二维码渲染成 data URI，并按后端 dynamicRefreshSec 起倒计时', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential()));
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(rsvApi.fetchCredential).toHaveBeenCalledWith('o1');
    expect(wrapper.find('.rsv-qr__img').attributes('src')).toMatch(/^data:image\/svg\+xml;base64,/);
    // 后端下发 5s，而不是 props 兜底的 60s
    expect(wrapper.find('.rsv-qr__countdown').text()).toBe('5s');
    expect(wrapper.find('.rsv-qr__valid').text()).toBe('2026-10-09 12:00');
    wrapper.unmount();
  });

  it('static_inline：直接用后端给的 qrUrl，不渲染倒计时', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(
      ok(credential({ qrMode: 'static_inline', qrUrl: 'https://x/static.png' }))
    );
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'static_inline' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__img').attributes('src')).toBe('https://x/static.png');
    expect(wrapper.find('.rsv-qr__countdown').exists()).toBe(false);
    wrapper.unmount();
  });

  it('倒计时归零后调 refreshQr 换码，并用固化周期重置倒计时（不打回 60s）', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential({ dynamicRefreshSec: 3 })));
    vi.mocked(rsvApi.refreshQr).mockResolvedValue(ok({ qrUrl: 'https://x/new', dynamicToken: 't', qrExpireAt: 'z' }));

    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__countdown').text()).toBe('3s');

    await vi.advanceTimersByTimeAsync(3000);
    expect(rsvApi.refreshQr).toHaveBeenCalledWith('o1');
    // 仍是 3s（effectiveSec 已固化为后端下发值），不是 props 默认的 60
    expect(wrapper.find('.rsv-qr__countdown').text()).toBe('3s');
    wrapper.unmount();
  });

  it('换码失败：展示降级提示，且不中断页面', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential({ dynamicRefreshSec: 1 })));
    vi.mocked(rsvApi.refreshQr).mockRejectedValue(new Error('net'));

    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.find('.rsv-qr__degraded').text()).toBe('i18n:common.refresh');
    expect(wrapper.find('.rsv-qr__countdown').exists()).toBe(false);
    wrapper.unmount();
  });

  it('换码成功但没带 qrUrl 时保持原码，也不重置倒计时', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential({ dynamicRefreshSec: 2 })));
    vi.mocked(rsvApi.refreshQr).mockResolvedValue(ok({ qrUrl: '', dynamicToken: '', qrExpireAt: '' }));

    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find('.rsv-qr__countdown').text()).toBe('0s');
    wrapper.unmount();
  });

  it('二维码渲染异常时降级为空图占位', async () => {
    qr.shouldThrow = true;
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential()));
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__img').exists()).toBe(false);
    expect(wrapper.find('.rsv-qr__placeholder').exists()).toBe(true);
    wrapper.unmount();
  });

  it('拉凭证失败时不渲染任何码，也不抛异常', async () => {
    vi.mocked(rsvApi.fetchCredential).mockRejectedValue(new Error('boom'));
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__placeholder').exists()).toBe(true);
    expect(wrapper.find('.rsv-qr__valid').exists()).toBe(false);
    wrapper.unmount();
  });

  it('凭证返回空 data 时按占位渲染', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(null));
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'static_inline' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__placeholder').exists()).toBe(true);
    wrapper.unmount();
  });

  it('接口返回 error 时同样按占位渲染', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(fail('404') as never);
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'static_inline' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__placeholder').exists()).toBe(true);
    wrapper.unmount();
  });

  it('static_inline 不起定时器；卸载时清理定时器不报错', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential({ qrMode: 'static_inline' })));
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'static_inline' } });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(rsvApi.refreshQr).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('非 dynamic 模式且 qrUrl 为空：两个分支都不进，保持占位', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(
      ok(credential({ qrMode: 'static_inline', qrUrl: '', validTo: '' }))
    );
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'static_inline' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__img').exists()).toBe(false);
    expect(wrapper.find('.rsv-qr__placeholder').exists()).toBe(true);
    expect(wrapper.find('.rsv-qr__valid').exists()).toBe(false);
    wrapper.unmount();
  });

  it('refreshSec 缺省 60s 且后端未下发周期时沿用 props 值', async () => {
    vi.mocked(rsvApi.fetchCredential).mockResolvedValue(ok(credential({ dynamicRefreshSec: 0 })));
    const wrapper = mountRsv(QrDisplay, { props: { orderId: 'o1', qrMode: 'dynamic' } });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.rsv-qr__countdown').text()).toBe('60s');
    wrapper.unmount();
  });
});

/**
 * visitor-pass/index.vue —— 访客通行码页。
 *
 * 覆盖点：
 *   - orderId / visitor / host 三个 query 的取值与缺失回落（`?? ''` 两侧）
 *   - runtime 配置未就绪时三处 `?. + ??` 兜底：visitor_pass / dynamic / 60s
 *   - runtime 配置就绪时透传后端下发的凭证类型 / 码模式 / 刷新周期（30s 必须压过 60s 兜底）
 *   - runtime 配置存在但字段缺失（可选链命中真值、空值合并仍回落）
 *   - visitorName / hostName 两个 v-if 分支
 *   - 打印按钮确实触发 window.print（打印样式表靠它隔离凭证区）
 */
import { defineComponent, h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, resetRouter, routeState } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

/**
 * QrDisplay 属 components/ 子组件（不在本目录覆盖率口径内）。
 * 用 stub 精确断言父页面向它透传的 orderId / qrMode / refreshSec —— 这正是「契约」本身，
 * 若让真组件渲染，withDefaults 会把 props 补齐成 60s，反而看不出父组件是否真的下发了后端配置值。
 */
const QrStub = defineComponent({
  name: 'QrDisplay',
  props: {
    orderId: { type: String, default: '' },
    qrMode: { type: String, default: '' },
    refreshSec: { type: Number, default: 0 }
  },
  setup: () => () => h('div', { class: 'stub-qr' })
});

const printSpy = vi.fn();

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  printSpy.mockClear();
  // jsdom 不实现打印，替换成 spy，组件里的 window.print() 才不会抛 Not implemented
  Object.defineProperty(window, 'print', { value: printSpy, writable: true, configurable: true });
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/visitor-pass/index.vue');
  return mountRsv(mod.default, { global: { stubs: { QrDisplay: QrStub } } });
}

/** 每个用例都把运行时配置 spy 复位为「加载不到配置」，避免上一个用例的缓存/返回值串味 */
async function runtimeApi() {
  const rsv = await import('@/service/api/reservation');
  const spy = vi.mocked(rsv.fetchServiceRuntimeConfig);
  spy.mockReset();
  spy.mockResolvedValue(ok(null) as never);
  return spy;
}

describe('visitor-pass 访客通行码页', () => {
  it('无 serviceId（运行时配置未就绪）时三处兜底：visitor_pass / dynamic / 60s', async () => {
    const runtime = await runtimeApi();
    const wrapper = await mountPage();
    await flushPromises();

    // serviceId 为空时 hook 直接早退，不该发运行时配置请求（否则每次进页都多打一个 404）
    expect(runtime).not.toHaveBeenCalled();
    expect(wrapper.find('.n-tag').text()).toBe('visitor_pass');
    const qr = wrapper.findComponent(QrStub);
    expect(qr.props('orderId')).toBe('');
    expect(qr.props('qrMode')).toBe('dynamic');
    expect(qr.props('refreshSec')).toBe(60);
    // 未带 visitor/host query，两行元信息都不渲染
    expect(wrapper.findAll('.rsv-vp__meta')).toHaveLength(0);
  });

  it('运行时配置就绪时透传后端凭证类型/码模式/刷新周期，并从 query 回填访客与接待人', async () => {
    const runtime = await runtimeApi();
    runtime.mockResolvedValue(ok({ credentialType: 'badge', qrMode: 'static_inline', dynamicRefreshSec: 30 }) as never);
    routeState.query = { orderId: 'o-9', serviceId: 'vp-cfg', visitor: '张三', host: '李四' };

    const wrapper = await mountPage();
    await flushPromises();

    expect(runtime).toHaveBeenCalledWith('vp-cfg');
    expect(wrapper.find('.n-tag').text()).toBe('badge');
    const qr = wrapper.findComponent(QrStub);
    expect(qr.props('orderId')).toBe('o-9');
    expect(qr.props('qrMode')).toBe('static_inline');
    // 后端配 30s 必须覆盖前端 60s 兜底，否则配置改了不生效
    expect(qr.props('refreshSec')).toBe(30);
    expect(wrapper.findAll('.rsv-vp__meta').map(n => n.text())).toEqual(['张三', '李四']);
  });

  it('运行时配置存在但字段缺失：可选链命中真值、空值合并仍回落兜底', async () => {
    const runtime = await runtimeApi();
    runtime.mockResolvedValue(ok({}) as never);
    routeState.query = { serviceId: 'vp-partial' };

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find('.n-tag').text()).toBe('visitor_pass');
    const qr = wrapper.findComponent(QrStub);
    expect(qr.props('qrMode')).toBe('dynamic');
    expect(qr.props('refreshSec')).toBe(60);
  });

  it('点「打印」调用 window.print（打印样式表只暴露凭证区）', async () => {
    await runtimeApi();
    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-vp__print').trigger('click');
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});

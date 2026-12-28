/**
 * execute/index.vue —— 服务执行页。
 *
 * 这页承载「签到 + 填服务表单 + 填结果表单 + 传附件 + 提交」整条履约链路，
 * 每个动作都有独立的早退条件与错误出口，任何一条没覆盖都可能在真机上白屏/重复提交：
 *   - orderId 来自 `route.query.orderId`，缺失时所有动作必须静默早退（不能拿空 id 打接口）；
 *   - checkinMode 必须等 detail 回来、按 serviceId 拉运行时配置后再定，且拉取失败要回落 manual；
 *   - 签到只能成功一次（checkinDone 守卫），失败/抛错不能置真；
 *   - 提交时两个 DynamicForm 可能都没渲染（快照缺失）→ ref 为 null，必须回落 {} 再提交，
 *     且提交成功才跳订单详情，业务错误/抛错都不跳。
 *
 * DynamicForm 用桩替代并让它返回自己的 initialValues，这样能验证 execute 确实把
 * `serviceFormSnapshot.values / applyFormSnapshot.values` 透传成了 formData/resultData。
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

// DynamicForm 只负责把 initialValues 取回来；用桩暴露 getFormData，才能断言提交 payload
vi.mock('@/views/_business/reservation/components/DynamicForm.vue', async () => {
  const { h } = await import('vue');
  return {
    default: {
      name: 'DynamicForm',
      props: ['rules', 'initialValues', 'readOnly', 'formId'],
      setup(props: { initialValues?: Record<string, unknown> }, ctx: { expose: (o: Record<string, unknown>) => void }) {
        ctx.expose({ getFormData: () => props.initialValues });
        return () => h('div', { class: 'dynamic-form-stub' });
      }
    }
  };
});

// 附件上传走统一 request 封装，单独 mock 掉才能断言上传请求
vi.mock('@/service/request', () => ({ request: vi.fn() }));

// 单文件首次 transform 可能 10s+，放宽超时
vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 });

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage(orderId?: string) {
  routeState.query = orderId === undefined ? {} : { orderId };
  const mod = await import('@/views/_business/reservation/execute/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const reqMod = await import('@/service/request');
  // 20261009-audit：原名 detail 与下方 detail() 夹具工厂同名，内层遮蔽外层
  const detailFn = vi.mocked(rsv.fetchExecuteDetail);
  const runtime = vi.mocked(rsv.fetchServiceRuntimeConfig);
  const checkinFn = vi.mocked(rsv.checkin);
  const submitFn = vi.mocked(rsv.submitExecute);
  const pendingFn = vi.mocked(rsv.fetchWorkbenchPending);
  const req = vi.mocked(reqMod.request);
  for (const fn of [detailFn, runtime, checkinFn, submitFn, pendingFn, req]) fn.mockReset();
  return {
    fetchExecuteDetail: detailFn,
    fetchServiceRuntimeConfig: runtime,
    checkin: checkinFn,
    submitExecute: submitFn,
    fetchWorkbenchPending: pendingFn,
    request: req
  };
}

/** 按文案取 NButton */
function btn(wrapper: Awaited<ReturnType<typeof mountPage>>, text: string, index = 0) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

function detail(over: Record<string, unknown> = {}) {
  return { serviceId: 'svc-1', serviceName: '保洁', orderNo: 'NO-1', status: 'servicing', ...over };
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
});

describe('execute 服务执行页', () => {
  it('无 orderId：不拉详情/配置，头部不渲染，签到与提交都静默早退', async () => {
    const a = await api();

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchExecuteDetail).not.toHaveBeenCalled();
    expect(a.fetchServiceRuntimeConfig).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-exe__head').exists()).toBe(false);

    await btn(wrapper, '签到').trigger('click');
    await flushPromises();
    expect(a.checkin).not.toHaveBeenCalled();

    await btn(wrapper, '提交').trigger('click');
    await flushPromises();
    expect(a.submitExecute).not.toHaveBeenCalled();
  });

  it('有 orderId：拉详情渲染头部，并按 detail.serviceId 拉运行时配置把 checkinMode 落到标签', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'qr' }) as never);

    const wrapper = await mountPage('o1');
    await flushPromises();

    expect(a.fetchExecuteDetail).toHaveBeenCalledWith('o1');
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledWith('svc-1');
    expect(wrapper.find('.rsv-exe__head').exists()).toBe(true);
    expect(wrapper.text()).toContain('保洁');
    expect(wrapper.text()).toContain('NO-1');
    expect(wrapper.text()).toContain('qr');
    // StatusTag 走门户文案：servicing → 服务中
    expect(wrapper.text()).toContain('服务中');
  });

  it('运行时配置返回空 data 时 checkinMode 回落 manual', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok(undefined) as never);

    const wrapper = await mountPage('o1');
    await flushPromises();

    expect(wrapper.text()).toContain('manual');
  });

  it('运行时配置 reject 时吞掉异常、留日志、checkinMode 保持 manual', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockRejectedValue(new Error('cfg down'));

    const wrapper = await mountPage('o1');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[execute] load runtime config failed:', expect.any(Error));
    expect(wrapper.text()).toContain('manual');
  });

  it('详情接口 reject 时吞掉异常、留日志、头部不渲染', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockRejectedValue(new Error('500'));

    const wrapper = await mountPage('o1');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[execute] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-exe__head').exists()).toBe(false);
    // detail 为空 → watch 拿到空 serviceId，不拉配置
    expect(a.fetchServiceRuntimeConfig).not.toHaveBeenCalled();
  });

  it('详情返回 data 为 null 时 detail 回落 null（?? null 分支）', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage('o1');
    await flushPromises();

    expect(wrapper.find('.rsv-exe__head').exists()).toBe(false);
  });

  it('快照存在时渲染两个 DynamicForm，提交把两个快照的 values 分别作为 formData/resultData 并跳转详情', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(
      ok(
        detail({
          serviceFormSnapshot: { rules: [{ id: 'a' }], values: { svcField: 'A' } },
          applyFormSnapshot: { rules: [{ id: 'b' }], values: { resField: 'B' } }
        })
      ) as never
    );
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.submitExecute).mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    expect(wrapper.findAll('.dynamic-form-stub')).toHaveLength(2);

    await btn(wrapper, '提交').trigger('click');
    await flushPromises();

    expect(a.submitExecute).toHaveBeenCalledWith({
      orderId: 'o9',
      formData: { svcField: 'A' },
      resultData: { resField: 'B' },
      attachments: []
    });
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=o9');
  });

  it('快照缺失时两个表单卡都不渲染，提交时 ref 为 null 回落成空对象', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.submitExecute).mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    expect(wrapper.findAll('.dynamic-form-stub')).toHaveLength(0);

    await btn(wrapper, '提交').trigger('click');
    await flushPromises();

    expect(a.submitExecute).toHaveBeenCalledWith({
      orderId: 'o9',
      formData: {},
      resultData: {},
      attachments: []
    });
  });

  it('快照存在但 rules 为空/缺失时不渲染表单卡（rules?.length 假值分支）', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(
      ok(
        detail({
          serviceFormSnapshot: { rules: [], values: {} },
          // 故意不给 rules，覆盖 `rules?.length` 的可选链空值分支
          applyFormSnapshot: { values: {} }
        })
      ) as never
    );
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    expect(wrapper.findAll('.dynamic-form-stub')).toHaveLength(0);
  });

  it('提交返回业务错误时不跳转订单详情', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.submitExecute).mockResolvedValue(fail('参数不合法') as never);

    const wrapper = await mountPage('o9');
    await flushPromises();
    await btn(wrapper, '提交').trigger('click');
    await flushPromises();

    expect(routerPush).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-exe__alert').text()).toContain('参数不合法');
  });

  it('提交 reject 时进 catch、留日志、submitting 复位让按钮可再点', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.submitExecute).mockRejectedValue(new Error('boom'));

    const wrapper = await mountPage('o9');
    await flushPromises();
    await btn(wrapper, '提交').trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[execute] submit failed:', expect.any(Error));
    expect(btn(wrapper, '提交').props('disabled')).toBe(false);
  });

  it('提交进行中重复点击被 submitting 守卫拦住', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    let release: (v: unknown) => void = () => {};
    vi.mocked(a.submitExecute).mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage('o9');
    await flushPromises();

    const submitBtn = btn(wrapper, '提交');
    submitBtn.vm.$emit('click');
    await flushPromises();
    submitBtn.vm.$emit('click');
    await flushPromises();

    expect(a.submitExecute).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('签到成功：用运行时 checkinMode 提交、按钮变 ✓，再点不重复签到', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'qr' }) as never);
    vi.mocked(a.checkin).mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    await btn(wrapper, '签到').trigger('click');
    await flushPromises();

    expect(a.checkin).toHaveBeenCalledWith({ orderId: 'o9', mode: 'qr' });
    // 签到成功后按钮文案变 ✓
    expect(btn(wrapper, '✓')).toBeTruthy();

    // 按钮已 disabled，从实例再派发一次，checkinDone 守卫应拦住
    btn(wrapper, '✓').vm.$emit('click');
    await flushPromises();
    expect(a.checkin).toHaveBeenCalledTimes(1);
  });

  it('签到返回业务错误时 checkinDone 不置真，按钮仍可重试', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.checkin).mockResolvedValue(fail('不在范围内') as never);

    const wrapper = await mountPage('o9');
    await flushPromises();
    await btn(wrapper, '签到').trigger('click');
    await flushPromises();

    expect(btn(wrapper, '签到')).toBeTruthy();
  });

  it('签到 reject 时进 catch 留日志', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.checkin).mockRejectedValue(new Error('net'));

    const wrapper = await mountPage('o9');
    await flushPromises();
    await btn(wrapper, '签到').trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[execute] checkin failed:', expect.any(Error));
  });

  it('附件上传成功：以 multipart 请求上传并收集 url，按文件名渲染标签', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.request).mockResolvedValue({ data: { url: 'http://cdn/rsv/a.png' }, error: null } as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    const input = wrapper.find('input[type="file"]');
    Object.defineProperty(input.element, 'files', {
      value: [new File(['x'], 'a.png', { type: 'image/png' })],
      configurable: true
    });
    await input.trigger('change');
    await flushPromises();

    expect(a.request).toHaveBeenCalledTimes(1);
    expect(a.request.mock.calls[0][0]).toMatchObject({
      url: '/file/upload',
      method: 'post',
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    expect(wrapper.find('.rsv-exe__files').exists()).toBe(true);
    expect(wrapper.text()).toContain('a.png');
  });

  it('上传响应无 url 时不收集附件，附件区不渲染', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.request).mockResolvedValue({ data: null, error: null } as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    const input = wrapper.find('input[type="file"]');
    Object.defineProperty(input.element, 'files', {
      value: [new File(['x'], 'a.png')],
      configurable: true
    });
    await input.trigger('change');
    await flushPromises();

    expect(wrapper.find('.rsv-exe__files').exists()).toBe(false);
  });

  it('上传 reject 时进 catch 留日志', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);
    vi.mocked(a.request).mockRejectedValue(new Error('upload 500'));

    const wrapper = await mountPage('o9');
    await flushPromises();

    const input = wrapper.find('input[type="file"]');
    Object.defineProperty(input.element, 'files', {
      value: [new File(['x'], 'a.png')],
      configurable: true
    });
    await input.trigger('change');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[execute] upload failed:', expect.any(Error));
  });

  it('未选择文件时直接早退：files 为空与 files 为 null 都不打上传接口', async () => {
    const a = await api();
    vi.mocked(a.fetchExecuteDetail).mockResolvedValue(ok(detail()) as never);
    vi.mocked(a.fetchServiceRuntimeConfig).mockResolvedValue(ok({ checkinMode: 'manual' }) as never);

    const wrapper = await mountPage('o9');
    await flushPromises();

    const input = wrapper.find('input[type="file"]');
    // 默认空 FileList → files[0] 为 undefined → 早退
    await input.trigger('change');
    await flushPromises();
    // files 为 null → 可选链短路 → 早退
    Object.defineProperty(input.element, 'files', { value: null, configurable: true });
    await input.trigger('change');
    await flushPromises();

    expect(a.request).not.toHaveBeenCalled();
  });

  it('无 orderId 时展示可执行订单（去重），点「开始执行」跳转带 orderId', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockImplementation(((params: { tab: string }) => {
      const rows =
        params.tab === 'pending_service'
          ? [
              { id: 'o1', orderNo: 'R1', serviceName: '保洁', status: 'pending_service' },
              { id: 'o2', orderNo: 'R2', serviceName: '维修' }
            ]
          : [
              { id: 'o2', orderNo: 'R2', serviceName: '维修' },
              { id: 'o3', orderNo: 'R3', serviceName: '巡检' }
            ];
      return Promise.resolve(pageOk(rows));
    }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 20, tab: 'pending_service' });
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 20, tab: 'serving' });
    const rows = wrapper.findAll('.rsv-exe__pending-row');
    expect(rows).toHaveLength(3);
    expect(rows[0].text()).toContain('保洁');

    await rows[0].find('.n-button').trigger('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/execute', query: { orderId: 'o1' } });
  });

  it('无 orderId 且无待执行订单时展示空态', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.rsv-exe__pending-row')).toHaveLength(0);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });
});

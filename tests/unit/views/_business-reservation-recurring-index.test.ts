/**
 * recurring/index.vue —— 周期预约提交页。
 *
 * 这个页面的核心是 `previewDates` 的前端预览展开，它和后端展开算法必须一致，
 * 否则用户看到的期次和实际提交的不一样。展开有三条容易写错的分支，都要锁住：
 *   1. daily：按天连续推进；
 *   2. weekly/spec_week：按选中的星期逐周推进（注意 `(d - start.getDay() + 7) % 7`
 *      把「本周已过的那一天」推到下周，不会生成过去日期）；
 *   3. 周几为空 / 开始日期非法时预览为空，且外层循环必须能停下来（w 上限保护），
 *      不能因为 out 永远填不满而死循环。
 *
 * 提交侧覆盖三条出口：全部成功 / 部分期次被跳过（必须让用户看见哪几期没约上）/ 抛错；
 * 以及 `submitting` 重入守卫——重复点击不能重复下单。
 */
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
  routeState,
  routerPush
} from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

// 单文件首次 transform 可能 10s+，放宽超时
vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 });

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/recurring/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const fn = vi.mocked(rsv.submitRecurringOrder);
  fn.mockReset();
  return { submitRecurringOrder: fn };
}

/** 按文案取 NButton（stub 根元素是 <button>，文本来自默认插槽） */
function btn(wrapper: Awaited<ReturnType<typeof mountPage>>, text: string, index = 0) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

/** 预览区的日期标签数量 */
function previewCount(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  return wrapper.find('.rsv-rec__preview').findAll('.n-tag').length;
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
  resetNotifiers();
  (window as unknown as { $message?: unknown }).$message = messageStub;
});

describe('recurring 周期预约页', () => {
  it('默认 weekly + 周一 + 4 期：预览按周展开出 4 个日期，周几区可见', async () => {
    const wrapper = await mountPage();

    // 5 个字段：服务/模式/开始/次数/周次（weekly 时周次区可见）
    expect(wrapper.findAll('.rsv-rec__field')).toHaveLength(5);
    expect(wrapper.findAllComponents({ name: 'NButton' }).filter(b => ['Mon', 'Sun'].includes(b.text()))).toHaveLength(
      2
    );
    expect(previewCount(wrapper)).toBe(4);
    // 默认周一被选中：type=primary、非 secondary
    expect(btn(wrapper, 'Mon').props('type')).toBe('primary');
    expect(btn(wrapper, 'Tue').props('type')).toBe('default');
    expect(btn(wrapper, 'Tue').props('secondary')).toBe(true);
  });

  it('切到 daily：周几区隐藏，预览按天连续展开', async () => {
    const wrapper = await mountPage();

    await wrapper.find('select.n-select').setValue('daily');
    await flushPromises();

    // mode=daily 时 `v-if="mode !== 'daily'"` 为假 → 周次区消失
    expect(wrapper.findAll('.rsv-rec__field')).toHaveLength(4);
    expect(wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === 'Mon')).toHaveLength(0);

    // 次数改成 3 → 预览 3 个连续日期
    await wrapper.find('input.n-input-number').setValue('3');
    await flushPromises();
    expect(previewCount(wrapper)).toBe(3);
    const dates = wrapper
      .find('.rsv-rec__preview')
      .findAll('.n-tag')
      .map(n => n.text());
    for (const d of dates) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('周几按钮可增删：点 Tue 选中、再点 Tue 取消、点 Mon 取消', async () => {
    const wrapper = await mountPage();

    await btn(wrapper, 'Tue').trigger('click');
    expect(btn(wrapper, 'Tue').props('type')).toBe('primary');

    await btn(wrapper, 'Tue').trigger('click');
    expect(btn(wrapper, 'Tue').props('type')).toBe('default');

    // 取消唯一的周一 → 集合为空
    await btn(wrapper, 'Mon').trigger('click');
    expect(btn(wrapper, 'Mon').props('type')).toBe('default');
  });

  it('周几集合为空时预览为空（外层循环靠 w 上限退出，不死循环）', async () => {
    const wrapper = await mountPage();

    await btn(wrapper, 'Mon').trigger('click');
    await flushPromises();

    expect(previewCount(wrapper)).toBe(0);
  });

  it('开始日期为非法字符串时预览为空，不会生成无效日期', async () => {
    const wrapper = await mountPage();

    // 第二个 NInput 是开始日期（自由文本）。填非数字串后 parseLocalDate 得到
    // Invalid Date：getDay() 为 NaN → 推算出的 cur 与 start 比较恒为 false，
    // 预览为空（同时覆盖 `(m ?? 1)/(d ?? 1)` 的 undefined 回落分支）。
    const inputs = wrapper.findAll('textarea.n-input');
    await inputs[1].setValue('abc');
    await flushPromises();

    expect(previewCount(wrapper)).toBe(0);
  });

  it('多选星期且次数填满时，同一次外层迭代内即截断到次数上限', async () => {
    const wrapper = await mountPage();

    await btn(wrapper, 'Tue').trigger('click');
    await btn(wrapper, 'Wed').trigger('click');
    await wrapper.find('input.n-input-number').setValue('2');
    await flushPromises();

    // 周一/二/三 三个候选，但 repeatCount=2 → 只出 2 个
    expect(previewCount(wrapper)).toBe(2);
  });

  it('提交成功（无跳过）：payload 形状正确、提示成功期次数、跳转我的预约', async () => {
    const a = await api();
    vi.mocked(a.submitRecurringOrder).mockResolvedValue(ok({ childOrderIds: ['o1', 'o2'], skipped: [] }) as never);

    const wrapper = await mountPage();
    // 服务 ID 是第一个 NInput
    await wrapper.findAll('textarea.n-input')[0].setValue('svc-9');
    await btn(wrapper, '提交预约').trigger('click');
    await flushPromises();

    expect(a.submitRecurringOrder).toHaveBeenCalledWith({
      serviceId: 'svc-9',
      mode: 'weekly',
      startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      repeatCount: 4,
      weekDays: [1]
    });
    expect(messageStub.success).toHaveBeenCalledWith('周期预约已提交，共 2 期');
    expect(messageStub.warning).not.toHaveBeenCalled();
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('部分期次被跳过时弹 warning，文案含成功数、跳过数与逐条原因', async () => {
    const a = await api();
    vi.mocked(a.submitRecurringOrder).mockResolvedValue(
      ok({ childOrderIds: ['o1'], skipped: [{ date: '2026-10-10', reason: '已约满' }] }) as never
    );

    const wrapper = await mountPage();
    await btn(wrapper, '提交预约').trigger('click');
    await flushPromises();

    expect(messageStub.warning).toHaveBeenCalledWith('成功 1 期，跳过 1 期：2026-10-10（已约满）');
    expect(messageStub.success).not.toHaveBeenCalled();
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('后端只返回 error 无 data 时按 0 期成功处理（?? [] 回落）', async () => {
    const a = await api();
    vi.mocked(a.submitRecurringOrder).mockResolvedValue(ok(undefined) as never);

    const wrapper = await mountPage();
    await btn(wrapper, '提交预约').trigger('click');
    await flushPromises();

    expect(messageStub.success).toHaveBeenCalledWith('周期预约已提交，共 0 期');
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('提交 reject 且带 message 时，把 message 原样提示并留日志', async () => {
    const a = await api();
    vi.mocked(a.submitRecurringOrder).mockRejectedValue(new Error('后端 500'));

    const wrapper = await mountPage();
    await btn(wrapper, '提交预约').trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[recurring] submit failed:', expect.any(Error));
    expect(messageStub.error).toHaveBeenCalledWith('后端 500');
    expect(routerPush).not.toHaveBeenCalled();
  });

  it('reject 的是无 message 的异常时回落到「提交失败」文案', async () => {
    const a = await api();
    vi.mocked(a.submitRecurringOrder).mockRejectedValue(undefined);

    const wrapper = await mountPage();
    await btn(wrapper, '提交预约').trigger('click');
    await flushPromises();

    expect(messageStub.error).toHaveBeenCalledWith('提交失败');
  });

  it('提交进行中重复点击被 submitting 守卫拦住', async () => {
    const a = await api();
    let release: (v: unknown) => void = () => {};
    vi.mocked(a.submitRecurringOrder).mockImplementation(() => new Promise(r => (release = r)));

    const wrapper = await mountPage();
    const submitBtn = btn(wrapper, '提交预约');
    // disabled 的按钮 DOM 点击不触发，直接从实例派发两次
    submitBtn.vm.$emit('click');
    await flushPromises();
    submitBtn.vm.$emit('click');
    await flushPromises();

    expect(a.submitRecurringOrder).toHaveBeenCalledTimes(1);
    release(ok({ childOrderIds: [], skipped: [] }));
    await flushPromises();
  });

  it('未挂载全局 $message 时提交不抛错（可选链空值分支）', async () => {
    const a = await api();
    vi.mocked(a.submitRecurringOrder).mockResolvedValue(ok({ childOrderIds: ['o1'], skipped: [] }) as never);
    (window as unknown as { $message?: unknown }).$message = undefined;

    const wrapper = await mountPage();
    await btn(wrapper, '提交预约').trigger('click');
    await flushPromises();

    // 没有 message 也要走到跳转，不能因提示失败而中断
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });
});

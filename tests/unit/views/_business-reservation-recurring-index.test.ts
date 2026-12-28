/**
 * recurring/index.vue —— 周期预约提交页。
 *
 * 覆盖点：
 *   - 服务选择：query serviceId 时锁定服务名（不渲染下拉），否则 NSelect 可选；目录失败提示
 *   - 周期规则：daily 隐藏星期区并按天连续展开；weekly/spec_week 按所选星期逐周展开
 *   - 星期 chips：周一..周日增删、集合为空预览为空（外层循环有上限不死循环）
 *   - 日期选择：NDatePicker formattedValue 空值传 null 回落空串；非法/空开始日期预览为空
 *   - 结束日期仅折算期数（不新增后端字段）：weekly/daily 折算、起止倒置/无命中保持原期数、
 *     切换模式/星期/开始日期同步刷新期数；改期数清空结束日期
 *   - 提交 payload 形状（仅 serviceId/mode/startDate/repeatCount/weekDays）
 *   - 提交结果：全部成功 / 部分跳过（warning 文案 + 结果卡明细）/ data 缺省按 0 期 /
 *     res.error 提示 / reject 日志与兜底文案 / submitting 重入 / 无 $message 可选链
 *   - 结果卡动作：前往我的预约 / 继续规划 / 返回广场
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, localDateStr } from '@/hooks/reservation';
import {
  fail,
  messageStub,
  mountRsv,
  ok,
  resetNotifiers,
  resetRouter,
  routeState,
  routerPush
} from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const TODAY = localDateStr();

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

async function mountPage() {
  const mod = await import('@/views/_business/reservation/recurring/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const catalog = vi.mocked(rsv.fetchServiceCatalog);
  const submit = vi.mocked(rsv.submitRecurringOrder);
  catalog.mockReset().mockResolvedValue(ok({ rows: [], total: 0, pageNum: 1, pageSize: 100 }) as never);
  submit.mockReset();
  return { catalog, submit };
}

/** 锁定服务的默认场景：免去每次选择服务 */
async function mountLocked(rows: Array<{ id: string; name: string }> = [{ id: 'svc-1', name: '会议室预约' }]) {
  const a = await api();
  routeState.query = { serviceId: 'svc-1' };
  a.catalog.mockResolvedValue(ok({ rows, total: rows.length, pageNum: 1, pageSize: 100 }) as never);
  const wrapper = await mountPage();
  await flushPromises();
  return { ...a, wrapper };
}

/** 未锁定服务：返回待选择场景 */
async function mountUnlocked() {
  const a = await api();
  routeState.query = {};
  a.catalog.mockResolvedValue(
    ok({ rows: [{ id: 'svc-9', name: '会议室预约' }], total: 1, pageNum: 1, pageSize: 100 }) as never
  );
  const wrapper = await mountPage();
  await flushPromises();
  return { ...a, wrapper };
}

function btn(wrapper: Wrapper, text: string) {
  return wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text().trim() === text);
}
function modeBtn(wrapper: Wrapper, label: string) {
  return wrapper.findAll('.mode').find(b => b.text().includes(label))!;
}
function previewDates(wrapper: Wrapper) {
  return wrapper.findAll('.preview .n-tag').map(n => n.text());
}
function dateInputs(wrapper: Wrapper) {
  return wrapper.findAll('input.n-date-picker');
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
  it('默认 weekly + 周一 + 4 期：按周展开 4 个日期，星期 chips 与选中态正确', async () => {
    const { wrapper, catalog } = await mountLocked();

    expect(catalog).toHaveBeenCalledWith({ pageNum: 1, pageSize: 100 });
    expect(modeBtn(wrapper, '每周').classes()).toContain('active');
    // 7 个星期 chips：周一..周日
    const days = wrapper.findAll('.rec-day');
    expect(days).toHaveLength(7);
    expect(days[0].text().trim()).toBe('周一');
    expect(days[6].text().trim()).toBe('周日');
    expect(btn(wrapper, '周一')!.props('type')).toBe('primary');
    expect(btn(wrapper, '周二')!.props('type')).toBe('default');
    expect(btn(wrapper, '周二')!.props('secondary')).toBe(true);
    // 开始日期默认今天
    expect(dateInputs(wrapper)[0].element.value).toBe(TODAY);
    // 预览 4 期
    const dates = previewDates(wrapper);
    expect(dates).toHaveLength(4);
    for (const d of dates) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(wrapper.find('.preview__range').text()).toContain(`开始 ${TODAY}`);
  });

  it('切到 daily：星期区隐藏，预览按天连续展开；改期数实时更新', async () => {
    const { wrapper } = await mountLocked();

    await modeBtn(wrapper, '每天').trigger('click');
    await flushPromises();

    expect(wrapper.findAll('.rec-day')).toHaveLength(0);
    const dates = previewDates(wrapper);
    expect(dates).toHaveLength(4);
    expect(dates[0]).toBe(TODAY);
    expect(dates[1]).toBe(localDateStr(addDays(new Date(), 1)));
    expect(dates[3]).toBe(localDateStr(addDays(new Date(), 3)));

    await wrapper.find('input.n-input-number').setValue('3');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(3);
  });

  it('星期 chips 增删：点周二选中、再点取消、取消唯一周一后预览为空', async () => {
    const { wrapper } = await mountLocked();

    await btn(wrapper, '周二')!.trigger('click');
    expect(btn(wrapper, '周二')!.props('type')).toBe('primary');
    expect(btn(wrapper, '周二')!.props('secondary')).toBe(false);

    await btn(wrapper, '周二')!.trigger('click');
    expect(btn(wrapper, '周二')!.props('type')).toBe('default');

    await btn(wrapper, '周一')!.trigger('click');
    await flushPromises();
    expect(btn(wrapper, '周一')!.props('type')).toBe('default');
    expect(previewDates(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无可预览期次');
  });

  it('多选星期且期数填满时，同一次迭代内截断到次数上限', async () => {
    const { wrapper } = await mountLocked();

    await btn(wrapper, '周二')!.trigger('click');
    await btn(wrapper, '周三')!.trigger('click');
    await wrapper.find('input.n-input-number').setValue('2');
    await flushPromises();

    expect(previewDates(wrapper)).toHaveLength(2);
  });

  it('开始日期为非法字符串或清空（null）时预览为空', async () => {
    const { wrapper } = await mountLocked();

    await dateInputs(wrapper)[0].setValue('abc');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(0);

    // 清空日期：NDatePicker 回传 null → 回落空串，不生成 1900 之类的无效期次
    await dateInputs(wrapper)[0].setValue('');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(0);
    expect(wrapper.find('.preview__range').text()).toContain('开始 --');
  });

  it('结束日期按周折算期数：2026-01-05 至 2026-01-26 的周一为 4 期；改期数清空结束日期', async () => {
    const { wrapper } = await mountLocked();

    await dateInputs(wrapper)[0].setValue('2026-01-05');
    await dateInputs(wrapper)[1].setValue('2026-01-26');
    await flushPromises();

    expect(previewDates(wrapper)).toEqual(['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26']);
    expect((wrapper.find('input.n-input-number').element as HTMLInputElement).value).toBe('4');

    // 手动改期数 → 结束日期清空，避免口径不一致
    await wrapper.find('input.n-input-number').setValue('2');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(2);
    expect((dateInputs(wrapper)[1].element as HTMLInputElement).value).toBe('');
  });

  it('结束日期按天折算期数（daily 分支）', async () => {
    const { wrapper } = await mountLocked();

    await modeBtn(wrapper, '每天').trigger('click');
    await dateInputs(wrapper)[0].setValue('2026-01-05');
    await dateInputs(wrapper)[1].setValue('2026-01-07');
    await flushPromises();

    expect(previewDates(wrapper)).toEqual(['2026-01-05', '2026-01-06', '2026-01-07']);
    expect((wrapper.find('input.n-input-number').element as HTMLInputElement).value).toBe('3');
  });

  it('结束日期早于开始日期或区间内无命中时保持原期数不变', async () => {
    const { wrapper } = await mountLocked();

    // 早于开始日期：不折算
    await dateInputs(wrapper)[0].setValue('2026-01-05');
    await dateInputs(wrapper)[1].setValue('2026-01-01');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(4);

    // 只选周日，结束日期在周日之前 → 命中 0 期，保持原期数
    await btn(wrapper, '周一')!.trigger('click');
    await btn(wrapper, '周日')!.trigger('click');
    await dateInputs(wrapper)[1].setValue('2026-01-10');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(4);
    expect(previewDates(wrapper)[0]).toBe('2026-01-11');
  });

  it('已选结束日期后切换星期或周期规则会重新按结束日期折算期数', async () => {
    const { wrapper } = await mountLocked();

    await dateInputs(wrapper)[0].setValue('2026-01-05');
    await dateInputs(wrapper)[1].setValue('2026-01-26');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(4);

    // 加选周二：周一 4 期 + 周二（6/13/20）3 期 = 7 期
    await btn(wrapper, '周二')!.trigger('click');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(7);

    // 切每天：1/5 ~ 1/26 共 22 天
    await modeBtn(wrapper, '每天').trigger('click');
    await flushPromises();
    expect(previewDates(wrapper)).toHaveLength(22);
    expect(previewDates(wrapper)[21]).toBe('2026-01-26');
  });

  it('query 带 serviceId 时锁定服务名并展示锁定态，不渲染服务下拉', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockResolvedValue(ok({ parentOrderId: 'p1', childOrderIds: ['o1'], skipped: [] }) as never);

    const locked = wrapper.find('.locked');
    expect(locked.exists()).toBe(true);
    expect(locked.text()).toContain('会议室预约');
    expect(locked.text()).toContain('已锁定');
    expect(wrapper.find('select.n-select').exists()).toBe(false);

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();
    expect(submit).toHaveBeenCalledWith({
      serviceId: 'svc-1',
      mode: 'weekly',
      startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      repeatCount: 4,
      weekDays: [1]
    });
  });

  it('未锁定服务时通过下拉选择服务，提交带上所选 serviceId 且无 endDate 字段', async () => {
    const { wrapper, submit } = await mountUnlocked();
    submit.mockResolvedValue(ok({ parentOrderId: '', childOrderIds: ['o1'], skipped: [] }) as never);

    expect(wrapper.find('.locked').exists()).toBe(false);
    await wrapper.find('select.n-select').setValue('svc-9');
    await flushPromises();
    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    const payload = submit.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.serviceId).toBe('svc-9');
    expect(Object.keys(payload).sort()).toEqual(['mode', 'repeatCount', 'serviceId', 'startDate', 'weekDays']);
  });

  it('未锁定服务且服务目录加载失败：留日志并提示，仍可手动操作表单', async () => {
    const a = await api();
    routeState.query = {};
    a.catalog.mockRejectedValue(new Error('net'));
    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[recurring] load services failed:', expect.any(Error));
    expect(wrapper.text()).toContain('服务列表加载失败');
    expect(wrapper.find('select.n-select').exists()).toBe(true);
  });

  it('提交全部成功：提示成功期数、展示结果卡（不自动跳转），可前往我的预约/继续规划/返回广场', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockResolvedValue(ok({ parentOrderId: 'parent-1', childOrderIds: ['o1', 'o2'], skipped: [] }) as never);

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    expect(messageStub.success).toHaveBeenCalledWith('周期预约已提交，共 2 期');
    expect(messageStub.warning).not.toHaveBeenCalled();
    expect(routerPush).not.toHaveBeenCalled();

    const result = wrapper.find('.result');
    expect(result.exists()).toBe(true);
    expect(result.text()).toContain('周期预约提交成功');
    expect(result.text()).toContain('成功生成 2 期');
    expect(result.text()).toContain('parent-1');

    await btn(wrapper, '前往我的预约')!.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');

    await btn(wrapper, '返回广场')!.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation');

    await btn(wrapper, '继续规划')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.result').exists()).toBe(false);
    expect(wrapper.findAll('.mode')).toHaveLength(3);
  });

  it('部分期次被跳过时弹 warning 并在结果卡列出跳过明细', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockResolvedValue(
      ok({ parentOrderId: 'p2', childOrderIds: ['o1'], skipped: [{ date: '2026-10-10', reason: '已约满' }] }) as never
    );

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    expect(messageStub.warning).toHaveBeenCalledWith('成功 1 期，跳过 1 期：2026-10-10（已约满）');
    expect(messageStub.success).not.toHaveBeenCalled();
    const result = wrapper.find('.result');
    expect(result.classes()).toContain('is-partial');
    expect(result.text()).toContain('周期预约部分生成');
    expect(result.find('.result__skipped').text()).toContain('2026-10-10');
    expect(result.find('.result__skipped').text()).toContain('已约满');

    await btn(wrapper, '前往我的预约')!.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('后端只返回空 data 时按 0 期成功处理（?? [] 回落）', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockResolvedValue(ok(undefined) as never);

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    expect(messageStub.success).toHaveBeenCalledWith('周期预约已提交，共 0 期');
    expect(wrapper.find('.result').text()).toContain('成功生成 0 期');
  });

  it('业务错误（res.error）：明确提示并留在表单，submitting 复位', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockResolvedValue(fail('请先选择服务') as never);

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    expect(messageStub.error).toHaveBeenCalledWith('请先选择服务');
    expect(wrapper.find('.submit__error').text()).toContain('请先选择服务');
    expect(wrapper.find('.result').exists()).toBe(false);
    expect(btn(wrapper, '提交预约')!.props('disabled')).toBe(false);
  });

  it('提交 reject 且带 message 时，把 message 原样提示并留日志', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockRejectedValue(new Error('后端 500'));

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[recurring] submit failed:', expect.any(Error));
    expect(messageStub.error).toHaveBeenCalledWith('后端 500');
    expect(wrapper.find('.submit__error').text()).toContain('后端 500');
    expect(routerPush).not.toHaveBeenCalled();
  });

  it('reject 的是无 message 的异常时回落到「提交失败」文案', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockRejectedValue(undefined);

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    expect(messageStub.error).toHaveBeenCalledWith('提交失败');
  });

  it('提交进行中重复点击被 submitting 守卫拦住，完成后展示结果卡', async () => {
    const { wrapper, submit } = await mountLocked();
    let release: (v: unknown) => void = () => {};
    submit.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const submitBtn = btn(wrapper, '提交预约')!;
    submitBtn.vm.$emit('click');
    await flushPromises();
    submitBtn.vm.$emit('click');
    await flushPromises();
    expect(submit).toHaveBeenCalledTimes(1);

    release(ok({ childOrderIds: ['o1'], skipped: [] }));
    await flushPromises();
    expect(wrapper.find('.result').exists()).toBe(true);
  });

  it('未挂载全局 $message 时提交不抛错（可选链空值分支）', async () => {
    const { wrapper, submit } = await mountLocked();
    submit.mockResolvedValue(ok({ parentOrderId: '', childOrderIds: ['o1'], skipped: [] }) as never);
    (window as unknown as { $message?: unknown }).$message = undefined;

    await btn(wrapper, '提交预约')!.trigger('click');
    await flushPromises();

    // 没有 message 也要进入结果卡，且可前往我的预约
    expect(wrapper.find('.result').exists()).toBe(true);
    await btn(wrapper, '前往我的预约')!.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });
});

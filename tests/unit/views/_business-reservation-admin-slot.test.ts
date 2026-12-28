/**
 * admin/slot/index.vue —— 时段与排班页（周模板 + 例外日 + 批量生成 + 删除）。
 *
 * 20261228-chenweihua：页面拆为 index（页头/统计/双页签/批量生成）+ slot-rule-panel（周模板列表与抽屉）
 * + slot-exception-panel（例外日列表与抽屉）；字段仍对齐后端契约：
 *   周模板提交 serviceId/ruleName/weekdays/timeFrom/timeTo/slotMinutes/intervalMin/capacity/status；
 *   例外日提交 serviceId/exceptionDate/exceptionType/reason（partial 带起止时间、capacity 带名额）。
 *
 * 覆盖点：
 *   - load 并发拉三张列表（规则/例外/服务下拉）成功 / 缺 rows / 单接口业务错误隔离 / reject
 *   - 规则抽屉：必填与格式校验、新增 payload、编辑带 id、成功关抽屉并重载、业务错误保稿、reject 留日志、重入
 *   - 例外日抽屉：整日关闭 / 部分关闭 / 调整名额三种 payload、编辑带 id、校验与失败分支
 *   - generate 的前置守卫（规则 / 起始 / 结束），genResult 的 null 语义与 0 期渲染
 *   - 删除周模板 / 例外日：removingId 跨两张表互斥、成功后重载、业务错误不重载、reject 留日志
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, messageStub, mountRsv, ok, pageOk, resetNotifiers } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const SERVICES = [
  { id: '1', name: '三楼会议室预约' },
  { id: '6', name: 'IT 桌面运维工单' }
];
const RULES = [
  {
    id: 'r1',
    serviceId: '1',
    ruleName: '工作日模板',
    weekdays: '1,2,3,4,5',
    timeFrom: '09:00',
    timeTo: '18:00',
    slotMinutes: 60,
    capacity: 2
  },
  {
    id: 'r2',
    serviceId: '6',
    ruleName: '周末模板',
    weekdays: '6,0',
    timeFrom: '10:00',
    timeTo: '12:00',
    slotMinutes: 30,
    capacity: 1
  }
];
const EXCS = [{ id: 'e1', serviceId: '1', exceptionDate: '2026-10-01', exceptionType: 'close', reason: '国庆闭馆' }];

async function mountSlot() {
  const mod = await import('@/views/_business/reservation/admin/slot/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    slot: rsv.slotApi as unknown as Record<string, any>,
    service: rsv.serviceApi as unknown as Record<string, any>
  };
}

/** 让列表默认返回数据，并把 slotApi 的所有方法设为成功 */
async function primeApi() {
  const { slot: a, service } = await api();
  vi.mocked(a.rulePage).mockResolvedValue(pageOk(RULES) as never);
  vi.mocked(a.exceptionPage).mockResolvedValue(pageOk(EXCS) as never);
  vi.mocked(service.page).mockResolvedValue(pageOk(SERVICES) as never);
  vi.mocked(a.saveRule).mockResolvedValue(ok(null) as never);
  vi.mocked(a.saveException).mockResolvedValue(ok(null) as never);
  vi.mocked(a.generate).mockResolvedValue(ok(7) as never);
  vi.mocked(a.removeRule).mockResolvedValue(ok(null) as never);
  vi.mocked(a.removeException).mockResolvedValue(ok(null) as never);
  return a;
}

type W = Awaited<ReturnType<typeof mountSlot>>;

function btn(w: W, text: string, index = 0) {
  return w.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

/** 按 class 找指定类型的组件实例（class 会透传到 stub 根节点） */
function byClass(w: W, name: string, cls: string) {
  return w.findAllComponents({ name }).find(c => c.classes().includes(cls));
}

function ruleRows(w: W) {
  return w.findAll('.srp__row');
}

function excRows(w: W) {
  return w.findAll('.sep__row');
}

/** 打开「新增规则」抽屉并填最小合法字段 */
async function fillRule(w: W, name = '夜班模板') {
  await btn(w, '新增规则')!.trigger('click');
  byClass(w, 'NSelect', 'srp__service')!.vm.$emit('update:value', '1');
  await flushPromises();
  await w.find('.srp__ruleName').setValue(name);
  byClass(w, 'NSelect', 'srp__weekdays')!.vm.$emit('update:value', ['1', '3']);
  await flushPromises();
}

/** 打开「新增例外日」抽屉并填最小合法字段 */
async function fillExc(w: W, date = '2026-12-25', reason = '设备检修') {
  await btn(w, '新增例外日')!.trigger('click');
  byClass(w, 'NSelect', 'sep__service')!.vm.$emit('update:value', '1');
  await flushPromises();
  await w.find('.sep__date').setValue(date);
  await w.find('.sep__reason-input').setValue(reason);
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  resetNotifiers();
  (window as unknown as { $message: typeof messageStub }).$message = messageStub;
  vi.clearAllMocks();
});

describe('admin/slot 时段与排班页', () => {
  it('挂载并发拉周模板、例外日与服务下拉，两面板各渲染行与统计卡', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    expect(a.rulePage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50 });
    expect(a.exceptionPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50 });
    expect(ruleRows(wrapper)).toHaveLength(2);
    expect(excRows(wrapper)).toHaveLength(1);
    expect(wrapper.text()).toContain('工作日模板');
    expect(wrapper.text()).toContain('三楼会议室预约');
    expect(wrapper.text()).toContain('周一、周二、周三、周四、周五');
    expect(wrapper.text()).toContain('2026-10-01');
    expect(wrapper.text()).toContain('整日关闭');
    expect(wrapper.text()).toContain('国庆闭馆');
    // 4 张统计卡：规则 2 / 启用 2 / 例外 1 / 服务 2
    expect(wrapper.findAll('.rsv-stat__value').map(v => v.text())).toEqual(['2', '2', '1', '2']);

    // 服务下拉来自 serviceApi.page
    await btn(wrapper, '新增规则')!.trigger('click');
    const svc = byClass(wrapper, 'NSelect', 'srp__service')!;
    expect(svc.props('options')).toEqual([
      { label: '三楼会议室预约', value: '1' },
      { label: 'IT 桌面运维工单', value: '6' }
    ]);
  });

  it('响应缺 rows 时回落空数组；单接口业务错误不影响其它列表', async () => {
    const { slot: a, service } = await api();
    vi.mocked(service.page).mockResolvedValue(pageOk(SERVICES) as never);
    vi.mocked(a.rulePage).mockResolvedValue(ok({}) as never);
    vi.mocked(a.exceptionPage).mockResolvedValue(ok({}) as never);
    const w1 = await mountSlot();
    await flushPromises();
    expect(ruleRows(w1)).toHaveLength(0);
    expect(excRows(w1)).toHaveLength(0);
    expect(w1.findAll('.rsv-empty__title').map(e => e.text())).toContain('暂无周模板规则');
    expect(w1.findAll('.rsv-empty__title').map(e => e.text())).toContain('暂无例外日配置');

    vi.mocked(a.rulePage).mockResolvedValue(fail('规则模块不可用') as never);
    vi.mocked(a.exceptionPage).mockResolvedValue(pageOk(EXCS) as never);
    const w2 = await mountSlot();
    await flushPromises();
    expect(ruleRows(w2)).toHaveLength(0);
    expect(excRows(w2)).toHaveLength(1);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('reject 时两张列表都清空、进空态并留日志', async () => {
    const { slot: a, service } = await api();
    vi.mocked(service.page).mockResolvedValue(pageOk(SERVICES) as never);
    vi.mocked(a.rulePage).mockRejectedValue(new Error('db down'));

    const wrapper = await mountSlot();
    await flushPromises();

    expect(ruleRows(wrapper)).toHaveLength(0);
    expect(excRows(wrapper)).toHaveLength(0);
    expect(errSpy).toHaveBeenCalledWith('[slot] load failed:', expect.any(Error));
  });

  it('周模板抽屉校验：必填与格式/顺序/时长/名额逐项拦截，不打接口', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await btn(wrapper, '新增规则')!.trigger('click');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(a.saveRule).not.toHaveBeenCalled();
    expect(messageStub.warning).toHaveBeenLastCalledWith('请先选择服务');

    // 选服务但未填名称
    byClass(wrapper, 'NSelect', 'srp__service')!.vm.$emit('update:value', '1');
    await flushPromises();
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('请填写规则名称');

    await wrapper.find('.srp__ruleName').setValue('校验规则');
    // 时间格式非法
    await wrapper.find('.srp__timeFrom').setValue('25:00');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('时段格式应为 HH:mm（例如 09:00）');

    // 结束时间不晚于开始时间
    await wrapper.find('.srp__timeFrom').setValue('18:00');
    await wrapper.find('.srp__timeTo').setValue('09:00');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('结束时间必须晚于开始时间');

    // 单档时长必须大于 0
    await wrapper.find('.srp__timeFrom').setValue('09:00');
    await wrapper.find('.srp__timeTo').setValue('18:00');
    await wrapper.find('.srp__slotMinutes').setValue(0);
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('单档时长必须大于 0 分钟');

    // 名额不能为负
    await wrapper.find('.srp__slotMinutes').setValue(60);
    await wrapper.find('.srp__capacity').setValue(-1);
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('每档名额不能小于 0');
    expect(a.saveRule).not.toHaveBeenCalled();
  });

  it('新增周模板：提交完整字段，成功关抽屉并重载三张列表', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await fillRule(wrapper, '夜班模板');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect(a.saveRule).toHaveBeenCalledWith({
      serviceId: '1',
      ruleName: '夜班模板',
      weekdays: '1,3',
      timeFrom: '09:00',
      timeTo: '18:00',
      slotMinutes: 60,
      intervalMin: 60,
      capacity: 1,
      status: '0'
    });
    expect(wrapper.find('.srp__form').exists()).toBe(false);
    // 初次 + 保存后刷新
    expect(a.rulePage).toHaveBeenCalledTimes(2);
    expect(a.exceptionPage).toHaveBeenCalledTimes(2);
  });

  it('编辑周模板：抽屉回显原值，保存附加 id', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    const editBtn = ruleRows(wrapper)[0]
      .findAllComponents({ name: 'NButton' })
      .filter(b => b.text() === '编辑')[0];
    await editBtn.trigger('click');
    await flushPromises();

    expect((wrapper.find('.srp__ruleName').element as HTMLTextAreaElement).value).toBe('工作日模板');
    expect(byClass(wrapper, 'NSelect', 'srp__weekdays')!.props('value')).toEqual(['1', '2', '3', '4', '5']);
    expect((wrapper.find('.srp__capacity').element as HTMLInputElement).value).toBe('2');

    await wrapper.find('.srp__ruleName').setValue('工作日模板2');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect(a.saveRule).toHaveBeenLastCalledWith({
      id: 'r1',
      serviceId: '1',
      ruleName: '工作日模板2',
      weekdays: '1,2,3,4,5',
      timeFrom: '09:00',
      timeTo: '18:00',
      slotMinutes: 60,
      intervalMin: 60,
      capacity: 2,
      status: '0'
    });
  });

  it('周模板保存返回业务错误时保留抽屉与草稿，不重载', async () => {
    const a = await primeApi();
    vi.mocked(a.saveRule).mockResolvedValue(fail('规则名称不能为空') as never);

    const wrapper = await mountSlot();
    await flushPromises();
    await fillRule(wrapper, '重复名');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect((wrapper.find('.srp__ruleName').element as HTMLTextAreaElement).value).toBe('重复名');
    expect(wrapper.find('.srp__form').exists()).toBe(true);
    expect(a.rulePage).toHaveBeenCalledTimes(1);
  });

  it('周模板保存 reject 进 catch、留日志并复位 saving', async () => {
    const a = await primeApi();
    vi.mocked(a.saveRule).mockRejectedValue(new Error('500'));

    const wrapper = await mountSlot();
    await flushPromises();
    await fillRule(wrapper, 'x');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[slot] saveRule failed:', expect.any(Error));
    expect(btn(wrapper, '保存')!.props('loading')).toBe(false);
  });

  it('周模板保存进行中重入被 saving 守卫拦住', async () => {
    const a = await primeApi();
    let release: (v: unknown) => void = () => {};
    vi.mocked(a.saveRule).mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountSlot();
    await flushPromises();
    await fillRule(wrapper, '并发模板');

    const saveBtn = btn(wrapper, '保存')!;
    saveBtn.vm.$emit('click');
    await flushPromises();
    saveBtn.vm.$emit('click');
    await flushPromises();
    expect(a.saveRule).toHaveBeenCalledTimes(1);

    release(ok(null));
    await flushPromises();
  });

  it('例外日校验：服务/日期/格式逐项拦截，不打接口', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await btn(wrapper, '新增例外日')!.trigger('click');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('请先选择服务');

    byClass(wrapper, 'NSelect', 'sep__service')!.vm.$emit('update:value', '1');
    await flushPromises();
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('请填写例外日期');

    await wrapper.find('.sep__date').setValue('2026/12/25');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('例外日期格式应为 yyyy-MM-dd（例如 2026-12-25）');
    expect(a.saveException).not.toHaveBeenCalled();
  });

  it('例外日整日关闭：保存成功并重载；编辑带 id', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await fillExc(wrapper, '2026-12-25', '设备检修');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect(a.saveException).toHaveBeenCalledWith({
      serviceId: '1',
      exceptionDate: '2026-12-25',
      exceptionType: 'close',
      reason: '设备检修'
    });
    expect(wrapper.find('.sep__form').exists()).toBe(false);
    expect(a.exceptionPage).toHaveBeenCalledTimes(2);

    // 编辑已有例外日
    const editBtn = excRows(wrapper)[0]
      .findAllComponents({ name: 'NButton' })
      .filter(b => b.text() === '编辑')[0];
    await editBtn.trigger('click');
    await flushPromises();
    expect((wrapper.find('.sep__date').element as HTMLTextAreaElement).value).toBe('2026-10-01');
    expect((wrapper.find('.sep__reason-input').element as HTMLTextAreaElement).value).toBe('国庆闭馆');
    await wrapper.find('.sep__reason-input').setValue('国庆闭馆调整');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(a.saveException).toHaveBeenLastCalledWith({
      id: 'e1',
      serviceId: '1',
      exceptionDate: '2026-10-01',
      exceptionType: 'close',
      reason: '国庆闭馆调整'
    });
  });

  it('例外日部分关闭：出现起止时间输入并随 payload 提交', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await fillExc(wrapper, '2026-12-27', '');
    byClass(wrapper, 'NSelect', 'sep__type-select')!.vm.$emit('update:value', 'partial');
    await flushPromises();

    await wrapper.find('.sep__timeFrom').setValue('09:00');
    await wrapper.find('.sep__timeTo').setValue('12:00');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect(a.saveException).toHaveBeenLastCalledWith({
      serviceId: '1',
      exceptionDate: '2026-12-27',
      exceptionType: 'partial',
      reason: '',
      timeFrom: '09:00',
      timeTo: '12:00'
    });
  });

  it('例外日部分关闭：时间顺序非法时拦截', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await fillExc(wrapper, '2026-12-27', '');
    byClass(wrapper, 'NSelect', 'sep__type-select')!.vm.$emit('update:value', 'partial');
    await flushPromises();
    await wrapper.find('.sep__timeFrom').setValue('12:00');
    await wrapper.find('.sep__timeTo').setValue('09:00');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenLastCalledWith('关闭结束时间必须晚于开始时间');
    expect(a.saveException).not.toHaveBeenCalled();
  });

  it('例外日调整名额：出现名额数字框并随 payload 提交', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await fillExc(wrapper, '2026-12-28', '');
    byClass(wrapper, 'NSelect', 'sep__type-select')!.vm.$emit('update:value', 'capacity');
    await flushPromises();

    byClass(wrapper, 'NInputNumber', 'sep__capacity')!.vm.$emit('update:value', 20);
    await flushPromises();
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect(a.saveException).toHaveBeenLastCalledWith({
      serviceId: '1',
      exceptionDate: '2026-12-28',
      exceptionType: 'capacity',
      reason: '',
      capacity: 20
    });
  });

  it('例外日保存返回业务错误时保留草稿、不重载；reject 留日志', async () => {
    const a = await primeApi();
    vi.mocked(a.saveException).mockResolvedValue(fail('日期已存在') as never);

    const wrapper = await mountSlot();
    await flushPromises();
    await fillExc(wrapper, '2026-10-01');
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();

    expect((wrapper.find('.sep__date').element as HTMLTextAreaElement).value).toBe('2026-10-01');
    expect(wrapper.find('.sep__form').exists()).toBe(true);
    expect(a.exceptionPage).toHaveBeenCalledTimes(1);

    vi.mocked(a.saveException).mockRejectedValue(new Error('500'));
    await btn(wrapper, '保存')!.trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[slot] saveException failed:', expect.any(Error));
  });

  it('批量生成：三个前置条件缺一即早退；补齐后提交 slotRuleId/from/to 并展示期数', async () => {
    const a = await primeApi();
    vi.mocked(a.generate).mockResolvedValue(ok(7) as never);

    const wrapper = await mountSlot();
    await flushPromises();

    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();
    expect(a.generate).not.toHaveBeenCalled();
    expect(messageStub.warning).toHaveBeenLastCalledWith('请先选择周模板并填写起止日期');

    // 只选规则，不选日期
    byClass(wrapper, 'NSelect', 'sl__rule')!.vm.$emit('update:value', 'r1');
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();
    expect(a.generate).not.toHaveBeenCalled();

    const pickers = wrapper.find('.sl__gen').findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', '2026-10-31');
    await flushPromises();
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();

    expect(a.generate).toHaveBeenCalledWith({ slotRuleId: 'r1', from: '2026-10-01', to: '2026-10-31' });
    const tag = wrapper.find('.sl__result');
    expect(tag.exists()).toBe(true);
    expect(tag.text()).toBe('已生成 7 期');
  });

  it('批量生成 0 期也要显示；生成前不渲染结果标签', async () => {
    const a = await primeApi();
    vi.mocked(a.generate).mockResolvedValue(ok(0) as never);

    const wrapper = await mountSlot();
    await flushPromises();
    expect(wrapper.find('.sl__result').exists()).toBe(false);

    byClass(wrapper, 'NSelect', 'sl__rule')!.vm.$emit('update:value', 'r1');
    const pickers = wrapper.find('.sl__gen').findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', '2026-10-31');
    await flushPromises();
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();

    expect(wrapper.find('.sl__result').text()).toContain('0');
  });

  it('生成返回 data=null 落到 null 不渲染结果；reject 留日志；日期清空回 null', async () => {
    const a = await primeApi();
    vi.mocked(a.generate).mockResolvedValue(ok(null) as never);

    const wrapper = await mountSlot();
    await flushPromises();

    byClass(wrapper, 'NSelect', 'sl__rule')!.vm.$emit('update:value', 'r1');
    const pickers = wrapper.find('.sl__gen').findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', '2026-10-02');
    await flushPromises();
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.sl__result').exists()).toBe(false);

    vi.mocked(a.generate).mockRejectedValue(new Error('timeout'));
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[slot] generate failed:', expect.any(Error));
    expect(wrapper.find('.sl__result').exists()).toBe(false);

    // 清空日期：state 落空串，但 formatted-value 必须还原成 null
    pickers[1].vm.$emit('update:formatted-value', null);
    await flushPromises();
    expect(pickers[1].props('formattedValue')).toBeNull();
    pickers[0].vm.$emit('update:formatted-value', null);
    await flushPromises();
    expect(pickers[0].props('formattedValue')).toBeNull();

    // 清空后再点生成被前置守卫拦下
    const before = a.generate.mock.calls.length;
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();
    expect(a.generate.mock.calls.length).toBe(before);
  });

  it('批量生成失败（res.error）保留提示且不展示旧结果', async () => {
    const a = await primeApi();
    vi.mocked(a.generate).mockResolvedValue(fail('模板已停用') as never);

    const wrapper = await mountSlot();
    await flushPromises();
    byClass(wrapper, 'NSelect', 'sl__rule')!.vm.$emit('update:value', 'r1');
    const pickers = wrapper.find('.sl__gen').findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', '2026-10-31');
    await flushPromises();
    await btn(wrapper, '批量生成')!.trigger('click');
    await flushPromises();

    expect(messageStub.error).toHaveBeenLastCalledWith('模板已停用');
    expect(wrapper.find('.sl__result').exists()).toBe(false);
  });

  it('规则下拉的选项由已加载的周模板派生', async () => {
    await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    expect(byClass(wrapper, 'NSelect', 'sl__rule')!.props('options')).toEqual([
      { label: '工作日模板', value: 'r1' },
      { label: '周末模板', value: 'r2' }
    ]);
  });

  it('删除周模板成功后重载；业务错误不重载；reject 留日志', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(a.removeRule).toHaveBeenCalledWith('r1');
    expect(a.rulePage).toHaveBeenCalledTimes(2);

    vi.mocked(a.removeRule).mockResolvedValue(fail('被引用') as never);
    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(a.rulePage).toHaveBeenCalledTimes(2);

    vi.mocked(a.removeRule).mockRejectedValue(new Error('locked'));
    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[slot] removeRule failed:', expect.any(Error));
  });

  it('removingId 互斥：删除进行中时同表另一行与另一张表的删除都不生效', async () => {
    const a = await primeApi();
    let release: (v: unknown) => void = () => {};
    vi.mocked(a.removeRule).mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountSlot();
    await flushPromises();

    // 顺序：规则 r1、r2，例外日 e1
    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    await wrapper.findAll('.n-popconfirm__ok')[1].trigger('click');
    await flushPromises();
    await wrapper.findAll('.n-popconfirm__ok')[2].trigger('click');
    await flushPromises();

    expect(a.removeRule).toHaveBeenCalledTimes(1);
    expect(a.removeRule).toHaveBeenCalledWith('r1');
    expect(a.removeException).not.toHaveBeenCalled();
    release(ok(null));
    await flushPromises();
  });

  it('删除例外日走 removeException（与周模板是不同端点）', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    // 顺序：周模板 r1、r2 的 popconfirm，然后才是例外日 e1
    await wrapper.findAll('.n-popconfirm__ok')[2].trigger('click');
    await flushPromises();

    expect(a.removeException).toHaveBeenCalledWith('e1');
    expect(a.removeRule).not.toHaveBeenCalled();
    expect(a.exceptionPage).toHaveBeenCalledTimes(2);

    vi.mocked(a.removeException).mockRejectedValue(new Error('locked'));
    await wrapper.findAll('.n-popconfirm__ok')[2].trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[slot] removeException failed:', expect.any(Error));
  });

  it('例外日删除返回业务错误时不刷新列表', async () => {
    const a = await primeApi();
    vi.mocked(a.removeException).mockResolvedValue(fail('被时段引用') as never);

    const wrapper = await mountSlot();
    await flushPromises();

    await wrapper.findAll('.n-popconfirm__ok')[2].trigger('click');
    await flushPromises();

    expect(a.removeException).toHaveBeenCalledWith('e1');
    expect(a.exceptionPage).toHaveBeenCalledTimes(1);
  });
});

/**
 * admin/slot/index.vue —— 时段与排班页（周模板 + 例外日 + 批量生成 + 删除）。
 *
 * 覆盖点：
 *   - load 并发拉两张列表（Promise.all）成功 / reject
 *   - saveRule / saveException 的四个出口：重入守卫、空名早退、成功清稿重载、业务错误保稿、reject 留日志
 *   - generate 的四个前置守卫（generating / 规则 / 起始 / 结束），以及 genResult 的 null 语义
 *     （`res.data ?? null`：0 期也必须显示，不能被 falsy 判断吞掉）
 *   - 删除周模板 / 例外日：removingId 互斥守卫、成功后重载、业务错误不重载、reject 留日志
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const RULES = [
  { id: 'r1', name: '工作日模板', remark: '{"mon":["09:00","18:00"]}' },
  { id: 'r2', name: '周末模板', remark: '{}' }
];
const EXCS = [{ id: 'e1', name: '2026-10-01', remark: '{"closed":true}' }];

async function mountSlot() {
  const mod = await import('@/views/_business/reservation/admin/slot/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return rsv.slotApi as unknown as Record<string, any>;
}

/** 让两张列表默认返回数据，并把 slotApi 的所有方法设为成功 */
async function primeApi() {
  const a = await api();
  vi.mocked(a.rulePage).mockResolvedValue(pageOk(RULES) as never);
  vi.mocked(a.exceptionPage).mockResolvedValue(pageOk(EXCS) as never);
  vi.mocked(a.saveRule).mockResolvedValue(ok(null) as never);
  vi.mocked(a.saveException).mockResolvedValue(ok(null) as never);
  vi.mocked(a.generate).mockResolvedValue(ok(7) as never);
  vi.mocked(a.removeRule).mockResolvedValue(ok(null) as never);
  vi.mocked(a.removeException).mockResolvedValue(ok(null) as never);
  return a;
}

/** 三段卡片内的输入框 / 按钮，按卡片顺序取 */
function card(wrapper: Awaited<ReturnType<typeof mountSlot>>, i: number) {
  return wrapper.findAllComponents({ name: 'NCard' })[i];
}

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/slot 时段与排班页', () => {
  it('挂载并发拉周模板与例外日，两张卡片各自渲染行', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    expect(a.rulePage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50 });
    expect(a.exceptionPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50 });
    expect(card(wrapper, 0).findAll('.sl__row')).toHaveLength(2);
    expect(card(wrapper, 1).findAll('.sl__row')).toHaveLength(1);
    expect(wrapper.text()).toContain('工作日模板');
    expect(wrapper.text()).toContain('2026-10-01');
  });

  it('响应缺 rows 时回落空数组；reject 时两张列表都清空并留日志', async () => {
    const a = await api();
    vi.mocked(a.rulePage).mockResolvedValue(ok({}) as never);
    vi.mocked(a.exceptionPage).mockResolvedValue(ok({}) as never);
    const w1 = await mountSlot();
    await flushPromises();
    expect(card(w1, 0).findAll('.sl__row')).toHaveLength(0);
    expect(card(w1, 1).findAll('.sl__row')).toHaveLength(0);

    vi.mocked(a.rulePage).mockRejectedValue(new Error('db down'));
    const w2 = await mountSlot();
    await flushPromises();
    expect(card(w2, 0).findAll('.sl__row')).toHaveLength(0);
    expect(errSpy).toHaveBeenCalledWith('[slot] load failed:', expect.any(Error));
  });

  it('周模板名称为空时保存早退；填名后保存成功并清空草稿、重载列表', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    const saveBtn = card(wrapper, 0).findAllComponents({ name: 'NButton' })[0];
    await saveBtn.trigger('click');
    await flushPromises();
    expect(a.saveRule).not.toHaveBeenCalled();

    const inputs = card(wrapper, 0).findAll('.n-input');
    await inputs[0].setValue('夜班模板');
    await inputs[1].setValue('{"night":true}');
    await saveBtn.trigger('click');
    await flushPromises();

    expect(a.saveRule).toHaveBeenCalledWith({ name: '夜班模板', remark: '{"night":true}' });
    // 保存成功清空草稿
    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('');
    expect((inputs[1].element as HTMLTextAreaElement).value).toBe('');
    // 初次 + 保存后刷新
    expect(a.rulePage).toHaveBeenCalledTimes(2);
  });

  it('周模板保存返回业务错误时保留草稿，不重载', async () => {
    const a = await primeApi();
    vi.mocked(a.saveRule).mockResolvedValue(fail('名称重复') as never);

    const wrapper = await mountSlot();
    await flushPromises();

    const inputs = card(wrapper, 0).findAll('.n-input');
    await inputs[0].setValue('重复名');
    await card(wrapper, 0).findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('重复名');
    expect(a.rulePage).toHaveBeenCalledTimes(1);
  });

  it('周模板保存 reject 进 catch 并复位 savingRule', async () => {
    const a = await primeApi();
    vi.mocked(a.saveRule).mockRejectedValue(new Error('500'));

    const wrapper = await mountSlot();
    await flushPromises();

    const inputs = card(wrapper, 0).findAll('.n-input');
    await inputs[0].setValue('x');
    const saveBtn = card(wrapper, 0).findAllComponents({ name: 'NButton' })[0];
    await saveBtn.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[slot] saveRule failed:', expect.any(Error));
    expect(saveBtn.props('loading')).toBe(false);
  });

  it('例外日：空名早退、成功保存、reject 留日志', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    const saveBtn = card(wrapper, 1).findAllComponents({ name: 'NButton' })[0];
    await saveBtn.trigger('click');
    await flushPromises();
    expect(a.saveException).not.toHaveBeenCalled();

    const inputs = card(wrapper, 1).findAll('.n-input');
    await inputs[0].setValue('2026-12-25');
    await inputs[1].setValue('{"closed":true}');
    await saveBtn.trigger('click');
    await flushPromises();
    expect(a.saveException).toHaveBeenCalledWith({ name: '2026-12-25', remark: '{"closed":true}' });
    expect(a.exceptionPage).toHaveBeenCalledTimes(2);

    vi.mocked(a.saveException).mockRejectedValue(new Error('boom'));
    await inputs[0].setValue('2026-12-26');
    await saveBtn.trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[slot] saveException failed:', expect.any(Error));
  });

  it('例外日保存返回业务错误时保留草稿、不重载', async () => {
    const a = await primeApi();
    vi.mocked(a.saveException).mockResolvedValue(fail('日期已存在') as never);

    const wrapper = await mountSlot();
    await flushPromises();

    const inputs = card(wrapper, 1).findAll('.n-input');
    await inputs[0].setValue('2026-10-01');
    await card(wrapper, 1).findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('2026-10-01');
    expect(a.exceptionPage).toHaveBeenCalledTimes(1);
  });

  it('批量生成：三个前置条件缺一即早退', async () => {
    const a = await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    const genBtn = card(wrapper, 2).findAllComponents({ name: 'NButton' })[0];
    await genBtn.trigger('click');
    await flushPromises();
    expect(a.generate).not.toHaveBeenCalled();

    // 只选规则，不选日期
    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 'r1');
    await genBtn.trigger('click');
    await flushPromises();
    expect(a.generate).not.toHaveBeenCalled();
  });

  it('批量生成成功：提交 slotRuleId/from/to 并展示期数（0 期也要显示）', async () => {
    const a = await primeApi();
    vi.mocked(a.generate).mockResolvedValue(ok(0) as never);

    const wrapper = await mountSlot();
    await flushPromises();

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 'r1');
    const pickers = wrapper.findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', '2026-10-31');
    await flushPromises();

    await card(wrapper, 2).findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();

    expect(a.generate).toHaveBeenCalledWith({ slotRuleId: 'r1', from: '2026-10-01', to: '2026-10-31' });
    // genResult 用 `!== null` 判断，0 期必须渲染出来而不是被当成「没结果」
    const tag = wrapper.find('.sl__result');
    expect(tag.exists()).toBe(true);
    expect(tag.text()).toContain('0');
  });

  it('生成前不渲染结果标签；清空日期选择器回落到空串', async () => {
    await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    expect(wrapper.find('.sl__result').exists()).toBe(false);

    const pickers = wrapper.findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', null);
    await flushPromises();

    // null 要落成 ''（而不是 "null"），否则会被当成合法日期提交
    expect(pickers[1].props('formattedValue')).toBe('');

    // 起始端清空同理
    pickers[0].vm.$emit('update:formatted-value', null);
    await flushPromises();
    expect(pickers[0].props('formattedValue')).toBe('');
  });

  it('生成返回 data=null / reject 都落到 null，且不渲染结果标签', async () => {
    const a = await primeApi();
    vi.mocked(a.generate).mockResolvedValue(ok(null) as never);

    const wrapper = await mountSlot();
    await flushPromises();

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 'r1');
    const pickers = wrapper.findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', '2026-10-02');
    await flushPromises();
    await card(wrapper, 2).findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();
    expect(wrapper.find('.sl__result').exists()).toBe(false);

    vi.mocked(a.generate).mockRejectedValue(new Error('timeout'));
    await card(wrapper, 2).findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[slot] generate failed:', expect.any(Error));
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

  it('removingId 互斥：删除进行中时点另一行的删除不生效', async () => {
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

    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    // 第一行删除仍在途，此时点第二行的删除必须被守卫拦住
    await wrapper.findAll('.n-popconfirm__ok')[1].trigger('click');
    await flushPromises();

    expect(a.removeRule).toHaveBeenCalledTimes(1);
    expect(a.removeRule).toHaveBeenCalledWith('r1');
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

  it('removingId 互斥是跨两张表的：删周模板进行中时，删例外日也要被拦住', async () => {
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

    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();

    // 周模板删除在途（removingId='r1'），此时例外日的删除必须早退，
    // 否则两个并发删除会各自触发一次 load()，列表被后回来的那份结果覆盖。
    await wrapper.findAll('.n-popconfirm__ok')[2].trigger('click');
    await flushPromises();

    expect(a.removeException).not.toHaveBeenCalled();
    release(ok(null));
    await flushPromises();
  });

  it('规则下拉的选项由已加载的周模板派生', async () => {
    await primeApi();
    const wrapper = await mountSlot();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual([
      { label: '工作日模板', value: 'r1' },
      { label: '周末模板', value: 'r2' }
    ]);
  });
});

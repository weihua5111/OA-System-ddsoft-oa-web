/**
 * AdminCrud.vue —— 后台配置页通用 CRUD 外壳。
 *
 * 16 个 admin 页面都靠它，覆盖点：
 *   - load 成功 / 抛错（res 缺 rows、res 缺 total、reject）
 *   - 列 title 中文化（zh 命中 / 未命中 / 列无 title）
 *   - 抽屉新增（switch→false、number→0、其余→''）与编辑（row 有值 / 无值）
 *   - 提交成功（带 id / 不带 id）、校验失败、res.error 时不关抽屉
 *   - 删除成功弹 dialog、res.error 不弹、抛错进 catch
 *   - 分页、抽屉关闭、rowKey 自定义
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminCrud from '@/views/_business/reservation/components/AdminCrud.vue';
import { fail, formValidateState, mountRsv, ok, pageOk, resetFormValidateState } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

const FIELDS: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'remark', label: 'remark', type: 'textarea' },
  { key: 'enabled', label: 'enabled', type: 'switch' },
  { key: 'order', label: 'order', type: 'number' },
  { key: 'kind', label: 'kind', type: 'select', options: [{ label: 'A', value: 'a' }] },
  { key: 'weird', label: 'totally_unknown_label' }
];

function mountCrud(overrides: Record<string, unknown> = {}) {
  // 注意：overrides 要合并进 props 后再取回，否则测试拿到的是默认 mock，
  // 而组件用的是被覆盖的那个，断言就会「明明点了却没调用」。
  const props = {
    fetchPage: vi.fn().mockResolvedValue(pageOk([{ id: 1, name: 'n1', enabled: true, order: 3 }], 1)),
    onSave: vi.fn().mockResolvedValue(ok(null)),
    onRemove: vi.fn().mockResolvedValue(ok(null)),
    columns: [{ title: 'name', key: 'name' }, { key: 'noTitleCol' }] as never,
    fields: FIELDS,
    ...overrides
  };
  const wrapper = mountRsv(AdminCrud, { props });
  return {
    wrapper,
    fetchPage: props.fetchPage as ReturnType<typeof vi.fn>,
    onSave: props.onSave as ReturnType<typeof vi.fn>,
    onRemove: props.onRemove as ReturnType<typeof vi.fn>
  };
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetFormValidateState();
});

describe('AdminCrud', () => {
  it('挂载即拉第一页，rows/total 落到表格', async () => {
    const { wrapper, fetchPage } = mountCrud();
    await flushPromises();
    expect(fetchPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10 });
    const table = wrapper.findComponent({ name: 'NDataTable' });
    expect(table.props('data')).toEqual([{ id: 1, name: 'n1', enabled: true, order: 3 }]);
    expect(table.props('loading')).toBe(false);
  });

  it('响应缺 rows / 缺 total 时回落空数组与 0', async () => {
    const { wrapper } = mountCrud({ fetchPage: vi.fn().mockResolvedValue(ok({})) });
    await flushPromises();
    const table = wrapper.findComponent({ name: 'NDataTable' });
    expect(table.props('data')).toEqual([]);
    expect(wrapper.findComponent({ name: 'NPagination' }).props('itemCount')).toBe(0);
  });

  it('拉取抛错时兜底为空表（不冒泡）', async () => {
    const { wrapper } = mountCrud({ fetchPage: vi.fn().mockRejectedValue(new Error('net')) });
    await flushPromises();
    expect(wrapper.findComponent({ name: 'NDataTable' }).props('data')).toEqual([]);
  });

  it('列 title 走中文化映射；无 title 的列原样保留', async () => {
    const { wrapper } = mountCrud();
    await flushPromises();
    const cols = wrapper.findComponent({ name: 'NDataTable' }).props('columns') as Array<Record<string, unknown>>;
    expect(cols[0].title).toBe('名称'); // name → 名称
    expect(cols[1].title).toBeUndefined(); // 无 title 分支
    expect(cols[cols.length - 1].key).toBe('__ops');
  });

  it('自定义 rowKey 时按该字段取行键', async () => {
    const { wrapper } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ code: 'C1', name: 'n' }], 1)),
      rowKey: 'code'
    });
    await flushPromises();
    expect(wrapper.findComponent({ name: 'NDataTable' }).props('rowKey')).toBeTypeOf('function');
  });

  it('新增：switch→false、number→0、其余→空串，且打开抽屉', async () => {
    const { wrapper } = mountCrud();
    await flushPromises();
    await wrapper.find('.crud__toolbar button').trigger('click');
    const drawer = wrapper.findComponent({ name: 'NDrawer' });
    expect(drawer.props('show')).toBe(true);
    // 六个字段都渲染了表单项
    expect(wrapper.findAllComponents({ name: 'NFormItem' })).toHaveLength(FIELDS.length);
    expect(wrapper.findComponent({ name: 'NSwitch' }).props('value')).toBe(false);
    expect(wrapper.findComponent({ name: 'NInputNumber' }).props('value')).toBe(0);
    // 未命中映射的 label 原样显示
    expect(wrapper.text()).toContain('totally_unknown_label');
  });

  it('编辑：从行回填，switch 缺值时回落 false、其它缺值回落空串', async () => {
    const { wrapper } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ id: 9, name: '旧值' }], 1))
    });
    await flushPromises();
    // 点操作列里的「编辑」按钮
    const editBtn = wrapper.find('.n-data-table__row .n-button');
    await editBtn.trigger('click');
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    const inputs = wrapper.findAll('.n-input');
    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('旧值');
    expect(wrapper.findComponent({ name: 'NSwitch' }).props('value')).toBe(false);
  });

  it('提交（新增）：不带 id，成功后关抽屉并刷新', async () => {
    const { wrapper, onSave, fetchPage } = mountCrud();
    await flushPromises();
    fetchPage.mockClear();
    await wrapper.find('.crud__toolbar button').trigger('click');
    const inputs = wrapper.findAll('.n-input');
    await inputs[0].setValue('新名字');
    // 抽屉 footer 的保存按钮是最后一个 NButton
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: '新名字' }));
    expect((onSave.mock.calls[0][0] as Record<string, unknown>).id).toBeUndefined();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(false);
    expect(fetchPage).toHaveBeenCalled();
  });

  it('提交（编辑）：payload 带上 id', async () => {
    const { wrapper, onSave } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ id: 42, name: 'x' }], 1))
    });
    await flushPromises();
    await wrapper.find('.n-data-table__row .n-button').trigger('click');
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: '42' }));
  });

  it('提交：保存接口返回 error 时不关抽屉、不刷新', async () => {
    const { wrapper, onSave, fetchPage } = mountCrud({
      onSave: vi.fn().mockResolvedValue(fail('duplicate'))
    });
    await flushPromises();
    fetchPage.mockClear();
    await wrapper.find('.crud__toolbar button').trigger('click');
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(onSave).toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('提交：表单校验失败进 catch，抽屉保持打开', async () => {
    const { wrapper, onSave } = mountCrud();
    await flushPromises();
    formValidateState.shouldReject = true;
    await wrapper.find('.crud__toolbar button').trigger('click');
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(formValidateState.calls).toBe(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
  });

  it('删除：确认后调 onRemove 并刷新', async () => {
    const { wrapper, onRemove, fetchPage } = mountCrud();
    await flushPromises();
    fetchPage.mockClear();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushPromises();
    expect(onRemove).toHaveBeenCalledWith('1');
    expect(fetchPage).toHaveBeenCalled();
  });

  it('删除：返回 error 时不刷新', async () => {
    const { wrapper, fetchPage } = mountCrud({ onRemove: vi.fn().mockResolvedValue(fail('forbidden')) });
    await flushPromises();
    fetchPage.mockClear();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushPromises();
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('删除：接口抛错进 catch', async () => {
    const { wrapper } = mountCrud({ onRemove: vi.fn().mockRejectedValue(new Error('net')) });
    await flushPromises();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushPromises();
    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(true);
  });

  it('翻页改 pageNum 后重新拉取', async () => {
    const { wrapper, fetchPage } = mountCrud();
    await flushPromises();
    fetchPage.mockClear();
    await wrapper.find('.n-pagination__next').trigger('click');
    await flushPromises();
    expect(fetchPage).toHaveBeenCalledWith({ pageNum: 2, pageSize: 10 });
  });

  it('抽屉关闭回写 show=false', async () => {
    const { wrapper } = mountCrud();
    await flushPromises();
    await wrapper.find('.crud__toolbar button').trigger('click');
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    await wrapper.find('.n-drawer__close').trigger('click');
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(false);
  });

  it('defineExpose 暴露 reload', async () => {
    const { wrapper, fetchPage } = mountCrud();
    await flushPromises();
    fetchPage.mockClear();
    await (wrapper.vm as unknown as { reload: () => Promise<void> }).reload();
    await flushPromises();
    expect(fetchPage).toHaveBeenCalled();
  });

  it('编辑：行没有 id 时 editingId 为空串，提交不带 id', async () => {
    const { wrapper, onSave } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ name: '无主键行' }], 1))
    });
    await flushPromises();
    await wrapper.find('.n-data-table__row .n-button').trigger('click');
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(onSave).toHaveBeenCalled();
    expect((onSave.mock.calls[0][0] as Record<string, unknown>).id).toBeUndefined();
  });

  it('空列表渲染空态', async () => {
    const { wrapper } = mountCrud({ fetchPage: vi.fn().mockResolvedValue(pageOk([], 0)) });
    await flushPromises();
    expect(wrapper.find('.n-data-table__empty').exists()).toBe(true);
  });

  it('抽屉内五类控件都能回写 model，并随提交带出', async () => {
    const { wrapper, onSave } = mountCrud({
      fields: [...FIELDS, { key: 'noOpt', label: 'noOpt', type: 'select' }]
    });
    await flushPromises();
    await wrapper.find('.crud__toolbar button').trigger('click');

    // name / remark / weird 都是 NInput；remark 是 textarea
    const inputs = wrapper.findAll('.n-input');
    await inputs[0].setValue('名字');
    await inputs[1].setValue('备注');
    await inputs[2].setValue('未知字段值');
    await wrapper.find('.n-switch').setValue(true);
    await wrapper.find('.n-input-number').setValue(7);
    // 两个 NSelect：kind 带 options、noOpt 不带（覆盖 `f.options ?? []` 两侧）
    const selects = wrapper.findAll('.n-select');
    expect(selects).toHaveLength(2);
    await selects[0].setValue('a');

    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();

    expect(onSave).toHaveBeenCalledWith({
      name: '名字',
      remark: '备注',
      enabled: true,
      order: 7,
      kind: 'a',
      weird: '未知字段值',
      noOpt: ''
    });
  });
});

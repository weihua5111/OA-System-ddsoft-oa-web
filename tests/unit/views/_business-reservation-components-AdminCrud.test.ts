/**
 * AdminCrud.vue —— 后台配置页通用 CRUD 外壳。
 *
 * 覆盖点：
 *   - 页头（图标/标题/说明/新增按钮）与可选 props 默认值
 *   - load 成功 / 缺 rows / 缺 total / reject（catch 留日志）
 *   - 列 title 中文化（命中 / 未命中 / 无 title）、status 列彩色 chip、枚举与时间格式化
 *   - 概览统计卡、关键字搜索、状态筛选、刷新、空态、分页（total > pageSize 才显示）
 *   - 抽屉新增（switch→false、number→0、其余→''）与编辑（row 有值 / 无值）
 *   - 提交成功（带 id / 不带 id）、res.error、校验失败、接口 reject、提交互斥 loading
 *   - 删除确认、删除失败、接口 reject、删除互斥 loading
 *   - 抽屉关闭、rowKey 自定义
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminCrud from '@/views/_business/reservation/components/AdminCrud.vue';
import {
  dialogStub,
  fail,
  formValidateState,
  mountRsv,
  ok,
  pageOk,
  resetFormValidateState,
  resetNotifiers
} from './reservation-harness';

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

const STATUS_FIELDS: Api.Reservation.CrudField[] = [
  ...FIELDS,
  {
    key: 'status',
    label: 'status',
    type: 'select',
    options: [
      { label: '启用', value: 'enabled' },
      { label: '停用', value: 'disabled' }
    ]
  }
];

const STATUS_COLUMNS = [
  { title: 'name', key: 'name' },
  { title: 'status', key: 'status' }
] as never;

const messageError = vi.fn();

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

function openCreate(wrapper: ReturnType<typeof mountRsv>) {
  return wrapper.find('.rsv-head__actions .n-button').trigger('click');
}

function drawerInputs(wrapper: ReturnType<typeof mountRsv>) {
  return wrapper.find('.n-drawer').findAll('.n-input');
}

function drawerButtons(wrapper: ReturnType<typeof mountRsv>) {
  return wrapper.find('.crud__drawer-foot').findAll('.n-button');
}

function saveButton(wrapper: ReturnType<typeof mountRsv>) {
  const btns = drawerButtons(wrapper);
  return btns[btns.length - 1];
}

async function flushAll() {
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetFormValidateState();
  resetNotifiers();
  messageError.mockClear();
  Object.assign(window, { $message: { error: messageError } });
});

describe('AdminCrud', () => {
  it('挂载即拉第一页，rows/total 落到表格；默认标题与未超页时不显示分页', async () => {
    const { wrapper, fetchPage } = mountCrud();
    await flushAll();
    expect(fetchPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10 });
    const table = wrapper.findComponent({ name: 'NDataTable' });
    expect(table.props('data')).toEqual([{ id: 1, name: 'n1', enabled: true, order: 3 }]);
    expect(table.props('loading')).toBe(false);
    expect(wrapper.find('.rsv-head__title').text()).toBe('配置管理');
    expect(wrapper.find('.rsv-head__ico svg').exists()).toBe(true);
    expect(wrapper.find('.crud__pager').exists()).toBe(false);
    expect(wrapper.find('.crud__count').text()).toContain('共 1 条');
  });

  it('页头可传 title / icon / description', async () => {
    const { wrapper } = mountCrud({ title: '场景管理', icon: 'grid', description: '维护业务场景与启停状态' });
    await flushAll();
    expect(wrapper.find('.rsv-head__title').text()).toBe('场景管理');
    expect(wrapper.find('.rsv-head__sub').text()).toBe('维护业务场景与启停状态');
    expect(wrapper.find('.rsv-head__ico svg').exists()).toBe(true);
  });

  it('响应缺 rows / 缺 total 时回落空数组与 0，展示空态', async () => {
    const { wrapper } = mountCrud({ fetchPage: vi.fn().mockResolvedValue(ok({})) });
    await flushAll();
    expect(wrapper.find('.n-data-table').exists()).toBe(false);
    expect(wrapper.find('.rsv-empty').text()).toContain('暂无配置数据');
    expect(wrapper.find('.crud__count').text()).toContain('共 0 条');
    expect(wrapper.find('.crud__pager').exists()).toBe(false);
  });

  it('拉取抛错时兜底为空表并进 catch 留日志（不冒泡）', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { wrapper } = mountCrud({ fetchPage: vi.fn().mockRejectedValue(new Error('net')) });
    await flushAll();
    expect(wrapper.find('.n-data-table').exists()).toBe(false);
    expect(wrapper.find('.rsv-empty').text()).toContain('数据加载失败');
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('列 title 走中文化映射；无 title 的列原样保留', async () => {
    const { wrapper } = mountCrud();
    await flushAll();
    const cols = wrapper.findComponent({ name: 'NDataTable' }).props('columns') as Array<Record<string, unknown>>;
    expect(cols[0].title).toBe('名称'); // name → 名称
    expect(cols[1].title).toBeUndefined(); // 无 title 分支
    expect(cols[cols.length - 1].key).toBe('__ops');
  });

  it('status 列渲染彩色 chip，概览卡按当前列表统计启用/停用', async () => {
    const { wrapper } = mountCrud({
      fields: STATUS_FIELDS,
      columns: STATUS_COLUMNS,
      fetchPage: vi.fn().mockResolvedValue(
        pageOk(
          [
            { id: 1, name: '会议室A', status: 'enabled' },
            { id: 2, name: '培训室B', status: 'disabled' }
          ],
          2
        )
      )
    });
    await flushAll();
    const cells = wrapper.findAll('.n-data-table__cell[data-col="status"]');
    expect(cells).toHaveLength(2);
    expect(cells[0].text()).toBe('启用');
    expect(cells[0].find('.rsv-chip--success').exists()).toBe(true);
    expect(cells[1].text()).toBe('停用');
    expect(cells[1].find('.rsv-chip--danger').exists()).toBe(true);
    expect(wrapper.find('.n-data-table').text()).not.toContain('enabled');

    const stats = wrapper.findAll('.rsv-stat');
    expect(stats).toHaveLength(3);
    expect(wrapper.find('.rsv-grid--stats').text()).toContain('总记录');
    expect(wrapper.find('.rsv-grid--stats').text()).toContain('启用中');
    expect(wrapper.find('.rsv-grid--stats').text()).toContain('已停用');
    expect(stats.map(s => s.find('.rsv-stat__value').text())).toEqual(['2', '1', '1']);
  });

  it('枚举值中文化、日期时间格式化为 YYYY-MM-DD HH:mm', async () => {
    const { wrapper } = mountCrud({
      columns: [
        { title: 'kind', key: 'kind' },
        { title: 'maintExpireAt', key: 'maintExpireAt' }
      ] as never,
      fields: [...FIELDS, { key: 'maintExpireAt', label: 'maintExpireAt' }],
      fetchPage: vi
        .fn()
        .mockResolvedValue(pageOk([{ id: 1, kind: 'a', maintExpireAt: '2026-12-28T10:20:30.000+08:00' }], 1))
    });
    await flushAll();
    expect(wrapper.find('.n-data-table__cell[data-col="kind"]').text()).toBe('A');
    expect(wrapper.find('.n-data-table__cell[data-col="maintExpireAt"]').text()).toBe('2026-12-28 10:20');
  });

  it('关键字搜索本地过滤当前列表，清空筛选恢复', async () => {
    const { wrapper } = mountCrud({
      fields: STATUS_FIELDS,
      columns: STATUS_COLUMNS,
      fetchPage: vi.fn().mockResolvedValue(
        pageOk(
          [
            { id: 1, name: '会议室A', status: 'enabled' },
            { id: 2, name: '培训室B', status: 'disabled' }
          ],
          2
        )
      )
    });
    await flushAll();
    const search = wrapper.find('.crud__search .n-input');
    await search.setValue('会议');
    let table = wrapper.findComponent({ name: 'NDataTable' });
    expect(table.props('data')).toHaveLength(1);
    expect((table.props('data') as Array<Record<string, unknown>>)[0].id).toBe(1);

    await search.setValue('不存在的关键字');
    expect(wrapper.find('.n-data-table').exists()).toBe(false);
    expect(wrapper.find('.rsv-empty').text()).toContain('没有找到匹配的记录');
    await wrapper.find('.crud__empty .n-button').trigger('click');
    table = wrapper.findComponent({ name: 'NDataTable' });
    expect(table.props('data')).toHaveLength(2);
  });

  it('状态筛选只显示 enabled/disabled 对应行，全部恢复', async () => {
    const { wrapper } = mountCrud({
      fields: STATUS_FIELDS,
      columns: STATUS_COLUMNS,
      fetchPage: vi.fn().mockResolvedValue(
        pageOk(
          [
            { id: 1, name: '会议室A', status: 'enabled' },
            { id: 2, name: '培训室B', status: 'disabled' }
          ],
          2
        )
      )
    });
    await flushAll();
    const chips = wrapper.findAll('.crud__filters .crud__chip');
    expect(chips).toHaveLength(3);
    expect(chips.map(c => c.text())).toEqual(['全部', '启用', '停用']);

    await chips[2].trigger('click');
    let data = wrapper.findComponent({ name: 'NDataTable' }).props('data') as Array<Record<string, unknown>>;
    expect(data).toHaveLength(1);
    expect(data[0].id).toBe(2);

    await wrapper.findAll('.crud__filters .crud__chip')[1].trigger('click');
    data = wrapper.findComponent({ name: 'NDataTable' }).props('data') as Array<Record<string, unknown>>;
    expect(data).toHaveLength(1);
    expect(data[0].id).toBe(1);

    await wrapper.findAll('.crud__filters .crud__chip')[0].trigger('click');
    data = wrapper.findComponent({ name: 'NDataTable' }).props('data') as Array<Record<string, unknown>>;
    expect(data).toHaveLength(2);
  });

  it('fields 不含 status 时不显示状态筛选与状态统计卡', async () => {
    const { wrapper } = mountCrud();
    await flushAll();
    expect(wrapper.find('.crud__filters').exists()).toBe(false);
    expect(wrapper.findAll('.rsv-stat')).toHaveLength(1);
  });

  it('刷新按钮重新拉取当前页', async () => {
    const { wrapper, fetchPage } = mountCrud();
    await flushAll();
    fetchPage.mockClear();
    await wrapper.find('.crud__actions .n-button').trigger('click');
    await flushAll();
    expect(fetchPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10 });
  });

  it('自定义 rowKey 时按该字段取行键', async () => {
    const { wrapper } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ code: 'C1', name: 'n' }], 1)),
      rowKey: 'code'
    });
    await flushAll();
    const rowKey = wrapper.findComponent({ name: 'NDataTable' }).props('rowKey') as (r: unknown) => string;
    expect(rowKey).toBeTypeOf('function');
    expect(rowKey({ code: 'C1', name: 'n' })).toBe('C1');
  });

  it('新增：switch→false、number→0、其余→空串，且打开抽屉', async () => {
    const { wrapper } = mountCrud();
    await flushAll();
    await openCreate(wrapper);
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
    await flushAll();
    // 点操作列里的「编辑」按钮（行内第一个按钮）
    const editBtn = wrapper.find('.n-data-table__row .n-button');
    await editBtn.trigger('click');
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    const inputs = drawerInputs(wrapper);
    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('旧值');
    expect(wrapper.findComponent({ name: 'NSwitch' }).props('value')).toBe(false);
  });

  it('提交（新增）：不带 id，成功后关抽屉并刷新', async () => {
    const { wrapper, onSave, fetchPage } = mountCrud();
    await flushAll();
    fetchPage.mockClear();
    await openCreate(wrapper);
    const inputs = drawerInputs(wrapper);
    await inputs[0].setValue('新名字');
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: '新名字' }));
    expect((onSave.mock.calls[0][0] as Record<string, unknown>).id).toBeUndefined();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(false);
    expect(fetchPage).toHaveBeenCalled();
  });

  it('提交（编辑）：payload 带上 id', async () => {
    const { wrapper, onSave } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ id: 42, name: 'x' }], 1))
    });
    await flushAll();
    await wrapper.find('.n-data-table__row .n-button').trigger('click');
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: '42' }));
  });

  it('提交：保存接口返回 error 时不关抽屉、不刷新、给出提示', async () => {
    const { wrapper, onSave, fetchPage } = mountCrud({
      onSave: vi.fn().mockResolvedValue(fail('duplicate'))
    });
    await flushAll();
    fetchPage.mockClear();
    await openCreate(wrapper);
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(onSave).toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    expect(fetchPage).not.toHaveBeenCalled();
    expect(messageError).toHaveBeenCalledWith('duplicate');
  });

  it('提交：接口 reject 进 catch 留日志并提示，抽屉保持打开', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { wrapper, fetchPage } = mountCrud({
      onSave: vi.fn().mockRejectedValue(new Error('后端异常'))
    });
    await flushAll();
    fetchPage.mockClear();
    await openCreate(wrapper);
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    expect(fetchPage).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();
    expect(messageError).toHaveBeenCalledWith('后端异常');
    errorSpy.mockRestore();
  });

  it('提交：表单校验失败进 catch，抽屉保持打开', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { wrapper, onSave } = mountCrud();
    await flushAll();
    formValidateState.shouldReject = true;
    await openCreate(wrapper);
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(formValidateState.calls).toBe(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    errorSpy.mockRestore();
  });

  it('提交：请求进行中按钮 loading 且重复点击不会重复提交', async () => {
    let resolveSave: (v: unknown) => void = () => undefined;
    const onSave = vi.fn(
      () =>
        new Promise(resolve => {
          resolveSave = resolve;
        })
    );
    const { wrapper } = mountCrud({ onSave });
    await flushAll();
    await openCreate(wrapper);
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(onSave).toHaveBeenCalledTimes(1);
    resolveSave(ok(null));
    await flushAll();
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(false);
  });

  it('删除：确认后调 onRemove、弹成功提示并刷新', async () => {
    const { wrapper, onRemove, fetchPage } = mountCrud();
    await flushAll();
    fetchPage.mockClear();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushAll();
    expect(onRemove).toHaveBeenCalledWith('1');
    expect(fetchPage).toHaveBeenCalled();
    expect(dialogStub.success).toHaveBeenCalled();
  });

  it('删除：返回 error 时不刷新并提示', async () => {
    const { wrapper, fetchPage } = mountCrud({ onRemove: vi.fn().mockResolvedValue(fail('forbidden')) });
    await flushAll();
    fetchPage.mockClear();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushAll();
    expect(fetchPage).not.toHaveBeenCalled();
    expect(messageError).toHaveBeenCalledWith('forbidden');
  });

  it('删除：接口抛错进 catch 留日志并提示', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { wrapper } = mountCrud({ onRemove: vi.fn().mockRejectedValue(new Error('net')) });
    await flushAll();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushAll();
    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(true);
    expect(errorSpy).toHaveBeenCalled();
    expect(messageError).toHaveBeenCalledWith('net');
    errorSpy.mockRestore();
  });

  it('删除：进行中行按钮 loading 且重复确认只删一次', async () => {
    let resolveRemove: (v: unknown) => void = () => undefined;
    const onRemove = vi.fn(
      () =>
        new Promise(resolve => {
          resolveRemove = resolve;
        })
    );
    const { wrapper, fetchPage } = mountCrud({ onRemove });
    await flushAll();
    fetchPage.mockClear();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushAll();
    const rowButtons = wrapper.findAll('.n-data-table__row .n-button');
    expect(rowButtons[1].attributes('disabled')).toBeDefined();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushAll();
    expect(onRemove).toHaveBeenCalledTimes(1);
    resolveRemove(ok(null));
    await flushAll();
    expect(fetchPage).toHaveBeenCalled();
  });

  it('翻页：total 大于 pageSize 时显示分页，点下一页改 pageNum 后重新拉取', async () => {
    const { wrapper, fetchPage } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ id: 1, name: 'n1' }], 25))
    });
    await flushAll();
    expect(wrapper.find('.crud__pager').exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'NPagination' }).props('itemCount')).toBe(25);
    fetchPage.mockClear();
    await wrapper.find('.n-pagination__next').trigger('click');
    await flushAll();
    expect(fetchPage).toHaveBeenCalledWith({ pageNum: 2, pageSize: 10 });
  });

  it('抽屉关闭回写 show=false', async () => {
    const { wrapper } = mountCrud();
    await flushAll();
    await openCreate(wrapper);
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(true);
    await wrapper.find('.n-drawer__close').trigger('click');
    expect(wrapper.findComponent({ name: 'NDrawer' }).props('show')).toBe(false);
  });

  it('defineExpose 暴露 reload', async () => {
    const { wrapper, fetchPage } = mountCrud();
    await flushAll();
    fetchPage.mockClear();
    await (wrapper.vm as unknown as { reload: () => Promise<void> }).reload();
    await flushAll();
    expect(fetchPage).toHaveBeenCalled();
  });

  it('编辑：行没有 id 时 editingId 为空串，提交不带 id', async () => {
    const { wrapper, onSave } = mountCrud({
      fetchPage: vi.fn().mockResolvedValue(pageOk([{ name: '无主键行' }], 1))
    });
    await flushAll();
    await wrapper.find('.n-data-table__row .n-button').trigger('click');
    await saveButton(wrapper).trigger('click');
    await flushAll();
    expect(onSave).toHaveBeenCalled();
    expect((onSave.mock.calls[0][0] as Record<string, unknown>).id).toBeUndefined();
  });

  it('空列表渲染空态', async () => {
    const { wrapper } = mountCrud({ fetchPage: vi.fn().mockResolvedValue(pageOk([], 0)) });
    await flushAll();
    expect(wrapper.find('.rsv-empty').exists()).toBe(true);
    expect(wrapper.find('.rsv-empty').text()).toContain('暂无配置数据');
  });

  it('抽屉内五类控件都能回写 model，并随提交带出', async () => {
    const { wrapper, onSave } = mountCrud({
      fields: [...FIELDS, { key: 'noOpt', label: 'noOpt', type: 'select' }]
    });
    await flushAll();
    await openCreate(wrapper);

    // name / remark / weird 都是 NInput；remark 是 textarea（只查抽屉里的输入框）
    const inputs = drawerInputs(wrapper);
    await inputs[0].setValue('名字');
    await inputs[1].setValue('备注');
    await inputs[2].setValue('未知字段值');
    await wrapper.find('.n-switch').setValue(true);
    await wrapper.find('.n-input-number').setValue(7);
    // 两个 NSelect：kind 带 options、noOpt 不带（覆盖 `f.options ?? []` 两侧）
    const selects = wrapper.find('.n-drawer').findAll('.n-select');
    expect(selects).toHaveLength(2);
    await selects[0].setValue('a');

    await saveButton(wrapper).trigger('click');
    await flushAll();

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

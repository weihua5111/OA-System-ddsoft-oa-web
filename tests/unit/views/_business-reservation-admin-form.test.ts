/**
 * admin/form/index.vue —— 表单设计页。
 *
 * 页面职责：拉服务下拉 → 用户选服务 → 三段（申请/服务/评价）各自渲染一个
 * FormDesigner，把 serviceId 与 formType 传下去。
 *
 * 20261228-chenweihua：未选服务时展示引导空态（不再渲染三个空设计器），
 * 选定服务后才出现三段设计器；加载失败有独立空态与重试按钮。
 *
 * 覆盖点：
 *   - 服务列表映射的三级回落：serviceName → name → String(id)
 *   - rows 缺失 / res.error / reject 三条失败路径与错误日志
 *   - 未选服务不渲染 FormDesigner，选中后 serviceId 透传全部三个设计器，清空后隐藏
 *   - 三段 formType / formTypeName 与页签一一对应
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@/views/_business/reservation/components/FormDesigner.vue', () => ({
  default: {
    name: 'FormDesigner',
    props: ['serviceId', 'formType', 'formTypeName'],
    setup: () => () => null
  }
}));

async function mountForm() {
  const mod = await import('@/views/_business/reservation/admin/form/index.vue');
  return mountRsv(mod.default);
}

async function pageMock() {
  const rsv = await import('@/service/api/reservation');
  return vi.mocked((rsv.serviceApi as { page: (...a: unknown[]) => Promise<unknown> }).page);
}

// 同一方法重复 spyOn 返回同一实例，建一次、每次 clear 调用记录
const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/form 表单设计页', () => {
  it('拉服务列表：label 依次回落 serviceName → name → id，value 取数字 id', async () => {
    const page = await pageMock();
    page.mockResolvedValue(
      pageOk([{ id: 3, serviceName: '上门维修' }, { id: 4, name: '会议室预约' }, { id: 5 }]) as never
    );

    const wrapper = await mountForm();
    await flushPromises();

    expect(page).toHaveBeenCalledWith({ pageNum: 1, pageSize: 200 });
    const options = wrapper.findComponent({ name: 'NSelect' }).props('options') as Array<{
      label: string;
      value: number;
    }>;
    expect(options).toEqual([
      { label: '上门维修', value: 3 },
      { label: '会议室预约', value: 4 },
      { label: '5', value: 5 }
    ]);
  });

  it('响应缺 rows 时回落空列表，不抛错', async () => {
    const page = await pageMock();
    page.mockResolvedValue(ok({}) as never);

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual([]);
    expect(errSpy).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-empty__title').text()).toBe('请先选择服务');
  });

  it('接口 reject 时吞掉异常、置失败态并留日志（onMounted 不能有未捕获 rejection）', async () => {
    const page = await pageMock();
    page.mockRejectedValue(new Error('network down'));

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual([]);
    expect(errSpy).toHaveBeenCalledWith('[admin/form] load services failed:', expect.any(Error));
    expect(wrapper.find('.rsv-empty__title').text()).toBe('服务列表加载失败');

    // 失败态提供重试：点击后再次拉取服务列表
    const retry = wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === '重新加载')[0];
    await retry.trigger('click');
    await flushPromises();
    expect(page).toHaveBeenCalledTimes(2);
  });

  it('业务错误（res.error）不进入 catch，按失败态处理且列表为空', async () => {
    const page = await pageMock();
    page.mockResolvedValue(fail('forbidden') as never);

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual([]);
    expect(errSpy).not.toHaveBeenCalled();
    expect(wrapper.find('.rsv-empty__title').text()).toBe('服务列表加载失败');
  });

  it('未选服务时不渲染 FormDesigner，只展示引导空态', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([{ id: 7, serviceName: '体检预约' }]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findAllComponents({ name: 'FormDesigner' })).toHaveLength(0);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('请先选择服务');
    expect(wrapper.text()).toContain('未选择服务');
  });

  it('选中服务后三段设计器出现，formType / formTypeName 与段一一对应', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([{ id: 7, serviceName: '体检预约' }]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 7);
    await flushPromises();

    const designers = wrapper.findAllComponents({ name: 'FormDesigner' });
    expect(designers).toHaveLength(3);
    expect(designers.map(d => d.props('formType'))).toEqual(['apply', 'service', 'review']);
    expect(designers.map(d => d.props('formTypeName'))).toEqual(['申请表单', '服务表单', '评价表单']);
    expect(designers.map(d => d.props('serviceId'))).toEqual([7, 7, 7]);

    const panes = wrapper.findAllComponents({ name: 'NTabPane' });
    expect(panes.map(p => p.props('name'))).toEqual(['apply', 'service', 'review']);
    expect(panes.map(p => p.props('tab'))).toEqual(['申请表单', '服务表单', '评价表单']);
  });

  it('清空服务选择后隐藏设计器并回到引导态（避免按旧服务存表单）', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([{ id: 7, serviceName: '体检预约' }]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 7);
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'FormDesigner' })).toHaveLength(3);

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', null);
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'FormDesigner' })).toHaveLength(0);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('请先选择服务');
  });

  it('选中服务后展示当前服务名称与编号', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([{ id: 7, serviceName: '体检预约' }]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 7);
    await flushPromises();

    const current = wrapper.find('.form-admin__current');
    expect(current.text()).toContain('当前服务');
    expect(current.text()).toContain('体检预约');
    expect(current.text()).toContain('#7');
  });

  it('页头标题与选择占位文案渲染出来', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain('表单设计');
    expect(wrapper.text()).toContain('服务：');
    expect(wrapper.findComponent({ name: 'NSelect' }).props('placeholder')).toBe('选择服务');
  });
});

/**
 * admin/form/index.vue —— 表单设计页。
 *
 * 页面职责：拉服务下拉 → 用户选服务 → 三段（申请/服务/评价）各自渲染一个
 * FormDesigner，把 serviceId 与 formType 传下去。
 *
 * 覆盖点：
 *   - 服务列表映射的**三级回落**：serviceName → name → String(id)
 *   - rows 缺失 / 接口 reject 两条失败路径（后者必须吞掉异常，否则 onMounted 里
 *     的 await 会把未捕获 rejection 抛到 window）
 *   - 选中服务后 serviceId 透传到全部三个 FormDesigner
 *   - 三段 formType / formTypeName 的绑定是否正确（写错段会存错表）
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
  const wrapper = mountRsv(mod.default);
  return wrapper;
}

async function pageMock() {
  const rsv = await import('@/service/api/reservation');
  return vi.mocked((rsv.serviceApi as { page: (...a: unknown[]) => Promise<unknown> }).page);
}

// 注意：`vi.spyOn` 对同一个方法重复调用返回的是**同一个** spy 实例，
// 若在 beforeEach 里重新 spyOn，上一个用例的调用记录会残留，
// 于是「不该报错」的用例会看到上个用例的错误日志。所以建一次、每次 clear。
const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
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
  });

  it('接口 reject 时吞掉异常、列表置空并留日志（onMounted 里不能有未捕获 rejection）', async () => {
    const page = await pageMock();
    page.mockRejectedValue(new Error('network down'));

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual([]);
    expect(errSpy).toHaveBeenCalledWith('[admin/form] load services failed:', expect.any(Error));
  });

  it('业务错误（res.error）不进入 catch，列表按 rows 缺失处理', async () => {
    const page = await pageMock();
    page.mockResolvedValue(fail('forbidden') as never);

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual([]);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('三段各渲染一个 FormDesigner，formType / formTypeName 与段一一对应', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    const designers = wrapper.findAllComponents({ name: 'FormDesigner' });
    expect(designers).toHaveLength(3);
    expect(designers.map(d => d.props('formType'))).toEqual(['apply', 'service', 'review']);
    expect(designers.map(d => d.props('formTypeName'))).toEqual(['申请表单', '服务表单', '评价表单']);

    const panes = wrapper.findAllComponents({ name: 'NTabPane' });
    expect(panes.map(p => p.props('name'))).toEqual(['apply', 'service', 'review']);
    expect(panes.map(p => p.props('tab'))).toEqual(['申请表单', '服务表单', '评价表单']);
  });

  it('选中服务后 serviceId 同步透传给全部三个 FormDesigner；清空则回到 null', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([{ id: 7, serviceName: '体检预约' }]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    // 初始未选：三个都应是 null
    expect(wrapper.findAllComponents({ name: 'FormDesigner' }).map(d => d.props('serviceId'))).toEqual([
      null,
      null,
      null
    ]);

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 7);
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'FormDesigner' }).map(d => d.props('serviceId'))).toEqual([7, 7, 7]);

    // clearable：清空后必须回 null，否则 FormDesigner 会继续按旧服务存表单
    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', null);
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'FormDesigner' }).map(d => d.props('serviceId'))).toEqual([
      null,
      null,
      null
    ]);
  });

  it('卡片标题与选择占位文案渲染出来', async () => {
    const page = await pageMock();
    page.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountForm();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NCard' }).props('title')).toBe('表单设计');
    expect(wrapper.text()).toContain('服务：');
    expect(wrapper.findComponent({ name: 'NSelect' }).props('placeholder')).toBe('选择服务');
  });
});

/**
 * knowledge/index.vue —— 知识库页（按故障码树检索）。
 *
 * 覆盖点：
 *   - 挂载并行拉故障树 + 知识条目；检索参数形状 { pageNum, pageSize, faultCodeId, keyword }
 *     中两个过滤项在为空时必须落成 undefined（空串会被后端当有效过滤值）
 *   - 树的 `n.children ?? []`：有子节点的根出子按钮、无子节点的根不出
 *   - pickCode(id) 选中并重新检索；「All」按钮清空过滤
 *   - 关键词输入 + 回车检索；清空后 keyword 回落 undefined
 *   - 知识条目为空出 NEmpty
 *   - 两个接口各自的 reject catch：故障树失败仍继续检索知识库
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const TREE = [
  {
    id: 'f1',
    name: '硬件故障',
    children: [
      { id: 'f1-1', name: '屏幕' },
      { id: 'f1-2', name: '键盘' }
    ]
  },
  // 故意不带 children，覆盖 `n.children ?? []`
  { id: 'f2', name: '软件故障' }
];

const kb = (over: Record<string, unknown> = {}) => ({ id: 'k1', name: '断电处理', content: '检查空开', ...over });

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/knowledge/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const fetchFaultCodeTree = vi.mocked(rsv.fetchFaultCodeTree);
  const fetchKb = vi.mocked(rsv.fetchKb);
  fetchFaultCodeTree.mockReset().mockResolvedValue(ok(TREE) as never);
  fetchKb.mockReset().mockResolvedValue(pageOk([]) as never);
  return { fetchFaultCodeTree, fetchKb };
}

describe('knowledge 知识库页', () => {
  it('挂载并行拉故障树与知识条目，过滤项为空时落 undefined', async () => {
    const a = await api();
    a.fetchKb.mockResolvedValue(pageOk([kb()]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchFaultCodeTree).toHaveBeenCalledTimes(1);
    // faultCodeId/keyword 为空必须传 undefined，不能传空串（空串会被后端当有效过滤）
    expect(a.fetchKb).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, faultCodeId: undefined, keyword: undefined });
    // 两个根节点都渲染；只有第一个根带 2 个子按钮（无 children 的根走 `?? []` 不出按钮）
    expect(wrapper.findAllComponents({ name: 'NCollapseItem' })).toHaveLength(2);
    // 20261228-chenweihua：分类名走 #header 插槽（此前误用 #title，真实 UI 只剩箭头、分类名空白）
    expect(wrapper.findAll('.rsv-kb__node').map(n => n.text())).toEqual(['硬件故障', '软件故障']);
    const childButtons = wrapper.findAll('.n-collapse-item .n-button');
    expect(childButtons.map(b => b.text())).toEqual(['屏幕', '键盘']);
    expect(wrapper.findAll('.rsv-kb__item')).toHaveLength(1);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);
  });

  it('点某个故障码：activeCode 生效并按 faultCodeId 重新检索；「All」清空过滤', async () => {
    const a = await api();
    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAll('.n-collapse-item .n-button')[0].trigger('click');
    await flushPromises();
    expect(a.fetchKb).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 50,
      faultCodeId: 'f1-1',
      keyword: undefined
    });

    // 「All」是树面板里的第一个按钮（在 NCollapse 之前）
    await wrapper.findAll('.rsv-kb__tree .n-button')[0].trigger('click');
    await flushPromises();
    expect(a.fetchKb).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 50,
      faultCodeId: undefined,
      keyword: undefined
    });
  });

  it('关键词输入后回车检索带上 keyword；清空后回落 undefined', async () => {
    const a = await api();
    const wrapper = await mountPage();
    await flushPromises();

    const search = wrapper.find('.rsv-kb__search');
    await search.setValue('断电');
    await search.trigger('keyup.enter');
    await flushPromises();
    expect(a.fetchKb).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 50,
      faultCodeId: undefined,
      keyword: '断电'
    });

    await search.setValue('');
    await search.trigger('keyup.enter');
    await flushPromises();
    expect(a.fetchKb).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 50,
      faultCodeId: undefined,
      keyword: undefined
    });
  });

  it('知识条目为空时出 NEmpty', async () => {
    const a = await api();
    a.fetchKb.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAll('.rsv-kb__item')).toHaveLength(0);
  });

  it('故障树 reject：置空树并留日志，但仍继续检索知识库', async () => {
    const a = await api();
    a.fetchFaultCodeTree.mockRejectedValue(new Error('tree down'));
    a.fetchKb.mockResolvedValue(pageOk([kb()]) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[knowledge] load fault code tree failed:', expect.any(Error));
    expect(wrapper.findAllComponents({ name: 'NCollapseItem' })).toHaveLength(0);
    // 树挂了不影响检索
    expect(a.fetchKb).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll('.rsv-kb__item')).toHaveLength(1);
  });

  it('知识库 reject：清空列表并留日志', async () => {
    const a = await api();
    a.fetchKb.mockRejectedValue(new Error('kb down'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[knowledge] loadKb failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('知识库返回空 data 或 rows 缺失时按 [] 回落', async () => {
    const a = await api();
    // res.data 为 null：业务错误形状
    a.fetchKb.mockResolvedValue(fail('500') as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(errSpy).not.toHaveBeenCalled();

    // res.data 存在但 rows 缺失
    a.fetchKb.mockResolvedValue(ok({}) as never);
    await wrapper.findAll('.rsv-kb__tree .n-button')[0].trigger('click');
    await flushPromises();
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('故障树返回空 data 时按 [] 回落', async () => {
    const a = await api();
    a.fetchFaultCodeTree.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAllComponents({ name: 'NCollapseItem' })).toHaveLength(0);
    expect(wrapper.findAll('.rsv-kb__tree .n-button')).toHaveLength(1); // 只剩 All
  });

  it('点击知识卡片打开详情弹窗展示全文，关闭按钮收起', async () => {
    const a = await api();
    const longText = '检查空开并复位漏电保护器'.repeat(10);
    a.fetchKb.mockResolvedValue(pageOk([kb({ content: longText })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const item = wrapper.find('.rsv-kb__item');
    expect(item.find('.rsv-kb__content').text().endsWith('…')).toBe(true);
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);

    await item.trigger('click');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(true);
    expect(wrapper.find('.rsv-kb__detail-content').text()).toBe(longText);

    const closeBtn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '关闭');
    await closeBtn!.trigger('click');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);
  });
});

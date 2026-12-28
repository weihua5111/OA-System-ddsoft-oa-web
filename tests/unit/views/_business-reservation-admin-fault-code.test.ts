/**
 * admin/fault-code/index.vue —— 故障分类树维护页。
 *
 * 20261228-chenweihua：页面改为「统计卡 + 关键字筛选 + NDataTable 扁平两层树 + 抽屉编辑」。
 * FaultCode DTO 只有 id/parentId/name/children，因此编码列展示 id、层级列展示根/子分类。
 *
 * 覆盖点：
 *   - 树扁平化：根 + 子节点逐行渲染，无 children 的根不出子节点；统计卡数字正确
 *   - 空树 / data=null / 业务错误 / reject 四种空态与错误日志
 *   - 关键字本地筛选（编码/名称/上级分类）与清空筛选
 *   - edit 复制节点进抽屉（不污染原列表）、create(undefined) 建根 / create(parentId) 建子
 *   - save 各出口：空名校验、成功关抽屉并刷新、业务错误保抽屉、reject 留日志、saving 重入
 *   - remove 成功刷新、业务错误不刷新、reject 留日志、deletingId 重入守卫、子节点传子 id
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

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
  // 故意不带 children，用来覆盖 `root.children ?? []`
  { id: 'f2', name: '软件故障' }
];

async function mountFc() {
  const mod = await import('@/views/_business/reservation/admin/fault-code/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return rsv.faultCodeApi as unknown as Record<string, any>;
}

/** 按按钮文案找 NButton（stub 的根元素是 <button>，文本来自默认插槽） */
function btn(wrapper: Awaited<ReturnType<typeof mountFc>>, text: string, index = 0) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

function rows(wrapper: Awaited<ReturnType<typeof mountFc>>) {
  return wrapper.findAll('.n-data-table__row');
}

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/fault-code 故障分类页', () => {
  it('挂载即拉树并扁平化渲染：2 个根 + 2 个子节点，统计卡数字正确', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    expect(a.tree).toHaveBeenCalledTimes(1);
    expect(rows(wrapper)).toHaveLength(4);
    expect(wrapper.findAll('.fc__root-name')).toHaveLength(2);
    expect(wrapper.findAll('.fc__child-name')).toHaveLength(2);
    expect(wrapper.text()).toContain('硬件故障');
    expect(wrapper.text()).toContain('软件故障');
    expect(wrapper.text()).toContain('屏幕');
    expect(wrapper.text()).toContain('共 4 个分类');
    expect(wrapper.findAll('.rsv-stat__value').map(v => v.text())).toEqual(['2', '2', '4']);
    expect(wrapper.find('.fc__editor').exists()).toBe(false);
  });

  it('空树与 data=null 都走 RsvEmpty 空态，不渲染空表', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok([]) as never);
    const w1 = await mountFc();
    await flushPromises();
    expect(w1.find('.rsv-empty__title').text()).toBe('暂无故障分类');
    expect(w1.findComponent({ name: 'NDataTable' }).exists()).toBe(false);

    vi.mocked(a.tree).mockResolvedValue(ok(null) as never);
    const w2 = await mountFc();
    await flushPromises();
    expect(w2.find('.rsv-empty__title').text()).toBe('暂无故障分类');
    expect(rows(w2)).toHaveLength(0);
  });

  it('接口 reject 时清空树、置失败态并留日志', async () => {
    const a = await api();
    vi.mocked(a.tree).mockRejectedValue(new Error('offline'));

    const wrapper = await mountFc();
    await flushPromises();

    expect(rows(wrapper)).toHaveLength(0);
    expect(errSpy).toHaveBeenCalledWith('[fault-code] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-empty__title').text()).toBe('故障分类加载失败');
  });

  it('业务错误（res.error）进失败态但不记控制台错误', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(fail('no auth') as never);

    const wrapper = await mountFc();
    await flushPromises();

    expect(rows(wrapper)).toHaveLength(0);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('故障分类加载失败');
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('关键字本地筛选：命中子分类、无命中出空态、清空恢复全部', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await wrapper.find('.fc__search').setValue('屏幕');
    await flushPromises();
    expect(rows(wrapper)).toHaveLength(1);
    expect(wrapper.find('.fc__count').text()).toContain('4');

    await wrapper.find('.fc__search').setValue('不存在的分类');
    await flushPromises();
    expect(rows(wrapper)).toHaveLength(0);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('没有匹配的故障分类');

    // 空态里的「清空筛选」按钮
    await wrapper.find('.rsv-empty__action button').trigger('click');
    await flushPromises();
    expect(rows(wrapper)).toHaveLength(4);
    expect(a.tree).toHaveBeenCalledTimes(1);
  });

  it('点根节点「编辑」把节点复制进抽屉，原列表不被改动', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '编辑', 0).trigger('click');
    const input = wrapper.find('.fc__editor-input');
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLTextAreaElement).value).toBe('硬件故障');
    expect(wrapper.find('.fc__parent').text()).toBe('无（顶级分类）');

    await input.setValue('改个名');
    await flushPromises();
    expect(wrapper.findAll('.fc__root-name')[0].text()).toBe('硬件故障');
    expect(wrapper.text()).not.toContain('改个名');
  });

  it('子节点也能编辑，抽屉里显示上级分类', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    // 只有两个根行有「新增子类」按钮；行顺序：f1、f1-1、f1-2、f2
    expect(wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === '新增子类')).toHaveLength(2);
    const row1Buttons = rows(wrapper)[1].findAllComponents({ name: 'NButton' });
    expect(row1Buttons.filter(b => b.text() === '新增子类')).toHaveLength(0);

    await row1Buttons.filter(b => b.text() === '编辑')[0].trigger('click');
    expect((wrapper.find('.fc__editor-input').element as HTMLTextAreaElement).value).toBe('屏幕');
    expect(wrapper.find('.fc__parent').text()).toBe('硬件故障');
  });

  it('「新增根分类」建根：payload 不带 id 且 parentId 为 undefined；「新增子类」带 parentId', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    // 建根
    await btn(wrapper, '新增根分类', 0).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('网络故障');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();
    expect(a.save).toHaveBeenLastCalledWith({ parentId: undefined, name: '网络故障' });

    // 建子（第一个根行内的「新增子类」）
    const addChild = rows(wrapper)[0]
      .findAllComponents({ name: 'NButton' })
      .filter(b => b.text() === '新增子类')[0];
    await addChild.trigger('click');
    await wrapper.find('.fc__editor-input').setValue('触摸屏');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();
    expect(a.save).toHaveBeenLastCalledWith({ parentId: 'f1', name: '触摸屏' });
  });

  it('编辑保存时 payload 带 id、原 parentId 与修改后的名称', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    // 编辑子节点 f1-1
    await btn(wrapper, '编辑', 1).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('显示屏');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(a.save).toHaveBeenLastCalledWith({ id: 'f1-1', parentId: 'f1', name: '显示屏' });
  });

  it('名称为空时保存早退，不打接口且抽屉保持打开', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '新增根分类', 0).trigger('click');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(a.save).not.toHaveBeenCalled();
    expect(wrapper.find('.fc__editor').exists()).toBe(true);
  });

  it('保存成功：关闭抽屉并重新拉树', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '新增根分类', 0).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('新分类');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(a.save).toHaveBeenCalledTimes(1);
    expect(wrapper.find('.fc__editor').exists()).toBe(false);
    expect(a.tree).toHaveBeenCalledTimes(2); // 初次 + 保存后刷新
  });

  it('保存返回业务错误时保留抽屉，便于用户重试且不刷新列表', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(fail('名称重复') as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '新增根分类', 0).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('重名');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(wrapper.find('.fc__editor').exists()).toBe(true);
    expect(a.tree).toHaveBeenCalledTimes(1);
  });

  it('保存 reject 进 catch 留日志，saving 复位（按钮恢复可点）', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockRejectedValue(new Error('500'));

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '新增根分类', 0).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('x');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[fault-code] save failed:', expect.any(Error));
    expect(btn(wrapper, '保存').props('loading')).toBe(false);
  });

  it('保存进行中重入被 saving 守卫拦住', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    let release: (v: unknown) => void = () => {};
    vi.mocked(a.save).mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '新增根分类', 0).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('并发');

    const saveBtn = btn(wrapper, '保存');
    saveBtn.vm.$emit('click');
    await flushPromises();
    saveBtn.vm.$emit('click');
    await flushPromises();

    expect(a.save).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('删除根节点成功后刷新；业务错误不刷新；reject 留日志', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.remove).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    // 确认按钮顺序：f1、f1-1、f1-2、f2
    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(a.remove).toHaveBeenCalledWith('f1');
    expect(a.tree).toHaveBeenCalledTimes(2);

    vi.mocked(a.remove).mockResolvedValue(fail('still referenced') as never);
    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(a.tree).toHaveBeenCalledTimes(2);

    vi.mocked(a.remove).mockRejectedValue(new Error('locked'));
    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(errSpy).toHaveBeenCalledWith('[fault-code] remove failed:', expect.any(Error));
  });

  it('删除子节点传的是子节点 id', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.remove).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await wrapper.findAll('.n-popconfirm__ok')[1].trigger('click');
    await flushPromises();
    expect(a.remove).toHaveBeenCalledWith('f1-1');
  });

  it('删除进行中时再点别的删除被 deletingId 守卫拦住', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    let release: (v: unknown) => void = () => {};
    vi.mocked(a.remove).mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountFc();
    await flushPromises();

    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    await wrapper.findAll('.n-popconfirm__ok')[1].trigger('click');
    await flushPromises();

    expect(a.remove).toHaveBeenCalledTimes(1);
    expect(a.remove).toHaveBeenCalledWith('f1');
    release(ok(null));
    await flushPromises();
  });
});

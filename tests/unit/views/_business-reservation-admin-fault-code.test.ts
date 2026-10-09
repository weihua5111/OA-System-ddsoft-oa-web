/**
 * admin/fault-code/index.vue —— 故障分类树维护页。
 *
 * 覆盖点：
 *   - 树渲染：有子节点 / 无子节点（`root.children ?? []` 两条分支）、空树出 NEmpty
 *   - edit(node) 复制节点（不能直接改 tree 里的对象，否则取消编辑也污染了列表）
 *   - create(undefined) 建根 / create(parentId) 建子
 *   - save 的三条出口：saving 中重入、名称为空早退、正常提交（成功/业务错误/reject）
 *   - remove 成功刷新、reject 进 catch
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

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/fault-code 故障分类页', () => {
  it('挂载即拉树：根节点与其子节点都渲染，无 children 的根不出子节点', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    expect(a.tree).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll('.fc__node--root')).toHaveLength(2);
    // 只有第一个根有 2 个子节点
    expect(wrapper.findAll('.fc__node--child')).toHaveLength(2);
    expect(wrapper.text()).toContain('硬件故障');
    expect(wrapper.text()).toContain('软件故障');
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);
    expect(wrapper.find('.fc__editor').exists()).toBe(false);
  });

  it('空树渲染 NEmpty', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok([]) as never);

    const wrapper = await mountFc();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAll('.fc__node--root')).toHaveLength(0);
  });

  it('树接口返回 data=null 时回落空数组（不是把 null 塞进 v-for）', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAll('.fc__node--root')).toHaveLength(0);
  });

  it('树接口 reject 时吞掉异常、置空树并留日志', async () => {
    const a = await api();
    vi.mocked(a.tree).mockRejectedValue(new Error('offline'));

    const wrapper = await mountFc();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(errSpy).toHaveBeenCalledWith('[fault-code] load failed:', expect.any(Error));
  });

  it('点根节点「编辑」把节点复制进编辑器，原树对象不被改动', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '编辑', 0).trigger('click');
    const input = wrapper.find('.fc__editor-input');
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe('硬件故障');

    // 改编辑框不应回写列表
    await input.setValue('改个名');
    expect(wrapper.findAll('.fc__node--root')[0].text()).toContain('硬件故障');
    expect(wrapper.findAll('.fc__node--root')[0].text()).not.toContain('改个名');
  });

  it('子节点也能编辑', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    // 子节点只有一个「编辑」按钮
    await btn(wrapper, '编辑', 1).trigger('click');
    expect((wrapper.find('.fc__editor-input').element as HTMLInputElement).value).toBe('屏幕');
  });

  it('「+ root」建根：payload 不带 parentId；「+ 子类」建子：带 parentId', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    // 建根
    await btn(wrapper, '+ root').trigger('click');
    await wrapper.find('.fc__editor-input').setValue('网络故障');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();
    expect(a.save).toHaveBeenLastCalledWith({ parentId: undefined, name: '网络故障' });

    // 建子（第一个根下的「+ 子类」）
    await btn(wrapper, '+ 子类', 0).trigger('click');
    await wrapper.find('.fc__editor-input').setValue('触摸屏');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();
    expect(a.save).toHaveBeenLastCalledWith({ parentId: 'f1', name: '触摸屏' });
  });

  it('名称为空时保存早退，不打接口', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '+ root').trigger('click');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(a.save).not.toHaveBeenCalled();
    // 编辑器仍开着，等用户补名称
    expect(wrapper.find('.fc__editor').exists()).toBe(true);
  });

  it('保存成功：清空编辑器、重新拉树', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '+ root').trigger('click');
    await wrapper.find('.fc__editor-input').setValue('新分类');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(a.save).toHaveBeenCalledTimes(1);
    expect(wrapper.find('.fc__editor').exists()).toBe(false);
    expect(a.tree).toHaveBeenCalledTimes(2); // 初次 + 保存后刷新
  });

  it('保存返回业务错误时保留编辑器，便于用户重试', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockResolvedValue(fail('名称重复') as never);

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '+ root').trigger('click');
    await wrapper.find('.fc__editor-input').setValue('重名');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(wrapper.find('.fc__editor').exists()).toBe(true);
    expect(a.tree).toHaveBeenCalledTimes(1);
  });

  it('保存 reject 进 catch，且 saving 复位（按钮恢复可点）', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.save).mockRejectedValue(new Error('500'));

    const wrapper = await mountFc();
    await flushPromises();

    await btn(wrapper, '+ root').trigger('click');
    await wrapper.find('.fc__editor-input').setValue('x');
    await btn(wrapper, '保存').trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[fault-code] save failed:', expect.any(Error));
    // finally 里复位 saving：按钮不应还停在 loading/disabled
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

    await btn(wrapper, '+ root').trigger('click');
    await wrapper.find('.fc__editor-input').setValue('并发');

    const saveBtn = btn(wrapper, '保存');
    // loading 会让 stub 渲染成 disabled，DOM 点击不会再冒泡，直接从实例派发
    saveBtn.vm.$emit('click');
    await flushPromises();
    saveBtn.vm.$emit('click');
    await flushPromises();

    expect(a.save).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('删除根节点成功后刷新；reject 进 catch', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.remove).mockResolvedValue(ok(null) as never);

    const wrapper = await mountFc();
    await flushPromises();

    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();
    expect(a.remove).toHaveBeenCalledWith('f1');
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

    // 顺序：根1删除、子1删除、子2删除、根2删除
    await wrapper.findAll('.n-popconfirm__ok')[1].trigger('click');
    await flushPromises();
    expect(a.remove).toHaveBeenCalledWith('f1-1');
  });

  it('删除返回业务错误时不刷新列表', async () => {
    const a = await api();
    vi.mocked(a.tree).mockResolvedValue(ok(TREE) as never);
    vi.mocked(a.remove).mockResolvedValue(fail('still referenced') as never);

    const wrapper = await mountFc();
    await flushPromises();

    await wrapper.findAll('.n-popconfirm__ok')[0].trigger('click');
    await flushPromises();

    expect(a.tree).toHaveBeenCalledTimes(1);
  });
});

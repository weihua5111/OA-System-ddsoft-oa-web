/**
 * 20261014-chenweihua：标签栏交互回归。
 *
 * 守的是三件在真实使用里反复踩过的事：
 *   1. 切换 / 关闭 / 重命名三条主链路能派发正确事件（页面完全靠它们驱动，
 *      事件少一个或名字错一个，页面就是「点了没反应」）；
 *   2. 未保存的标签也必须关得掉 —— 原实现把圆点和 × 写成 v-if/v-else，
 *      脏标签只剩一个不可点的圆点，用户想关只能走右键菜单；
 *   3. 右键菜单挂载时不能把整个标签栏带崩（NDropdown trigger="manual"
 *      且 x/y 未赋值时会渲染空 VTarget 抛错，详见组件里那段注释）。
 *
 * 这里不加任何 stub：naive-ui 的 Tooltip / Dropdown 正是要验证的对象，
 * stub 掉就等于把第 3 条的防线拆了。
 */
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import QueryTabs from '../components/QueryTabs.vue';
import type { QueryTab } from '../components/QueryTabs.vue';

const TABS: QueryTab[] = [
  { id: 'a', name: '查询 1', content: 'select 1', dirty: true, connectionId: '1' },
  { id: 'b', name: '查询 2', content: 'select 2' }
];

function mountTabs(
  overrides: Partial<{ tabs: QueryTab[]; modelValue: string }> & { attachTo?: HTMLElement } = {}
) {
  const { attachTo, ...props } = overrides;
  return mount(QueryTabs, { props: { tabs: TABS, modelValue: 'a', ...props }, attachTo });
}

describe('QueryTabs —— 多标签查询窗口', () => {
  /*
   * 按键一律显式给 key 值（{ key: 'Enter' }）而不是写 trigger('keydown.enter')：
   * 后者是 VTU 的修饰符语法，它只会填小写的 key: 'enter'，真实的浏览器
   * （以及 Vue 自己 withKeys 以外的判断）发的都是 'Enter' / 'Escape'。
   * 用小写的假键去测，测的就不是用户真实按下的那颗键。
   */
  it('渲染全部标签，并只给激活项加 active', () => {
    const wrapper = mountTabs({ modelValue: 'b' });
    const items = wrapper.findAll('.tab-item');

    expect(items).toHaveLength(2);
    expect(items[0].classes()).not.toContain('active');
    expect(items[1].classes()).toContain('active');
    expect(wrapper.text()).toContain('查询 1');
    expect(wrapper.text()).toContain('查询 2');
  });

  it('点标签派发 update:modelValue（页面靠它切编辑器内容）', async () => {
    const wrapper = mountTabs();

    await wrapper.findAll('.tab-item')[1].trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([['b']]);
  });

  it('未保存的标签同样有关闭按钮可点 —— 圆点不能把「关闭」这件事替掉', async () => {
    const wrapper = mountTabs();
    const dirtyTab = wrapper.findAll('.tab-item')[0];
    // 圆点是状态提示，× 是操作入口，两者都必须真的在 DOM 里
    expect(dirtyTab.find('.dirty-mark').exists()).toBe(true);
    expect(dirtyTab.find('.tab-close').exists()).toBe(true);

    await dirtyTab.find('.tab-tail').trigger('click');

    expect(wrapper.emitted('close-tab')).toEqual([['a']]);
  });

  it('未保存提示只挂在脏标签上，干净标签不显示圆点', () => {
    const wrapper = mountTabs();
    const [dirty, clean] = wrapper.findAll('.tab-item');

    expect(dirty.find('.dirty-mark').exists()).toBe(true);
    expect(clean.find('.dirty-mark').exists()).toBe(false);
  });

  it('双击进入重命名，回车提交裁剪后的新名字', async () => {
    const wrapper = mountTabs();
    const tab = wrapper.findAll('.tab-item')[0];

    await tab.trigger('dblclick');
    // 重命名态：标签名让位给输入框
    expect(tab.find('input').exists()).toBe(true);

    await tab.find('input').setValue('  订单查询  ');
    await tab.find('input').trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('rename-tab')).toEqual([[{ id: 'a', name: '订单查询' }]]);
  });

  it('空名字不提交重命名（否则标签会变成一条空白）', async () => {
    const wrapper = mountTabs();
    const tab = wrapper.findAll('.tab-item')[0];

    await tab.trigger('dblclick');
    await tab.find('input').setValue('   ');
    await tab.find('input').trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('rename-tab')).toBeUndefined();
    // 提交后退出编辑态，标签名恢复显示
    await flushPromises();
    expect(tab.find('input').exists()).toBe(false);
  });

  it('Esc 放弃重命名，不改名字也不发事件', async () => {
    const wrapper = mountTabs();
    const tab = wrapper.findAll('.tab-item')[0];

    await tab.trigger('dblclick');
    await tab.find('input').setValue('改一半');
    await tab.find('input').trigger('keydown', { key: 'Escape' });

    expect(wrapper.emitted('rename-tab')).toBeUndefined();
    expect(tab.text()).toContain('查询 1');
  });

  it('新建按钮派发 new-tab', async () => {
    const wrapper = mountTabs();

    await wrapper.find('.new-tab-btn').trigger('click');

    expect(wrapper.emitted('new-tab')).toBeTruthy();
  });

  it('右键能打开上下文菜单，且菜单挂载不会崩（此前 trigger="manual" 会把整栏带崩）', async () => {
    const wrapper = mountTabs({ attachTo: document.body });

    // 菜单未打开时不该常驻 DOM：v-if 是 NDropdown 空 slot 崩溃的修法
    expect(document.querySelector('.n-dropdown')).toBeNull();

    await wrapper.findAll('.tab-item')[1].trigger('contextmenu');
    await flushPromises();

    // Dropdown 内容走 teleport 挂到 body，不能只在 wrapper 里找
    const menu = document.querySelector('.n-dropdown');
    expect(menu).toBeTruthy();
    expect(menu?.textContent).toContain('重命名');
    expect(menu?.textContent).toContain('关闭其他');
    wrapper.unmount();
  });

  it('菜单选「关闭其他」逐个派发 close-tab', async () => {
    const wrapper = mountTabs({ attachTo: document.body });

    await wrapper.findAll('.tab-item')[1].trigger('contextmenu');
    await flushPromises();
    const options = document.querySelectorAll('.n-dropdown .n-dropdown-option');
    expect(options).toHaveLength(4);
    // onClick 挂在 .n-dropdown-option-body（内层），点外层命不中；
    // 内容又是 teleport 出去的，所以只能用 DOMWrapper 而不是 wrapper.find
    await new DOMWrapper(document.querySelectorAll('.n-dropdown-option-body')[3]).trigger('click');
    await flushPromises();

    expect(wrapper.emitted('close-tab')).toEqual([['a']]);
    wrapper.unmount();
  });
});

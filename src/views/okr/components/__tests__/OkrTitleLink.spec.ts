/**
 * OkrTitleLink 组件测试
 *
 * 20261010-chenweihua:需求是「任何地方只要能看到 OKR 标题，都要能点进详情」，
 * 一旦漏接某处就前功尽弃，所以把「点了必须跳对页、带对参数」钉死在用例里。
 *
 * 20261106-chenweihua:断言改成读 `router.currentRoute` 而不是 `wrapper.vm.$route`。
 * 后者在 vue-tsc 下不存在（wrapper.vm 的类型只含组件自身的公开实例，全局属性要靠
 * ComponentCustomProperties 声明才认），而且测试里没有装 vue-router 的 store 插件，
 * `$route` 本身就是碰巧能用。直接用 createRouter 返回的实例读真值更可靠。
 */
import { flushPromises, mount } from '@vue/test-utils';
import type { Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';

/** 与组件 defineProps 同形状；写成 Record<string, unknown> 会让 mount 的 props 类型检查失效 */
type LinkProps = {
  id: string;
  label: string;
  type?: 'objective' | 'kr';
  linkClass?: string;
};

function mountLink(props: LinkProps): { wrapper: ReturnType<typeof mount>; router: Router } {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/okr/objective/detail', component: { template: '<div />' } },
      { path: '/okr/key-result/detail', component: { template: '<div />' } }
    ]
  });
  return { wrapper: mount(OkrTitleLink, { props, global: { plugins: [router] } }), router };
}

/** router.push 是异步的，trigger 后必须放行微任务才能读到新路由 */
async function clickAndSettle(wrapper: ReturnType<typeof mount>) {
  await wrapper.trigger('click');
  await flushPromises();
}

describe('OkrTitleLink', () => {
  it('默认跳目标详情页并带 id 参数', async () => {
    const { wrapper, router } = mountLink({ id: 'o1', label: '提升留存' });
    await clickAndSettle(wrapper);
    expect(router.currentRoute.value.path).toBe('/okr/objective/detail');
    expect(router.currentRoute.value.query.id).toBe('o1');
  });

  it('type=kr 时跳 KR 详情页', async () => {
    const { wrapper, router } = mountLink({ id: 'kr1', label: '新用户 7 日留存', type: 'kr' });
    await clickAndSettle(wrapper);
    expect(router.currentRoute.value.path).toBe('/okr/key-result/detail');
    expect(router.currentRoute.value.query.id).toBe('kr1');
  });

  it('渲染真实 a 标签并带 href，右键菜单才有复制链接/新标签打开', () => {
    const { wrapper } = mountLink({ id: 'o1', label: '提升留存' });
    const anchor = wrapper.find('a');
    expect(anchor.exists()).toBe(true);
    expect(anchor.attributes('href')).toBe('/okr/objective/detail?id=o1');
  });

  it('id 为空时退回纯文本，不渲染假链接', () => {
    const { wrapper } = mountLink({ id: '', label: '未知目标' });
    expect(wrapper.find('a').exists()).toBe(false);
    expect(wrapper.text()).toBe('未知目标');
  });

  it('点击空 id 的纯文本不会触发跳转', async () => {
    const { wrapper, router } = mountLink({ id: '', label: '未知目标' });
    await clickAndSettle(wrapper);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('id 含特殊字符时 href 正确编码', () => {
    const { wrapper } = mountLink({ id: 'a b&c', label: 'x' });
    expect(wrapper.find('a').attributes('href')).toContain('a%20b%26c');
  });

  it('透传 linkClass，便于页面覆盖排版', () => {
    const { wrapper } = mountLink({ id: 'o1', label: 'x', linkClass: 'my-cls' });
    expect(wrapper.find('a').classes()).toContain('my-cls');
  });
});

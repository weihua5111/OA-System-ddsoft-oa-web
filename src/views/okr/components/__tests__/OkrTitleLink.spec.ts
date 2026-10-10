/**
 * OkrTitleLink 组件测试
 *
 * 20261010-chenweihua:需求是「任何地方只要能看到 OKR 标题，都要能点进详情」，
 * 一旦漏接某处就前功尽弃，所以把「点了必须跳对页、带对参数」钉死在用例里。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';

function mountLink(props: Record<string, unknown>) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/okr/objective/detail', component: { template: '<div />' } },
      { path: '/okr/key-result/detail', component: { template: '<div />' } }
    ]
  });
  return mount(OkrTitleLink, { props, global: { plugins: [router] } });
}

/** router.push 是异步的，trigger 后必须放行微任务才能读到新路由 */
async function clickAndSettle(wrapper: ReturnType<typeof mountLink>) {
  await wrapper.trigger('click');
  await flushPromises();
}

describe('OkrTitleLink', () => {
  it('默认跳目标详情页并带 id 参数', async () => {
    const wrapper = mountLink({ id: 'o1', label: '提升留存' });
    await clickAndSettle(wrapper);
    expect(wrapper.vm.$route.path).toBe('/okr/objective/detail');
    expect(wrapper.vm.$route.query.id).toBe('o1');
  });

  it('type=kr 时跳 KR 详情页', async () => {
    const wrapper = mountLink({ id: 'kr1', label: '新用户 7 日留存', type: 'kr' });
    await clickAndSettle(wrapper);
    expect(wrapper.vm.$route.path).toBe('/okr/key-result/detail');
    expect(wrapper.vm.$route.query.id).toBe('kr1');
  });

  it('渲染真实 a 标签并带 href，右键菜单才有复制链接/新标签打开', () => {
    const wrapper = mountLink({ id: 'o1', label: '提升留存' });
    const anchor = wrapper.find('a');
    expect(anchor.exists()).toBe(true);
    expect(anchor.attributes('href')).toBe('/okr/objective/detail?id=o1');
  });

  it('id 为空时退回纯文本，不渲染假链接', () => {
    const wrapper = mountLink({ id: '', label: '未知目标' });
    expect(wrapper.find('a').exists()).toBe(false);
    expect(wrapper.text()).toBe('未知目标');
  });

  it('id 含特殊字符时 href 正确编码', () => {
    const wrapper = mountLink({ id: 'a b&c', label: 'x' });
    expect(wrapper.find('a').attributes('href')).toContain('a%20b%26c');
  });

  it('透传 linkClass，便于页面覆盖排版', () => {
    const wrapper = mountLink({ id: 'o1', label: 'x', linkClass: 'my-cls' });
    expect(wrapper.find('a').classes()).toContain('my-cls');
  });
});

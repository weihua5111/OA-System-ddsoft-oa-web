/**
 * 20261215-chenweihua
 * SearchViewer 跳转行为回归测试。
 *
 * 锁定两点：
 *   1) 没配【搜索跳转地址】时，点「搜索」/回车/点热门词都同页跳门户搜索页并把词放进 query.kw
 *      —— 门户搜索页靠 query.kw 直接出结果，跳过去不用再点一次；
 *      走 router.push 而不是 window.open，避免浏览器拦弹窗后「点了没反应」。
 *   2) 配了【搜索跳转地址】时仍按原契约开新标签（{q} 占位符 / ?q= 两种写法）。
 *   3) 门户搜索页还没进路由表（后端动态菜单未下发）时退化为整页跳转，
 *      不能被 builtin 的 not-found 通配路由吞成 404。
 *
 * 20261215 变更说明：原「输入防抖 300ms 自动搜索」已删除（跳页式搜索停顿即跳走），
 * 故同步删掉 P0-1 的防抖用例，改为断言「输入本身不触发跳转」。
 */
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
// 默认按「门户搜索页已在路由表里」返回：matched 非空且不含 not-found
const resolve = vi.fn(() => ({ href: '/portal/portal/search?kw=x', matched: [{ name: 'portal_portal_search' }] }));
vi.mock('vue-router', () => ({
  useRouter: () => ({ push, resolve })
}));

const SearchViewer = (await import('./SearchViewer.vue')).default;

/** 未配置跳转地址：走默认的门户搜索页 */
const plainConfig = { type: 'search' as const };
/** 已配置跳转地址：走自定义地址 + 新标签 */
const urlConfig = { type: 'search' as const, searchUrl: 'https://example.com/search' };

/** 门户搜索页「已在路由表里」的默认解析结果 */
const matchedResult = { href: '/portal/portal/search?kw=x', matched: [{ name: 'portal_portal_search' }] };

describe('SearchViewer 搜索跳转', () => {
  beforeEach(() => {
    push.mockClear();
    resolve.mockClear();
    // 逐条用例可临时改写 resolve，跑完要还原，否则污染后面的用例
    resolve.mockImplementation(() => matchedResult);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('点「搜索」按钮跳门户搜索页并带上关键词', async () => {
    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });

    await wrapper.find('input').setValue('考勤制度');
    await wrapper.find('.search-viewer__btn').trigger('click');

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith({ path: '/portal/portal/search', query: { kw: '考勤制度' } });
  });

  it('回车与点热门词同样跳转（显式触发才跳）', async () => {
    const wrapper = mount(SearchViewer, {
      props: { config: { ...plainConfig, recommendKeywords: ['年假'] } }
    });

    await wrapper.find('input').setValue('  ');
    await wrapper.find('input').trigger('keyup.enter');
    // 空词不跳，避免跳到搜索页弹「请输入关键词」
    expect(push).not.toHaveBeenCalled();

    await wrapper.find('.search-viewer__hot-tag').trigger('click');
    expect(push).toHaveBeenCalledWith({ path: '/portal/portal/search', query: { kw: '年假' } });
  });

  it('输入过程不自动跳转（防抖链路已删除）', async () => {
    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    await wrapper.find('input').setValue('a');
    await wrapper.find('input').setValue('ab');
    await wrapper.find('input').setValue('abc');

    expect(push).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it('配了跳转地址时按 {q} 占位符 / ?q= 拼地址并开新标签', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    const withPlaceholder = mount(SearchViewer, {
      props: { config: { ...urlConfig, searchUrl: 'https://example.com/s?q={q}' } }
    });
    await withPlaceholder.find('input').setValue('abc 中');
    await withPlaceholder.find('.search-viewer__btn').trigger('click');
    expect(open).toHaveBeenLastCalledWith('https://example.com/s?q=abc%20%E4%B8%AD', '_blank');

    const withQuery = mount(SearchViewer, { props: { config: urlConfig } });
    await withQuery.find('input').setValue('xyz');
    await withQuery.find('.search-viewer__btn').trigger('click');
    expect(open).toHaveBeenLastCalledWith('https://example.com/search?q=xyz', '_blank');

    // 自定义地址优先，不再跳门户搜索页
    expect(push).not.toHaveBeenCalled();
  });

  it('门户搜索页还没进路由表时整页跳转兜底（不被 not-found 吞掉）', async () => {
    // 本项目业务路由由后端菜单动态注册，直达预览页时这条路径可能还没装上：
    // 此时 push 只会命中 builtin 的 not-found 通配（表现是 404，用户等于白点），
    // 必须退化成整页跳转，让守卫重新走一遍把动态路由装上。
    resolve.mockImplementation(() => ({
      href: '/portal/portal/search?kw=%E8%80%83%E5%8B%A4',
      matched: [{ name: 'not-found' }]
    }));
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { assign }, writable: true });

    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });
    await wrapper.find('input').setValue('考勤');
    await wrapper.find('.search-viewer__btn').trigger('click');

    expect(push).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('/portal/portal/search?kw=%E8%80%83%E5%8B%A4');
  });
});

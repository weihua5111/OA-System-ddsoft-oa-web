/**
 * 20261215-chenweihua
 * SearchViewer 跳转行为回归测试。
 *
 * 锁定三点：
 *   1) 没配【搜索跳转地址】时，点「搜索」/回车/点热门词都<b>开新标签</b>跳门户搜索页，
 *      并把词放进 query.kw —— 门户搜索页靠 kw 直接出结果，新标签打开就已经是搜索结果，
 *      不能覆盖当前预览页（同页 push 会把编排预览顶掉）。
 *      window.open 必须只传 target（不传 'noopener' 特性参数，否则被当弹窗拦掉＝点了没反应），
 *      且要切断 opener。
 *   2) 新标签被环境拦掉（open 返回 null）时什么都不做——绝不回退同页跳转，否则又把预览顶掉。
 *   3) 配了【搜索跳转地址】时仍按原契约开新标签（{q} 占位符 / ?q= 两种写法）。
 *
 * 20261215 变更说明：原「输入防抖 300ms 自动搜索」已删除（跳页式搜索停顿即跳走），
 * 故同步删掉 P0-1 的防抖用例，改为断言「输入本身不触发跳转」。
 */
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** 组件按 path 解析地址后直接开新标签，不再用 push（同页跳会把预览页顶掉） */
const resolve = vi.fn((loc: any) => ({
  href: `${loc.path}?kw=${encodeURIComponent(loc.query?.kw ?? '')}`
}));
vi.mock('vue-router', () => ({
  useRouter: () => ({ resolve })
}));

const SearchViewer = (await import('./SearchViewer.vue')).default;

/** 未配置跳转地址：走默认的门户搜索页 */
const plainConfig = { type: 'search' as const };
/** 已配置跳转地址：走自定义地址 + 新标签 */
const urlConfig = { type: 'search' as const, searchUrl: 'https://example.com/search' };

/** 让 window.location 可替换（jsdom 的 location 不可直接赋值），跑完还原 */
const nativeLocation = window.location;
function stubLocation(assign: ReturnType<typeof vi.fn>) {
  Object.defineProperty(window, 'location', { value: { assign }, writable: true });
}

describe('SearchViewer 搜索跳转', () => {
  let open: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resolve.mockClear();
    // 默认新标签开成功（返回一个假 window 对象，便于断言 opener 是否被切断）
    open = vi.spyOn(window, 'open').mockReturnValue({ opener: {} } as unknown as Window);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', { value: nativeLocation, writable: true });
  });

  it('点「搜索」按钮开新标签跳门户搜索页并带上关键词', async () => {
    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });

    await wrapper.find('input').setValue('考勤制度');
    await wrapper.find('.search-viewer__btn').trigger('click');

    expect(open).toHaveBeenCalledTimes(1);
    // 第二个参数只有 _blank：带窗口特性参数会被判定成弹窗，拦截后静默返回 null＝点了没反应
    expect(open).toHaveBeenCalledWith('/portal/portal/search?kw=%E8%80%83%E5%8B%A4%E5%88%B6%E5%BA%A6', '_blank');
    // 新标签开成功后不能再动当前页
    expect(window.location.href).not.toContain('portal/portal/search');
    // 按 path 解析，不按 name（name 未注册会让 router.resolve 抛错，函数直接中断）
    expect(resolve.mock.calls[0][0]).toEqual({
      path: '/portal/portal/search',
      query: { kw: '考勤制度' }
    });
  });

  it('开新标签成功后切断 opener，等价 noopener', async () => {
    const popup: { opener: unknown } = { opener: {} };
    open.mockReturnValue(popup as unknown as Window);

    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });
    await wrapper.find('input').setValue('年假');
    await wrapper.find('.search-viewer__btn').trigger('click');

    expect(popup.opener).toBeNull();
  });

  it('新标签被拦（open 返回 null）时不动当前页（绝不回退同页跳转）', async () => {
    const assign = vi.fn();
    stubLocation(assign);
    open.mockReturnValue(null);

    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });
    await wrapper.find('input').setValue('考勤');
    await wrapper.find('.search-viewer__btn').trigger('click');

    expect(open).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it('回车与点热门词同样跳转（显式触发才跳）', async () => {
    const wrapper = mount(SearchViewer, {
      props: { config: { ...plainConfig, recommendKeywords: ['年假'] } }
    });

    await wrapper.find('input').setValue('  ');
    await wrapper.find('input').trigger('keyup.enter');
    // 空词不跳，避免开一个「请输入关键词」的空标签
    expect(open).not.toHaveBeenCalled();

    await wrapper.find('.search-viewer__hot-tag').trigger('click');
    expect(open).toHaveBeenCalledWith('/portal/portal/search?kw=%E5%B9%B4%E5%81%87', '_blank');
  });

  it('输入过程不自动跳转（防抖链路已删除）', async () => {
    const assign = vi.fn();
    stubLocation(assign);
    const wrapper = mount(SearchViewer, { props: { config: plainConfig } });

    await wrapper.find('input').setValue('a');
    await wrapper.find('input').setValue('ab');
    await wrapper.find('input').setValue('abc');

    expect(open).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('配了跳转地址时按 {q} 占位符 / ?q= 拼地址并开新标签', async () => {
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

    // 自定义地址优先，不再解析门户搜索页
    expect(resolve).not.toHaveBeenCalled();
  });
});

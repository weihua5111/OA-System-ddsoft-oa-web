/**
 * InfoNoticeBar 铃铛入口行为测试
 *
 * 钉住五条与「界面数据必须等于配置口径」直接相关的约束：
 * 1) 公告标题原样渲染，后端没给标题时不许补「系统消息」这类占位词；
 * 2) 未读公告标记成功后要 emit('read')，让父组件的徽标数减一，否则红点停在旧值；
 * 3) 公告管理入口只对管理员出现（后端同样按管理员口径拦截）；
 * 4) 站外来源必须过协议白名单，javascript: 这类配置不能交给浏览器；
 * 5) 失败有两条通道都要拦住：本仓 createFlatRequest 对业务失败（HTTP 200、code 非成功）是
 *    re-throw，对传输失败（断网/超时）才返回 { data: null, error }。只认一条的话，
 *    「后端答复了但答复是失败」会变成未处理的 rejection，界面上看起来像成功。
 */
import { h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { noticesMock, readMock, hasRoleMock, pushMock, messageMock } = vi.hoisted(() => ({
  noticesMock: vi.fn(),
  readMock: vi.fn(),
  hasRoleMock: vi.fn(() => true),
  pushMock: vi.fn(),
  messageMock: { error: vi.fn(), warning: vi.fn() }
}));

vi.mock('@/service/api/info/interaction', () => ({
  fetchInfoMyNotices: noticesMock,
  saveInfoNoticeRead: readMock
}));

vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({ hasRole: hasRoleMock })
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}));

/**
 * 本组件的 naive 组件来自 unplugin-vue-components 自动导入，编译产物里是 resolveComponent('NButton')，
 * 因此 vi.mock('naive-ui') 拦不到，只能按名字注册到 mount 的 global.components。
 */
const naiveStubs = {
  NBadge: {
    name: 'NBadge',
    props: ['value', 'max', 'show'],
    setup:
      (props: { value?: number; show?: boolean }, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
      () =>
        h('div', { class: 'stub-badge' }, [
          props.show ? h('i', { class: 'badge-dot' }, String(props.value)) : null,
          slots.default?.()
        ])
  },
  NButton: {
    name: 'NButton',
    props: ['quaternary', 'circle', 'size', 'type'],
    setup:
      (
        _props: unknown,
        { slots, attrs }: { slots: Record<string, (() => unknown) | undefined>; attrs: Record<string, unknown> }
      ) =>
      () =>
        h('button', attrs, slots.icon ? [slots.icon(), slots.default?.()] : slots.default?.())
  },
  NDrawer: {
    name: 'NDrawer',
    props: ['show', 'width', 'placement'],
    emits: ['update:show'],
    setup:
      (props: { show?: boolean }, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
      () =>
        props.show ? h('div', { class: 'stub-drawer' }, slots.default?.()) : null
  },
  NDrawerContent: {
    name: 'NDrawerContent',
    props: ['title'],
    setup:
      (props: { title?: string }, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
      () =>
        h('div', { class: 'stub-drawer-content' }, [
          h('div', { class: 'drawer-title' }, props.title ?? ''),
          slots.default?.()
        ])
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    setup:
      (_props: unknown, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
      () =>
        h('div', { class: 'stub-spin' }, slots.default?.())
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    setup: (props: { description?: string }) => () => h('div', { class: 'stub-empty' }, props.description ?? '')
  }
};

interface NoticeItem {
  id: string;
  title: string;
  content: string;
  url?: string;
  isRead: string;
  createTime: string;
}

function makeNotices(): NoticeItem[] {
  return [
    { id: '1', title: '全员公告A', content: '内容A', isRead: '0', createTime: '2026-11-06 10:00:00' },
    {
      id: '2',
      title: '',
      content: '无标题消息',
      url: '/info/detail/2',
      isRead: '0',
      createTime: '2026-11-06 11:00:00'
    },
    { id: '3', title: '已读公告', content: '内容C', isRead: '1', createTime: '2026-11-06 12:00:00' }
  ];
}

/**
 * 业务失败（HTTP 200 但 code 非成功）在本仓封装里是 re-throw 一个 code=BACKEND_ERROR 的 AxiosError，
 * 替身要照这个形状造，否则测的就只是传输失败那一条通道。
 */
function backendError(msg: string) {
  return Object.assign(new Error('the backend request error'), {
    code: 'BACKEND_ERROR',
    response: { data: { code: 500, msg } }
  });
}

async function mountBar(unread = 2, list = makeNotices()) {
  noticesMock.mockResolvedValue({ data: list });
  const { default: InfoNoticeBar } = await import('@/components/Info/InfoNoticeBar.vue');
  const wrapper = mount(InfoNoticeBar, {
    props: { unread },
    global: { components: naiveStubs, mocks: { $t: (key: string) => key } }
  });
  return wrapper;
}

/** 点开铃铛（抽屉只在 show 时渲染内容） */
async function openDrawer(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('button').trigger('click');
  await Promise.resolve();
  await nextTick();
}

beforeEach(() => {
  vi.clearAllMocks();
  hasRoleMock.mockReturnValue(true);
  readMock.mockResolvedValue({ error: null });
  vi.stubGlobal('$message', messageMock);
});

describe('InfoNoticeBar', () => {
  it('未读数以字符串下发时徽标仍显示', async () => {
    const wrapper = await mountBar(Number('7'));
    expect(wrapper.find('.stub-badge').text()).toBe('7');
  });

  it('未读数为 0 时不渲染徽标', async () => {
    const wrapper = await mountBar(0);
    expect(wrapper.find('.badge-dot').exists()).toBe(false);
  });

  it('点铃铛才拉取公告列表', async () => {
    const wrapper = await mountBar();
    expect(noticesMock).not.toHaveBeenCalled();
    await openDrawer(wrapper);
    expect(noticesMock).toHaveBeenCalledTimes(1);
  });

  it('标题为空时保持为空，不补占位词', async () => {
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    const titles = wrapper.findAll('.notice-title').map(t => t.text());
    expect(titles).toEqual(['全员公告A', '', '已读公告']);
    expect(wrapper.text()).not.toContain('系统消息');
  });

  it('未读公告点击后标记已读并通知父组件减一', async () => {
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    await wrapper.findAll('.notice-item')[0].trigger('click');
    await Promise.resolve();
    await nextTick();
    expect(readMock).toHaveBeenCalledWith('1');
    expect(wrapper.emitted('read')).toHaveLength(1);
  });

  it('已读公告再点不重复请求，也不重复递减', async () => {
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    await wrapper.findAll('.notice-item')[2].trigger('click');
    await Promise.resolve();
    await nextTick();
    expect(readMock).not.toHaveBeenCalled();
    expect(wrapper.emitted('read')).toBeUndefined();
  });

  it('跳转类公告标记已读后跳到来源并收起抽屉', async () => {
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    await wrapper.findAll('.notice-item')[1].trigger('click');
    await Promise.resolve();
    await nextTick();
    expect(readMock).toHaveBeenCalledWith('2');
    expect(pushMock).toHaveBeenCalledWith('/info/detail/2');
    expect(wrapper.find('.stub-drawer').exists()).toBe(false);
  });

  it('标记已读传输失败时不发 read 事件，避免徽标虚减', async () => {
    // 传输失败（断网/超时）的契约是「返回值里的 error」
    readMock.mockResolvedValue({ error: new Error('Network Error') });
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await wrapper.findAll('.notice-item')[0].trigger('click');
    await Promise.resolve();
    await nextTick();
    expect(wrapper.emitted('read')).toBeUndefined();
    spy.mockRestore();
  });

  it('标记已读业务失败（封装抛异常）时同样不发 read 事件', async () => {
    // 业务失败（HTTP 200、code 非成功）在本仓是 re-throw，漏掉这一条就是未处理的 rejection
    readMock.mockRejectedValue(backendError('仅管理员可操作'));
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await wrapper.findAll('.notice-item')[0].trigger('click');
    await Promise.resolve();
    await nextTick();
    expect(spy).toHaveBeenCalledWith('公告已读失败', expect.any(Error));
    expect(wrapper.emitted('read')).toBeUndefined();
    spy.mockRestore();
  });

  it('列表传输失败时不覆盖已有列表，并留下排障痕迹', async () => {
    const wrapper = await mountBar();
    noticesMock.mockResolvedValueOnce({ data: null, error: new Error('Network Error') });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await openDrawer(wrapper);
    expect(spy).toHaveBeenCalledWith('公告加载失败', expect.any(Error));
    expect(wrapper.find('.stub-empty').text()).toBe('暂无公告');
    spy.mockRestore();
  });

  it('列表业务失败（封装抛异常）时不画成加载成功的空态', async () => {
    const wrapper = await mountBar();
    noticesMock.mockRejectedValueOnce(backendError('公告服务繁忙'));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // 不需要显式断言「没抛出来」：漏掉这一条通道会留下 unhandled rejection，整个文件直接红
    await openDrawer(wrapper);
    expect(spy).toHaveBeenCalledWith('公告加载失败', expect.any(Error));
    expect(wrapper.find('.stub-empty').text()).toBe('暂无公告');
    spy.mockRestore();
  });

  it('站外来源过协议白名单：javascript: 配置不跳转并给出提示', async () => {
    const wrapper = await mountBar(2, [
      {
        id: '9',
        title: '外链公告',
        content: 'C',
        // eslint-disable-next-line no-script-url -- 这条用例就是要钉住这类配置被白名单拦下
        url: 'javascript:window.xssFlag = 1',
        isRead: '1',
        createTime: ''
      }
    ]);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    await openDrawer(wrapper);
    await wrapper.findAll('.notice-item')[0].trigger('click');
    await nextTick();
    expect(openSpy).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
    expect(messageMock.warning).toHaveBeenCalledWith('公告来源地址不合法');
    expect((globalThis as Record<string, unknown>).xssFlag).toBeUndefined();
    openSpy.mockRestore();
  });

  it('公告管理入口只对管理员出现，点击后跳管理页', async () => {
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    const manageBtn = wrapper.findAll('button').find(b => b.text() === '公告管理');
    expect(manageBtn).toBeDefined();
    await manageBtn!.trigger('click');
    expect(pushMock).toHaveBeenCalledWith('/info/system/notice');
    expect(wrapper.find('.stub-drawer').exists()).toBe(false);
  });

  it('非管理员看不到公告管理入口', async () => {
    hasRoleMock.mockReturnValue(false);
    const wrapper = await mountBar();
    await openDrawer(wrapper);
    expect(wrapper.text()).not.toContain('公告管理');
  });
});

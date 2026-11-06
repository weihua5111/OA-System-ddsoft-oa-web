/**
 * IM 浏览器侧提醒单元测试（任务书 T5）
 *
 * 三条口径互不越界，用例照着「会不会互相踩」来写：
 *   1. 免打扰只压掉「打扰」（系统通知 + 提示音），不影响未读徽标；
 *   2. 页面可见时不发系统通知 —— 那时应用内弹窗已经在提醒，再来一条就是重复打扰；
 *   3. 权限只在「首次收到消息」时申请一次，被拒绝之后不再骚扰；
 *   4. 标题前缀由 store.totalUnread 单一驱动，且路由改标题后要能补回来、不叠加。
 */
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BADGE_MAX_DISPLAY,
  badgeLabelOf,
  baseTitleOf,
  buildTitle,
  isNotificationGranted,
  notifyIncomingMessage,
  resetImBrowserNotificationForTest,
  startImUnreadBadge,
  stopImUnreadBadge
} from '@/views/_business/im/im/utils/im-browser-notification';
import { openImChatPage } from '@/views/_business/im/im/utils/im-open-chat';

/** 徽标要跟的是 store，这里给一个可写的响应式替身 */
const holder = vi.hoisted(() => ({ store: { totalUnread: 0 } as Record<string, number> }));

vi.mock('@/store/modules/systemDesign', async () => {
  const { reactive } = await import('vue');
  holder.store = reactive({ totalUnread: 0 });
  return { useSystemDesignStore: () => holder.store };
});

vi.mock('@/views/_business/im/im/utils/im-open-chat', () => ({
  openImChatPage: vi.fn()
}));

const BASE_TITLE = '协同办公';

class FakeNotification {
  static permission = 'default';

  static requestPermission = vi.fn(() => Promise.resolve('granted'));

  static instances: FakeNotification[] = [];

  /** 置为 true 时模拟非安全上下文：`new Notification()` 直接抛 */
  static throwOnConstruct = false;

  body: string;

  onclick: (() => void) | null = null;

  tag: string;

  title: string;

  closed = false;

  constructor(title: string, options: { body?: string; tag?: string } = {}) {
    if (FakeNotification.throwOnConstruct) throw new Error('Illegal constructor');
    this.title = title;
    this.body = options.body ?? '';
    this.tag = options.tag ?? '';
    FakeNotification.instances.push(this);
  }

  close() {
    this.closed = true;
  }
}

function optionsOf(overrides: Record<string, unknown> = {}) {
  return {
    sessionId: 's1',
    chatType: 'friend',
    fromName: '张三',
    preview: '明天上午过一遍方案',
    muted: false,
    ...overrides
  } as Parameters<typeof notifyIncomingMessage>[0];
}

async function flushMutations() {
  await new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

describe('im-browser-notification', () => {
  let hidden = true;

  beforeEach(() => {
    hidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    vi.stubGlobal('Notification', FakeNotification);
    FakeNotification.permission = 'default';
    FakeNotification.requestPermission = vi.fn(() => Promise.resolve('granted'));
    FakeNotification.instances = [];
    FakeNotification.throwOnConstruct = false;
    resetImBrowserNotificationForTest();
    document.title = BASE_TITLE;
  });

  afterEach(() => {
    resetImBrowserNotificationForTest();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'hidden');
  });

  describe('标题与角标文案', () => {
    it('未读为 0 / 负数不加前缀', () => {
      expect(badgeLabelOf(0)).toBe('');
      expect(badgeLabelOf(-3)).toBe('');
      expect(buildTitle(BASE_TITLE, 0)).toBe(BASE_TITLE);
    });

    it(`超过 ${BADGE_MAX_DISPLAY} 显示 99+`, () => {
      expect(badgeLabelOf(1)).toBe('1');
      expect(badgeLabelOf(BADGE_MAX_DISPLAY)).toBe('99');
      expect(badgeLabelOf(BADGE_MAX_DISPLAY + 1)).toBe('99+');
      expect(buildTitle(BASE_TITLE, 200)).toBe('(99+) 协同办公');
    });

    it('反推基础标题时把自己的前缀剥掉，含 99+ 形态', () => {
      expect(baseTitleOf('(5) 协同办公')).toBe(BASE_TITLE);
      expect(baseTitleOf('(99+) 协同办公')).toBe(BASE_TITLE);
      expect(baseTitleOf('协同办公')).toBe(BASE_TITLE);
      expect(baseTitleOf('')).toBe('');
    });
  });

  describe('系统通知的触发条件', () => {
    it('免打扰会话：不申请权限也不发通知', () => {
      FakeNotification.permission = 'granted';
      notifyIncomingMessage(optionsOf({ muted: true }));
      expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
      expect(FakeNotification.instances).toHaveLength(0);
    });

    it('页面可见时不发系统通知（应用内弹窗已经提醒过）', () => {
      hidden = false;
      FakeNotification.permission = 'granted';
      notifyIncomingMessage(optionsOf());
      expect(FakeNotification.instances).toHaveLength(0);
    });

    it('权限被拒绝：不发通知，也不再申请', () => {
      FakeNotification.permission = 'denied';
      notifyIncomingMessage(optionsOf());
      expect(FakeNotification.instances).toHaveLength(0);
      expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
      expect(isNotificationGranted()).toBe(false);
    });

    it('页面不可见 + 已授权：发一条按会话聚合的通知', () => {
      FakeNotification.permission = 'granted';
      notifyIncomingMessage(optionsOf());
      expect(FakeNotification.instances).toHaveLength(1);
      const [instance] = FakeNotification.instances;
      expect(instance.title).toBe('张三');
      expect(instance.body).toBe('明天上午过一遍方案');
      expect(instance.tag).toBe('im-s1');
    });

    it('@我 的消息在正文上标出来，其余口径不变', () => {
      FakeNotification.permission = 'granted';
      notifyIncomingMessage(optionsOf({ mention: true }));
      expect(FakeNotification.instances[0].body).toBe('[有人@我] 明天上午过一遍方案');
    });

    it('缺发送人与正文时用兜底文案，不出现空气泡', () => {
      FakeNotification.permission = 'granted';
      notifyIncomingMessage(optionsOf({ fromName: '', preview: '' }));
      expect(FakeNotification.instances[0].title).toBe('新消息');
      expect(FakeNotification.instances[0].body).toBe('[新消息]');
    });

    it('权限处于 default 时只在首次收到消息申请一次', () => {
      notifyIncomingMessage(optionsOf());
      notifyIncomingMessage(optionsOf({ sessionId: 's2' }));
      expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);
      expect(FakeNotification.instances).toHaveLength(0);
    });

    it('requestPermission 走老式回调签名（返回 undefined）也不能抛', () => {
      FakeNotification.requestPermission = vi.fn(() => undefined);
      expect(() => notifyIncomingMessage(optionsOf())).not.toThrow();
      expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);
    });

    it('构造 Notification 抛错（非安全上下文）时只静默降级', () => {
      FakeNotification.permission = 'granted';
      FakeNotification.throwOnConstruct = true;
      expect(() => notifyIncomingMessage(optionsOf())).not.toThrow();
      expect(FakeNotification.instances).toHaveLength(0);
    });

    it('点击通知：聚焦窗口并进入对应会话', () => {
      FakeNotification.permission = 'granted';
      // jsdom 没实现 focus，会往 stderr 打「Not implemented」盖住真实失败信息
      const focus = vi.spyOn(window, 'focus').mockImplementation(() => {});
      notifyIncomingMessage(optionsOf({ chatType: 'group', sessionId: 'g9' }));
      const [instance] = FakeNotification.instances;
      instance.onclick?.();
      expect(focus).toHaveBeenCalled();
      expect(openImChatPage).toHaveBeenCalledWith('g9', 'group');
      expect(instance.closed).toBe(true);
    });
  });

  describe('未读徽标跟随 store.totalUnread', () => {
    it('启动即显示当前未读，数字变化只替换不叠加', async () => {
      holder.store.totalUnread = 3;
      startImUnreadBadge();
      await nextTick();
      expect(document.title).toBe('(3) 协同办公');
      holder.store.totalUnread = 7;
      await nextTick();
      expect(document.title).toBe('(7) 协同办公');
      holder.store.totalUnread = 0;
      await nextTick();
      expect(document.title).toBe(BASE_TITLE);
    });

    it('路由把标题改回基础标题后，前缀会被补回来', async () => {
      holder.store.totalUnread = 4;
      startImUnreadBadge();
      await nextTick();
      document.title = '个人中心';
      await flushMutations();
      expect(document.title).toBe('(4) 个人中心');
      // 我们自己补前缀也算一次 title 变更；若不去重就会 改→回调→改 死循环（用例会卡在超时）
      await flushMutations();
      await flushMutations();
      expect(document.title).toBe('(4) 个人中心');
    });

    it('免打扰不影响徽标：通知被压掉，未读照常显示', async () => {
      FakeNotification.permission = 'granted';
      holder.store.totalUnread = 2;
      startImUnreadBadge();
      await nextTick();
      notifyIncomingMessage(optionsOf({ muted: true }));
      expect(FakeNotification.instances).toHaveLength(0);
      expect(document.title).toBe('(2) 协同办公');
    });

    it('重复启动只挂一个监听，停止后不再改标题', async () => {
      startImUnreadBadge();
      startImUnreadBadge();
      holder.store.totalUnread = 6;
      await nextTick();
      expect(document.title).toBe('(6) 协同办公');

      stopImUnreadBadge();
      expect(document.title).toBe(BASE_TITLE);
      holder.store.totalUnread = 9;
      await nextTick();
      expect(document.title).toBe(BASE_TITLE);
    });
  });
});

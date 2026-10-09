/**
 * 门户运行时 store 单测。
 *
 * 覆盖三条最容易出错的链路：
 *   1. text() 四级兜底链（门户配置 → 形态默认档 → 通用档 → 原样返回 key）；
 *   2. statusColor() 状态色兜底（配置 → 内置色表 → 中性灰）；
 *   3. applyPortalTheme() 把品牌配置落到 DOM（CSS 变量 / 字体 / 暗色 / favicon）。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePortalStore } from '@/store/modules/reservation';
import { COMMON_COPY, PORTAL_DEFAULT_COPY, STATUS_FALLBACK_COLOR } from '@/store/modules/reservation/portal-copy';

const fetchPortalConfig = vi.fn();
vi.mock('@/service/api/reservation', () => ({
  fetchPortalConfig: (...args: unknown[]) => fetchPortalConfig(...args)
}));

type PortalConfig = Api.Reservation.PortalConfig;

/** 造一份最小可用的门户配置，按需覆盖字段 */
function makeConfig(patch: Partial<PortalConfig> = {}): PortalConfig {
  return {
    portalKey: 'booking',
    bizForm: 'booking',
    siteName: '某某预约中心',
    brandColor: '#FF7A00',
    accentColor: '#0EA5E9',
    colorTokens: {},
    themeMode: 'follow',
    radiusStyle: 'flat',
    density: 'loose',
    bannerUrls: [],
    quickEntries: [],
    layoutBlocks: [],
    navLabels: {},
    actionLabels: {},
    statusLabels: {},
    ...patch
  } as PortalConfig;
}

describe('store/modules/reservation/portal', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchPortalConfig.mockReset();
    document.documentElement.removeAttribute('style');
    document.documentElement.classList.remove('dark');
    document.body.removeAttribute('style');
    document.head.innerHTML = '';
  });

  describe('初始状态', () => {
    it('未加载时 bizForm 兜底为 booking、siteName 取 booking 兜底名、loaded=false', () => {
      const store = usePortalStore();
      expect(store.config).toBeNull();
      expect(store.bizForm).toBe('booking');
      expect(store.siteName).toBe('预约中心');
      expect(store.loaded).toBe(false);
    });
  });

  describe('loadPortalConfig', () => {
    it('拿到数据时写入 config，并把 loaded 置为 true', async () => {
      fetchPortalConfig.mockResolvedValue({ data: makeConfig({ bizForm: 'repair' }) });
      const store = usePortalStore();

      await store.loadPortalConfig('repair');

      expect(fetchPortalConfig).toHaveBeenCalledWith('repair');
      expect(store.config?.bizForm).toBe('repair');
      expect(store.bizForm).toBe('repair');
      expect(store.loaded).toBe(true);
    });

    it('返回 data 为 null 时不覆盖已有 config，但 loaded 仍置 true（避免页面永远转圈）', async () => {
      fetchPortalConfig.mockResolvedValue({ data: null });
      const store = usePortalStore();

      await store.loadPortalConfig('booking');

      expect(store.config).toBeNull();
      expect(store.loaded).toBe(true);
    });
  });

  describe('siteName', () => {
    it('有配置时用配置的 siteName', () => {
      const store = usePortalStore();
      store.config = makeConfig({ siteName: '企业服务大厅' });
      expect(store.siteName).toBe('企业服务大厅');
    });

    it('配置 siteName 为空串时回落到形态兜底名', () => {
      const store = usePortalStore();
      store.config = makeConfig({ siteName: '', bizForm: 'onsite' });
      expect(store.siteName).toBe('上门服务');
    });

    it('形态兜底表未覆盖的 bizForm 回落到最终兜底「预约服务」', () => {
      const store = usePortalStore();
      // 运行时脏数据（后端新增形态但前端未同步兜底表）不能让站点名变成 undefined
      store.config = makeConfig({ siteName: '', bizForm: 'unknown' as Api.Reservation.BizForm });
      expect(store.siteName).toBe('预约服务');
    });
  });

  describe('text() 四级兜底链', () => {
    it('第一级：门户配置的 navLabels 命中即返回', () => {
      const store = usePortalStore();
      store.config = makeConfig({ navLabels: { home: '门户首页' } });
      expect(store.text('nav', 'home')).toBe('门户首页');
    });

    it('第一级：门户配置的 actionLabels 命中即返回', () => {
      const store = usePortalStore();
      store.config = makeConfig({ actionLabels: { submit: '门户提交' } });
      expect(store.text('action', 'submit')).toBe('门户提交');
    });

    it('第一级：status 走 statusLabels[key].label（结构是 {label,color}）', () => {
      const store = usePortalStore();
      store.config = makeConfig({ statusLabels: { submitted: { label: '门户待受理', color: '#123456' } } });
      expect(store.text('status', 'submitted')).toBe('门户待受理');
    });

    it('配置里给了空串视为未配置，继续向下兜底', () => {
      const store = usePortalStore();
      store.config = makeConfig({ navLabels: { home: '' }, statusLabels: { submitted: { label: '', color: '#123' } } });
      expect(store.text('nav', 'home')).toBe('首页');
      expect(store.text('status', 'submitted')).toBe('待受理');
    });

    it('配置里给了非字符串（脏数据）也继续向下兜底', () => {
      const store = usePortalStore();
      store.config = makeConfig({ navLabels: { home: 123 as unknown as string } });
      expect(store.text('nav', 'home')).toBe('首页');
    });

    it('第二级：配置未命中时取形态默认档（signup 的 submit 是「提交报名」）', () => {
      const store = usePortalStore();
      store.config = makeConfig({ bizForm: 'signup' });
      expect(store.text('action', 'submit')).toBe('提交报名');
      expect(store.text('status', 'confirmed')).toBe('报名成功');
    });

    it('第三级：形态默认档缺键时取通用档（save 只在 COMMON_COPY.action 里）', () => {
      const store = usePortalStore();
      expect(PORTAL_DEFAULT_COPY.booking.action.save).toBeUndefined();
      expect(COMMON_COPY.action.save).toBe('保存');
      expect(store.text('action', 'save')).toBe('保存');
    });

    it('第四级：三级都没有时原样返回 key（最后防线，绝不返回 undefined）', () => {
      const store = usePortalStore();
      expect(store.text('action', '__no_such_key__')).toBe('__no_such_key__');
      expect(store.text('nav', '__no_such_key__')).toBe('__no_such_key__');
    });

    it('未加载配置时也能取到形态默认档文案（页面不会出现 undefined）', () => {
      const store = usePortalStore();
      expect(store.text('nav', 'home')).toBe('首页');
      expect(store.text('status', 'draft')).toBe('草稿');
    });
  });

  describe('statusColor()', () => {
    it('第一级：门户配置给了颜色就用配置的', () => {
      const store = usePortalStore();
      store.config = makeConfig({ statusLabels: { rejected: { label: '已驳回', color: '#FF0000' } } });
      expect(store.statusColor('rejected')).toBe('#FF0000');
    });

    it('第二级：配置缺色时回落到内置色表（与 §10.3 设计语言一致）', () => {
      const store = usePortalStore();
      // 未加载门户配置是常态（后台页/免登页），此时不能所有状态都渲染成同一个灰
      expect(store.statusColor('rejected')).toBe(STATUS_FALLBACK_COLOR.rejected);
      expect(store.statusColor('completed')).toBe(STATUS_FALLBACK_COLOR.completed);
      expect(store.statusColor('submitted')).toBe(STATUS_FALLBACK_COLOR.submitted);
    });

    it('第三级：内置色表也没有的未知状态回落中性灰', () => {
      const store = usePortalStore();
      expect(store.statusColor('__unknown_status__')).toBe('#94A3B8');
    });
  });

  describe('applyPortalTheme()', () => {
    it('无配置时直接返回，不写任何 DOM', () => {
      const store = usePortalStore();
      store.applyPortalTheme();
      expect(document.documentElement.getAttribute('style') ?? '').not.toContain('--rsv-primary');
    });

    it('写入门户主色/强调色/文字/边框 CSS 变量', () => {
      const store = usePortalStore();
      store.config = makeConfig({
        colorTokens: { primary: '#111111', accent: '#222222', text: '#333333', border: '#444444' }
      });
      store.applyPortalTheme();
      const style = document.documentElement.style;
      expect(style.getPropertyValue('--rsv-primary')).toBe('#111111');
      expect(style.getPropertyValue('--rsv-accent')).toBe('#222222');
      expect(style.getPropertyValue('--rsv-text')).toBe('#333333');
      expect(style.getPropertyValue('--rsv-border')).toBe('#444444');
    });

    it('colorTokens 缺键时用别名容错（brandColor/accentColor/textColor/borderColor/sideBg）', () => {
      const store = usePortalStore();
      store.config = makeConfig({
        brandColor: '#AA0000',
        accentColor: '#00AA00',
        colorTokens: { sideBg: '#FAFAFA', textColor: '#111111', borderColor: '#E1E1E1' }
      });
      store.applyPortalTheme();
      const style = document.documentElement.style;
      expect(style.getPropertyValue('--rsv-primary')).toBe('#AA0000');
      expect(style.getPropertyValue('--rsv-accent')).toBe('#00AA00');
      expect(style.getPropertyValue('--rsv-sidebar-bg')).toBe('#FAFAFA');
      expect(style.getPropertyValue('--rsv-text')).toBe('#111111');
      expect(style.getPropertyValue('--rsv-border')).toBe('#E1E1E1');
    });

    it('文字/边框完全缺失时用内置中性值兜底，未提供的色不写入', () => {
      const store = usePortalStore();
      store.config = makeConfig({ colorTokens: { primary: '#123456' }, accentColor: '' });
      store.applyPortalTheme();
      const style = document.documentElement.style;
      expect(style.getPropertyValue('--rsv-text')).toBe('#0F172A');
      expect(style.getPropertyValue('--rsv-border')).toBe('#E8ECF2');
      // 未给 accent/sidebarBg 时不应写入该变量（保持系统主题）
      expect(style.getPropertyValue('--rsv-accent')).toBe('');
      expect(style.getPropertyValue('--rsv-sidebar-bg')).toBe('');
    });

    it('colorTokens 整体缺失时按空对象处理，不抛异常', () => {
      const store = usePortalStore();
      const cfg = makeConfig({ brandColor: '#FF7A00', accentColor: '#0EA5E9' });
      delete (cfg as { colorTokens?: unknown }).colorTokens;
      store.config = cfg;

      expect(() => store.applyPortalTheme()).not.toThrow();
      // colorTokens 缺失时主色回落到顶层 brandColor / accentColor
      expect(document.documentElement.style.getPropertyValue('--rsv-primary')).toBe('#FF7A00');
      expect(document.documentElement.style.getPropertyValue('--rsv-accent')).toBe('#0EA5E9');
    });

    it('圆角与行高只认两档：rounded→8px、compact→36px', () => {
      const store = usePortalStore();
      store.config = makeConfig({ radiusStyle: 'rounded', density: 'compact' });
      store.applyPortalTheme();
      expect(document.documentElement.style.getPropertyValue('--rsv-radius')).toBe('8px');
      expect(document.documentElement.style.getPropertyValue('--rsv-row-h')).toBe('36px');
    });

    it('圆角与行高：flat→4px、loose→44px', () => {
      const store = usePortalStore();
      store.config = makeConfig({ radiusStyle: 'flat', density: 'loose' });
      store.applyPortalTheme();
      expect(document.documentElement.style.getPropertyValue('--rsv-radius')).toBe('4px');
      expect(document.documentElement.style.getPropertyValue('--rsv-row-h')).toBe('44px');
    });

    it('配置了字体时写到 body', () => {
      const store = usePortalStore();
      store.config = makeConfig({ fontFamily: '"Source Han Sans", sans-serif' });
      store.applyPortalTheme();
      expect(document.body.style.fontFamily).toContain('Source Han Sans');
    });

    it('themeMode=dark 加 dark 类，light 移除，follow 不动', () => {
      const store = usePortalStore();
      store.config = makeConfig({ themeMode: 'dark' });
      store.applyPortalTheme();
      expect(document.documentElement.classList.contains('dark')).toBe(true);

      store.config = makeConfig({ themeMode: 'light' });
      store.applyPortalTheme();
      expect(document.documentElement.classList.contains('dark')).toBe(false);

      document.documentElement.classList.add('dark');
      store.config = makeConfig({ themeMode: 'follow' });
      store.applyPortalTheme();
      // follow 跟随系统，门户层不得强切
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    it('配置了 favicon 且页面已有 link[rel=icon] 时替换 href', () => {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = '/old.ico';
      document.head.appendChild(link);

      const store = usePortalStore();
      store.config = makeConfig({ faviconUrl: '/new.ico' });
      store.applyPortalTheme();

      expect(document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href).toContain('/new.ico');
    });

    it('配置了 favicon 但页面没有 link[rel=icon] 时不抛错', () => {
      const store = usePortalStore();
      store.config = makeConfig({ faviconUrl: '/new.ico' });
      expect(() => store.applyPortalTheme()).not.toThrow();
    });
  });
});

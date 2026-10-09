/**
 * 门户作用域 hook 单测。
 *
 * 背景（P4 审计 §2.3）：原实现只有 /portal/:portalKey 入口页会加载门户配置，
 * 导致 /reservation/** 全部页面 store.config 恒为 null、bizForm 恒 booking、
 * --rsv-* 变量从不写入。本文件把两条通道（路由 / 运行时）与三条短路条件钉死。
 */
import { reactive } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePortalStore } from '@/store/modules/reservation';
import { DEFAULT_PORTAL_KEY, PORTAL_KEYS, setActivePortalKey, usePortalScope } from '@/hooks/reservation/portal-scope';

/** useRoute() 的返回值由每个用例在 beforeEach 里换成新的 reactive 对象 */
const routeState = vi.hoisted(() => ({ current: null as unknown }));

vi.mock('vue-router', () => ({
  useRoute: () => routeState.current
}));

const fetchPortalConfig = vi.fn();
vi.mock('@/service/api/reservation', () => ({
  fetchPortalConfig: (...args: unknown[]) => fetchPortalConfig(...args)
}));

type PortalConfig = Api.Reservation.PortalConfig;

function makeConfig(patch: Partial<PortalConfig> = {}): PortalConfig {
  return {
    portalKey: 'booking',
    bizForm: 'booking',
    siteName: '站点',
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

function setRoute(patch: {
  path?: string;
  meta?: Record<string, unknown>;
  query?: Record<string, unknown>;
  params?: Record<string, unknown>;
}) {
  routeState.current = reactive({
    path: patch.path ?? '/reservation/book',
    meta: patch.meta ?? {},
    query: patch.query ?? {},
    params: patch.params ?? {}
  });
}

describe('hooks/reservation/portal-scope', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchPortalConfig.mockReset();
    fetchPortalConfig.mockResolvedValue({ data: makeConfig() });
    setRoute({});
    // 模块级 activePortalKey 是单例，用例间必须复位
    setActivePortalKey(DEFAULT_PORTAL_KEY);
  });

  describe('常量', () => {
    it('PORTAL_KEYS 为预置五形态，与种子 SQL 一致', () => {
      expect([...PORTAL_KEYS]).toEqual(['booking', 'signup', 'workorder', 'repair', 'onsite']);
    });

    it('DEFAULT_PORTAL_KEY 是 booking（唯一保证存在的冷启动兜底）', () => {
      expect(DEFAULT_PORTAL_KEY).toBe('booking');
    });
  });

  describe('setActivePortalKey', () => {
    it('给了新 key 就改写（并反映到 usePortalScope().portalKey）', async () => {
      setRoute({ path: '/reservation/book' });
      const { portalKey } = usePortalScope();
      setActivePortalKey('repair');
      await flushPromises();
      expect(portalKey.value).toBe('repair');
    });

    it('null / undefined / 空串一律忽略，保持原值', async () => {
      setActivePortalKey('onsite');
      setRoute({ path: '/reservation/book' });
      const { portalKey } = usePortalScope();
      setActivePortalKey(null);
      setActivePortalKey(undefined);
      setActivePortalKey('');
      await flushPromises();
      expect(portalKey.value).toBe('onsite');
    });

    it('与当前值相同时不做无谓赋值', async () => {
      setActivePortalKey('workorder');
      setRoute({ path: '/reservation/book' });
      const { portalKey } = usePortalScope();
      setActivePortalKey('workorder');
      await flushPromises();
      expect(portalKey.value).toBe('workorder');
    });
  });

  describe('inScope', () => {
    it('/reservation 与 /reservation/** 为 true，其余为 false', async () => {
      setRoute({ path: '/reservation' });
      expect(usePortalScope().inScope.value).toBe(true);

      setRoute({ path: '/reservation/admin/asset' });
      expect(usePortalScope().inScope.value).toBe(true);

      setRoute({ path: '/reservationx' });
      expect(usePortalScope().inScope.value).toBe(false);

      setRoute({ path: '/home' });
      expect(usePortalScope().inScope.value).toBe(false);
    });
  });

  describe('路由通道', () => {
    it('meta.portalKey 优先', async () => {
      setRoute({ meta: { portalKey: 'signup' }, query: { portalKey: 'repair' }, params: { portalKey: 'onsite' } });
      const { portalKey } = usePortalScope();
      await flushPromises();
      expect(portalKey.value).toBe('signup');
    });

    it('无 meta 时取 query.portalKey', async () => {
      setRoute({ query: { portalKey: 'repair' }, params: { portalKey: 'onsite' } });
      const { portalKey } = usePortalScope();
      await flushPromises();
      expect(portalKey.value).toBe('repair');
    });

    it('无 meta/query 时取 params.portalKey', async () => {
      setRoute({ params: { portalKey: 'onsite' } });
      const { portalKey } = usePortalScope();
      await flushPromises();
      expect(portalKey.value).toBe('onsite');
    });

    it('三个来源都非字符串时视为未声明，沿用上次的门户（避免品牌闪回默认）', async () => {
      setActivePortalKey('workorder');
      setRoute({ meta: { portalKey: 123 }, query: { portalKey: ['x'] }, params: { portalKey: null } });
      const { portalKey } = usePortalScope();
      await flushPromises();
      expect(portalKey.value).toBe('workorder');
    });

    it('三个来源都是空串时视为未声明', async () => {
      setActivePortalKey('onsite');
      setRoute({ meta: { portalKey: '' }, query: { portalKey: '' }, params: { portalKey: '' } });
      const { portalKey } = usePortalScope();
      await flushPromises();
      expect(portalKey.value).toBe('onsite');
    });
  });

  describe('主通道（加载配置 + 落 DOM）', () => {
    it('处于预约作用域时加载配置并应用主题', async () => {
      setRoute({ path: '/reservation/book', meta: { portalKey: 'repair' } });
      const store = usePortalStore();
      const applySpy = vi.spyOn(store, 'applyPortalTheme');

      usePortalScope();
      await flushPromises();

      expect(fetchPortalConfig).toHaveBeenCalledWith('repair');
      expect(applySpy).toHaveBeenCalled();
    });

    it('非预约作用域时不发请求（避免无谓请求）', async () => {
      setRoute({ path: '/home' });
      usePortalScope();
      await flushPromises();
      expect(fetchPortalConfig).not.toHaveBeenCalled();
    });

    it('已加载同一 portalKey 时不重复请求', async () => {
      setRoute({ path: '/reservation/book', meta: { portalKey: 'booking' } });
      const store = usePortalStore();
      store.config = makeConfig({ portalKey: 'booking' });

      usePortalScope();
      await flushPromises();

      expect(fetchPortalConfig).not.toHaveBeenCalled();
    });

    it('已加载但 portalKey 不同时仍要请求（切门户换品牌）', async () => {
      setRoute({ path: '/reservation/book', meta: { portalKey: 'repair' } });
      const store = usePortalStore();
      store.config = makeConfig({ portalKey: 'booking' });

      usePortalScope();
      await flushPromises();

      expect(fetchPortalConfig).toHaveBeenCalledWith('repair');
    });
  });

  describe('naiveThemeOverrides', () => {
    it('无配置时为 undefined（沿用系统主题，只叠加不替换）', () => {
      setRoute({ path: '/reservation/book' });
      expect(usePortalScope().naiveThemeOverrides.value).toBeUndefined();
    });

    it('配置了主色时生成 primaryColor 系覆盖', async () => {
      const store = usePortalStore();
      store.config = makeConfig({ brandColor: '#FF7A00' });
      setRoute({ path: '/reservation/book' });

      const overrides = usePortalScope().naiveThemeOverrides.value;
      expect(overrides?.common?.primaryColor).toBe('#FF7A00');
      expect(overrides?.common?.primaryColorSuppl).toBe('#FF7A00');
      expect(typeof overrides?.common?.primaryColorHover).toBe('string');
      expect(typeof overrides?.common?.primaryColorPressed).toBe('string');
    });

    it('colorTokens.primary 优先于 brandColor', () => {
      const store = usePortalStore();
      store.config = makeConfig({ brandColor: '#FF7A00', colorTokens: { primary: '#123456' } });
      setRoute({ path: '/reservation/book' });
      expect(usePortalScope().naiveThemeOverrides.value?.common?.primaryColor).toBe('#123456');
    });

    it('既无 colorTokens.primary 也无 brandColor 时返回 undefined', () => {
      const store = usePortalStore();
      store.config = makeConfig({ brandColor: '', colorTokens: {} });
      setRoute({ path: '/reservation/book' });
      expect(usePortalScope().naiveThemeOverrides.value).toBeUndefined();
    });

    it('rounded 圆角 8px、compact 控件高 34px', () => {
      const store = usePortalStore();
      store.config = makeConfig({ radiusStyle: 'rounded', density: 'compact' });
      setRoute({ path: '/reservation/book' });
      const common = usePortalScope().naiveThemeOverrides.value?.common;
      expect(common?.borderRadius).toBe('8px');
      expect(common?.heightMedium).toBe('34px');
    });

    it('flat 圆角 4px、loose 控件高 40px', () => {
      const store = usePortalStore();
      store.config = makeConfig({ radiusStyle: 'flat', density: 'loose' });
      setRoute({ path: '/reservation/book' });
      const common = usePortalScope().naiveThemeOverrides.value?.common;
      expect(common?.borderRadius).toBe('4px');
      expect(common?.heightMedium).toBe('40px');
    });
  });
});

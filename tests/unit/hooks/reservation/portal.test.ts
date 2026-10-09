/**
 * 门户配置 / 文案 hooks 单测。
 *
 * 这两个 hook 是前台页面取「配置与文案」的唯一入口，
 * 页面里禁止出现业务中文文案，一律经 usePortalText()。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePortalStore } from '@/store/modules/reservation';
import { usePortalConfig, usePortalText } from '@/hooks/reservation/portal';

const fetchPortalConfig = vi.fn();
vi.mock('@/service/api/reservation', () => ({
  fetchPortalConfig: (...args: unknown[]) => fetchPortalConfig(...args)
}));

describe('hooks/reservation/portal', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchPortalConfig.mockReset();
  });

  describe('usePortalConfig', () => {
    it('暴露 config/bizForm/siteName/loaded 四个响应式引用', () => {
      const { config, bizForm, siteName, loaded } = usePortalConfig();
      expect(config.value).toBeNull();
      expect(bizForm.value).toBe('booking');
      expect(siteName.value).toBe('预约中心');
      expect(loaded.value).toBe(false);
    });

    it('与 store 同步：store 变化后 computed 跟随', () => {
      const store = usePortalStore();
      const { bizForm, siteName } = usePortalConfig();
      store.config = {
        portalKey: 'repair',
        bizForm: 'repair',
        siteName: '报修中心',
        brandColor: '#000',
        accentColor: '#111',
        colorTokens: {},
        themeMode: 'follow',
        radiusStyle: 'flat',
        density: 'loose',
        bannerUrls: [],
        quickEntries: [],
        layoutBlocks: [],
        navLabels: {},
        actionLabels: {},
        statusLabels: {}
      };
      expect(bizForm.value).toBe('repair');
      expect(siteName.value).toBe('报修中心');
    });

    it('透传 loadPortalConfig 与 applyPortalTheme（同一函数引用）', () => {
      const store = usePortalStore();
      const { loadPortalConfig, applyPortalTheme } = usePortalConfig();
      expect(loadPortalConfig).toBe(store.loadPortalConfig);
      expect(applyPortalTheme).toBe(store.applyPortalTheme);
    });

    it('loadPortalConfig 走通到 service', async () => {
      fetchPortalConfig.mockResolvedValue({ data: null });
      const { loadPortalConfig } = usePortalConfig();
      await loadPortalConfig('signup');
      expect(fetchPortalConfig).toHaveBeenCalledWith('signup');
    });
  });

  describe('usePortalText', () => {
    it('t 等价于 store.text', () => {
      const store = usePortalStore();
      const { t } = usePortalText();
      expect(t).toBe(store.text);
      expect(t('nav', 'home')).toBe('首页');
    });

    it('tStatus 固定走 status 分组', () => {
      const store = usePortalStore();
      store.config = {
        portalKey: 'booking',
        bizForm: 'booking',
        siteName: 'x',
        brandColor: '#000',
        accentColor: '#111',
        colorTokens: {},
        themeMode: 'follow',
        radiusStyle: 'flat',
        density: 'loose',
        bannerUrls: [],
        quickEntries: [],
        layoutBlocks: [],
        navLabels: {},
        actionLabels: {},
        statusLabels: { submitted: { label: '待受理(配置)', color: '#B45309' } }
      };
      const { tStatus } = usePortalText();
      expect(tStatus('submitted')).toBe('待受理(配置)');
    });

    it('statusColor 走三级兜底（配置 → 内置色表 → 中性灰）', () => {
      const store = usePortalStore();
      const { statusColor } = usePortalText();
      expect(statusColor('rejected')).toBe('#DC2626');
      expect(statusColor('__unknown__')).toBe('#94A3B8');

      store.config = {
        portalKey: 'booking',
        bizForm: 'booking',
        siteName: 'x',
        brandColor: '#000',
        accentColor: '#111',
        colorTokens: {},
        themeMode: 'follow',
        radiusStyle: 'flat',
        density: 'loose',
        bannerUrls: [],
        quickEntries: [],
        layoutBlocks: [],
        navLabels: {},
        actionLabels: {},
        statusLabels: { rejected: { label: '已驳回', color: '#ABCDEF' } }
      };
      expect(statusColor('rejected')).toBe('#ABCDEF');
    });
  });
});

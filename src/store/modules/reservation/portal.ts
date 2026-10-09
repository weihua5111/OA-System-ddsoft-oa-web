/**
 * 20261007-chenweihua
 * 门户运行时 store：持有当前门户配置并负责把品牌配置落到 DOM（CSS 变量 / 字体 / 暗色 / favicon）。
 *
 * 依赖：@/service/api/reservation、portal-copy 兜底表
 * 被依赖：usePortalConfig / usePortalText / 门户入口页 / 全部前台页面
 * 约束：
 *   1. 换肤只改 CSS 变量，不改组件代码——所有页面样式一律引用 --rsv-* 变量。
 *   2. 配置未加载时用 booking 默认档，保证任何页面不出现 undefined 文案。
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { fetchPortalConfig } from '@/service/api/reservation';
import { COMMON_COPY, PORTAL_DEFAULT_COPY, STATUS_FALLBACK_COLOR } from './portal-copy';

/** 各形态的门户兜底站点名，配置缺失时使用 */
const SITE_NAME_FALLBACK: Record<string, string> = {
  booking: '预约中心',
  signup: '活动报名',
  workorder: '工单中心',
  repair: '报修维修',
  onsite: '上门服务'
};

export const usePortalStore = defineStore('reservation-portal', () => {
  const config = ref<Api.Reservation.PortalConfig | null>(null);
  const loaded = ref(false);

  /** 当前形态（未加载时按预约形态兜底，保证兜底文案可取） */
  const bizForm = computed<Api.Reservation.BizForm>(() => config.value?.bizForm ?? 'booking');

  async function loadPortalConfig(portalKey: string) {
    const res = await fetchPortalConfig(portalKey);
    if (res.data) {
      config.value = res.data;
    }
    loaded.value = true;
  }

  /** 把品牌配置写入 DOM：CSS 变量 + 字体 + 主题模式 + favicon。重复调用幂等。 */
  function applyPortalTheme() {
    const c = config.value;
    const root = document.documentElement;
    if (!c) return;

    // colorTokens 是自由 JSON 包：对 primary/accent/text/border 等做「别名容错」，
    // 否则种子脚本写 textColor/borderColor、前端读 text/border 会错位（D-2 审计发现的真 bug）。
    const t = (c.colorTokens ?? {}) as Record<string, string>;
    const primary = t.primary ?? t.brandColor ?? c.brandColor;
    const accent = t.accent ?? t.accentColor ?? c.accentColor;
    const sidebarBg = t.sidebarBg ?? t.sideBg;
    const textColor = t.text ?? t.textColor;
    const border = t.border ?? t.borderColor;
    const setVar = (name: string, value?: string) => {
      if (value) root.style.setProperty(name, value);
    };
    setVar('--rsv-primary', primary);
    setVar('--rsv-accent', accent);
    setVar('--rsv-sidebar-bg', sidebarBg);
    setVar('--rsv-text', textColor ?? '#0F172A');
    setVar('--rsv-border', border ?? '#E8ECF2');
    // 圆角与行密度只允许两个档位，不开放自由值，避免排版失控
    setVar('--rsv-radius', c.radiusStyle === 'rounded' ? '8px' : '4px');
    setVar('--rsv-row-h', c.density === 'compact' ? '36px' : '44px');
    if (c.fontFamily) document.body.style.fontFamily = c.fontFamily;
    // follow 模式跟随系统，不在门户层强切暗色
    if (c.themeMode === 'dark') root.classList.add('dark');
    else if (c.themeMode === 'light') root.classList.remove('dark');
    if (c.faviconUrl) {
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (link) link.href = c.faviconUrl;
    }
  }

  /**
   * 文案取值兜底链：门户配置 → bizForm 默认档 → 通用档 → 原样返回 key（最后防线）。
   * 通用档放字段标签/步骤名/空态这类与形态无关的键，避免 5 份重复。
   */
  function text(group: 'nav' | 'action' | 'status', key: string): string {
    const fromConfig = config.value?.[`${group}Labels` as 'navLabels' | 'actionLabels' | 'statusLabels']?.[key];
    if (typeof fromConfig === 'string' && fromConfig) return fromConfig;
    // statusLabels 的结构是 { label, color }，单独处理
    const statusFromConfig = group === 'status' ? config.value?.statusLabels?.[key]?.label : undefined;
    if (statusFromConfig) return statusFromConfig;
    return PORTAL_DEFAULT_COPY[bizForm.value][group][key] ?? COMMON_COPY[group][key] ?? key;
  }

  /**
   * 状态色兜底链：门户配置 → 内置色表 → 中性灰。
   *
   * 20261009-audit 修复：原实现只做了「配置 → 中性灰」两级，中间的内置色表
   * STATUS_FALLBACK_COLOR 虽然定义了却从未被引用（死代码）。而未加载门户配置
   * 是常态（后台配置页、免登页、大屏），于是所有状态标签都渲染成同一个灰，
   * 「已驳回」与「已完成」在视觉上无法区分，§10.3 的设计语义完全失效。
   */
  function statusColor(status: string): string {
    return config.value?.statusLabels?.[status]?.color ?? STATUS_FALLBACK_COLOR[status] ?? '#94A3B8';
  }

  const siteName = computed(() => config.value?.siteName || SITE_NAME_FALLBACK[bizForm.value] || '预约服务');

  return { config, loaded, bizForm, siteName, loadPortalConfig, applyPortalTheme, text, statusColor };
});

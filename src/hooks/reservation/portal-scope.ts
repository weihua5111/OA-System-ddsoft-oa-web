/**
 * 20261007-chenweihua
 * 门户作用域（/reservation/** 统一品牌入口）。
 *
 * 背景（P4 审计 §2.3）：原实现只有 /portal/:portalKey 入口页调用
 *   loadPortalConfig + applyPortalTheme，导致 /reservation/** 全部页面 store.config 恒为 null、
 *   bizForm 恒 booking、--rsv-* CSS 变量从不写入，验收判据 1「改主色后按钮全变橙」不成立。
 *
 * 方案：
 *   1. 模块级 activePortalKey（ref）为唯一真源，两条通道写入：
 *      a) 路由通道：route.meta.portalKey / query.portalKey / params.portalKey；
 *      b) 运行时通道：服务运行时配置里的 portalKey（useServiceRuntime 加载成功后回报）。
 *   2. base-layout 挂载 usePortalScope()：key 变化即 loadPortalConfig + applyPortalTheme。
 *   3. 暴露 naiveThemeOverrides，由 base-layout 包一层 abstract 的 NConfigProvider，
 *      使 NaiveUI 组件（按钮/标签/选择器等）跟随门户主色；CSS 变量侧由 applyPortalTheme 负责。
 *
 * 约束：只叠加、不替换系统主题（NConfigProvider 嵌套时 theme 缺省即继承父级，见 naive-ui 源码
 *       mergedThemeRef：theme===undefined 时 `return inheritedTheme`）；不改生成的路由文件 routes.ts。
 */
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import type { GlobalThemeOverrides } from 'naive-ui';
import { getPaletteColorByNumber } from '@sa/color';
import { usePortalStore } from '@/store/modules/reservation';

/** 预置五形态门户 key，与 db/migration/20261007_reservation_portal_seed.sql 严格一致 */
export const PORTAL_KEYS = ['booking', 'signup', 'workorder', 'repair', 'onsite'] as const;
export type PortalKey = (typeof PORTAL_KEYS)[number];

/**
 * 20261228-chenweihua：五形态门户中文名统一出口。
 * 此前顶栏（预约中心/工单中心/报修维修）与门户文案页（会议空间预约/工单处理/设施报修）
 * 各写一份且不一致，运营在两个入口看到不同叫法。
 */
export const PORTAL_LABELS: Record<string, string> = {
  booking: '会议空间预约',
  signup: '活动报名',
  workorder: '工单处理',
  repair: '设施报修',
  onsite: '上门服务'
};

/** 默认门户：唯一保证存在的 key，也是冷启动兜底 */
export const DEFAULT_PORTAL_KEY: PortalKey = 'booking';

/** 全局唯一真源：当前生效的门户 key（路由通道与运行时通道共同写入） */
const activePortalKey = ref<string>(DEFAULT_PORTAL_KEY);

/** 运行时通道 / 门户文案页切换 调用：改写生效门户 */
export function setActivePortalKey(key?: string | null) {
  if (key && key !== activePortalKey.value) activePortalKey.value = key;
}

function isReservationPath(path: string) {
  return path === '/reservation' || path.startsWith('/reservation/');
}

/**
 * 由门户品牌色派生 NaiveUI 主题覆盖：只覆盖主色系 + 圆角 + 控件高度，
 * 其余（暗色模式、字号、边框等）沿用系统主题，做到「只叠加不替换」。
 */
function buildNaiveOverrides(
  primary: string | undefined,
  radiusStyle: 'flat' | 'rounded' | undefined,
  density: 'compact' | 'loose' | undefined
): GlobalThemeOverrides | undefined {
  if (!primary) return undefined;
  const radius = radiusStyle === 'rounded' ? '8px' : '4px';
  const height = density === 'compact' ? '34px' : '40px';
  return {
    common: {
      primaryColor: primary,
      // 悬停/按下用调色板派生色，与系统主题生成规则一致（getPaletteColorByNumber 500 提亮、700 压暗）
      primaryColorHover: getPaletteColorByNumber(primary, 500),
      primaryColorPressed: getPaletteColorByNumber(primary, 700),
      primaryColorSuppl: primary,
      borderRadius: radius,
      heightMedium: height
    }
  };
}

/**
 * 20261228-chenweihua：同一门户 key 的在途加载去重。
 * 外壳与门户文案页各自调用 usePortalScope()，顶栏切换门户时两个实例的 watcher 同时触发，
 * 都在 store.config 还是旧值时就发起请求 → 同一 key 重复拉两次。这里按 key 合并成一次。
 */
let inflightLoad: { key: string; promise: Promise<unknown> } | null = null;

export function loadPortalConfigOnce(store: ReturnType<typeof usePortalStore>, key: string): Promise<unknown> {
  if (inflightLoad && inflightLoad.key === key) return inflightLoad.promise;
  const promise = Promise.resolve(store.loadPortalConfig(key)).finally(() => {
    if (inflightLoad && inflightLoad.promise === promise) inflightLoad = null;
  });
  inflightLoad = { key, promise };
  return promise;
}

export function usePortalScope() {
  const route = useRoute();
  const store = usePortalStore();

  /** 是否处于预约作用域：只有该作用域才驱动门户配置加载（避免非预约路由无谓请求） */
  const inScope = computed(() => isReservationPath(route.path));

  // 路由通道：仅在路由显式声明 portalKey 时改写，否则沿用上次
  // （避免 /reservation/admin/** 这类无 portal 页把品牌重置为默认，造成闪烁）
  const routePortalKey = computed(() => {
    const meta = (route.meta as Record<string, unknown> | undefined)?.portalKey;
    const q = route.query.portalKey;
    const p = route.params.portalKey;
    return (typeof meta === 'string' && meta) || (typeof q === 'string' && q) || (typeof p === 'string' && p) || '';
  });

  watch(
    routePortalKey,
    key => {
      if (key) setActivePortalKey(key);
    },
    { immediate: true }
  );

  // 主通道：key 变化（且处于预约作用域）即加载配置并落 DOM；
  // 已加载同 key 不重复请求；非作用域时跳过，进入作用域再补加载。
  watch(
    () => [inScope.value, activePortalKey.value] as const,
    async ([scope, key]) => {
      if (!scope || !key) return;
      if (store.config && store.config.portalKey === key) return;
      await loadPortalConfigOnce(store, key);
      store.applyPortalTheme();
    },
    { immediate: true }
  );

  /** NaiveUI 主题覆盖：配置或形态变化时重算；无配置时为 undefined（沿用系统主题） */
  const naiveThemeOverrides = computed<GlobalThemeOverrides | undefined>(() => {
    const cfg = store.config;
    if (!cfg) return undefined;
    const primary = cfg.colorTokens?.primary ?? cfg.brandColor;
    return buildNaiveOverrides(primary, cfg.radiusStyle, cfg.density);
  });

  const portalKey = computed(() => activePortalKey.value);

  return { inScope, portalKey, setActivePortalKey, naiveThemeOverrides };
}

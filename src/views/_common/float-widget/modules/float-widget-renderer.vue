<script setup lang="ts">
/**
 * 悬浮组件 - 全局实时渲染器
 *
 * 设计：
 * - 注入到 base-layout，渲染当前路径下"生效"的所有悬浮配置
 * - 每条配置渲染成一个圆形主按钮 + 一个展开菜单（自定义来源 N 项 / 菜单来源 N 项）
 * - 支持"可移动"：拖动主按钮调整位置，使用 CSS transform（性能好，不会回流）
 * - 支持"可隐藏"：按钮旁放一个"×"图标，隐藏状态仅本会话生效（刷新后恢复显示）
 * - 位置按 FloatWidgetPosition 决定（left-center / right-center / bottom-center），拖动后可自定
 * - 内容来源：
 *     - 菜单来源：调用 menu-admin 解析（前端预研先用 demo mock，见 mockMenuLookup）
 *     - 自定义来源：直接渲染配置里的 items
 *
 * 说明：不使用 NFloatButton（其 position API 期望字符串，与"外层独立定位"冲突且面板受控易乱），
 *       改用原生 div fixed 定位 + 手绘展开面板，交互更可控、无类型告警。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { safeOpenUrl } from '@/utils/safeUrl';
import { updateRuntimeMeta, useFloatWidgetConfigList } from './float-widget-storage';
import type {
  FloatWidgetConfig,
  FloatWidgetCustomSource,
  FloatWidgetItem,
  FloatWidgetMenuSource
} from './float-widget-types';

/** 单条配置对应的运行时位置 */
interface RuntimePosition {
  top: string;
  left: string;
  right: string;
  bottom: string;
}

/** 菜单 mock 数据（前端预研，等接 /menu-admin/home 时替换为真实数据） */
function mockMenuLookup(_menuTier: string, _nodeIds: (string | number)[]): FloatWidgetItem[] {
  return _nodeIds.map(id => ({
    id: String(id),
    icon: '',
    text: `菜单项 ${id}`,
    url: `/menu/${id}`,
    sourceType: 'menu'
  }));
}

/** 根据当前路径判断是否生效 */
function isConfigActiveOnPath(cfg: FloatWidgetConfig, currentPath: string): boolean {
  if (!cfg.enabled) return false;
  const scope = cfg.pageScope;
  if (scope.mode === 'all') return true;
  if (scope.urls.some(u => u && currentPath.startsWith(u.trim()))) return true;
  // menu 节点匹配（前端预研：URL 等于菜单节点的 path）
  if (scope.menuNodeIds.length > 0 && scope.menuNodeIds.some(id => currentPath.includes(`/${id}`))) {
    return true;
  }
  return false;
}

/** 根据 position 计算默认运行时位置 */
function getDefaultPosition(position: string): RuntimePosition {
  switch (position) {
    case 'left-center':
      return { top: '50%', left: '24px', right: 'auto', bottom: 'auto' };
    case 'bottom-center':
      return { top: 'auto', left: '50%', right: 'auto', bottom: '32px' };
    case 'right-center':
    default:
      return { top: '50%', left: 'auto', right: '24px', bottom: 'auto' };
  }
}

/** 每条配置的运行时状态 */
interface RuntimeState {
  hidden: boolean;
  position: RuntimePosition;
  items: FloatWidgetItem[];
}

const configList = useFloatWidgetConfigList();

/** 全局状态：每条配置独立维护运行时位置/隐藏/菜单数据 */
const runtimeStateMap = reactive<Record<string, RuntimeState>>({});

/** 当前路由路径 */
const currentPath = ref(typeof window !== 'undefined' ? window.location.pathname : '/');

/** 排除列表（不显示悬浮按钮的路由） */
const EXCLUDED_ROUTES = ['/svc/basic', '/svc/basic-copy'];

/** 监听 popstate 与自定义事件同步路径 */
function syncPath() {
  currentPath.value = window.location.pathname;
}
onMounted(() => {
  window.addEventListener('popstate', syncPath);
  window.addEventListener('fw-float-widget-path-change', syncPath);
});
onBeforeUnmount(() => {
  window.removeEventListener('popstate', syncPath);
  window.removeEventListener('fw-float-widget-path-change', syncPath);
});

/** 初始化或刷新某条配置的运行时状态 */
function ensureRuntimeState(cfg: FloatWidgetConfig) {
  if (runtimeStateMap[cfg.id]) return;

  // 位置：优先取后端配置中用户拖动后的自定义位置，否则使用默认位置
  let pos = getDefaultPosition(cfg.position);
  if (cfg.customPosition && cfg.customPosition.top) {
    pos = {
      top: cfg.customPosition.top,
      left: cfg.customPosition.left,
      right: cfg.customPosition.right ?? 'auto',
      bottom: cfg.customPosition.bottom ?? 'auto'
    };
  }

  // 隐藏状态：浏览器会话内临时隐藏（刷新即恢复显示），不持久化
  const hidden = false;

  let items: FloatWidgetItem[] = [];
  if (cfg.dataSource.type === 'custom') {
    items = (cfg.dataSource as FloatWidgetCustomSource).items.map(it => ({ ...it }));
  } else {
    const src = cfg.dataSource as FloatWidgetMenuSource;
    items = mockMenuLookup(src.menuTier, src.menuNodeIds);
  }

  runtimeStateMap[cfg.id] = { hidden, position: pos, items };
}

/** 监听配置变化，初始化运行时状态 */
watch(
  configList,
  () => {
    configList.value.forEach(cfg => ensureRuntimeState(cfg));
  },
  { immediate: true, deep: true }
);

/** 计算：当前页面生效的可见配置 */
const activeConfigs = computed(() =>
  configList.value.filter(cfg => {
    if (EXCLUDED_ROUTES.some(r => currentPath.value.startsWith(r))) return false;
    ensureRuntimeState(cfg);
    return isConfigActiveOnPath(cfg, currentPath.value) && !runtimeStateMap[cfg.id]?.hidden;
  })
);

/* ============================================================
 * 拖动逻辑
 * ============================================================ */
interface DragInfo {
  cfgId: string;
  startX: number;
  startY: number;
  startTop: number;
  startLeft: number;
  viewportWidth: number;
  viewportHeight: number;
  /** 本次拖动累计的位移（用于判定是否真的拖动了） */
  lastDx: number;
  lastDy: number;
}

const draggingInfo = ref<DragInfo | null>(null);
/** 拖动位移标记：若用户确实拖动过，则吞掉随后的误触发 click；普通点击不受影响 */
let suppressNextClick = false;

function getNumberPx(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const m = /^(-?\d+(?:\.\d+)?)px$/i.exec(value);
  return m ? Number.parseFloat(m[1]) : fallback;
}

function onDragStart(cfg: FloatWidgetConfig, e: PointerEvent) {
  if (!cfg.movable) return;
  const btn = e.currentTarget as HTMLElement;
  btn.setPointerCapture?.(e.pointerId);
  const state = runtimeStateMap[cfg.id];
  if (!state) return;

  draggingInfo.value = {
    cfgId: cfg.id,
    startX: e.clientX,
    startY: e.clientY,
    startTop: getNumberPx(state.position.top, window.innerHeight / 2),
    startLeft: getNumberPx(state.position.left, window.innerWidth / 2),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    lastDx: 0,
    lastDy: 0
  };
  const el = document.getElementById(`fw-float-btn-${cfg.id}`);
  if (el) el.style.transition = 'none';
  e.preventDefault();
}

function onDragMove(e: PointerEvent) {
  if (!draggingInfo.value) return;
  const info = draggingInfo.value;
  const state = runtimeStateMap[info.cfgId];
  if (!state) return;
  const dx = e.clientX - info.startX;
  const dy = e.clientY - info.startY;
  info.lastDx = dx;
  info.lastDy = dy;

  let newTop = info.startTop + dy;
  let newLeft = info.startLeft + dx;
  newTop = Math.max(0, Math.min(newTop, info.viewportHeight - 60));
  newLeft = Math.max(0, Math.min(newLeft, info.viewportWidth - 60));

  state.position = { top: `${newTop}px`, left: `${newLeft}px`, right: 'auto', bottom: 'auto' };
}

function onDragEnd(e: PointerEvent) {
  if (!draggingInfo.value) return;
  const info = draggingInfo.value;
  const btn = e.currentTarget as HTMLElement;
  btn.releasePointerCapture?.(e.pointerId);
  const state = runtimeStateMap[info.cfgId];
  if (state) {
    // 20261002-改造：拖动位置持久化到后端（随配置 JSON），不再写入 localStorage
    updateRuntimeMeta(info.cfgId, { customPosition: { ...state.position } });
    const el = document.getElementById(`fw-float-btn-${info.cfgId}`);
    if (el) el.style.transition = '';
  }
  // 仅当确实产生了位移（>5px 视为拖动）才忽略随后的 click，普通点击不受影响
  if (Math.hypot(info.lastDx, info.lastDy) > 5) {
    suppressNextClick = true;
  }
  draggingInfo.value = null;
}

/* ============================================================
 * 隐藏逻辑
 * ============================================================ */
function hideConfig(cfg: FloatWidgetConfig) {
  // 20261002-改造：隐藏状态仅本会话生效（刷新即恢复显示），不再写入 sessionStorage
  const state = runtimeStateMap[cfg.id];
  if (state) state.hidden = true;
}

/* ============================================================
 * 展开/收起 + 跳转
 * ============================================================ */
const showMenuMap = reactive<Record<string, boolean>>({});

/** 点击主按钮切换展开；拖动过则吞掉误触发的一次 click */
function toggleMenu(cfgId: string) {
  if (suppressNextClick) {
    suppressNextClick = false;
    return;
  }
  showMenuMap[cfgId] = !showMenuMap[cfgId];
}

function clickItem(item: FloatWidgetItem) {
  if (!item.url || !item.url.trim()) return;
  if (item.url.startsWith('http')) {
    // 20261112-chenweihua：url 来自后台悬浮组件配置，前缀判断挡不住 javascript: 变体，打开前过协议白名单
    if (!safeOpenUrl(item.url)) console.warn('链接不安全，已拦截', item.url);
  } else {
    // 站内路径：pushState + 自定义事件触发路径同步
    history.pushState({}, '', item.url);
    window.dispatchEvent(new Event('fw-float-widget-path-change'));
  }
}

/** 计算展开面板相对按钮的方位 */
function panelSide(state: RuntimeState): string {
  const p = state.position;
  if (p.right !== 'auto') return 'left'; // 默认右中 → 面板在按钮左侧
  if (p.bottom !== 'auto') return 'above'; // 默认下中 → 面板在按钮上方
  return 'right'; // 左中 / 拖动后 → 面板在按钮右侧
}
</script>

<template>
  <div class="float-widget-renderer">
    <template v-for="cfg in activeConfigs" :key="cfg.id">
      <div
        :id="`fw-float-btn-${cfg.id}`"
        class="float-widget-btn"
        :style="{
          top: runtimeStateMap[cfg.id]?.position.top,
          left: runtimeStateMap[cfg.id]?.position.left,
          right: runtimeStateMap[cfg.id]?.position.right,
          bottom: runtimeStateMap[cfg.id]?.position.bottom
        }"
      >
        <!-- 主按钮 -->
        <div
          class="fw-main-btn"
          :class="{ 'fw-main-btn--active': showMenuMap[cfg.id] }"
          :title="`${cfg.name}（${cfg.movable ? '可拖动' : '固定'}）`"
          @pointerdown="(e: PointerEvent) => onDragStart(cfg, e)"
          @pointermove="onDragMove"
          @pointerup="onDragEnd"
          @pointercancel="onDragEnd"
          @click="toggleMenu(cfg.id)"
        >
          <span class="fw-icon-text">{{ cfg.name.charAt(0) || 'F' }}</span>
        </div>

        <!-- 隐藏按钮 -->
        <div
          v-if="cfg.hideable"
          class="fw-hide-btn"
          title="隐藏"
          role="button"
          tabindex="0"
          @click="hideConfig(cfg)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          ×
        </div>

        <!-- 展开面板 -->
        <div
          v-if="showMenuMap[cfg.id] && (runtimeStateMap[cfg.id]?.items || []).length"
          class="fw-menu-panel"
          :class="`fw-menu-panel--${panelSide(runtimeStateMap[cfg.id])}`"
        >
          <div
            v-for="item in runtimeStateMap[cfg.id]?.items"
            :key="item.id"
            class="fw-menu-item"
            :title="item.text"
            role="button"
            tabindex="0"
            @click="clickItem(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <img v-if="item.icon" :src="item.icon" class="fw-menu-icon-img" alt="" />
            <span v-else class="fw-menu-icon-text">{{ item.text.charAt(0) }}</span>
            <span class="fw-menu-text">{{ item.text }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.float-widget-renderer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 999;
}
.float-widget-btn {
  position: fixed;
  pointer-events: auto;
  transition:
    top 0.2s ease,
    left 0.2s ease,
    bottom 0.2s ease,
    right 0.2s ease;
}
.fw-main-btn {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  user-select: none;
  touch-action: none;
  pointer-events: auto;
  background: rgb(var(--primary-color));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  transition:
    background 0.2s ease,
    transform 0.2s ease;
}
.fw-main-btn:active {
  cursor: grabbing;
}
.fw-main-btn--active {
  background: #001b85;
}
.fw-icon-text {
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  pointer-events: none;
}
.fw-hide-btn {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  color: #86868b;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 0 0 1px #e5e5ea;
  z-index: 6;
}
.fw-hide-btn:hover {
  color: #ff4d4f;
}
.fw-menu-panel {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 120px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}
.fw-menu-panel--left {
  right: calc(100% + 10px);
}
.fw-menu-panel--right {
  left: calc(100% + 10px);
}
.fw-menu-panel--above {
  top: auto;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
}
.fw-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-1);
  white-space: nowrap;
  transition: background 0.15s ease;
}
.fw-menu-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}
.fw-menu-icon-img {
  width: 18px;
  height: 18px;
  object-fit: contain;
}
.fw-menu-icon-text {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  color: #fff;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.fw-menu-text {
  font-size: 13px;
}
</style>

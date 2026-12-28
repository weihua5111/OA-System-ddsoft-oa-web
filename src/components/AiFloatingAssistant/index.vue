<!--
  20261227-chenweihua：全局唯一悬浮入口（原 AI 悬浮球）。
  - 点击不再弹出独立 AI 小窗，而是打开 IM 消息浮层；浮层左侧首位固定「AI 助手」会话承接 AI 对话。
  - 原 IM 悬浮球隐藏，IM 未读角标合并到本悬浮球右上角。
  - 拖拽、位置持久化、登录页隐藏、/audit 等子系统 floatingProvider 接管逻辑保持不变。
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onScopeDispose, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/store/modules/auth';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { useAuth } from '@/hooks/business/auth';
import AiTechIcon from '@/components/AiTechIcon/index.vue';
import { resolveAiFloatingProvider } from '@/views/_business/ai/embed/floatingProvider';
import { registerAiPageAction } from '@/views/_business/ai/embed/pageBridge';
import { guardAiNavigate } from '@/views/_business/ai/embed/navigateGuard';
import { imFloatModalVisible, openImFloatModal } from '@/views/_business/im/im/composables/useImFloatModal';

defineOptions({ name: 'AiFloatingAssistant' });

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const systemDesignStore = useSystemDesignStore();
const { hasAuth, hasRole } = useAuth();

/**
 * 20261227-chenweihua：全局页面跳转动作注册仍放在全局悬浮入口组件中。
 * AI 对话面板已抽到 IM 浮层内按需加载，但 /audit 等接管型 Copilot 也依赖
 * listAiPageActions() 拿到 navigate 动作，放在全局挂载点可保证各端一致可用。
 */
const disposeNavigate = registerAiPageAction({
  code: 'navigate',
  name: '页面跳转',
  description: '跳转到系统内指定路由页面，参数：{"path":"/ai/agent"}（仅允许当前路由表存在且当前账号有权限的站内路径）',
  confirmText: '确认跳转到目标页面？',
  run: async args => {
    const path = typeof args.path === 'string' ? args.path.trim() : '';
    const result = guardAiNavigate(path, { router, hasAuth, hasRole });
    if (!result.ok) throw new Error(result.reason);
    await router.push(result.fullPath);
    return `已跳转到 ${result.path}`;
  }
});
onScopeDispose(disposeNavigate);

const hideOnAiPage = computed(() => route.path.startsWith('/ai/assistant'));
// 20261227-chenweihua：登录相关页面（/login、各模块独立登录页）不展示悬浮入口
const hideOnLoginPage = computed(() => {
  const routeName = typeof route.name === 'string' ? route.name.toLowerCase() : '';
  return routeName.includes('login') || /(^|\/)login(\/|$)/.test(route.path);
});
// 20261226-chenweihua：子系统（如 /audit）通过 floatingProvider 接管全局悬浮入口，
// 全站保留唯一悬浮按钮，点击后打开对应领域 Copilot，不再各建一个 FAB/顶栏入口。
const floatingProvider = computed(() => resolveAiFloatingProvider(route.path));
const providerPanelOpen = computed(() => Boolean(floatingProvider.value?.isOpen?.()));
// 20261227-chenweihua：/audit 内控审计子系统（含匿名演示），登录后统一走 IM 浮层内嵌审计 Copilot
const isAuditPath = computed(() => route.path === '/audit' || route.path.startsWith('/audit/'));
// 20261228-R4：AI 原生工作台（/audit/workspace）自带对话区与 Copilot 入口，
// 全局悬浮球在该路由隐藏，避免右下角遮挡 composer 发送区/底部提示；其他 audit 页面逻辑不变。
const hideOnAuditWorkspace = computed(() => route.path === '/audit/workspace');
// 20261228-chenweihua：/wecom 独立消息页自带完整 IM 与右侧 AI 助理面板，
// 不再展示全局悬浮球，避免与页面内操作入口重复/遮挡。
const hideOnWecomPage = computed(() => route.path === '/wecom' || route.path.startsWith('/wecom/'));
// 20261227-chenweihua：IM 未读数合并展示在悬浮球右上角，原 IM 独立悬浮球不再渲染
const unreadCount = computed(() => systemDesignStore.imBadgeSum || systemDesignStore.totalUnread || 0);
/* E-VIS-004：审计旧表格页避让策略（仅 /audit 生效，不影响非审计页面）。
   - ≤1199px 窄屏旧审计页直接隐藏（分页/表格操作区与 FAB 争抢右下角）；
   - AllToolsDrawer / NModal / NDrawer / 审计弹窗打开时隐藏，避免层级压住抽屉；
   - 宽屏旧表格页 FAB 与分页条实际相交时透明避让（保留布局矩形以便滚动恢复检测）。 */
const rootRef = ref<HTMLElement | null>(null);
const isNarrowAudit = ref(false);
const auditOverlayOpen = ref(false);
const pagerHit = ref(false);
let auditObserver: MutationObserver | null = null;
let auditRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let auditMq: MediaQueryList | null = null;

const hideOnAuditNarrow = computed(() => isAuditPath.value && isNarrowAudit.value);

function isVisibleElement(el: Element | null): el is HTMLElement {
  if (!el) return false;
  const html = el as HTMLElement;
  if (html.offsetParent !== null) return true;
  const rect = html.getBoundingClientRect();
  const style = getComputedStyle(html);
  return rect.width > 1 && rect.height > 1 && style.visibility !== 'hidden' && style.display !== 'none';
}

function detectAuditOverlay(): boolean {
  if (!isAuditPath.value) return false;
  const selectors = '.n-drawer-container, .n-modal-container, .n-dialog, [data-testid="all-tools-drawer"]';
  return Array.from(document.querySelectorAll(selectors)).some(el => isVisibleElement(el));
}

function detectPagerHit(): boolean {
  if (!isAuditPath.value || !rootRef.value) return false;
  const fab = rootRef.value.getBoundingClientRect();
  const pagers = Array.from(document.querySelectorAll('.pager, .n-pagination, [class*="pagination"]'));
  return pagers.some(pager => {
    const rect = pager.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return false;
    return !(
      fab.right < rect.left - 4 ||
      fab.left > rect.right + 4 ||
      fab.bottom < rect.top - 4 ||
      fab.top > rect.bottom + 4
    );
  });
}

function refreshAuditAvoidance(): void {
  auditOverlayOpen.value = detectAuditOverlay();
  pagerHit.value = detectPagerHit();
}

function scheduleAuditRefresh(): void {
  if (auditRefreshTimer) clearTimeout(auditRefreshTimer);
  auditRefreshTimer = setTimeout(refreshAuditAvoidance, 120);
}

function onAuditMediaChange(event: MediaQueryListEvent): void {
  isNarrowAudit.value = event.matches;
  scheduleAuditRefresh();
}

watch(
  () => route.path,
  () => {
    // 路由切换后表格/分页异步渲染，立即一次 + 延时补一次
    scheduleAuditRefresh();
    setTimeout(refreshAuditAvoidance, 450);
  }
);

const showFloating = computed(
  () =>
    !hideOnAiPage.value &&
    !hideOnLoginPage.value &&
    !hideOnAuditWorkspace.value &&
    !hideOnWecomPage.value &&
    !hideOnAuditNarrow.value &&
    !auditOverlayOpen.value &&
    !providerPanelOpen.value &&
    !imFloatModalVisible.value &&
    (authStore.isLogin || Boolean(floatingProvider.value?.allowAnonymous))
);

// 20261227-chenweihua：悬浮按钮支持拖拽并持久化位置（localStorage），刷新或下次打开仍停留上次位置
const POS_STORAGE_KEY = 'ai-floating-assistant-pos';
const FLOATING_BTN_SIZE = 58;
const FLOATING_EDGE = 4;
const DRAG_THRESHOLD = 4;

interface FloatingPos {
  x: number;
  y: number;
}

/** 将按钮坐标限制在当前视口内，避免拖出屏幕或窗口缩小后丢失 */
function clampFloatingPos(x: number, y: number): FloatingPos {
  const maxX = Math.max(FLOATING_EDGE, window.innerWidth - FLOATING_BTN_SIZE - FLOATING_EDGE);
  const maxY = Math.max(FLOATING_EDGE, window.innerHeight - FLOATING_BTN_SIZE - FLOATING_EDGE);
  return {
    x: Math.min(Math.max(x, FLOATING_EDGE), maxX),
    y: Math.min(Math.max(y, FLOATING_EDGE), maxY)
  };
}

/** 读取上次保存的按钮位置，损坏或非法数据自动忽略 */
function readSavedFloatingPos(): FloatingPos | null {
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FloatingPos> | null;
    if (!parsed || !Number.isFinite(parsed.x) || !Number.isFinite(parsed.y)) return null;
    return clampFloatingPos(Number(parsed.x), Number(parsed.y));
  } catch {
    return null;
  }
}

/** 持久化按钮位置，隐私模式等写入失败时静默降级为仅本次会话可拖动 */
function saveFloatingPos(next: FloatingPos): void {
  try {
    window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* 忽略存储异常 */
  }
}

const floatingPos = ref<FloatingPos | null>(readSavedFloatingPos());
const draggingFloating = ref(false);
let dragPointerId: number | null = null;
let dragStartX = 0;
let dragStartY = 0;
let dragOriginX = 0;
let dragOriginY = 0;
let suppressFloatingClick = false;

const floatingStyle = computed(() => {
  if (!floatingPos.value) return undefined;
  return {
    left: `${floatingPos.value.x}px`,
    top: `${floatingPos.value.y}px`,
    right: 'auto',
    bottom: 'auto'
  };
});

function onFloatingDragStart(event: PointerEvent): void {
  // 仅响应鼠标左键与触摸/触控笔
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const el = event.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  dragPointerId = event.pointerId;
  dragStartX = event.clientX;
  dragStartY = event.clientY;
  dragOriginX = rect.left;
  dragOriginY = rect.top;
  suppressFloatingClick = false;
  el.setPointerCapture(event.pointerId);
}

function onFloatingDragMove(event: PointerEvent): void {
  if (dragPointerId !== event.pointerId) return;
  const dx = event.clientX - dragStartX;
  const dy = event.clientY - dragStartY;
  if (!draggingFloating.value) {
    // 位移未超过阈值视为普通点击，不触发拖动
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    draggingFloating.value = true;
  }
  floatingPos.value = clampFloatingPos(dragOriginX + dx, dragOriginY + dy);
}

function onFloatingDragEnd(event: PointerEvent): void {
  if (dragPointerId !== event.pointerId) return;
  const el = event.currentTarget as HTMLElement;
  if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
  dragPointerId = null;
  if (!draggingFloating.value) return;
  draggingFloating.value = false;
  suppressFloatingClick = true;
  if (floatingPos.value) saveFloatingPos(floatingPos.value);
}

/** 拖拽结束后的那次 click 不触发打开浮层；普通点击统一打开 IM 消息与 AI 助手入口 */
function onFloatingClick(): void {
  if (suppressFloatingClick) {
    suppressFloatingClick = false;
    return;
  }
  if (floatingProvider.value) {
    // 20261227-chenweihua：/audit 登录态打开 IM 浮层，首位「AI 助手」展示审计 Copilot（如图）；
    // 匿名演示无法挂载 IM 会话面板，仍直开原审计 Copilot 抽屉，保证演示可用。
    if (isAuditPath.value && authStore.isLogin) {
      openImFloatModal();
      return;
    }
    floatingProvider.value.open();
    return;
  }
  openImFloatModal();
}

/** 窗口尺寸变化时把保存的位置重新收进视口并更新存储 */
function onFloatingViewportResize(): void {
  if (!floatingPos.value) return;
  const next = clampFloatingPos(floatingPos.value.x, floatingPos.value.y);
  if (next.x === floatingPos.value.x && next.y === floatingPos.value.y) return;
  floatingPos.value = next;
  saveFloatingPos(next);
}
onMounted(() => {
  window.addEventListener('resize', onFloatingViewportResize);
  // E-VIS-004 审计避让：视口断点 + DOM（抽屉/模态/分页异步渲染）+ 滚动
  auditMq = window.matchMedia('(max-width: 1199px)');
  isNarrowAudit.value = auditMq.matches;
  auditMq.addEventListener('change', onAuditMediaChange);
  auditObserver = new MutationObserver(scheduleAuditRefresh);
  auditObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style']
  });
  window.addEventListener('scroll', scheduleAuditRefresh, true);
  window.addEventListener('resize', scheduleAuditRefresh);
  refreshAuditAvoidance();
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', onFloatingViewportResize);
  auditMq?.removeEventListener('change', onAuditMediaChange);
  auditObserver?.disconnect();
  window.removeEventListener('scroll', scheduleAuditRefresh, true);
  window.removeEventListener('resize', scheduleAuditRefresh);
  if (auditRefreshTimer) clearTimeout(auditRefreshTimer);
});
</script>

<template>
  <div
    v-if="showFloating"
    ref="rootRef"
    class="floating-ai"
    :class="{ 'floating-ai--pager-avoid': isAuditPath && pagerHit }"
    :style="floatingStyle"
  >
    <button
      type="button"
      class="floating-btn"
      :class="{ 'is-dragging': draggingFloating }"
      title="打开消息与 AI 助手（可拖动调整位置）"
      aria-label="打开消息与 AI 助手"
      @pointerdown="onFloatingDragStart"
      @pointermove="onFloatingDragMove"
      @pointerup="onFloatingDragEnd"
      @pointercancel="onFloatingDragEnd"
      @click="onFloatingClick"
    >
      <span class="floating-btn__halo" aria-hidden="true" />
      <span class="floating-btn__orbit" aria-hidden="true" />
      <span class="floating-btn__ring" aria-hidden="true" />
      <span class="floating-btn__pulse" aria-hidden="true" />
      <span class="floating-btn__core">
        <!-- 20261226-chenweihua：悬浮按钮使用最终选定的极光漩涡图标 -->
        <AiTechIcon class="robot-icon" :size="44" />
      </span>
      <!-- 20261227-chenweihua：合并原 IM 悬浮球未读角标，跟随悬浮球统一展示 -->
      <span v-if="unreadCount > 0" class="floating-unread" aria-hidden="true">
        {{ unreadCount > 99 ? '99+' : unreadCount }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.floating-ai {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2000;
}
/* E-VIS-004：与审计旧页分页条相交时透明避让（保留占位矩形以持续检测恢复） */
.floating-ai--pager-avoid {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.18s ease,
    visibility 0.18s ease;
}
.floating-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  padding: 0;
  cursor: grab;
  user-select: none;
  /* 20261227-chenweihua：允许指针拖拽移动悬浮按钮，触摸时不触发页面滚动 */
  touch-action: none;
  background: transparent;
  border: 0;
  border-radius: 50%;
}
/* 20261227-chenweihua：IM 未读角标，红底白字，最多显示 99+ */
.floating-unread {
  position: absolute;
  top: -3px;
  right: -3px;
  z-index: 2;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  color: #fff;
  text-align: center;
  pointer-events: none;
  background: #ff3b30;
  border: 1px solid #fff;
  border-radius: 9px;
  box-shadow: 0 2px 6px rgba(255, 59, 48, 0.4);
}
/* 20261226-chenweihua：全息科技风悬浮按钮，包含外圈轨道星点、能量弧环、扫描光束、旋转激光边框与全息机器人 */
.floating-btn__halo {
  position: absolute;
  inset: -16px;
  pointer-events: none;
  background: radial-gradient(circle, rgba(0, 210, 255, 0.36) 0%, rgba(93, 86, 255, 0.2) 44%, transparent 70%);
  border-radius: 50%;
  filter: blur(4px);
  animation: ai-halo-breathe 3.4s ease-in-out infinite;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
/* 外层虚线轨道：反向慢转，两端带发光星点 */
.floating-btn__orbit {
  position: absolute;
  inset: -9px;
  pointer-events: none;
  border: 1px dashed rgba(126, 240, 255, 0.34);
  border-radius: 50%;
  animation: ai-orbit-spin 10s linear infinite;
}
.floating-btn__orbit::before,
.floating-btn__orbit::after {
  position: absolute;
  width: 5px;
  height: 5px;
  content: '';
  border-radius: 50%;
}
.floating-btn__orbit::before {
  top: -3px;
  left: calc(50% - 2.5px);
  background: #93f8ff;
  box-shadow: 0 0 9px 2px rgba(0, 229, 255, 0.85);
}
.floating-btn__orbit::after {
  right: calc(50% - 2.5px);
  bottom: -3px;
  background: #b79cff;
  box-shadow: 0 0 9px 2px rgba(139, 108, 255, 0.85);
}
.floating-btn__ring {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: conic-gradient(
    from 0deg,
    rgba(0, 229, 255, 0),
    #00e5ff 16%,
    #7b6bff 40%,
    #00f0ff 64%,
    #6d5efc 82%,
    rgba(0, 229, 255, 0)
  );
  /* 用径向遮罩挖空中心，只保留外圈发光弧段，避免整块色盘压住内核 */
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
  filter: drop-shadow(0 0 8px rgba(0, 229, 255, 0.68));
  animation: ai-ring-spin 3.6s linear infinite;
}
.floating-btn__pulse {
  position: absolute;
  inset: -1px;
  pointer-events: none;
  border: 1px solid rgba(96, 226, 255, 0.55);
  border-radius: 50%;
  box-shadow: 0 0 10px rgba(0, 229, 255, 0.25);
  animation: ai-pulse 2.6s ease-out infinite;
}
.floating-btn__core {
  position: relative;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  overflow: hidden;
  color: #eaf9ff;
  /* 20261226-chenweihua：内核背景继续提亮为柔和浅蓝渐变，保持不透明并承托极光漩涡的高亮旋臂 */
  background: radial-gradient(circle at 34% 28%, #0085ff 0%, #33a1ff 70%, #3f85ff 44%, #3f85ff 100%);
  border: 1px solid rgba(96, 186, 255, 0.42);
  border-radius: 50%;
  box-shadow:
    inset 0 0 12px rgba(84, 190, 255, 0.18),
    0 0 12px rgba(64, 168, 255, 0.2);
  transition: transform 0.2s ease;
}
.floating-btn:hover .floating-btn__halo {
  opacity: 1;
  transform: scale(1.08);
}
.floating-btn:hover .floating-btn__orbit {
  animation-duration: 4.5s;
}
.floating-btn:hover .floating-btn__ring {
  animation-duration: 1.6s;
}
.floating-btn:hover .floating-btn__core {
  transform: translateY(-3px) scale(1.04);
}
.floating-btn:active .floating-btn__core {
  transform: translateY(-1px) scale(0.96);
}
/* 拖拽过程中关闭上浮反馈，光标切换为抓取态 */
.floating-btn.is-dragging {
  cursor: grabbing;
}
.floating-btn.is-dragging:hover .floating-btn__core {
  transform: none;
}
.robot-icon {
  position: relative;
  z-index: 1;
}
@keyframes ai-halo-breathe {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.94);
  }
  50% {
    opacity: 1;
    transform: scale(1.04);
  }
}
@keyframes ai-orbit-spin {
  to {
    transform: rotate(-360deg);
  }
}
@keyframes ai-ring-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes ai-pulse {
  0% {
    opacity: 0.7;
    transform: scale(0.96);
  }
  70%,
  100% {
    opacity: 0;
    transform: scale(1.42);
  }
}
@media (max-width: 520px) {
  .floating-ai {
    right: 12px;
    bottom: 12px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .floating-btn__halo,
  .floating-btn__orbit,
  .floating-btn__ring,
  .floating-btn__pulse {
    animation: none;
  }
  .floating-btn__pulse {
    opacity: 0;
  }
  .floating-btn__core {
    transition: none;
  }
}
</style>

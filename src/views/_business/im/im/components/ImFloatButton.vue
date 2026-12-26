<script setup lang="ts">
/**
 * FlowEngine IM 悬浮球组件
 * 对齐前端样式: 白色圆形固定右侧中央, 带头像徽章/消息图标
 *
 * 20261113-chenweihua：新增可拖拽
 *   - 指针事件（Pointer Events）实现，覆盖鼠标/触屏/手写笔；
 *   - 位置以左上角 (x, y) 存 localStorage，跨页面、跨刷新保留；
 *   - 首次或非法值时回落到「右侧 16px、垂直居中」；
 *   - 视口 resize 时按当前比例内钳制，避免被顶出屏幕；
 *   - 位移阈值 4px 之上视为拖拽，落点写回本地；未过阈值走「点击」原语义。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { resolveImStaticUrl } from '../utils/media-url';

const emit = defineEmits<{
  (e: 'click'): void;
}>();

const authStore = useAuthStore();
const systemDesignStore = useSystemDesignStore();

// 未读数 - 直接使用 Pinia store
const unreadCount = computed(() => {
  return systemDesignStore.imBadgeSum || systemDesignStore.totalUnread || 0;
});

// 消息列表 - 直接使用 Pinia store
const imMsgObj = computed(() => {
  const messageList = systemDesignStore.messageList || [];
  const newArr = messageList.filter((item: any) => item.badge);
  return newArr[0] || {};
});

// 头像地址
const avatarUrl = computed(() => {
  if (imMsgObj.value?.avatar) {
    return resolveImStaticUrl(imMsgObj.value.avatar);
  }
  return authStore.userInfo?.user?.avatar || '';
});

// 头像加载失败
const avatarError = ref(false);
function onAvatarError() {
  avatarError.value = true;
}

// 是否显示头像模式（有未读消息）
const showAvatar = computed(() => {
  return unreadCount.value > 0 && avatarUrl.value && !avatarError.value;
});

// 拖拽逻辑
/** 悬浮球直径（与样式 .im-box width/height 保持一致） */
const SIZE = 48;
/** 距视口边缘最小间距 */
const EDGE = 16;
/** 位移阈值：小于该像素视为点击而非拖拽，避免手抖误开面板 */
const DRAG_THRESHOLD = 4;
/** 位置持久化 key（跨页面/刷新保留） */
const POS_STORAGE_KEY = 'im-float-pos';

/** 悬浮球左上角坐标（px），驱动定位样式 */
const pos = ref({ x: 0, y: 0 });
/** 当前是否处于拖拽中（用于切换 cursor 与抑制点击） */
const dragging = ref(false);

/** 按下瞬间的锚点数据（pointerdown 记、pointermove/up 用） */
let anchorX = 0;
let anchorY = 0;
let startLeft = 0;
let startTop = 0;
/** 本次指针会话是否已经越过拖拽阈值 */
let moved = false;
/** 当前活动指针 ID（Pointer Events 支持多指，这里锁一个） */
let activePointerId = -1;

/** 将坐标钳制到视口内可视范围 */
function clampPos(x: number, y: number) {
  const maxX = window.innerWidth - SIZE - EDGE;
  const maxY = window.innerHeight - SIZE - EDGE;
  // 极小窗口下 maxX 可能 < EDGE，用 Math.max 兜底保证不会溢出为负
  return {
    x: Math.min(Math.max(EDGE, x), Math.max(EDGE, maxX)),
    y: Math.min(Math.max(EDGE, y), Math.max(EDGE, maxY))
  };
}

/** 默认位置：右侧 16px、垂直居中 */
function defaultPos() {
  return clampPos(window.innerWidth - SIZE - EDGE, (window.innerHeight - SIZE) / 2);
}

/** 读取持久化位置；缺失/损坏/字段非法 → null，走默认 */
function readSavedPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { x?: unknown; y?: unknown };
    if (typeof p?.x === 'number' && typeof p?.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      return { x: p.x, y: p.y };
    }
  } catch {
    // 忽略：JSON 解析异常等，走默认位置
  }
  return null;
}

function onResize() {
  pos.value = clampPos(pos.value.x, pos.value.y);
}

function onPointerDown(e: PointerEvent) {
  // 只响应主键；副键（右键等）留给系统菜单
  if (e.button !== 0) return;
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  dragging.value = true;
  moved = false;
  anchorX = e.clientX;
  anchorY = e.clientY;
  startLeft = pos.value.x;
  startTop = pos.value.y;
  activePointerId = e.pointerId;
  // 指针捕获：即使鼠标滑出元素范围也能持续收到 move/up
  el.setPointerCapture(activePointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== activePointerId) return;
  const dx = e.clientX - anchorX;
  const dy = e.clientY - anchorY;
  if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
  moved = true;
  pos.value = clampPos(startLeft + dx, startTop + dy);
}

function onPointerUp(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== activePointerId) return;
  const el = e.currentTarget as HTMLElement | null;
  if (el && el.hasPointerCapture(activePointerId)) {
    el.releasePointerCapture(activePointerId);
  }
  activePointerId = -1;
  dragging.value = false;
  if (moved) {
    // 拖拽结束写入本地；失败（无痕模式 / 存储配额）静默忽略，不影响功能
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos.value));
    } catch {
      // ignore
    }
  } else {
    // 未越过阈值 → 视作点击，沿用原「打开消息面板」语义
    emit('click');
  }
  moved = false;
}

/** 取消（Esc 等触发的 pointercancel）：复位但不落 click */
function onPointerCancel(e: PointerEvent) {
  if (e.pointerId !== activePointerId) return;
  const el = e.currentTarget as HTMLElement | null;
  if (el && el.hasPointerCapture(activePointerId)) {
    el.releasePointerCapture(activePointerId);
  }
  activePointerId = -1;
  dragging.value = false;
  moved = false;
}

onMounted(() => {
  const saved = readSavedPos();
  pos.value = saved ? clampPos(saved.x, saved.y) : defaultPos();
  window.addEventListener('resize', onResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
});
</script>

<template>
  <div
    class="im-box"
    :class="{ 'is-dragging': dragging }"
    :style="{ left: pos.x + 'px', top: pos.y + 'px' }"
    role="button"
    tabindex="0"
    aria-label="IM 消息"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @keydown.enter.prevent="emit('click')"
    @keydown.space.prevent="emit('click')"
  >
    <!--
      20261204-chenweihua：未读角标与头像解耦。
      原来角标挂在「有头像」分支里，绝大多数账号没有头像 → 有消息时只剩静态图标，
      既不闪也没有数字。现在只要有未读就显示角标，并在没有头像时让图标一起闪烁。
    -->
    <div v-if="unreadCount > 0" class="im-badge">
      <span class="badge-count">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
    </div>
    <!-- 有未读且能取到真实头像时，用头像 + 闪烁提示 -->
    <img v-if="showAvatar" :src="avatarUrl" class="im-avatar twinkle" alt="avatar" @error="onAvatarError" />
    <!-- 其余情况显示固定图标；有未读时同步闪烁 -->
    <svg
      v-else
      class="im-icon"
      :class="{ twinkle: unreadCount > 0 }"
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      xmlns:xlink="http://www.w3.org/1999/xlink"
    >
      <path
        d="M900.32 909.62c-14.668 9.906 8.32 106.111-8.217 113.56-21.018 9.473-82.074-70.553-105.472-65.612-22.605 4.787-46.208 7.347-70.451 7.347-78.413 0-149.965-26.547-204.314-70.195 0 0 405.018-48.077 465.818-355.277 10.06-50.816 46.336 93.03 46.336 146.995 0 91.341-48.615 172.39-123.7 223.181z m-416.563-48.334c-32.41 0-64.051-2.841-94.669-8.243-32.69-5.76-139.212 110.234-169.19 98.919-32.23-12.186 1.74-159.284-15.846-169.908C75.462 704.282 0.02 575.693 0.02 430.644 0.02 192.793 216.596 0 483.757 0 750.893 0 967.47 192.794 967.47 430.643S750.893 861.286 483.757 861.286z m-219.34-479.692c-31.156 0-56.397 26.163-56.397 58.393 0 32.256 25.241 58.42 56.396 58.42 31.156 0 56.397-26.164 56.397-58.42 0-32.23-25.241-58.393-56.397-58.393z m225.203 0c-31.36 0-56.807 26.163-56.807 58.393 0 32.256 25.447 58.42 56.807 58.42 31.36 0 56.806-26.164 56.806-58.42 0-32.23-25.446-58.393-56.806-58.393z m213.606 0c-31.386 0-56.806 26.163-56.806 58.393 0 32.256 25.42 58.42 56.806 58.42 31.36 0 56.78-26.164 56.78-58.42 0-32.23-25.42-58.393-56.78-58.393z"
        fill="currentColor"
      />
    </svg>
  </div>
</template>

<style scoped>
.im-box {
  z-index: 1000;
  position: fixed;
  /* left / top 由 script 里的 pos 动态驱动；未挂载首帧由 v-if 兜底，不会出现 (0,0) 闪一下 */
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  text-decoration: none;
  box-shadow: 8px 8px 20px rgba(55, 99, 170, 0.3);
  user-select: none;
  cursor: grab;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 触屏拖拽时禁止浏览器把它当成滚动手势 */
  touch-action: none;
  /* 拖拽时元素内容不选中/不聚焦 */
  -webkit-user-drag: none;
}

/* 拖拽中：光标改为 grabbing，动画/过渡都停掉，避免视觉粘滞 */
.im-box.is-dragging {
  cursor: grabbing;
}

.im-box:focus-visible {
  outline: 2px solid rgb(var(--primary-color));
  outline-offset: 2px;
}

/* 未读角标：直接挂在悬浮球右上角（.im-box 是 position: fixed，子元素绝对定位以它为基准） */
.im-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: #ee4d47;
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  z-index: 1;
}

.badge-count {
  display: inline-block;
}

.im-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
}

.im-icon {
  width: 24px;
  height: 24px;
  color: rgb(var(--primary-color));
  fill: rgb(var(--primary-color));
}

/* im头像闪烁 - 与j前端保持一致 */
@keyframes twinkle {
  from {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
  to {
    opacity: 1;
  }
}

.twinkle {
  animation: twinkle 1s infinite;
}
</style>

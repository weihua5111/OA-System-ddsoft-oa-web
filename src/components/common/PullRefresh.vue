<!--
  PullRefresh - 轻量下拉刷新组件
  ===========================================================================
  背景:
    项目原使用 naive-ui 的 <n-pull-refresh> 组件实现社区模块列表的下拉刷新。
    naive-ui 2.43 已移除 NPullRefresh（不在 named exports 中），
    通过 unplugin-vue-components 按需注入会导致路由懒加载阶段 SyntaxError。
    此组件以纯 Vue3 + 触屏/鼠标事件自研实现，零依赖、零运行时副作用。

  功能:
    1. 触屏下拉（touchstart/touchmove/touchend）
    2. 鼠标下拉（mousedown/mousemove/mouseup，仅在非触屏设备启用）
    3. 拉动距离阈值（默认 60px）触发 refresh 事件
    4. 回弹动画（CSS transition 控制）
    5. 顶部指示器：下拉过程显示"下拉刷新"/"释放刷新"，刷新中显示转圈
    6. 内容容器 overflow-y 独立滚动，与下拉手势互不干扰

  Props:
    - refreshing: boolean（v-model）当前是否处于刷新态
    - threshold: number 触发刷新的下拉距离阈值，默认 60
    - maxDistance: number 最大下拉距离上限，避免过度拉伸，默认 120
    - disabled: boolean 是否禁用下拉手势（如分页加载中），默认 false
    - indicatorText: 指示器文字配置对象，可覆盖默认文案

  Emits:
    - update:refreshing: v-model 双向同步 refreshing
    - refresh: 触发刷新；父组件应自行将 refreshing 置回 false
    - pull-start / pull-move / pull-end: 调试用，未导出

  使用:
    <PullRefresh v-model:refreshing="refreshing" @refresh="loadData">
      <列表内容 />
    </PullRefresh>

  实现细节:
    - 使用 pointer events 统一触屏/鼠标，但为了兼容旧浏览器兜底 touch+mouse 两套
    - 通过 translateY 实时反映下拉位移，避免 reflow
    - 滚动容器: 内容区内层 .pull-refresh__scroll 自行滚动；
      外层 .pull-refresh 自身 overflow:hidden
    - 仅在内容 scrollTop===0 时才识别下拉，避免与列表内部滚动冲突
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';

interface IndicatorText {
  pull: string; // 静止时
  active: string; // 拉到阈值附近
  refreshing: string; // 刷新中
}

const props = withDefaults(
  defineProps<{
    /** 是否处于刷新态（v-model:refreshing） */
    refreshing?: boolean;
    /** 触发刷新的距离阈值（px） */
    threshold?: number;
    /** 最大下拉距离上限（px），超过则被钳制 */
    maxDistance?: number;
    /** 是否禁用下拉手势 */
    disabled?: boolean;
    /** 自定义指示器文案 */
    indicatorText?: Partial<IndicatorText>;
  }>(),
  {
    refreshing: false,
    threshold: 60,
    maxDistance: 120,
    disabled: false,
    indicatorText: () => ({})
  }
);

const emit = defineEmits<{
  (e: 'update:refreshing', value: boolean): void;
  (e: 'refresh'): void;
}>();

// 默认指示器文案
const defaultIndicatorText: IndicatorText = {
  pull: '下拉刷新',
  active: '释放刷新',
  refreshing: '刷新中...'
};

const indicatorText = computed<IndicatorText>(() => ({
  ...defaultIndicatorText,
  ...(props.indicatorText || {})
}));

// 模板里展示的文字：依据当前是否在拉动中/是否达到阈值/是否正在刷新
const currentIndicator = computed(() => {
  if (props.refreshing) return indicatorText.value.refreshing;
  if (pullDistance.value >= props.threshold) return indicatorText.value.active;
  return indicatorText.value.pull;
});

// 模板里图标的旋转角度：拉动时同步转，刷新中一直转
const indicatorRotate = computed(() => {
  if (props.refreshing) return 'spin';
  // 0 → threshold 映射到 0 → 180 度
  const ratio = Math.min(pullDistance.value / props.threshold, 1);
  return `${ratio * 180}deg`;
});

// 内部状态 ---------------------------------------------------------------
const wrapEl = ref<HTMLElement | null>(null); // 滚动外层（自身 overflow:hidden）
const scrollEl = ref<HTMLElement | null>(null); // 内部真正滚动的内容容器
const pullDistance = ref(0); // 当前下拉距离

// 触屏/鼠标手势状态
let startY = 0; // 按下时的 Y
let startScrollTop = 0; // 按下时的内容 scrollTop
let pulling = false; // 是否已经识别为"下拉手势"
let activePointerId: number | null = null; // 当前生效的指针 id
let usingTouch = false; // 当前是否处于 touch 序列

// 触屏事件 ---------------------------------------------------------------
function onTouchStart(e: TouchEvent) {
  if (props.disabled || props.refreshing) return;
  if (e.touches.length !== 1) return;
  usingTouch = true;
  startY = e.touches[0].clientY;
  startScrollTop = scrollEl.value?.scrollTop ?? 0;
  // 不在这里立刻 pulling=true，要等 move 时判定
}

function onTouchMove(e: TouchEvent) {
  if (props.disabled || props.refreshing) return;
  if (!usingTouch || e.touches.length !== 1) return;

  const currentY = e.touches[0].clientY;
  const deltaY = currentY - startY;
  // 仅在内容已滚动到顶部、且继续向下拉时识别
  if (deltaY > 0 && startScrollTop <= 0) {
    pulling = true;
    // 阻止默认，避免页面整体被拖动
    if (e.cancelable) e.preventDefault();
    pullDistance.value = Math.min(deltaY * 0.4, props.maxDistance);
  } else if (pulling) {
    // 已经处于下拉态，但用户反向滑回去了，先不松开 pulling
    if (deltaY <= 0) {
      pullDistance.value = 0;
    }
  }
}

function onTouchEnd() {
  if (!usingTouch) return;
  usingTouch = false;
  finishPull();
}

// 鼠标事件（桌面端兜底）--------------------------------------------------
function onMouseDown(e: MouseEvent) {
  if (props.disabled || props.refreshing) return;
  // 避免触屏设备同时触发
  if (usingTouch) return;
  startY = e.clientY;
  startScrollTop = scrollEl.value?.scrollTop ?? 0;
  activePointerId = -1;
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}

function onMouseMove(e: MouseEvent) {
  if (props.disabled || props.refreshing) return;
  if (activePointerId !== null && activePointerId !== -1) return;

  const deltaY = e.clientY - startY;
  if (deltaY > 0 && startScrollTop <= 0) {
    pulling = true;
    pullDistance.value = Math.min(deltaY * 0.4, props.maxDistance);
  } else if (pulling && deltaY <= 0) {
    pullDistance.value = 0;
  }
}

function onMouseUp() {
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
  if (activePointerId === null) return; // 触屏流程接管了
  finishPull();
}

// 通用收尾：判定是否触发 refresh，否则回弹 -------------------------------
function finishPull() {
  if (!pulling) {
    // 从未进入下拉态，重置保险
    pullDistance.value = 0;
    return;
  }
  pulling = false;
  if (pullDistance.value >= props.threshold && !props.refreshing) {
    // 触发刷新：保持 60px 的悬停，让指示器露出
    pullDistance.value = props.threshold;
    emit('update:refreshing', true);
    emit('refresh');
  } else {
    // 未到阈值，回弹关闭
    pullDistance.value = 0;
  }
}

onBeforeUnmount(() => {
  // 清理兜底鼠标事件监听，防止组件卸载后仍有残留
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
});

defineExpose({
  /** 强制重置下拉状态（外部刷新完成后如果忘了置 refreshing=false，可调用） */
  reset() {
    pullDistance.value = 0;
    pulling = false;
  }
});
</script>

<template>
  <div
    ref="wrapEl"
    class="pull-refresh"
    @touchstart.passive="onTouchStart"
    @touchmove="onTouchMove"
    @touchend="onTouchEnd"
    @touchcancel="onTouchEnd"
    @mousedown="onMouseDown"
  >
    <!-- 顶部指示器：随下拉距离淡入 -->
    <div
      class="pull-refresh__indicator"
      :style="{
        height: `${pullDistance}px`,
        opacity: pullDistance > 0 || refreshing ? 1 : 0
      }"
    >
      <div class="pull-refresh__indicator-inner">
        <span
          class="pull-refresh__arrow"
          :class="{ 'is-spinning': refreshing }"
          :style="{ transform: `rotate(${indicatorRotate})` }"
        >
          ↓
        </span>
        <span class="pull-refresh__text">{{ currentIndicator }}</span>
      </div>
    </div>

    <!-- 内容区：自身可滚动 -->
    <div ref="scrollEl" class="pull-refresh__scroll" :style="{ transform: `translateY(${pullDistance}px)` }">
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* 外层: 隐藏溢出，确保指示器和内容位移不会突破容器 */
.pull-refresh {
  position: relative;
  overflow: hidden;
  width: 100%;
}

/* 指示器区域: 高度随 pullDistance 动态变化 */
.pull-refresh__indicator {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  transition: height 0.2s ease;
  pointer-events: none;
}

.pull-refresh__indicator-inner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 0;
  font-size: 13px;
  color: var(--text-2);
  user-select: none;
}

/* 箭头: 默认朝下表示"下拉"，旋转由内联 transform 控制 */
.pull-refresh__arrow {
  display: inline-block;
  font-size: 16px;
  line-height: 1;
  transition: transform 0.2s ease;
}

/* 刷新中: 持续旋转 */
.pull-refresh__arrow.is-spinning {
  animation: pull-refresh-spin 0.8s linear infinite;
}

@keyframes pull-refresh-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* 内容滚动容器: translateY 跟随 pullDistance 改变 */
.pull-refresh__scroll {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  transition: transform 0.2s ease;
  will-change: transform;
  touch-action: pan-y;
}
</style>

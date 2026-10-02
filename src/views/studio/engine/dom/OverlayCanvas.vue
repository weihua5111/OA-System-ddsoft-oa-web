<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 覆盖层画布：框选矩形、参考线、等间距标记都画在这一层。
 *
 * 依赖：core/coords.ts（ContainerSize）、../styles/studio.css（.studio-overlay 与颜色令牌）
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. **必须挂在 .world 之外**。放进去会跟着 transform 缩放，线宽在 400% 下变粗 4 倍。
 *   2. 每帧最多重绘一次：用 rAF 合并，多次 requestDraw 只画一遍 ——
 *      拖拽里每帧会同时改参考线与间距标记，不合并就是画两遍。
 *   3. 尺寸只在真的变化时改：给 canvas.width/height 赋值会清空画布并重置上下文状态，
 *      每帧赋值会直接把上一帧擦掉。
 *   4. 颜色令牌从 CSS 变量读，且**只在主题或自定义色变化时读一次**。
 *      每帧 getComputedStyle 会强制样式重算，拖拽中正是最不能这么做的时候。
 */

import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ContainerSize } from '../../core/coords';
import type { ResolvedTheme } from '../../route';
import type { OverlayPalette } from './overlayPainter';

const props = defineProps<{
  /** 绘制回调。必须是稳定引用（在父组件 setup 里定义一次），否则每次渲染都会重挂 */
  painter: (ctx: CanvasRenderingContext2D, size: ContainerSize, palette: OverlayPalette) => void;
  /** 当前主题。变化时重新取一次 CSS 颜色令牌 */
  theme: ResolvedTheme;
  /**
   * 辅助网格线自定义色；空串表示未设置，仍取主题令牌 --st-grid。
   * 由调用方（prefs）传入而不是在这里读偏好：本组件只认「颜色令牌」这一层输入，
   * 不引入对 store 的依赖，预览等复用场景也不需要带偏好。20261002-chenweihua
   */
  gridColor?: string;
}>();

defineOptions({ name: 'StudioOverlayCanvas' });

/** CSS 变量取不到时的兜底，与 studio.css 的浅色令牌一致 */
const FALLBACK: OverlayPalette = {
  guide: '#f24822',
  pageGuide: '#0d99ff',
  gap: '#f24822',
  marquee: '#0d99ff',
  marqueeFill: 'rgba(13, 153, 255, 0.12)',
  grid: '#e8e8e8'
};

const canvasEl = ref<HTMLCanvasElement | null>(null);
const palette = ref<OverlayPalette>({ ...FALLBACK });
let frame = 0;
let observer: ResizeObserver | null = null;
let ctx2d: CanvasRenderingContext2D | null = null;
/** ResizeObserver 给的尺寸。平移时不再读 clientWidth，避免每帧强制布局。20260921-chenweihua */
let cssSize: ContainerSize | null = null;

function readToken(style: CSSStyleDeclaration, name: string, fallback: string): string {
  return style.getPropertyValue(name).trim() || fallback;
}

function resolvePalette() {
  const el = canvasEl.value;
  if (!el) return;
  const style = getComputedStyle(el);
  palette.value = {
    guide: readToken(style, '--st-guide', FALLBACK.guide),
    pageGuide: readToken(style, '--st-page-guide', FALLBACK.pageGuide),
    gap: readToken(style, '--st-gap-mark', FALLBACK.gap),
    marquee: readToken(style, '--st-accent', FALLBACK.marquee),
    marqueeFill: readToken(style, '--st-accent-weak', FALLBACK.marqueeFill),
    // 自定义色优先于主题令牌：未设置（空串）时保持令牌口径，深浅主题各自有各自默认
    grid: props.gridColor || readToken(style, '--st-grid', FALLBACK.grid)
  };
}

/** 同步 canvas 的像素尺寸。dpr 变化（拖到另一块屏）也要跟上，否则线会发虚 */
function syncSize(): ContainerSize | null {
  const el = canvasEl.value;
  if (!el) return null;
  const dpr = window.devicePixelRatio || 1;
  const width = cssSize?.width ?? el.clientWidth;
  const height = cssSize?.height ?? el.clientHeight;
  const nextW = Math.round(width * dpr);
  const nextH = Math.round(height * dpr);
  if (el.width !== nextW || el.height !== nextH) {
    el.width = nextW;
    el.height = nextH;
    ctx2d = null;
  }
  return { width, height };
}

function paint() {
  frame = 0;
  const el = canvasEl.value;
  if (!el) return;
  const size = syncSize();
  if (!ctx2d) ctx2d = el.getContext('2d');
  if (!size || !ctx2d) return;

  const dpr = window.devicePixelRatio || 1;
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx2d.clearRect(0, 0, size.width, size.height);
  props.painter(ctx2d, size, palette.value);
}

/** 请求重绘。同一帧内的多次调用会被合并成一次 */
function requestDraw() {
  if (frame) return;
  frame = requestAnimationFrame(paint);
}

defineExpose({ requestDraw });

onMounted(() => {
  const el = canvasEl.value;
  if (!el) return;
  resolvePalette();
  paint();
  // 面板折叠也会改变画布宽度，只监听 window.resize 会漏 —— 必须用 ResizeObserver
  observer = new ResizeObserver(entries => {
    const rect = entries[0]?.contentRect;
    if (rect && rect.width > 0 && rect.height > 0) {
      cssSize = { width: rect.width, height: rect.height };
    }
    requestDraw();
  });
  observer.observe(el);
});

watch(
  () => props.theme,
  () => {
    // 等主题类名落到 DOM 上再读，否则读到的还是上一套令牌
    nextTick(() => {
      resolvePalette();
      requestDraw();
    });
  }
);

/** 自定义网格线色变更：palette 是快照，必须重取一次再重绘，否则画布上仍是旧色 */
watch(
  () => props.gridColor,
  () => {
    resolvePalette();
    requestDraw();
  }
);

onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  observer?.disconnect();
  observer = null;
});
</script>

<template>
  <canvas ref="canvasEl" class="studio-overlay" />
</template>

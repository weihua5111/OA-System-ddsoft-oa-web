<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 单轴标尺 canvas：独立绘制、rAF 合帧、只读 viewport。
 *
 * 依赖：core/ruler、core/unit、core/coords、stores/viewport|prefs|selection|document|guides
 * 被依赖：components/RulerArea.vue
 * 约束：
 *   1. 不参与缩放锚点；刻度 Path2D 批量 stroke；禁止 v-for 刻度。
 *   2. 颜色令牌只在主题变化时读（对齐 OverlayCanvas），平移帧禁止 getComputedStyle。
 *   3. 刻度画到离屏层；指针指示只合成离屏层 + 指示线，避免每帧重算阶梯。
 *   4. 顶轴只盯 view.x/zoom；左轴只盯 view.y/zoom（文档 11：只重绘变化轴）。
 */

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { computeSteps, formatLabel, visibleTicks } from '../../core/ruler';
import { formatUnitLabel } from '../../core/unit';
import type { StudioUnit } from '../../core/unit';
import { worldToScreenX, worldToScreenY } from '../../core/coords';
import { useDocumentStore, useGuidesStore, usePrefsStore, useSelectionStore, useViewportStore } from '../../stores';
import { buildInheritMap, inheritOf } from '../../core/lockHideInherit';
import type { Rect } from '../../types/geometry';

const props = defineProps<{
  orientation: 'top' | 'left';
  /** 指针在视口局部坐标；null 表示不画指示线 */
  pointerLocal: { x: number; y: number } | null;
}>();

defineOptions({ name: 'StudioRulerCanvas' });

const viewport = useViewportStore();
const prefs = usePrefsStore();
const selection = useSelectionStore();
/** 文档 store。勿命名为 document，会遮蔽全局 document.createElement */
const docStore = useDocumentStore();
const guides = useGuidesStore();

const canvasEl = ref<HTMLCanvasElement | null>(null);
/** 刻度 + 选区 + 参考线标记的离屏缓存（不含鼠标指示） */
let ticksLayer: HTMLCanvasElement | null = null;
let rafTicks = 0;
let rafPointer = 0;
let observer: ResizeObserver | null = null;

const minorBuf = new Float32Array(512);
const majorBuf = new Float32Array(128);

interface RulerColors {
  bg: string;
  tick: string;
  text: string;
  border: string;
  accent: string;
  accentWeak: string;
  guideMark: string;
}

const FALLBACK: RulerColors = {
  bg: '#f5f5f5',
  tick: '#c9cdd4',
  text: '#757575',
  border: '#e5e5e5',
  accent: '#0d99ff',
  accentWeak: 'rgba(13,153,255,0.16)',
  guideMark: '#0d99ff'
};

/** 主题令牌缓存：只在 resolvePalette 时更新 */
let palette: RulerColors = { ...FALLBACK };

function crisp(v: number): number {
  return Math.round(v) + 0.5;
}

function resolvePalette() {
  const el = canvasEl.value;
  if (!el) return;
  const s = getComputedStyle(el);
  const read = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback;
  palette = {
    bg: read('--st-ruler-bg', FALLBACK.bg),
    tick: read('--st-ruler-tick', FALLBACK.tick),
    text: read('--st-ruler-text', FALLBACK.text),
    border: read('--st-border', FALLBACK.border),
    accent: read('--st-accent', FALLBACK.accent),
    accentWeak: read('--st-ruler-sel', FALLBACK.accentWeak),
    guideMark: read('--st-ruler-guide', FALLBACK.guideMark)
  };
}

function selectionUnion(): Rect | null {
  const ids = selection.selectedIds;
  if (ids.length === 0) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const inherit = buildInheritMap(docStore.orderedComponents);
  for (const id of ids) {
    const node = docStore.orderedComponents.find(n => n.id === id);
    if (node && !inheritOf(inherit, node.id).effectiveHidden) {
      left = Math.min(left, node.left);
      top = Math.min(top, node.top);
      right = Math.max(right, node.left + node.width);
      bottom = Math.max(bottom, node.top + node.height);
    }
  }
  if (!Number.isFinite(left)) return null;
  return { left, top, width: right - left, height: bottom - top };
}

function ensureTicksLayer(cssW: number, cssH: number, dpr: number): CanvasRenderingContext2D | null {
  if (!ticksLayer) ticksLayer = window.document.createElement('canvas');
  const tw = Math.round(cssW * dpr);
  const th = Math.round(cssH * dpr);
  if (ticksLayer.width !== tw || ticksLayer.height !== th) {
    ticksLayer.width = tw;
    ticksLayer.height = th;
  }
  const ctx = ticksLayer.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function paintTicksToLayer(cssW: number, cssH: number, dpr: number) {
  const ctx = ensureTicksLayer(cssW, cssH, dpr);
  if (!ctx || !ticksLayer) return;
  const colors = palette;
  const view = viewport.view;
  const zoom = view.zoom > 0 ? view.zoom : 0.02;
  const thickness = prefs.prefs.rulerThickness;
  const isTop = props.orientation === 'top';
  const unit: StudioUnit = prefs.prefs.unit;

  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, cssW, cssH);

  const steps = computeSteps(zoom);
  const worldFrom = isTop ? (0 - view.x) / zoom : (0 - view.y) / zoom;
  const worldTo = isTop ? (cssW - view.x) / zoom : (cssH - view.y) / zoom;
  const { minorCount, majorCount } = visibleTicks({ from: worldFrom, to: worldTo }, steps, {
    minor: minorBuf,
    major: majorBuf
  });
  const toScreen = (w: number) => (isTop ? worldToScreenX(w, view) : worldToScreenY(w, view));

  const minorPath = new Path2D();
  const midPath = new Path2D();
  const majorStep = steps.majorStep;
  const midStep = majorStep / 2;
  for (let i = 0; i < minorCount; i += 1) {
    const s = crisp(toScreen(minorBuf[i]));
    // 中刻度：主刻度之间的一半位置（仅当 main 细分网格能整除时出现），长度介于次/主之间，
    // 让标尺有「细线分隔」的层次感。20260930-chenweihua（面板UI精致化 T6）
    const v = minorBuf[i];
    const isMid =
      Math.abs(v / midStep - Math.round(v / midStep)) < 1e-3 &&
      Math.abs(v / majorStep - Math.round(v / majorStep)) > 1e-3;
    if (isTop) {
      if (isMid) {
        midPath.moveTo(s, thickness);
        midPath.lineTo(s, thickness - 6);
      } else {
        minorPath.moveTo(s, thickness);
        minorPath.lineTo(s, thickness - 4);
      }
    } else if (isMid) {
      midPath.moveTo(thickness, s);
      midPath.lineTo(thickness - 6, s);
    } else {
      minorPath.moveTo(thickness, s);
      minorPath.lineTo(thickness - 4, s);
    }
  }
  ctx.strokeStyle = colors.tick;
  ctx.lineWidth = 1;
  ctx.stroke(minorPath);
  ctx.strokeStyle = colors.tick;
  ctx.globalAlpha = 0.82;
  ctx.stroke(midPath);
  ctx.globalAlpha = 1;

  const majorPath = new Path2D();
  ctx.fillStyle = colors.text;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textBaseline = isTop ? 'top' : 'middle';
  ctx.textAlign = isTop ? 'center' : 'right';
  for (let i = 0; i < majorCount; i += 1) {
    const world = majorBuf[i];
    const s = crisp(toScreen(world));
    const label = formatUnitLabel({ worldPx: world, unit, zoom, formatPxLabel: formatLabel });
    if (isTop) {
      majorPath.moveTo(s, thickness);
      majorPath.lineTo(s, thickness - 8);
      ctx.fillText(label, s, 2);
    } else {
      majorPath.moveTo(thickness, s);
      majorPath.lineTo(thickness - 8, s);
      ctx.save();
      ctx.translate(2, s);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }
  ctx.strokeStyle = colors.tick;
  ctx.stroke(majorPath);

  const union = selectionUnion();
  if (union) {
    ctx.fillStyle = colors.accentWeak;
    if (isTop) {
      const x0 = toScreen(union.left);
      const x1 = toScreen(union.left + union.width);
      ctx.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), 3);
    } else {
      const y0 = toScreen(union.top);
      const y1 = toScreen(union.top + union.height);
      ctx.fillRect(0, Math.min(y0, y1), 3, Math.abs(y1 - y0));
    }
  }

  ctx.strokeStyle = colors.border;
  ctx.beginPath();
  if (isTop) {
    ctx.moveTo(0, crisp(thickness - 1));
    ctx.lineTo(cssW, crisp(thickness - 1));
  } else {
    ctx.moveTo(crisp(thickness - 1), 0);
    ctx.lineTo(crisp(thickness - 1), cssH);
  }
  ctx.stroke();
}

function paintGuideMarks(p: {
  ctx: CanvasRenderingContext2D;
  isTop: boolean;
  thickness: number;
  toScreen: (w: number) => number;
}) {
  if (!prefs.prefs.guidesVisible) return;
  const { ctx, isTop, thickness, toScreen } = p;
  ctx.fillStyle = palette.guideMark;
  const tr = guides.transient;
  for (const g of guides.pageGuides) {
    const hideOrigin = Boolean(tr?.id === g.id && !tr.copying);
    const match = (isTop && g.axis === 'y') || (!isTop && g.axis === 'x');
    if (!hideOrigin && match) {
      const s = crisp(toScreen(g.position));
      if (isTop) ctx.fillRect(s - 1, thickness - 6, 2, 6);
      else ctx.fillRect(thickness - 6, s - 1, 6, 2);
    }
  }
  if (tr) {
    const match = (isTop && tr.axis === 'y') || (!isTop && tr.axis === 'x');
    if (match) {
      const s = crisp(toScreen(tr.position));
      if (isTop) ctx.fillRect(s - 1, thickness - 6, 2, 6);
      else ctx.fillRect(thickness - 6, s - 1, 6, 2);
    }
  }
}

function paintPointerLine(ctx: CanvasRenderingContext2D, isTop: boolean, thickness: number) {
  const ptr = props.pointerLocal;
  if (!ptr) return;
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (isTop) {
    const x = crisp(ptr.x);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, thickness);
  } else {
    const y = crisp(ptr.y);
    ctx.moveTo(0, y);
    ctx.lineTo(thickness, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** 把离屏刻度层贴到可见 canvas，再画参考线标记 + 鼠标指示（轻量） */
function compositeToScreen() {
  const el = canvasEl.value;
  if (!el || !ticksLayer) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = el.clientWidth;
  const cssH = el.clientHeight;
  if (cssW <= 0 || cssH <= 0) return;
  const nextW = Math.round(cssW * dpr);
  const nextH = Math.round(cssH * dpr);
  if (el.width !== nextW || el.height !== nextH) {
    el.width = nextW;
    el.height = nextH;
  }
  const ctx = el.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, el.width, el.height);
  ctx.drawImage(ticksLayer, 0, 0);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const view = viewport.view;
  const thickness = prefs.prefs.rulerThickness;
  const isTop = props.orientation === 'top';
  const toScreen = (w: number) => (isTop ? worldToScreenX(w, view) : worldToScreenY(w, view));
  paintGuideMarks({ ctx, isTop, thickness, toScreen });
  paintPointerLine(ctx, isTop, thickness);
}

function paintTicksFrame() {
  rafTicks = 0;
  const el = canvasEl.value;
  if (!el) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = el.clientWidth;
  const cssH = el.clientHeight;
  if (cssW <= 0 || cssH <= 0) return;
  paintTicksToLayer(cssW, cssH, dpr);
  compositeToScreen();
}

function paintPointerFrame() {
  rafPointer = 0;
  // 刻度层尚未建好时走全量，避免首帧空白
  if (!ticksLayer) {
    requestTicksPaint();
    return;
  }
  compositeToScreen();
}

function requestTicksPaint() {
  if (rafTicks) return;
  rafTicks = requestAnimationFrame(paintTicksFrame);
}

function requestPointerPaint() {
  if (rafPointer || rafTicks) return;
  rafPointer = requestAnimationFrame(paintPointerFrame);
}

onMounted(() => {
  const el = canvasEl.value;
  if (!el) return;
  resolvePalette();
  observer = new ResizeObserver(() => requestTicksPaint());
  observer.observe(el);
  requestTicksPaint();
});

// 主题变 → 重读令牌 + 全量重绘
watch(
  () => prefs.resolvedTheme,
  () => {
    resolvePalette();
    requestTicksPaint();
  }
);

// 本轴相关视口 + 内容态 → 全量重绘刻度层（顶轴不盯 view.y，左轴不盯 view.x）
watch(
  () => {
    const isTop = props.orientation === 'top';
    return [
      isTop ? viewport.view.x : viewport.view.y,
      viewport.view.zoom,
      prefs.prefs.unit,
      prefs.prefs.rulerThickness,
      prefs.prefs.guidesVisible,
      selection.selectedIds.length,
      docStore.version,
      guides.pageGuides.length
    ] as const;
  },
  () => requestTicksPaint()
);

// 指针或参考线拖动瞬态 → 轻量合成（不重算阶梯、不读 CSS）
watch(
  () =>
    [
      props.pointerLocal?.x,
      props.pointerLocal?.y,
      guides.transient?.position,
      guides.transient?.id,
      guides.transient?.copying
    ] as const,
  () => requestPointerPaint()
);

onBeforeUnmount(() => {
  if (rafTicks) cancelAnimationFrame(rafTicks);
  if (rafPointer) cancelAnimationFrame(rafPointer);
  rafTicks = 0;
  rafPointer = 0;
  observer?.disconnect();
  observer = null;
  ticksLayer = null;
});

defineExpose({ requestDraw: requestTicksPaint });
</script>

<template>
  <canvas ref="canvasEl" class="studio-ruler-canvas" :class="`is-${orientation}`" />
</template>

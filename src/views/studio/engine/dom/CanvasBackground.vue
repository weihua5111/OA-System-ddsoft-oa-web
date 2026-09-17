<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 画布背景层：无 / 纯色 / 网格 / 线性渐变 / 径向渐变 / 背景图（用户需求第 3 条）。
 *
 * 依赖：core/paint.ts、types/paint.ts（仅类型）
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 必须挂在 `.world` 内、节点之前，并铺满画布逻辑尺寸 ——
 *      背景属于「画布内容」，要在缩放/平移时与节点严格同步。
 *      挂到 `.viewport` 上会让背景固定不动，缩放时看起来像「画布在背景上滑动」。
 *   2. 不参与命中（`pointer-events: none`）：否则点空白会被背景层吃掉，
 *      框选与「点空白清空选中」会一起失效。
 *   3. 背景图必须拆成两层（底色 + 图片层），原因见 core/paint.ts 的 BackgroundLayers ——
 *      单元素上的 `opacity` 会连底色一起变透明，用户设置的底色就永远看不到。
 *   4. 本组件只按 props 渲染，不访问 store：同一份数据在缩略图、
 *      预览态与白板态都要复用，绑上 store 就只能用在编辑器里。
 */

import { computed } from 'vue';
import type { CanvasBackground } from '../../types/paint';
import { backgroundLayers } from '../../core/paint';

const props = defineProps<{
  background: CanvasBackground;
  /** 画布逻辑尺寸（世界坐标）。背景层与它等大，铺满整块画布 */
  width: number;
  height: number;
  /**
   * 当前缩放比。只影响网格线宽 —— 网格线要恒定 1 屏幕像素，
   * 而它画在世界层里会跟着缩放，所以宽度必须按 1/zoom 反比换算。
   */
  zoom: number;
}>();

defineOptions({ name: 'StudioCanvasBackground' });

const layers = computed(() => backgroundLayers(props.background, props.zoom));

const boxStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

const imageStyle = computed(() => {
  const image = layers.value.image;
  if (!image) return {};
  return {
    opacity: String(image.opacity),
    backgroundImage: `url(${image.url})`,
    ...image.style
  };
});
</script>

<template>
  <div class="studio-bg" :style="[boxStyle, layers.base]" aria-hidden="true">
    <div v-if="layers.image" class="studio-bg__image" :style="imageStyle" />
  </div>
</template>

<script lang="ts" setup>
/**
 * 2026-09-15 chenweihua：单个装饰 Primitive DOM 节点
 */
import type { DomPrimitiveItem } from './buildPrimitivesFromData';

defineProps<{
  item: DomPrimitiveItem;
}>();
</script>

<template>
  <div class="dom-primitive-item" :data-prim-kind="item.kind" :style="item.style">
    <div
      v-if="item.kind === 'text'"
      class="prim-text"
      :style="{
        width: '100%',
        height: '100%',
        color: item.color || '#333',
        fontSize: `${item.fontSize || 16}px`,
        fontFamily: item.fontFamily || 'sans-serif',
        fontWeight: item.fontWeight as any,
        fontStyle: item.fontStyle,
        textAlign: (item.textAlign as any) || 'left',
        lineHeight: item.lineHeight || 1.16,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        overflow: 'hidden'
      }"
    >
      {{ item.text }}
    </div>

    <img v-else-if="item.kind === 'image' && item.src" class="prim-image" :src="item.src" alt="" draggable="false" />

    <div
      v-else-if="item.kind === 'rect' || item.kind === 'circle'"
      class="prim-shape"
      :style="{ width: '100%', height: '100%', overflow: 'visible' }"
    >
      <!-- 2026-09-16 chenweihua：SVG 描边居中，与 Fabric stroke 同像素；禁 CSS border（会吃内容区变粗） -->
      <svg
        class="prim-svg"
        width="100%"
        height="100%"
        :viewBox="`0 0 ${parseFloat(item.style.width) || 1} ${parseFloat(item.style.height) || 1}`"
        preserveAspectRatio="none"
      >
        <rect
          v-if="item.kind === 'rect'"
          :x="0"
          :y="0"
          :width="parseFloat(item.style.width) || 1"
          :height="parseFloat(item.style.height) || 1"
          :rx="item.borderRadius ? parseFloat(item.borderRadius) : 0"
          :ry="item.borderRadius ? parseFloat(item.borderRadius) : 0"
          :fill="item.fill && item.fill !== 'transparent' ? item.fill : 'none'"
          :stroke="item.strokeWidth && item.stroke ? item.stroke : 'none'"
          :stroke-width="item.strokeWidth || 0"
        />
        <ellipse
          v-else
          :cx="(parseFloat(item.style.width) || 1) / 2"
          :cy="(parseFloat(item.style.height) || 1) / 2"
          :rx="(parseFloat(item.style.width) || 1) / 2"
          :ry="(parseFloat(item.style.height) || 1) / 2"
          :fill="item.fill && item.fill !== 'transparent' ? item.fill : 'none'"
          :stroke="item.strokeWidth && item.stroke ? item.stroke : 'none'"
          :stroke-width="item.strokeWidth || 0"
        />
      </svg>
    </div>

    <svg
      v-else-if="item.kind === 'path' && item.svgD"
      class="prim-svg"
      width="100%"
      height="100%"
      :viewBox="`0 0 ${parseFloat(item.style.width) || 1} ${parseFloat(item.style.height) || 1}`"
      preserveAspectRatio="none"
    >
      <g
        :transform="`translate(${
          -(item.pathOffsetX || 0) + (parseFloat(item.style.width) || 0) / 2
        }, ${-(item.pathOffsetY || 0) + (parseFloat(item.style.height) || 0) / 2})`"
      >
        <path
          :d="item.svgD"
          :fill="item.fill && item.fill !== '' ? item.fill : 'none'"
          :stroke="item.stroke || 'none'"
          :stroke-width="item.strokeWidth || 0"
        />
      </g>
    </svg>

    <svg
      v-else-if="item.kind === 'line' && item.svgPoints"
      class="prim-svg"
      width="100%"
      height="100%"
      :viewBox="`0 0 ${parseFloat(item.style.width) || 1} ${parseFloat(item.style.height) || 1}`"
      preserveAspectRatio="none"
    >
      <polyline
        :points="item.svgPoints"
        fill="none"
        :stroke="item.stroke || '#333'"
        :stroke-width="item.strokeWidth || 1"
        :stroke-dasharray="item.strokeDashArray"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </div>
</template>

<style lang="scss" scoped>
.dom-primitive-item {
  pointer-events: auto;
}

.prim-image {
  width: 100%;
  height: 100%;
  object-fit: fill;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
}

.prim-svg {
  display: block;
  overflow: visible;
}
</style>

<!-- 20260327-陈伟华-设计编辑器首屏骨架屏：顶栏+ 左侧栏（工具栏 + 素材区）+ 中央画布 + 右侧属性区，缓释数据/画布加载等待 -->
<script lang="ts" setup></script>

<template>
  <div class="editor-page-skeleton" aria-hidden="true">
    <div class="skel-top">
      <div class="skel-bar skel-bar-w-sm" />
      <div class="skel-bar skel-bar-w-md" />
      <div class="skel-top-actions">
        <div v-for="i in 3" :key="i" class="skel-pill" />
      </div>
    </div>
    <div class="skel-body">
      <div class="skel-left">
        <div class="skel-rail">
          <div v-for="i in 3" :key="i" class="skel-rail-item" />
        </div>
        <div class="skel-left-panel">
          <div class="skel-line skel-line-lg" />
          <div class="skel-line skel-line-md" />
          <div class="skel-grid">
            <div v-for="i in 9" :key="i" class="skel-cell" />
          </div>
        </div>
      </div>
      <div class="skel-center">
        <div class="skel-canvas" />
      </div>
      <div class="skel-right">
        <div class="skel-row-tabs">
          <div class="skel-pill skel-pill-wide" />
          <div class="skel-pill" />
        </div>
        <div
          v-for="n in 10"
          :key="n"
          class="skel-line"
          :style="{ width: n % 6 === 0 ? '92%' : `${72 + (n % 4) * 6}%` }"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.editor-page-skeleton {
  position: absolute;
  inset: 0;
  z-index: 9998;
  display: flex;
  flex-direction: column;
  background: #f5f5f7;
  border-radius: 0;
  overflow: hidden;
  pointer-events: none;
}

.skel-top {
  height: 39px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px 0 12px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  background: #ffffff;
}

.skel-top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.skel-body {
  flex: 1;
  min-height: 0;
  display: flex;
}

.skel-left {
  position: relative;
  display: flex;
  flex-shrink: 0;
  width: 260px;
  max-width: 38vw;
  min-width: 200px;
  border-right: 1px solid rgba(0, 0, 0, 0.06);
  background: #fff;
}

.skel-rail {
  width: 44px;
  flex-shrink: 0;
  border-right: 1px solid rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 10px;
  gap: 12px;
}

.skel-rail-item {
  width: 28px;
  height: 28px;
  border-radius: 6px;
}

.skel-left-panel {
  flex: 1;
  min-width: 0;
  padding: 12px 10px 12px 12px;
}

.skel-center {
  flex: 1;
  min-width: 0;
  padding: 12px;
  display: flex;
  align-items: stretch;
  justify-content: center;
  background: #ececec;
}

.skel-canvas {
  flex: 1;
  /* 20260914-chenweihua-Apple 扁平化：画布占位圆角 12px，更接近真实画布质感 */
  border-radius: 12px;
  background: #e0e0e0;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.04);
}

.skel-right {
  width: 280px;
  flex-shrink: 0;
  max-width: 34vw;
  min-width: 220px;
  border-left: 1px solid rgba(0, 0, 0, 0.06);
  padding: 14px 12px;
  background: #fff;
}

.skel-row-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.skel-bar {
  height: 14px;
  /* 20260914-chenweihua-Apple 扁平化：骨架块圆角 4px -> 6px，更柔和 */
  border-radius: 6px;
}

.skel-bar-w-sm {
  width: 72px;
}

.skel-bar-w-md {
  flex: 1;
  max-width: 180px;
  margin: 0 12px;
}

.skel-pill {
  width: 52px;
  height: 18px;
  /* 20260914-chenweihua-Apple 扁平化：骨架块圆角 4px -> 6px，更柔和 */
  border-radius: 6px;
}

.skel-pill-wide {
  width: 72px;
}

.skel-line {
  height: 11px;
  /* 20260914-chenweihua-Apple 扁平化：骨架块圆角 4px -> 6px，更柔和 */
  border-radius: 6px;
  margin-bottom: 10px;
}

.skel-line-lg {
  width: 88%;
  height: 14px;
  margin-bottom: 10px;
}

.skel-line-md {
  width: 65%;
  height: 11px;
  margin-bottom: 14px;
}

.skel-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.skel-cell {
  aspect-ratio: 1;
  border-radius: 6px;
}

.skel-bar,
.skel-pill,
.skel-rail-item,
.skel-line,
.skel-cell,
.skel-canvas {
  /* 20260914-chenweihua-Apple 扁平化：骨架灰块渐变更浅更柔 + 1.6s 舒缓 shimmer */
  background: linear-gradient(90deg, #e8e8ed 25%, #d1d1d6 50%, #e8e8ed 75%);
  background-size: 200% 100%;
  animation: editor-skel-shimmer 1.6s ease-in-out infinite;
}

@keyframes editor-skel-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>

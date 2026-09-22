<script setup lang="ts">
/**
 * 调试 HUD：对象/裁剪/批次/空间索引/吸附候选计数。
 *
 * 20260922-chenweihua
 * 依赖：无
 * 被依赖：editor/index.vue
 * 约束：纯展示；数据由外壳传入，本组件不采 rAF。
 */

defineOptions({ name: 'StudioDebugHud' });

defineProps<{
  objectCount: number;
  visibleCount: number;
  renderCount: number;
  batchCap: number;
  spatialSize: number;
  spatialCells: number;
  snapCandidates: number;
  zoomPercent: number;
}>();
</script>

<template>
  <aside class="studio-debug-hud" aria-label="调试面板">
    <header class="studio-debug-hud__head">
      <span class="i-lucide-bug" aria-hidden="true" />
      <span>debug=1</span>
    </header>
    <dl class="studio-debug-hud__grid">
      <div class="studio-debug-hud__row">
        <dt>对象</dt>
        <dd>{{ objectCount }}</dd>
      </div>
      <div class="studio-debug-hud__row">
        <dt>可见</dt>
        <dd>{{ visibleCount }}</dd>
      </div>
      <div class="studio-debug-hud__row">
        <dt>渲染</dt>
        <dd>{{ renderCount }} / {{ batchCap }}</dd>
      </div>
      <div class="studio-debug-hud__row">
        <dt>空间索引</dt>
        <dd>{{ spatialSize }} 物 / {{ spatialCells }} 格</dd>
      </div>
      <div class="studio-debug-hud__row">
        <dt>吸附候选</dt>
        <dd>{{ snapCandidates }}</dd>
      </div>
      <div class="studio-debug-hud__row">
        <dt>缩放</dt>
        <dd>{{ zoomPercent }}%</dd>
      </div>
    </dl>
    <p class="studio-debug-hud__hint">青=格子 · 紫=候选 · 黄=裁剪框</p>
  </aside>
</template>

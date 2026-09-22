<script setup lang="ts">
/**
 * 性能面板浮层：FPS / 帧耗时 / 渲染 / 内存 / DOM / 对象数。
 *
 * 20260922-chenweihua
 * 依赖：core/perfMonitor.ts（PerfSnapshot）
 * 被依赖：editor/index.vue
 * 约束：只展示 shallowRef 快照；不自己采 rAF（采样在 usePerfPanel）。
 */

import { computed } from 'vue';
import type { PerfSnapshot } from '../core/perfMonitor';

defineOptions({ name: 'StudioPerfPanel' });

const props = defineProps<{
  snapshot: PerfSnapshot;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const fpsClass = computed(() => {
  const fps = props.snapshot.fps;
  if (fps >= 55) return 'is-good';
  if (fps >= 30) return 'is-warn';
  return 'is-bad';
});

const memoryText = computed(() => {
  const mb = props.snapshot.memoryMb;
  return mb == null ? '—' : `${mb.toFixed(1)} MB`;
});
</script>

<template>
  <aside class="studio-perf" role="status" aria-live="polite" aria-label="性能面板">
    <header class="studio-perf__head">
      <span class="i-lucide-gauge studio-perf__icon" aria-hidden="true" />
      <span class="studio-perf__title">性能</span>
      <kbd class="studio-perf__chord">Shift+3</kbd>
      <button type="button" class="studio-perf__close" title="关闭性能面板" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </header>
    <dl class="studio-perf__grid">
      <div class="studio-perf__row">
        <dt>FPS</dt>
        <dd :class="fpsClass">{{ snapshot.fps.toFixed(1) }}</dd>
      </div>
      <div class="studio-perf__row">
        <dt>帧耗时</dt>
        <dd>{{ snapshot.frameMs.toFixed(1) }} ms</dd>
      </div>
      <div class="studio-perf__row">
        <dt>渲染</dt>
        <dd>{{ snapshot.renderMs.toFixed(1) }} ms</dd>
      </div>
      <div class="studio-perf__row">
        <dt>内存</dt>
        <dd>{{ memoryText }}</dd>
      </div>
      <div class="studio-perf__row">
        <dt>对象</dt>
        <dd>{{ snapshot.objectCount }}</dd>
      </div>
      <div class="studio-perf__row">
        <dt>节点 DOM</dt>
        <dd>{{ snapshot.studioDomNodes }}</dd>
      </div>
      <div class="studio-perf__row">
        <dt>世界 DOM</dt>
        <dd>{{ snapshot.domNodes }}</dd>
      </div>
    </dl>
  </aside>
</template>

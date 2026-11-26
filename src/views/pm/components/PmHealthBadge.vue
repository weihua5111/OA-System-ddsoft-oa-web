<script setup lang="ts">
// 20261127-chenweihua：RAG 健康度徽章，点击弹出可解释明细（由父级处理 detail 事件）
import { computed } from 'vue';

const props = defineProps<{ health?: string; manual?: string }>();
const emit = defineEmits<{ (e: 'detail'): void }>();

const label = computed(() => {
  switch (props.health) {
    case 'red':
      return '风险';
    case 'yellow':
      return '预警';
    default:
      return '健康';
  }
});
const color = computed(() => {
  switch (props.health) {
    case 'red':
      return 'rgb(var(--error-color))';
    case 'yellow':
      return 'rgb(var(--warning-color))';
    default:
      return 'rgb(var(--success-color))';
  }
});
</script>

<template>
  <button class="pm-health" type="button" :title="manual === '1' ? '人工覆写' : '系统评估'" @click="emit('detail')">
    <span class="pm-health-dot" :style="{ background: color }" />
    <span>{{ label }}</span>
    <span v-if="manual === '1'" class="pm-health-manual">人工</span>
  </button>
</template>

<style scoped>
.pm-health {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: var(--app-radius);
  background: rgb(var(--container-bg-color));
  color: rgb(var(--base-text-color));
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s;
}
.pm-health:hover {
  border-color: rgb(var(--primary-color));
}
.pm-health-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.pm-health-manual {
  color: rgb(var(--base-text-color) / 0.6);
}
</style>

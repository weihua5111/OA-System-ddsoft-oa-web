<script setup lang="ts">
import { computed } from 'vue';
import { NCard } from 'naive-ui';

const props = defineProps<{
  title: string;
  subtitle?: string;
  extra?: 'small' | string;
}>();
const height = computed(() => (props.extra === 'small' ? '278px' : '328px'));
</script>

<template>
  <NCard class="chart-card enterprise-card" :bordered="false">
    <template #header>
      <div class="chart-head">
        <div class="chart-head-title">
          <span class="chart-title">{{ title }}</span>
          <span v-if="subtitle" class="chart-subtitle">{{ subtitle }}</span>
        </div>
        <div class="chart-head-extra">
          <slot name="extra" />
        </div>
      </div>
    </template>
    <div class="chart-body" :style="{ height }">
      <slot />
    </div>
  </NCard>
</template>

<style scoped>
.chart-card :deep(.n-card-header) {
  padding: 14px 18px 8px !important;
}
.chart-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
.chart-head-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  flex-wrap: wrap;
}
.chart-title {
  font-size: 14.5px;
  font-weight: 650;
  color: var(--ink);
  letter-spacing: -0.01em;
}
.chart-subtitle {
  font-size: 11.5px;
  color: var(--ink-muted);
}
.chart-head-extra {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.chart-card :deep(.n-card__content) {
  padding: 4px 14px 12px;
}
.chart-body {
  width: 100%;
}
</style>

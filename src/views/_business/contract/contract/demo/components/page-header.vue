<script setup lang="ts">
import { NButton, NIcon, NSpace } from 'naive-ui';
import { SyncOutlined } from '@vicons/antd';

export interface PageHeaderAction {
  label: string;
  key: string;
  type?: 'primary' | 'default' | 'error' | 'success';
  disabled?: boolean;
}

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    kicker?: string;
    actions?: PageHeaderAction[];
    refresh?: boolean;
  }>(),
  { refresh: true }
);
const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'action', key: string): void;
}>();
</script>

<template>
  <div class="page-header">
    <div class="ph-main">
      <div v-if="kicker" class="ph-kicker">{{ kicker }}</div>
      <h1 class="ph-title">{{ title }}</h1>
      <p v-if="subtitle" class="ph-subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions || $slots.default || actions?.length" class="ph-actions">
      <slot name="actions">
        <NSpace :size="8">
          <NButton
            v-for="a in actions"
            :key="a.key"
            size="small"
            :type="a.type ?? 'default'"
            :disabled="a.disabled"
            @click="emit('action', a.key)"
          >
            {{ a.label }}
          </NButton>
          <slot />
          <NButton
            v-if="refresh && !actions?.some(a => a.key === 'refresh')"
            size="small"
            secondary
            @click="emit('refresh')"
          >
            <template #icon><NIcon :component="SyncOutlined" /></template>
            刷新
          </NButton>
        </NSpace>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding: 4px 0 16px;
  flex-wrap: wrap;
}
.ph-main {
  min-width: 0;
}
.ph-kicker {
  color: var(--brand);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  margin-bottom: 6px;
  text-transform: uppercase;
}
.ph-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: -0.02em;
  line-height: 1.25;
}
.ph-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--ink-muted);
  line-height: 1.55;
}
.ph-actions {
  display: flex;
  align-items: center;
}
</style>

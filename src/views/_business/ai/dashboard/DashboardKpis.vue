<script setup lang="ts">
/**
 * AI 工作台 KPI 卡片区。20261228-chenweihua：参考伙伴工作台四卡布局，语义色只用于图标与悬停描边。
 */
import { useRouter } from 'vue-router';
import type { KpiItem } from './types';

defineProps<{ items: KpiItem[] }>();
defineOptions({ name: 'AiDashboardKpis' });

const router = useRouter();

const icons: Record<KpiItem['icon'], string> = {
  agent:
    'M12 2a4 4 0 0 1 4 4v1h1a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3h1V6a4 4 0 0 1 4-4M9 12v2M15 12v2M9 18h6',
  run: 'M5 3v18M19 3v18M5 7h14M5 17h14M9 12l2 2 4-4',
  token: 'M12 3v18M5 8l7-5 7 5M5 16l7 5 7-5',
  approval: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  chat: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'
};

function open(item: KpiItem): void {
  if (item.to) router.push(item.to);
}
</script>

<template>
  <section class="kpi-grid">
    <button
      v-for="k in items"
      :key="k.label"
      type="button"
      class="kpi"
      :class="[`tone-${k.tone}`, { 'is-static': !k.to }]"
      :disabled="!k.to"
      @click="open(k)"
    >
      <div class="kpi-icon">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="icons[k.icon]" />
        </svg>
      </div>
      <div class="kpi-body">
        <!-- 20261229-chenweihua：标题与补充信息同一行，数值独占下一行，四张 KPI 卡片保持统一 -->
        <div class="kpi-head">
          <div class="kpi-label">{{ k.label }}</div>
          <div class="kpi-sub">{{ k.sub }}</div>
        </div>
        <div class="kpi-value">
          {{ k.value }}
          <em>{{ k.unit }}</em>
        </div>
      </div>
    </button>
  </section>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 16px;
}
.kpi {
  --sc: var(--pv-text);
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 18px 20px;
  text-align: left;
  cursor: pointer;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.tone-primary {
  --sc: var(--pv-primary);
}
.tone-success {
  --sc: var(--pv-success);
}
.tone-info {
  --sc: var(--pv-info);
}
.tone-warning {
  --sc: var(--pv-warning);
}
.tone-danger {
  --sc: var(--pv-error);
}
.kpi:hover:not(:disabled) {
  border-color: var(--sc);
  box-shadow: 0 2px 10px rgb(var(--base-text-color) / 0.08);
}
.kpi:disabled {
  cursor: default;
}
.kpi-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 42px;
  height: 42px;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
  border-radius: 10px;
}
.kpi-body {
  flex: 1;
  min-width: 0;
}
.kpi-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  margin-bottom: 4px;
}
.kpi-label {
  flex: 0 0 auto;
  max-width: 50%;
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.kpi-value {
  overflow: hidden;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.kpi-value em {
  margin-left: 4px;
  font-size: 12px;
  font-style: normal;
  font-weight: 400;
  color: var(--pv-muted);
}
.kpi-sub {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  text-align: right;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>

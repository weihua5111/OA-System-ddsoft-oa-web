<script setup lang="ts">
// 20261113-chenweihua：伙伴域统一统计卡片（图标块 + 数值 + 标签），替代原先的胶囊式 stat-row。
// 依赖：naive-ui NCard、全局 SvgIcon（mdi）。被依赖：各列表页顶部指标区。
// 约束：点击行为交给父级 @click（透传到 NCard 根节点），本组件不内置事件，
//       免得「只做展示」的卡片也要背一个 emit 声明。
import type { PvStatTone } from '../demo/theme';

withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    icon?: string;
    tone?: PvStatTone;
    active?: boolean;
    clickable?: boolean;
  }>(),
  { icon: '', tone: 'default', active: false, clickable: false }
);
</script>

<template>
  <NCard
    class="pv-stat-card"
    :class="[`tone-${tone}`, { 'is-active': active, 'is-clickable': clickable }]"
    hoverable
    :bordered="false"
    size="small"
  >
    <div class="stat-content">
      <div v-if="icon" class="stat-icon">
        <SvgIcon :icon="icon" />
      </div>
      <div class="stat-info">
        <div class="stat-value">{{ value }}</div>
        <div class="stat-label">{{ label }}</div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
/*
主色收在一个 --sc 上：数值、图标块底色、选中描边都从它派生，
新增一种 tone 只要多写一行 --sc，不用重复整套样式。
*/
.pv-stat-card {
  --sc: var(--pv-text);
  height: 100%;
  border-radius: 10px;
  border: 1px solid var(--pv-border-soft);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.pv-stat-card.is-clickable {
  cursor: pointer;
}

.tone-primary {
  --sc: var(--pv-primary);
}
.tone-success {
  --sc: var(--pv-success);
}
.tone-warning {
  --sc: var(--pv-warning);
}
.tone-danger {
  --sc: var(--pv-error);
}
.tone-info {
  --sc: var(--pv-info);
}

/* 选中态：描边走主色，让「点卡片筛状态」这件事在界面上有落点 */
.pv-stat-card.is-active {
  border-color: var(--sc);
  background: color-mix(in srgb, var(--sc) 7%, transparent);
}

.stat-content {
  display: flex;
  gap: 12px;
  align-items: center;
}

.stat-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 40px;
  height: 40px;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
  border-radius: 10px;
  font-size: 20px;
}

.stat-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.stat-value {
  font-size: 21px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--sc);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-label {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>

<script setup lang="ts">
// 20261218-chenweihua：会议中心统计卡片（左侧色块线性图标 + 标签/大数字/副文案 + 右上角淡色圆斑）。
// 依赖：McIcon。被依赖：reservation.vue、dashboard.vue、task.vue。
// 约束：配色全部取自系统主题令牌（primary/info/success/warning/error），不写死语义色；切换主题/明暗自动跟随。
import McIcon, { type McIconName } from './McIcon.vue';

withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    sub?: string;
    icon: McIconName;
    tone?: StatTone;
  }>(),
  { tone: 'primary', sub: '' }
);

defineOptions({ name: 'McStatCard' });

type StatTone = 'primary' | 'info' | 'success' | 'warning' | 'error';
</script>

<template>
  <div class="mc-stat-card" :class="`tone-${tone}`">
    <span class="stat-icon"><McIcon :name="icon" :size="21" :stroke-width="1.7" /></span>
    <div class="stat-body">
      <span class="stat-label">{{ label }}</span>
      <strong class="stat-value">{{ value }}</strong>
      <span v-if="sub" class="stat-sub">{{ sub }}</span>
    </div>
  </div>
</template>

<style scoped>
.mc-stat-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding: 16px 18px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 12px;
  background: var(--mc-surface);
  box-shadow: 0 1px 2px rgb(var(--base-text-color) / 0.04);
  overflow: hidden;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}
.mc-stat-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgb(var(--base-text-color) / 0.08);
  border-color: var(--tone-border);
}
/* 右上角淡色圆斑：参考图里的 quarter-circle 装饰，纯装饰不可点 */
.mc-stat-card::after {
  content: '';
  position: absolute;
  top: -30px;
  right: -24px;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: var(--tone-soft);
  pointer-events: none;
}
.stat-icon {
  position: relative;
  z-index: 1;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--tone-soft);
  color: var(--tone);
}
.stat-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.stat-label {
  font-size: 12px;
  color: var(--mc-muted);
  line-height: 1.3;
}
.stat-value {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.3px;
  color: var(--mc-text);
  font-variant-numeric: tabular-nums;
}
.stat-sub {
  font-size: 11px;
  color: var(--mc-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tone-primary {
  --tone: rgb(var(--primary-color));
  --tone-soft: rgb(var(--primary-color) / 0.12);
  --tone-border: rgb(var(--primary-color) / 0.28);
}
.tone-info {
  --tone: rgb(var(--info-color));
  --tone-soft: rgb(var(--info-color) / 0.12);
  --tone-border: rgb(var(--info-color) / 0.28);
}
.tone-success {
  --tone: rgb(var(--success-color));
  --tone-soft: rgb(var(--success-color) / 0.13);
  --tone-border: rgb(var(--success-color) / 0.3);
}
.tone-warning {
  --tone: rgb(var(--warning-color));
  --tone-soft: rgb(var(--warning-color) / 0.14);
  --tone-border: rgb(var(--warning-color) / 0.32);
}
.tone-error {
  --tone: rgb(var(--error-color));
  --tone-soft: rgb(var(--error-color) / 0.12);
  --tone-border: rgb(var(--error-color) / 0.28);
}
</style>

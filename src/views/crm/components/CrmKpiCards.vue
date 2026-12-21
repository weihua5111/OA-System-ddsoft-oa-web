<script setup lang="ts">
/**
 * CRM 通用统计卡片组
 * 20261221-chenweihua：统一 CRM 各页面顶部统计卡片为 /pm/index 的 KPI 卡片风格
 * （白底、细边框、左侧图标块、右上角圆形色块装饰、悬停抬升）
 */
import { NIcon, NSpin } from 'naive-ui';
import type { CrmKpiItem } from './kpi';

withDefaults(
  defineProps<{
    /** 卡片数据列表 */
    items: CrmKpiItem[];
    /** 加载状态 */
    loading?: boolean;
    /** 每行列数（默认 4，与 /pm/index 一致） */
    cols?: number;
  }>(),
  {
    loading: false,
    cols: 4
  }
);

const emit = defineEmits<{
  /** 点击可交互卡片时回传 key */
  (e: 'select', key: string): void;
}>();

/** 点击卡片：仅可点击卡片触发事件 */
function handleClick(item: CrmKpiItem) {
  if (item.clickable) emit('select', item.key);
}

/** 进度条宽度：限制在 0-100 之间 */
function getPercent(item: CrmKpiItem): string {
  const value = Math.min(100, Math.max(0, item.percent ?? 0));
  return `${value}%`;
}
</script>

<template>
  <div class="kpi-grid">
    <NSpin :show="loading" size="small">
      <!-- 列数由 CSS 变量控制，保持与 /pm/index 相同的栅格间距 -->
      <div class="kpi-grid-inner" :class="`cols-${cols}`" :style="{ '--kpi-cols': cols }">
        <component
          :is="item.clickable ? 'button' : 'div'"
          v-for="item in items"
          :key="item.key"
          :type="item.clickable ? 'button' : undefined"
          class="kpi"
          :class="[`tone-${item.tone || 'primary'}`, { 'is-clickable': item.clickable }]"
          @click="handleClick(item)"
        >
          <!-- 顶部主体：左侧图标 + 右侧指标文本，与 /pm/index 一致 -->
          <div class="kpi-main">
            <span v-if="item.icon" class="kpi-icon">
              <NIcon :size="22"><component :is="item.icon" /></NIcon>
            </span>
            <span class="kpi-body">
              <span class="kpi-label">{{ item.label }}</span>
              <span class="kpi-value" :title="String(item.value)">{{ item.value }}</span>
              <span v-if="item.sub" class="kpi-sub" :title="item.sub">{{ item.sub }}</span>
              <!-- 可选进度条（如预测置信度） -->
              <span v-if="item.percent !== undefined" class="kpi-progress">
                <span class="kpi-progress-bar" :style="{ width: getPercent(item) }"></span>
              </span>
            </span>
          </div>
          <!-- 可选扩展区（工作台迷你趋势图） -->
          <div v-if="$slots.default" class="kpi-extra">
            <slot :item="item" />
          </div>
        </component>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.kpi-grid-inner {
  display: grid;
  grid-template-columns: repeat(var(--kpi-cols, 4), minmax(0, 1fr));
  gap: 16px;
}

.kpi {
  --sc: var(--pv-text);

  position: relative;
  display: flex;
  flex-direction: column;
  padding: 18px;
  overflow: hidden;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: default;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}

/* 右上角圆形色块装饰（与 /pm/index 一致） */
.kpi::after {
  position: absolute;
  top: -34px;
  right: -34px;
  width: 104px;
  height: 104px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--sc) 10%, transparent);
  content: '';
  pointer-events: none;
}

.kpi.is-clickable {
  cursor: pointer;
}

.kpi:hover {
  border-color: var(--sc);
  box-shadow: 0 6px 18px rgb(var(--base-text-color) / 0.1);
  transform: translateY(-1px);
}

.kpi-main {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.tone-primary {
  --sc: var(--pv-primary);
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

.kpi-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 10px;
  display: grid;
  place-items: center;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
}

.kpi-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}

.kpi-value {
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kpi-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kpi-progress {
  margin-top: 8px;
  width: 100%;
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--pv-fill);
}

.kpi-progress-bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--sc);
  transition: width 0.3s;
}

.kpi-extra {
  margin-top: 12px;
  min-width: 0;
}

/* 响应式：4 列与 /pm/index 保持一致，5/6 列按屏幕宽度逐级收敛 */
@media (max-width: 1400px) {
  .kpi-grid-inner.cols-5,
  .kpi-grid-inner.cols-6 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 1180px) {
  .kpi-grid-inner.cols-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 900px) {
  .kpi-grid-inner.cols-5,
  .kpi-grid-inner.cols-6 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .kpi-grid-inner {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

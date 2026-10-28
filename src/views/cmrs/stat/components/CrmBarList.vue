<script setup lang="ts">
/**
 * 统计条形图（纯 CSS）
 *
 * 20261026-chenweihua：用 CSS 条而不是引图表库 ——
 * 项目里虽然已有 echarts，但统计页要画的只是「几个类别的横向条」，
 * 为这个装一整套图表运行时（动态 import、尺寸监听、主题同步）不值当，
 * 纯 CSS 条还能跟着 Naive UI 的暗色主题走。
 */
import { computed } from 'vue';
import type { CrmBarItem } from './crmBar';

interface Props {
  /** 条目 */
  items: CrmBarItem[];
  /** 数值格式化 */
  formatter?: (value: number) => string;
}

const props = defineProps<Props>();

/** 条长的基准值：取最大值，全为 0 时按 1 兜底避免除零 */
const maxValue = computed(() => {
  const max = props.items.reduce((acc, item) => Math.max(acc, item.value), 0);
  return max > 0 ? max : 1;
});

function widthOf(value: number): string {
  const ratio = Math.max(0, Math.min(1, value / maxValue.value));
  return `${ratio * 100}%`;
}

function textOf(item: CrmBarItem): string {
  if (item.text !== undefined) return item.text;
  return props.formatter ? props.formatter(item.value) : String(item.value);
}
</script>

<template>
  <ul class="crm-bar-list">
    <li v-for="item in items" :key="item.label" class="crm-bar-list__item">
      <div class="crm-bar-list__head">
        <span class="crm-bar-list__label">{{ item.label }}</span>
        <span class="crm-bar-list__value">{{ textOf(item) }}</span>
      </div>
      <div class="crm-bar-list__track">
        <div class="crm-bar-list__fill" :style="{ width: widthOf(item.value) }" />
      </div>
      <p v-if="item.sub" class="crm-bar-list__sub">{{ item.sub }}</p>
    </li>
  </ul>
</template>

<style scoped>
.crm-bar-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.crm-bar-list__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.crm-bar-list__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.crm-bar-list__value {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
}

.crm-bar-list__track {
  height: 8px;
  margin-top: 4px;
  border-radius: 999px;
  background: rgba(128, 128, 128, 0.16);
  overflow: hidden;
}

.crm-bar-list__fill {
  height: 100%;
  border-radius: 999px;
  background: #2080f0;
  transition: width 0.2s ease;
}

.crm-bar-list__sub {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.55;
}
</style>

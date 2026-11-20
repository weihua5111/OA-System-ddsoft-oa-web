<!--
  20261006-chenweihua
  DynamicDataViewer — 动态数据展示
  简单的数据卡片，支持数值动画
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * DynamicDataViewer — 动态数据卡片
 */
import { computed } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { resolveBizList } from '../../../core/data/bizData';

interface DataItem {
  label: string;
  value: string | number;
  color?: string;
  trend?: number;
}

interface Props {
  config: BusinessComponentConfig & {
    items?: DataItem[];
  };
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 200
});

// 20261013-chenweihua：带类型守卫，避免配置写坏时把非数组丢给渲染层。
const dataItems = computed(() => resolveBizList<DataItem>(props.config, 'items'));
</script>

<template>
  <div class="dynamic-data-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <div v-for="item in dataItems" :key="item.label" class="dynamic-data-viewer__card">
      <span class="dynamic-data-viewer__label">{{ item.label }}</span>
      <span class="dynamic-data-viewer__value" :style="{ color: item.color }">
        {{ item.value }}
      </span>
      <span v-if="item.trend" class="dynamic-data-viewer__trend">
        <i :class="item.trend > 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down'" />
        {{ Math.abs(item.trend) }}%
      </span>
    </div>
  </div>
</template>

<style scoped>
.dynamic-data-viewer {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
  padding: 16px;
  width: 100%;
  height: 100%;
}
.dynamic-data-viewer__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
.dynamic-data-viewer__label {
  font-size: 13px;
  color: #6b7280;
}
.dynamic-data-viewer__value {
  font-size: 28px;
  font-weight: 700;
  color: #111827;
}
.dynamic-data-viewer__trend {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #10b981;
}
.dynamic-data-viewer__trend i {
  width: 14px;
  height: 14px;
}
</style>

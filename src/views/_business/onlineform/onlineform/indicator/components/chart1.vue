<script setup lang="ts">
/**
 * 指标图表组件1 - 单值指标卡片
 * @author chenweihua
 * @description 展示单值指标的当期值、累计值、同比、环比等数据
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { NCard, NIcon, NNumberAnimation, NSpace, NTag, NText } from 'naive-ui';
import { ArrowDownOutline as DownIcon, ArrowUpOutline as UpIcon } from '@vicons/ionicons5';
import type { OneFieldData } from '@/service/api/onlineform/indicator';
import { getLocale } from '@/utils/format';

interface Props {
  /** 单值数据 */
  oneFieldData?: OneFieldData;
  /** 指标对象 */
  chartObj?: Record<string, any>;
  /** 显示值类型 */
  showValueType?: string[];
  /** 标签 */
  tags?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  oneFieldData: () => ({
    currentValue: 0,
    qoqCurrentValue: 0,
    yoyCurrentValue: 0,
    accumulateValue: 0,
    qoqAccumulateValue: 0,
    yoyAccumulateValue: 0,
    averageValue: 0,
    qoqAverageValue: 0,
    yoyAverageValue: 0
  }),
  showValueType: () => ['currentValue', 'accumulateValue', 'averageValue'],
  tags: () => []
});

// 计算属性
const displayValues = computed(() => {
  const data = props.oneFieldData;
  const result = [];

  if (props.showValueType.includes('currentValue')) {
    result.push({
      label: '当期值',
      value: data.currentValue || 0,
      yoy: data.yoyCurrentValue || 0,
      qoq: data.qoqCurrentValue || 0
    });
  }

  if (props.showValueType.includes('accumulateValue')) {
    result.push({
      label: '累计值',
      value: data.accumulateValue || 0,
      yoy: data.yoyAccumulateValue || 0,
      qoq: data.qoqAccumulateValue || 0
    });
  }

  if (props.showValueType.includes('averageValue')) {
    result.push({
      label: '平均值',
      value: data.averageValue || 0,
      yoy: data.yoyAverageValue || 0,
      qoq: data.qoqAverageValue || 0
    });
  }

  return result;
});

// 格式化数值
function formatValue(val: number | undefined): string {
  if (val === undefined || val === null) return '-';
  if (Math.abs(val) >= 10000) {
    return `${(val / 10000).toFixed(2)}万`;
  }
  return val.toLocaleString(getLocale());
}

// 获取变化方向
function getTrendIcon(val: number | undefined) {
  if (val === undefined || val === 0) return null;
  return val > 0 ? UpIcon : DownIcon;
}

// 获取变化颜色
function getTrendColor(val: number | undefined): string {
  if (val === undefined || val === 0) return '#999';
  return val > 0 ? '#f5222d' : '#52c41a';
}

// 格式化百分比
function formatPercent(val: number | undefined): string {
  if (val === undefined || val === null) return '-';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}
</script>

<template>
  <NCard class="chart1-card" :content-style="{ padding: '16px' }">
    <template #header>
      <NSpace justify="space-between" align="center">
        <NText strong>单值指标</NText>
        <NSpace :size="4">
          <NTag v-for="tag in tags" :key="tag" size="small" type="info">
            {{ tag }}
          </NTag>
        </NSpace>
      </NSpace>
    </template>

    <div class="values-grid">
      <div v-for="item in displayValues" :key="item.label" class="value-item">
        <div class="value-main">
          <span class="value-label">{{ item.label }}</span>
          <span class="value-number">{{ formatValue(item.value) }}</span>
        </div>
        <div class="value-trends">
          <NSpace :size="12">
            <NSpace :size="4" align="center">
              <NIcon :size="14" :color="getTrendColor(item.yoy)" aria-hidden="true">
                <component :is="getTrendIcon(item.yoy)" />
              </NIcon>
              <span class="trend-text" :style="{ color: getTrendColor(item.yoy) }">
                同比 {{ formatPercent(item.yoy) }}
              </span>
            </NSpace>
            <NSpace :size="4" align="center">
              <NIcon :size="14" :color="getTrendColor(item.qoq)" aria-hidden="true">
                <component :is="getTrendIcon(item.qoq)" />
              </NIcon>
              <span class="trend-text" :style="{ color: getTrendColor(item.qoq) }">
                环比 {{ formatPercent(item.qoq) }}
              </span>
            </NSpace>
          </NSpace>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.chart1-card {
  border-radius: 12px;
  height: 100%;
}

.values-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.value-item {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.value-main {
  display: flex;
  flex-direction: column;
  margin-bottom: 8px;
}

.value-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.value-number {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.value-trends {
  padding-top: 8px;
  border-top: 1px solid var(--line-color);
}

.trend-text {
  font-size: 12px;
}
</style>

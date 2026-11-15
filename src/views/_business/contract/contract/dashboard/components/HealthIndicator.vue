<script setup lang="ts">
/**
 * 健康度指标组件
 *
 * 显示合同健康度环形进度
 */
import { computed } from 'vue';
import { NGi, NGrid, NProgress } from 'naive-ui';
import type { HealthIndicator } from '../../types';

interface Props {
  /** 健康度指标列表 */
  indicators?: HealthIndicator[];
}

const props = withDefaults(defineProps<Props>(), {
  indicators: () => []
});

/** 指标颜色映射 */
const colorMap: Record<string, string> = {
  收款合同履约率: '#67c23a',
  收款合同回款率: '#0088fe',
  收款合同逾期占比: '#f56c6c',
  付款合同履约率: '#67c23a',
  采购合同健康度: '#e6a23c',
  付款合同逾期占比: '#f56c6c'
};

function getIndicatorColor(name: string): string {
  return colorMap[name] || '#0088fe';
}

const displayIndicators = computed(() => {
  if (props.indicators.length === 0) {
    return [
      { id: '1', name: '收款合同履约率', num: 0 },
      { id: '2', name: '收款合同回款率', num: 0 },
      { id: '3', name: '收款合同逾期占比', num: 0 },
      { id: '4', name: '付款合同履约率', num: 0 },
      { id: '5', name: '采购合同健康度', num: 0 },
      { id: '6', name: '付款合同逾期占比', num: 0 }
    ];
  }
  return props.indicators;
});
</script>

<template>
  <div class="health-indicator">
    <NGrid :cols="3" :x-gap="16" :y-gap="16">
      <NGi v-for="item in displayIndicators" :key="item.id">
        <div class="indicator-item">
          <!--
 20261105-chenweihua 后端把 num 以 "0.0" 字符串直出，而 NProgress 的 percentage 要求
               Number：不转换则每个指标每次渲染都报 Invalid prop，环形进度也算不出角度。
               只转绑定值，下方 {{ item.num }}% 的展示保持原样，避免动到无关文案。 
-->
          <!--
 20261105-chenweihua circle 型的环径不由 props 控制：Naive 把
               .n-progress--circle 的宽度写死在 CSS 里（120px），之前传的 :size="48"
               是个不存在的属性，只是被透传成 DOM 属性，环仍然是 120px，
               两个环上下堆起来就把卡片撑到 300+px，同排三张卡片被 grid 拉到同高。
               环径改由下方样式覆盖，这里只保留真实存在的 strokeWidth。
-->
          <NProgress
            type="circle"
            :percentage="Number(item.num) || 0"
            :color="getIndicatorColor(item.name)"
            rail-color="#f0f0f0"
            :stroke-width="5"
          >
            <span class="indicator-value">{{ item.num }}%</span>
          </NProgress>
          <div class="indicator-label">{{ item.name }}</div>
        </div>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.health-indicator {
  padding: 4px 0;
}

/* 环径覆盖：Naive 的 .n-progress.n-progress--circle 宽度写死 120px，
   这里压到 56px，svg 用 viewBox 等比缩放，描边也随之变细，视觉厚度仍够看。
   （20261105-chenweihua） */
.health-indicator :deep(.n-progress--circle) {
  width: 56px;
}

.indicator-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.indicator-value {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
  /* 环径压到 56px 后，"100.0%" 这类长数值会被环的绝对定位容器挤成两行，
     Naive 的 .n-progress-custom-content 没有 nowrap，这里在文本上补齐。
     （20261105-chenweihua） */
  white-space: nowrap;
}

.indicator-label {
  font-size: 11px;
  color: var(--text-2);
  text-align: center;
  max-width: 90px;
  line-height: 1.3;
}
</style>

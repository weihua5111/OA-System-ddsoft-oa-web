<script setup lang="ts">
/**
 * 指标在线动态监测 — 监控预警区（FR-IND-04 月度/季度/年度三仪表盘）
 * 依赖：../../charts、../ImChart.vue、../ImLamp.vue
 * 被依赖：detail.vue
 * 约束：灯色区间是业务语义数据色，不随主题明暗漂移。
 */
import { computed } from 'vue';
import type { LampKey } from '@/types/api/indicator';
import ImChart from '@/views/indicator/components/ImChart.vue';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import { COMPLETION_ZONES, gaugeOption } from '../../charts';
import { LAMP_META } from '../../constants';

const props = defineProps<{
  monthIdx: number;
  mScore: number;
  qScore: number;
  yearRate: number;
  ruleName: string;
}>();

const LEGEND: LampKey[] = ['warn', 'watch', 'normal', 'good'];

const monthOpt = computed(() =>
  gaugeOption({
    value: Math.max(80, Math.min(120, props.mScore)),
    min: 80,
    max: 120,
    zones: COMPLETION_ZONES,
    unit: '计划完成指数',
    digits: 1
  })
);

const quarterOpt = computed(() =>
  gaugeOption({
    value: Math.max(80, Math.min(120, props.qScore)),
    min: 80,
    max: 120,
    zones: COMPLETION_ZONES,
    unit: '计划完成指数',
    digits: 1
  })
);

const yearOpt = computed(() =>
  gaugeOption({
    value: Math.max(0, Math.min(120, props.yearRate)),
    min: 0,
    max: 120,
    zones: [{ from: 0, to: 120, color: LAMP_META.normal.color }],
    unit: '年度完成率 %',
    digits: 1
  })
);
</script>

<template>
  <NCard size="small" :bordered="false" class="im-gauges">
    <!-- 20261115-chenweihua：灯位图例与规则移到卡片头部，和「监控预警」标题同一行 -->
    <template #header>
      <div class="im-gauges__head">
        <span class="im-gauges__heading">监控预警</span>
        <div class="im-gauges__legend">
          <ImLamp v-for="k in LEGEND" :key="k" :level="k" />
          <span class="im-gauges__rule">规则：{{ ruleName }}</span>
        </div>
      </div>
    </template>

    <div class="im-gauges__row">
      <div class="im-gauges__cell">
        <h4 class="im-gauges__title">月度监控（{{ monthIdx + 1 }}月）</h4>
        <!-- 20261115-chenweihua：图表高度 170px 时圆环下方名称被裁切，加到 190px 完整显示 -->
        <ImChart :option="monthOpt" height="190px" />
      </div>
      <div class="im-gauges__cell">
        <h4 class="im-gauges__title">季度监控</h4>
        <ImChart :option="quarterOpt" height="190px" />
      </div>
      <div class="im-gauges__cell">
        <h4 class="im-gauges__title">年度完成（默认不预警）</h4>
        <ImChart :option="yearOpt" height="190px" />
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.im-gauges {
  height: 100%;
}

.im-gauges__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 14px;
  width: 100%;
}

.im-gauges__heading {
  flex: none;
}

.im-gauges__row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.im-gauges__cell {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.im-gauges__title {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 500;
  text-align: center;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-gauges__legend {
  display: flex;
  flex: 1 1 auto;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  min-width: 0;
  font-size: 12px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-gauges__rule {
  margin-left: auto;
}
</style>

<script setup lang="ts">
/**
 * 指标在线动态监测 — 单指标页指标条（FR-IND-03 七项派生值）
 * 依赖：../ImStat.vue、../ImYoy.vue、@vicons/ionicons5、../../utils
 * 被依赖：detail.vue
 */
import { computed } from 'vue';
import {
  CalendarOutline,
  FlagOutline,
  PieChartOutline,
  RepeatOutline,
  StatsChartOutline,
  TrendingUpOutline,
  TrophyOutline
} from '@vicons/ionicons5';
import type { IndicatorRow } from '@/types/api/indicator';
import ImStat from '@/views/indicator/components/ImStat.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { LAMP_META } from '../../constants';
import { fmtNum, fmtSigned } from '../../utils';

const props = defineProps<{
  ind: IndicatorRow;
  monthIdx: number;
  curVal: number;
  monthPlan: number;
  monthDev: number;
}>();

const d = computed(() => props.ind.derive);
const pp = computed(() => (props.ind.kind === 'rate' ? 'pp' : '%'));
const deltaUnit = computed(() => (props.ind.kind === 'rate' ? 'pp' : props.ind.unit));

const rateColor = computed(() => {
  const r = d.value.yearRate;
  if (r >= 90) return 'rgb(var(--base-text-color))';
  return r >= 75 ? LAMP_META.watch.color : LAMP_META.warn.color;
});
</script>

<template>
  <!-- 20261115-chenweihua：七项派生值改用首页统计卡的图标+彩色数值样式 -->
  <div class="im-dstats">
    <ImStat label="本年累计完成值" :value="fmtNum(d.cum, ind.precision)" :unit="ind.unit" :icon="StatsChartOutline" />

    <ImStat
      :label="`本期完成值（${monthIdx + 1}月）`"
      :value="fmtNum(curVal, ind.precision)"
      extra="月度"
      :icon="CalendarOutline"
    />

    <ImStat
      label="月度计划"
      :value="fmtNum(monthPlan, ind.precision)"
      :extra="`偏差 ${fmtSigned(monthDev, 1)}`"
      :icon="FlagOutline"
    />

    <ImStat label="同比" :icon="TrendingUpOutline">
      <template #value>
        <ImYoy :value="d.yoy" :dir="ind.dir" :suffix="pp" />
      </template>
      <template #extra>
        增量
        <ImYoy :value="d.yoyDelta" :dir="ind.dir" :suffix="deltaUnit" />
      </template>
    </ImStat>

    <ImStat label="环比" :icon="RepeatOutline">
      <template #value>
        <ImYoy :value="d.mom" :dir="ind.dir" suffix="%" />
      </template>
      <template #extra>
        增量
        <ImYoy :value="d.momDelta" :dir="ind.dir" :suffix="ind.unit" />
      </template>
    </ImStat>

    <ImStat label="年度计划" :value="fmtNum(ind.target, ind.precision)" :unit="ind.unit" :icon="TrophyOutline" />

    <ImStat
      label="年度完成率"
      :value="`${fmtNum(d.yearRate, 1)}%`"
      extra="累计 / 年度计划"
      :icon="PieChartOutline"
      :value-color="rateColor"
    />
  </div>
</template>

<style scoped>
.im-dstats {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

/* 7 列比首页 6 列更窄，图标与字号略收紧，避免指标名换行 */
.im-dstats :deep(.im-stat__icon) {
  width: 34px;
  height: 34px;
}

.im-dstats :deep(.im-stat__label) {
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.im-dstats :deep(.im-stat__extra) {
  font-size: 11px;
}

/* 20261115-chenweihua：详情页派生值卡的内容区加浅灰描边，避免白色卡片在白色容器里粘成一片 */
.im-dstats :deep(.n-card-content) {
  border: 1px solid var(--line-color);
}

@media (width <= 1400px) {
  .im-dstats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>

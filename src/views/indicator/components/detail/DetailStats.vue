<script setup lang="ts">
/**
 * 指标在线动态监测 — 单指标页指标条（FR-IND-03 七项派生值）
 * 依赖：../ImYoy.vue、../../utils
 * 被依赖：detail.vue
 */
import { computed } from 'vue';
import type { IndicatorRow } from '@/types/api/indicator';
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
  <div class="im-dstats">
    <div class="im-dstats__cell">
      <NStatistic label="本年累计完成值" :value="fmtNum(d.cum, ind.precision)" tabular-nums>
        <template #suffix>
          <span class="im-dstats__unit">{{ ind.unit }}</span>
        </template>
      </NStatistic>
    </div>

    <div class="im-dstats__cell">
      <NStatistic :label="`本期完成值（${monthIdx + 1}月）`" :value="fmtNum(curVal, ind.precision)" tabular-nums />
      <div class="im-dstats__sub">月度</div>
    </div>

    <div class="im-dstats__cell">
      <NStatistic label="月度计划" :value="fmtNum(monthPlan, ind.precision)" tabular-nums />
      <div class="im-dstats__sub">偏差 {{ fmtSigned(monthDev, 1) }}</div>
    </div>

    <div class="im-dstats__cell">
      <NStatistic label="同比">
        <ImYoy :value="d.yoy" :dir="ind.dir" :suffix="pp" />
      </NStatistic>
      <div class="im-dstats__sub">
        增量
        <ImYoy :value="d.yoyDelta" :dir="ind.dir" :suffix="deltaUnit" />
      </div>
    </div>

    <div class="im-dstats__cell">
      <NStatistic label="环比">
        <ImYoy :value="d.mom" :dir="ind.dir" suffix="%" />
      </NStatistic>
      <div class="im-dstats__sub">
        增量
        <ImYoy :value="d.momDelta" :dir="ind.dir" :suffix="ind.unit" />
      </div>
    </div>

    <div class="im-dstats__cell">
      <NStatistic label="年度计划" :value="fmtNum(ind.target, ind.precision)" tabular-nums>
        <template #suffix>
          <span class="im-dstats__unit">{{ ind.unit }}</span>
        </template>
      </NStatistic>
    </div>

    <div class="im-dstats__cell">
      <NStatistic label="年度完成率">
        <span class="im-dstats__rate" :style="{ color: rateColor }">{{ fmtNum(d.yearRate, 1) }}%</span>
      </NStatistic>
      <div class="im-dstats__sub">累计 / 年度计划</div>
    </div>
  </div>
</template>

<style scoped>
.im-dstats {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgb(var(--base-text-color) / 0.09);
}

.im-dstats__cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 14px;
  border-left: 1px solid rgb(var(--base-text-color) / 0.09);
}

.im-dstats__cell:first-child {
  padding-left: 0;
  border-left: none;
}

.im-dstats__unit {
  margin-left: 4px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-dstats__sub {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-dstats__rate {
  font-size: 24px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

@media (width <= 1400px) {
  .im-dstats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    row-gap: 12px;
  }

  .im-dstats__cell:nth-child(4n + 1) {
    padding-left: 0;
    border-left: none;
  }
}
</style>

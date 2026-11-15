<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页数据接入情况
 * 依赖：../../charts、../../constants
 * 被依赖：home.vue
 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { HomeSummary } from '@/types/api/indicator';
import ImChart from '@/views/indicator/components/ImChart.vue';
import { donutOption, hbarOption } from '../../charts';
import { LAMP_META, TREND_COLOR } from '../../constants';
import { fmtNum } from '../../utils';

const props = defineProps<{ summary: HomeSummary }>();

const router = useRouter();

const donutOpt = computed(() =>
  donutOption(
    [
      { label: '直采', value: props.summary.direct, color: TREND_COLOR.cum },
      { label: '录入', value: props.summary.manual, color: TREND_COLOR.yoy }
    ],
    `${props.summary.rate.toFixed(1)}%`,
    '平台接入率'
  )
);

const directRate = computed(() => {
  const total = props.summary.direct + props.summary.manual;
  return total ? ((props.summary.direct / total) * 100).toFixed(1) : '0.0';
});

const hbarOpt = computed(() =>
  hbarOption(
    props.summary.unitIngest.map(u => ({
      label: u.unitName,
      value: u.rate,
      color: u.rate >= 60 ? TREND_COLOR.cum : TREND_COLOR.yoy,
      digits: 1
    }))
  )
);

const hbarHeight = computed(() => `${Math.max(1, props.summary.unitIngest.length) * 26 + 8}px`);

function goOps() {
  router.push('/indicator/ops');
}
</script>

<template>
  <NCard title="数据接入情况" size="small" :bordered="false" class="im-ingest">
    <template #header-extra>
      <NButton text size="tiny" type="primary" @click="goOps">接入管理 →</NButton>
    </template>

    <div class="im-ingest__row">
      <ImChart :option="donutOpt" height="150px" class="im-ingest__donut" />
      <div class="im-ingest__legend">
        <div class="im-ingest__item">
          <i :style="{ background: TREND_COLOR.cum }" />
          <span>直采（含采集）</span>
          <b>{{ fmtNum(summary.direct, 0) }}</b>
        </div>
        <div class="im-ingest__item">
          <i :style="{ background: TREND_COLOR.yoy }" />
          <span>人工录入</span>
          <b>{{ fmtNum(summary.manual, 0) }}</b>
        </div>
        <div class="im-ingest__note">
          直采率 {{ directRate }}% · 考核线 &gt;60%
          <NTag v-if="Number(directRate) <= 60" size="small" :bordered="false" type="warning">未达考核线</NTag>
        </div>
      </div>
    </div>

    <ImChart :option="hbarOpt" :height="hbarHeight" />
    <div class="im-ingest__caption">
      各单位接入率（%）
      <span :style="{ color: LAMP_META.normal.color }">≥60% 达标</span>
    </div>
  </NCard>
</template>

<style scoped>
/* 20261115-chenweihua：首页同一行两张卡等高，内容区纵向撑满，图注始终贴卡片底部 */
.im-ingest :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
}

.im-ingest__row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
}

.im-ingest__donut {
  flex: none;
  width: 150px;
}

.im-ingest__legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.im-ingest__item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-ingest__item i {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.im-ingest__item b {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-ingest__note {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-ingest__caption {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 4px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}
</style>

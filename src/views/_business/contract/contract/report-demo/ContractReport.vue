<script setup lang="ts">
import { computed, ref } from 'vue';
import { NEmpty, NGrid, NGridItem, NSelect, NSpin } from 'naive-ui';
import dayjs from 'dayjs';
import { getReportData } from '../demo/api/report';
import { useEcharts } from '../demo/hooks/useEcharts';
import { DEPT_PALETTE, TYPE_PALETTE, donutOption, trendOption } from '../demo/utils/charts';
import { formatMoneyShort } from '../demo/utils/format';
import ChartCard from '../demo/components/chart-card.vue';
import PageHeader from '../demo/components/page-header.vue';
import { CONTRACT_STATUS_MAP, CONTRACT_TYPE_MAP } from '../demo/constants';

const loading = ref(true);
const data = ref<any>(null);
const year = ref(dayjs().year());

const yearOptions = [year.value, year.value - 1, year.value - 2].map(y => ({ label: `${y} 年`, value: y }));

function load() {
  loading.value = true;
  getReportData(year.value)
    .then(d => {
      data.value = d;
    })
    .finally(() => (loading.value = false));
}
load();

/* 月度趋势 */
const trendDom = ref<HTMLElement | null>(null);
const trendOptionRef = computed(() => {
  if (!data.value) return {};
  return trendOption({
    months: data.value.byMonth.map((m: any) => m.month),
    counts: data.value.byMonth.map((m: any) => m.count),
    amounts: data.value.byMonth.map((m: any) => m.amount),
    title: `${year.value} 年签约月度走势`
  }) as any;
});
useEcharts(trendDom, trendOptionRef, [trendOptionRef]);

/* 类型分布 */
const typeDom = ref<HTMLElement | null>(null);
const typeOptionRef = computed(() => {
  if (!data.value) return {};
  return donutOption(
    data.value.byType.map((d: any) => ({
      name: CONTRACT_TYPE_MAP[d.name as keyof typeof CONTRACT_TYPE_MAP]?.label ?? d.name,
      value: d.value
    })),
    TYPE_PALETTE
  ) as any;
});
useEcharts(typeDom, typeOptionRef, [typeOptionRef]);

/* 部门分布 */
const deptDom = ref<HTMLElement | null>(null);
const deptOptionRef = computed(() => {
  if (!data.value) return {};
  return donutOption(
    data.value.byDept.map((d: any) => ({ name: d.name, value: d.value })),
    DEPT_PALETTE
  ) as any;
});
useEcharts(deptDom, deptOptionRef, [deptOptionRef]);

/* 状态分布 */
const statusDom = ref<HTMLElement | null>(null);
const statusOptionRef = computed(() => {
  if (!data.value) return {};
  return donutOption(
    data.value.byStatus.map((d: any) => ({
      name: CONTRACT_STATUS_MAP[d.name as keyof typeof CONTRACT_STATUS_MAP]?.label ?? d.name,
      value: d.value
    })),
    ['#2563eb', '#0891b2', '#f59e0b', '#22c55e', '#14b8a6', '#d97706', '#dc2626']
  ) as any;
});
useEcharts(statusDom, statusOptionRef, [statusOptionRef]);

const maxCpAmount = computed(() =>
  Math.max(1, ...(data.value?.topCounterparties ?? []).map((c: { amount: number }) => c.amount))
);
</script>

<template>
  <div class="report-page ct-demo-page">
    <PageHeader title="合同统计分析" kicker="BUSINESS ANALYTICS" subtitle="按签约口径统计，支持经营复盘与业绩看板">
      <NSelect v-model:value="year" :options="yearOptions" style="width: 130px" size="small" @update:value="load" />
    </PageHeader>

    <NSpin :show="loading">
      <template v-if="data">
        <!-- 汇总指标 -->
        <div class="stat-strip">
          <div class="stat-tile">
            <span class="stat-label">签约合同数</span>
            <strong class="stat-value">{{ data.summary.count }} 份</strong>
            <span class="stat-extra">{{ year }} 年累计签约</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">签约总金额</span>
            <strong class="stat-value">¥{{ formatMoneyShort(data.summary.amount) }}</strong>
            <span class="stat-extra">含税合同金额合计</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">单均金额</span>
            <strong class="stat-value">¥{{ formatMoneyShort(data.summary.avg) }}</strong>
            <span class="stat-extra">总金额 / 合同数</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">单笔最大</span>
            <strong class="stat-value">¥{{ formatMoneyShort(data.summary.max) }}</strong>
            <span class="stat-extra">单份合同最高金额</span>
          </div>
        </div>

        <!-- 月度趋势 -->
        <NGrid :cols="24" :x-gap="12" class="mb-3 mt-3" responsive="screen" item-responsive>
          <NGridItem span="24 l:14">
            <ChartCard :title="`${year} 年签约月度走势`" subtitle="数量与金额双轴">
              <div ref="trendDom" class="w-full" style="height: 320px" />
            </ChartCard>
          </NGridItem>
          <NGridItem span="24 l:10">
            <ChartCard title="合同类型分布">
              <div ref="typeDom" class="w-full" style="height: 320px" />
            </ChartCard>
          </NGridItem>
        </NGrid>

        <!-- 状态与部门 -->
        <NGrid :cols="24" :x-gap="12" class="mb-3 mt-3" responsive="screen" item-responsive>
          <NGridItem span="24 l:8">
            <ChartCard title="合同状态分布">
              <div ref="statusDom" class="w-full" style="height: 300px" />
            </ChartCard>
          </NGridItem>
          <NGridItem span="24 l:8">
            <ChartCard title="部门签约分布">
              <div ref="deptDom" class="w-full" style="height: 300px" />
            </ChartCard>
          </NGridItem>
          <NGridItem span="24 l:8">
            <ChartCard title="相对方 TOP8" subtitle="按合作金额排序">
              <div class="cp-wrap">
                <div class="cp-rank">
                  <div v-for="(c, i) in data.topCounterparties.slice(0, 8)" :key="c.name" class="cp-row">
                    <span class="cp-idx" :class="{ 'is-top': Number(i) < 3 }">{{ Number(i) + 1 }}</span>
                    <div class="cp-main">
                      <div class="cp-line">
                        <span class="cp-name">{{ c.name }}</span>
                        <span class="cp-amount numeric">¥{{ formatMoneyShort(c.amount) }}</span>
                      </div>
                      <div class="cp-bar">
                        <span :style="{ width: Math.max(4, (c.amount / maxCpAmount) * 100) + '%' }" />
                      </div>
                    </div>
                    <span class="cp-count">{{ c.count }} 份</span>
                  </div>
                </div>
                <RouterLink v-if="data.topCounterparties.length > 8" to="/counterparty" class="cp-more">
                  查看全部 {{ data.topCounterparties.length }} 个相对方 →
                </RouterLink>
              </div>
            </ChartCard>
          </NGridItem>
        </NGrid>
      </template>
      <NEmpty v-else description="加载中" />
    </NSpin>
  </div>
</template>

<style scoped>
.report-page {
  max-width: 1560px;
  margin: 0 auto;
  padding: 2px 0 20px;
}
/* 12 条排行塞不进 300px，固定展示前 8 条 + 底部「查看全部」，避免末行被硬切 */
.cp-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.cp-rank {
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding-right: 2px;
}
.cp-row {
  display: flex;
  align-items: center;
  gap: 9px;
}
.cp-idx {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-muted);
  background: var(--surface-subtle);
}
.cp-idx.is-top {
  color: #fff;
  background: var(--brand);
}
.cp-main {
  flex: 1;
  min-width: 0;
}
.cp-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.cp-name {
  font-size: 12.5px;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cp-amount {
  font-size: 12px;
  font-weight: 650;
  color: var(--ink-secondary);
  flex-shrink: 0;
}
.cp-bar {
  height: 5px;
  border-radius: 3px;
  background: var(--surface-subtle);
  margin-top: 4px;
  overflow: hidden;
}
.cp-bar span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #4d7cff, #23b5d8);
}
.cp-count {
  font-size: 11px;
  color: var(--ink-muted);
  width: 34px;
  text-align: right;
  flex-shrink: 0;
}
.cp-more {
  display: block;
  margin-top: 6px;
  padding-top: 7px;
  border-top: 1px solid var(--line);
  font-size: 11.5px;
  color: var(--brand);
  text-align: right;
  text-decoration: none;
}
.cp-more:hover {
  color: var(--brand-deep);
  text-decoration: underline;
}
</style>

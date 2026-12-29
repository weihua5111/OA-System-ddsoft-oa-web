<script setup lang="ts">
// 20261229-chenweihua：报表中心（RPT-02/03/05/06/07 统一入口）：按 tab 懒加载各报表，各自保留筛选/导出/打印。
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NTabPane, NTabs } from 'naive-ui';
import ExpPage from '../components/ExpPage.vue';
import { EXPENSE_ROUTES, buildExpensePageTask } from '../ai-native/semantic';
import SummaryTab from './parts/report/SummaryTab.vue';
import AdjustLedgerTab from './parts/report/AdjustLedgerTab.vue';
import OverOutTab from './parts/report/OverOutTab.vue';
import AlertTab from './parts/report/AlertTab.vue';
import OverviewRuleTab from './parts/report/OverviewRuleTab.vue';

const VALID_TABS = ['summary', 'adjust', 'over', 'alert', 'rule'] as const;
type ReportTab = (typeof VALID_TABS)[number];

const route = useRoute();
const router = useRouter();
const tab = ref<ReportTab>('summary');

function normalizeTab(value: unknown): ReportTab {
  return VALID_TABS.includes(value as ReportTab) ? (value as ReportTab) : 'summary';
}

watch(
  () => route.query.tab,
  value => {
    tab.value = normalizeTab(value);
  },
  { immediate: true }
);

function onTabChange(value: string): void {
  tab.value = normalizeTab(value);
  const query = { ...route.query, tab: tab.value };
  router.replace({ path: route.path, query }).catch(() => undefined);
}
function doPrint(): void {
  window.print();
}
function goAi(prefix: '解读' | '分析' | '草稿'): void {
  const path = `${EXPENSE_ROUTES.report}?tab=${tab.value}`;
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask(prefix, EXPENSE_ROUTES.report, tab.value), from: path }
    })
    .catch(() => undefined);
}
</script>

<template>
  <ExpPage
    title="报表中心"
    desc="统一报表入口：预算编制汇总表（RPT-02）、预算调整台账（RPT-03）、超预算与预算外清单（RPT-05）、预警清单（RPT-06）、科目与控制规则一览（RPT-07）；所有报表支持 CSV 导出与打印，口径与页面一致。"
  >
    <template #actions>
      <NButton size="small" @click="goAi('解读')">AI 解读</NButton>
      <NButton size="small" @click="goAi('分析')">AI 分析</NButton>
      <NButton size="small" @click="goAi('草稿')">AI 报告草稿</NButton>
      <NButton size="small" class="no-print" @click="doPrint">打印</NButton>
    </template>

    <div class="ec-panel report-panel">
      <NTabs :value="tab" type="line" display-directive="show:lazy" @update:value="onTabChange">
        <NTabPane name="summary" tab="预算编制汇总表（RPT-02）">
          <SummaryTab />
        </NTabPane>
        <NTabPane name="adjust" tab="预算调整台账（RPT-03）">
          <AdjustLedgerTab />
        </NTabPane>
        <NTabPane name="over" tab="超预算与预算外清单（RPT-05）">
          <OverOutTab />
        </NTabPane>
        <NTabPane name="alert" tab="预警清单（RPT-06）">
          <AlertTab />
        </NTabPane>
        <NTabPane name="rule" tab="科目与规则一览（RPT-07）">
          <OverviewRuleTab />
        </NTabPane>
      </NTabs>
    </div>
  </ExpPage>
</template>

<style scoped>
.report-panel {
  padding-top: 8px;
}
</style>

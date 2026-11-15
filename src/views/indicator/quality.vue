<script setup lang="ts">
/**
 * 指标在线动态监测 — 数据质量（FR-DQ-01~13）
 * 三页签：质量总览 / 异常明细 / 质量规则；总览矩阵可穿透到异常明细。
 * 依赖：components/quality/*、components/ImPage.vue
 * 路由：/indicator/quality?tab=overview|issues|rules&nature=&unit=
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ImPage from './components/ImPage.vue';
import QualityOverview from './components/quality/QualityOverview.vue';
import QualityIssues from './components/quality/QualityIssues.vue';
import QualityRules from './components/quality/QualityRules.vue';

defineOptions({ name: 'IndicatorQuality' });

const route = useRoute();
const router = useRouter();

const TABS = [
  { key: 'overview', label: '质量总览' },
  { key: 'issues', label: '异常明细' },
  { key: 'rules', label: '质量规则' }
];

const tab = ref(TABS.some(t => t.key === route.query.tab) ? String(route.query.tab) : 'overview');
const nature = ref(String(route.query.nature ?? ''));
const unit = ref(String(route.query.unit ?? ''));

const subtitle = computed(() => {
  if (tab.value === 'issues') return '四性异常明细 · 支持一键发起质量工单闭环';
  if (tab.value === 'rules') return '四性判别规则与亮灯口径说明';
  return '及时性 → 完整性 → 合理性 → 一致性 · 闭环率纳入月度质量通报';
});

function syncQuery() {
  router.replace({
    path: '/indicator/quality',
    query: {
      tab: tab.value,
      ...(nature.value ? { nature: nature.value } : {}),
      ...(unit.value ? { unit: unit.value } : {})
    }
  });
}

function setTab(key: string) {
  tab.value = key;
  syncQuery();
}

function drill(nextNature: string, unitId: string) {
  nature.value = nextNature;
  unit.value = unitId;
  tab.value = 'issues';
  syncQuery();
}

watch(
  () => route.query,
  q => {
    tab.value = TABS.some(t => t.key === q.tab) ? String(q.tab) : 'overview';
    nature.value = String(q.nature ?? '');
    unit.value = String(q.unit ?? '');
  }
);
</script>

<template>
  <ImPage title="数据质量" :subtitle="subtitle">
    <NCard size="small" :bordered="false">
      <NTabs :value="tab" type="line" animated @update:value="setTab">
        <NTabPane v-for="t in TABS" :key="t.key" :name="t.key" :tab="t.label">
          <QualityOverview v-if="t.key === 'overview'" @drill="drill" />
          <QualityIssues v-else-if="t.key === 'issues'" :seed-nature="nature" :seed-unit-id="unit" />
          <QualityRules v-else />
        </NTabPane>
      </NTabs>
    </NCard>
  </ImPage>
</template>

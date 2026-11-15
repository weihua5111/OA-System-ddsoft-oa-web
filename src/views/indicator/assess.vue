<script setup lang="ts">
/**
 * 指标在线动态监测 — 考核评价与对标（FR-ASSESS / FR-BMK）
 * 两页签：考核评价（60/40 权重×系数＋在线打分）/ 三比对标
 * 依赖：components/assess/*、components/ImPage.vue
 * 路由：/indicator/assess?tab=assess|benchmark
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ImPage from './components/ImPage.vue';
import AssessPanel from './components/assess/AssessPanel.vue';
import BenchmarkPanel from './components/assess/BenchmarkPanel.vue';

defineOptions({ name: 'IndicatorAssess' });

const route = useRoute();
const router = useRouter();

const TABS = [
  { key: 'assess', label: '考核评价' },
  { key: 'benchmark', label: '三比对标' }
];

const tab = ref(route.query.tab === 'benchmark' ? 'benchmark' : 'assess');

const subtitle = computed(() =>
  tab.value === 'benchmark'
    ? '比目标 · 比历史 · 比风险 · 异常项自动生成预警结果'
    : '综合得分＝(运营成效×60%＋数据质量×40%)×调整系数'
);

function setTab(key: string) {
  tab.value = key;
  router.replace({ path: '/indicator/assess', query: { ...route.query, tab: key } });
}

watch(
  () => route.query.tab,
  value => {
    tab.value = value === 'benchmark' ? 'benchmark' : 'assess';
  }
);
</script>

<template>
  <ImPage title="考核对标" :subtitle="subtitle">
    <NCard size="small" :bordered="false">
      <NTabs :value="tab" type="line" animated @update:value="setTab">
        <NTabPane v-for="t in TABS" :key="t.key" :name="t.key" :tab="t.label">
          <AssessPanel v-if="t.key === 'assess'" />
          <BenchmarkPanel v-else />
        </NTabPane>
      </NTabs>
    </NCard>
  </ImPage>
</template>

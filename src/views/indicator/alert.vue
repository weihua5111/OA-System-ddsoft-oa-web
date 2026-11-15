<script setup lang="ts">
/**
 * 指标在线动态监测 — 监测预警（FR-ALERT-01~08 / FR-TARGET）
 * 三页签：预警规则 / 预警结果 / 目标值管理
 * 依赖：components/alert/*、components/ImPage.vue
 * 路由：/indicator/alert?tab=rules|results|targets
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ImPage from './components/ImPage.vue';
import AlertRules from './components/alert/AlertRules.vue';
import AlertResults from './components/alert/AlertResults.vue';
import AlertTargets from './components/alert/AlertTargets.vue';

defineOptions({ name: 'IndicatorAlert' });

const route = useRoute();
const router = useRouter();

const TABS = [
  { key: 'rules', label: '预警规则' },
  { key: 'results', label: '预警结果' },
  { key: 'targets', label: '目标值管理' }
];

function tabFromQuery(value: unknown) {
  const key = String(value ?? '');
  return TABS.some(t => t.key === key) ? key : 'rules';
}

const tab = ref(tabFromQuery(route.query.tab));

const subtitle = computed(() => {
  if (tab.value === 'results') return '按当前视角输出预警结果 · 支持一键发起处置工单';
  if (tab.value === 'targets') return '年度目标与月度计划分解 · 保存后监测灯即时重算';
  return '14 类规则模板 · 指标＋口径＋场景＋层级＋生效时间＋周期 唯一';
});

function setTab(key: string) {
  tab.value = key;
  router.replace({ path: '/indicator/alert', query: { ...route.query, tab: key } });
}

watch(
  () => route.query.tab,
  value => {
    tab.value = tabFromQuery(value);
  }
);
</script>

<template>
  <ImPage title="监测预警" :subtitle="subtitle">
    <NCard size="small" :bordered="false">
      <NTabs :value="tab" type="line" animated @update:value="setTab">
        <NTabPane v-for="t in TABS" :key="t.key" :name="t.key" :tab="t.label">
          <AlertRules v-if="t.key === 'rules'" />
          <AlertResults v-else-if="t.key === 'results'" />
          <AlertTargets v-else />
        </NTabPane>
      </NTabs>
    </NCard>
  </ImPage>
</template>

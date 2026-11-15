<script setup lang="ts">
/**
 * 指标在线动态监测 — 运营管控（FR-OPS-01~06 / FR-TRACE / FR-ORG / FR-ROLE）
 * 五页签：运营看板 / 数据接入 / 数据溯源 / 质量规则 / 基础管理
 * 依赖：components/ops/*、components/quality/QualityRules.vue
 * 路由：/indicator/ops?tab=board|ingest|trace|qrules|base
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ImPage from './components/ImPage.vue';
import OpsBoard from './components/ops/OpsBoard.vue';
import OpsIngest from './components/ops/OpsIngest.vue';
import OpsTrace from './components/ops/OpsTrace.vue';
import OpsBase from './components/ops/OpsBase.vue';
import QualityRules from './components/quality/QualityRules.vue';

defineOptions({ name: 'IndicatorOps' });

const route = useRoute();
const router = useRouter();

const TABS = [
  { key: 'board', label: '运营看板' },
  { key: 'ingest', label: '数据接入' },
  { key: 'trace', label: '数据溯源' },
  { key: 'qrules', label: '质量规则' },
  { key: 'base', label: '基础管理' }
];

const SUBTITLE: Record<string, string> = {
  board: '接入总览 · 直采率 · 平台健康 · 最近操作',
  ingest: '源系统接入台账：直采优先，人工填报兜底',
  trace: '三端链路：源系统 → 数据中心 → 运管平台',
  qrules: '运营端维护四性判别规则，变更即时作用于质量引擎',
  base: '组织树 · 用户与角色 · 操作日志'
};

function tabFromQuery(value: unknown) {
  return TABS.some(t => t.key === value) ? String(value) : 'board';
}

const tab = ref(tabFromQuery(route.query.tab));

const subtitle = computed(() => SUBTITLE[tab.value]);

function setTab(key: string) {
  tab.value = key;
  router.replace({ path: '/indicator/ops', query: { ...route.query, tab: key } });
}

watch(
  () => route.query.tab,
  value => {
    tab.value = tabFromQuery(value);
  }
);
</script>

<template>
  <ImPage title="运营管控" :subtitle="subtitle">
    <NCard size="small" :bordered="false">
      <NTabs :value="tab" type="line" animated @update:value="setTab">
        <NTabPane v-for="t in TABS" :key="t.key" :name="t.key" :tab="t.label">
          <OpsBoard v-if="t.key === 'board'" />
          <OpsIngest v-else-if="t.key === 'ingest'" />
          <OpsTrace v-else-if="t.key === 'trace'" />
          <QualityRules
            v-else-if="t.key === 'qrules'"
            hint="运营端维护四性判别规则；规则变更即时作用于质量引擎（演示环境只读）"
          />
          <OpsBase v-else />
        </NTabPane>
      </NTabs>
    </NCard>
  </ImPage>
</template>

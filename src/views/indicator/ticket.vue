<script setup lang="ts">
/**
 * 指标在线动态监测 — 工单督办（FR-TICKET / FR-SUP / FR-TODO）
 * 三页签：工单管理 / 督办任务 / 我的待办
 * 依赖：components/ticket/*、components/ImPage.vue
 * 路由：/indicator/ticket?tab=tickets|supervision|todo
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ImPage from './components/ImPage.vue';
import TicketList from './components/ticket/TicketList.vue';
import SupervisionPanel from './components/ticket/SupervisionPanel.vue';
import TodoPanel from './components/ticket/TodoPanel.vue';

defineOptions({ name: 'IndicatorTicket' });

const route = useRoute();
const router = useRouter();

const TABS = [
  { key: 'tickets', label: '工单管理' },
  { key: 'supervision', label: '督办任务' },
  { key: 'todo', label: '我的待办' }
];

const tab = ref(TABS.some(t => t.key === route.query.tab) ? String(route.query.tab) : 'tickets');

const subtitle = computed(() => {
  if (tab.value === 'supervision') return '年度重点 / 专项 / 整改任务 · 催办、办结、延期闭环';
  if (tab.value === 'todo') return 'V2.1 六类待办 · 点击卡片进入对应办理页面';
  return '发起 → 审批 → 处理反馈 → 运监确认 四步流转';
});

function setTab(key: string) {
  tab.value = key;
  router.replace({ path: '/indicator/ticket', query: { ...route.query, tab: key } });
}

watch(
  () => route.query.tab,
  value => {
    tab.value = TABS.some(t => t.key === value) ? String(value) : 'tickets';
  }
);
</script>

<template>
  <ImPage title="工单督办" :subtitle="subtitle">
    <NCard size="small" :bordered="false">
      <NTabs :value="tab" type="line" animated @update:value="setTab">
        <NTabPane v-for="t in TABS" :key="t.key" :name="t.key" :tab="t.label">
          <TicketList v-if="t.key === 'tickets'" />
          <SupervisionPanel v-else-if="t.key === 'supervision'" />
          <TodoPanel v-else />
        </NTabPane>
      </NTabs>
    </NCard>
  </ImPage>
</template>

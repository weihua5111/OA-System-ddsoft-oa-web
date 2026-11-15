<script setup lang="ts">
/**
 * 指标在线动态监测 — 监测预警（FR-ALERT-01~08 / FR-TARGET）
 * 四页签：预警规则 / 预警结果 / 目标值管理 / 告警治理
 * 依赖：components/alert/*、components/ImPage.vue
 * 路由：/indicator/alert?tab=rules|results|targets|governance
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ImPage from './components/ImPage.vue';
import AlertGovernance from './components/alert/AlertGovernance.vue';
import AlertRules from './components/alert/AlertRules.vue';
import AlertResults from './components/alert/AlertResults.vue';
import AlertTargets from './components/alert/AlertTargets.vue';

defineOptions({ name: 'IndicatorAlert' });

const route = useRoute();
const router = useRouter();

const TABS = [
  { key: 'rules', label: '预警规则' },
  { key: 'results', label: '预警结果' },
  { key: 'targets', label: '目标值管理' },
  { key: 'governance', label: '告警治理' }
];

function tabFromQuery(value: unknown) {
  const key = String(value ?? '');
  return TABS.some(t => t.key === key) ? key : 'rules';
}

const tab = ref(tabFromQuery(route.query.tab));

/**
 * 各页签组件把自己的工具条 Teleport 到卡片头部的 #im-alert-extra。
 * 但该目标节点与子组件同属一棵子树，子组件挂载时目标尚未进 DOM，
 * Teleport 会失败并在切换页签时报错（页面卡在旧内容）。
 * 因此第一帧只渲染头部，等目标进 DOM 后再挂载页签内容。
 */
const ready = ref(false);
onMounted(() => {
  ready.value = true;
});

const subtitle = computed(() => {
  if (tab.value === 'results') return '按当前视角输出预警结果 · 支持一键发起处置工单';
  if (tab.value === 'targets') return '年度目标与月度计划分解 · 保存后监测灯即时重算';
  if (tab.value === 'governance') return '分组 / 抑制 / 静默 / 风暴上限 · 降低告警疲劳';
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
      <!-- 20261115-chenweihua：页签与当前页签的工具条同处卡片头部，工具条由子组件传送到 #im-alert-extra -->
      <template #header>
        <div class="im-alert__head">
          <NTabs :value="tab" type="line" size="small" class="im-alert__tabs" @update:value="setTab">
            <!-- 只借用页签条，内容在下方单独渲染；20261115-chenweihua：标签文字必须走 #tab 插槽，仅传 :tab 会渲染成空白 -->
            <NTabPane v-for="t in TABS" :key="t.key" :name="t.key">
              <template #tab>{{ t.label }}</template>
            </NTabPane>
          </NTabs>
          <div id="im-alert-extra" class="im-alert__extra" />
        </div>
      </template>

      <AlertRules v-if="ready && tab === 'rules'" />
      <AlertResults v-else-if="ready && tab === 'results'" />
      <AlertTargets v-else-if="ready && tab === 'targets'" />
      <AlertGovernance v-else-if="ready" />
    </NCard>
  </ImPage>
</template>

<style scoped>
.im-alert__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  width: 100%;
}

/* 20261115-chenweihua：Naive 的 .n-tabs 根节点默认 width:100%，会把同一行的工具条容器挤成 0 宽，
   这里改成按内容宽度，工具条才能显示在页签右侧（scoped 属性选择器权重高于 .n-tabs） */
.im-alert__tabs {
  flex: none;
  width: auto;
}

.im-alert__extra {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  min-width: 0;
}

/* 20261115-chenweihua：非 animated 时页签面板是 .n-tabs 的直接子节点（.n-tab-pane，带 8px 上内边距），
   只隐藏 .n-tabs-pane-wrapper 无效，空面板会把页签文字顶高，这里直接隐藏面板本身 */
.im-alert__tabs :deep(.n-tab-pane) {
  display: none;
}
</style>

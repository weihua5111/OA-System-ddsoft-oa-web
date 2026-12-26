<script setup lang="ts">
// 20261226-chenweihua：采购门户首页合并页——原「采购总览」与「采购数据驾驶舱」两个页面合成一页，
// 页头标题位改用分段器切换两个视图（采购总览 / 采购数据驾驶舱）；?tab=cockpit 可直达驾驶舱视图，
// 原 /partner/procurement/cockpit 路由重定向到本页 ?tab=cockpit。
// 依赖：PvPage、PqOverviewView、cockpit/index.vue（驾驶舱视图内容）、PqMetricDictionary。
// 被依赖：路由 /partner/procurement/dashboard。
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PvPage from '../../components/PvPage.vue';
import PqMetricDictionary from '../cockpit/PqMetricDictionary.vue';
import PqCockpitView from '../cockpit/index.vue';
import PqOverviewView from './PqOverviewView.vue';

defineOptions({ name: 'PqProcurementDashboard' });

type ViewKey = 'overview' | 'cockpit';

const route = useRoute();
const router = useRouter();

const tabs: { key: ViewKey; label: string; desc: string }[] = [
  {
    key: 'overview',
    label: '采购总览',
    desc: '指标来自采购门户演示数据，由采购项目、报名、投标与定标记录实时计算'
  },
  {
    key: 'cockpit',
    label: '采购数据驾驶舱',
    desc: '规模、趋势、品类、效率、阶段与风险的一次性快照，指标口径见指标字典。'
  }
];

/** 当前视图以地址栏 ?tab= 为准：刷新/收藏可直达同一视图，非法值回落采购总览 */
const tab = computed<ViewKey>(() => (route.query.tab === 'cockpit' ? 'cockpit' : 'overview'));
const current = computed(() => tabs.find(t => t.key === tab.value) ?? tabs[0]);

/** 切换视图：replace 同步 query，不产生浏览器历史堆叠 */
function switchTab(key: ViewKey): void {
  if (key === tab.value) return;
  router.replace({ path: route.path, query: key === 'overview' ? {} : { tab: key } });
}

/** 指标字典抽屉：仅驾驶舱视图提供入口 */
const dictShow = ref(false);
</script>

<template>
  <PvPage :title="current.label" :desc="current.desc">
    <!-- 20261226-chenweihua：原两个页面的 h1 标题收进分段器，作为视图切换入口 -->
    <template #title>
      <div class="seg" role="tablist" aria-label="采购视图切换">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="tab === t.key"
          class="seg-btn"
          :class="{ active: tab === t.key }"
          @click="switchTab(t.key)"
        >
          {{ t.label }}
        </button>
      </div>
    </template>

    <template #actions>
      <NButton v-if="tab === 'cockpit'" size="small" @click="dictShow = true">指标字典</NButton>
    </template>

    <PqOverviewView v-if="tab === 'overview'" />
    <PqCockpitView v-else />
    <PqMetricDictionary :show="dictShow" @update:show="(v: boolean) => (dictShow = v)" />
  </PvPage>
</template>

<style scoped>
/* 20261226-chenweihua：分段器（占原标题位）——两段式切换采购总览 / 采购数据驾驶舱 */
.seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.seg-btn {
  padding: 3px 12px;
  border: 0;
  border-radius: calc(var(--pv-radius) - 2px);
  background: transparent;
  color: var(--pv-muted);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: -0.02em;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}
.seg-btn:hover {
  color: var(--pv-text);
}
.seg-btn.active {
  color: var(--pv-primary);
  background: var(--pv-surface);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
</style>

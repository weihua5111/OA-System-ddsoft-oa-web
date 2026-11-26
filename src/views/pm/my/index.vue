<script setup lang="ts">
// 20261127-chenweihua：我的工作 —— 我的任务/待我审批/我的工时三 tab；
// tab 与 query.tab 双向同步，通知中心「工时」通知跳 ?tab=approvals 直达审批队列。
import { onActivated, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { pmMyApi } from '@/service/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import { parseApprovals } from '@/views/pm/index/components/pmData';
import MyTasksTab from './components/MyTasksTab.vue';
import MyApprovalsTab from './components/MyApprovalsTab.vue';
import MyWorklogsTab from './components/MyWorklogsTab.vue';
import '@/views/pm/index/components/pmPage.css';

defineOptions({ name: 'PmMy' });

type TabKey = 'tasks' | 'approvals' | 'worklogs';

const route = useRoute();
const router = useRouter();

function normTab(v: unknown): TabKey {
  return v === 'approvals' || v === 'worklogs' ? v : 'tasks';
}

const tab = ref<TabKey>(normTab(route.query.tab));
watch(
  () => route.query.tab,
  v => {
    tab.value = normTab(v);
  }
);

function onTabChange(v: string | number) {
  tab.value = normTab(String(v));
  router.replace({ query: { ...route.query, tab: tab.value } });
}

/** 审批角标：进页即拉一次计数；子 tab 审批动作后回调刷新 */
const approvalCount = ref(0);
async function refreshCount() {
  try {
    const data = await pmMyApi.approvals();
    if (data) {
      const a = parseApprovals(data);
      approvalCount.value = a.worklogs.length + a.changes.length;
    }
  } catch {
    // 全局已提示；角标保持旧值，不影响 tab 使用
  }
}

onMounted(refreshCount);

// keepAlive 页：返回时刷新审批角标；首次激活跳过避免双拉
let firstActivate = true;
onActivated(() => {
  if (firstActivate) {
    firstActivate = false;
    return;
  }
  refreshCount();
});
</script>

<template>
  <div class="pm-page">
    <PvPage title="我的工作" desc="我负责与参与的任务、待我审批的工时/变更、我的工时记录">
      <NTabs :value="tab" type="line" animated display-directive="show:lazy" @update:value="onTabChange">
        <NTabPane name="tasks" tab="我的任务">
          <MyTasksTab />
        </NTabPane>
        <NTabPane name="approvals">
          <template #tab>
            待我审批
            <NBadge v-if="approvalCount > 0" :value="approvalCount" :max="99" type="warning" class="tab-badge" />
          </template>
          <MyApprovalsTab @changed="refreshCount" />
        </NTabPane>
        <NTabPane name="worklogs" tab="我的工时">
          <MyWorklogsTab />
        </NTabPane>
      </NTabs>
    </PvPage>
  </div>
</template>

<style scoped>
.tab-badge {
  margin-left: 6px;
}
</style>

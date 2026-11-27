<script setup lang="ts">
// 20261127-chenweihua：我的工作 —— 我的任务/待我审批/我的工时三 tab；
// tab 与 query.tab 双向同步，通知中心「工时」通知跳 ?tab=approvals 直达审批队列。
// 20261127-chenweihua：页签导航移进页头同一行（PvPage 的 #nav 插槽），
// 各 tab 的筛选控件放到 NTabs 的 #suffix 槽——于是页头、页签、筛选条三者同排，
// 筛选状态统一由本页持有，列表子组件只收值与弹窗入口。
import { onActivated, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { pmMyApi } from '@/service/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import { WORKLOG_STATUS_LABEL, parseApprovals } from '@/views/pm/index/components/pmData';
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

// 页签改为纯导航后，面板不再由 NTabs 托管：自己记录已挂载过的页签，
// 保持原 display-directive="show:lazy" 的效果——没点开过的 tab 不挂载、不发请求。
const mountedTabs = ref<TabKey[]>([tab.value]);
watch(tab, v => {
  if (!mountedTabs.value.includes(v)) mountedTabs.value.push(v);
});

// 任务筛选：状态
const taskStatus = ref<string | null>(null);
const taskStatusOptions = [
  { label: '待处理', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
  { label: '已关闭', value: 'closed' }
];

// 工时筛选：状态 + 日期区间；「记工时」弹窗仍由工时子组件持有，这里只负责触发
const worklogStatus = ref<string | null>(null);
const worklogDateRange = ref<[string, string] | null>(null);
const worklogStatusOptions = Object.entries(WORKLOG_STATUS_LABEL).map(([value, label]) => ({ label, value }));
const worklogsRef = ref<InstanceType<typeof MyWorklogsTab> | null>(null);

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
      <template #nav>
        <NTabs :value="tab" type="line" animated class="head-tabs" @update:value="onTabChange">
          <!-- 筛选条挂在页签栏右侧（suffix 槽），与页头、页签同排 -->
          <template #suffix>
            <div v-if="tab === 'tasks'" class="filter-bar">
              <NSelect
                v-model:value="taskStatus"
                :options="taskStatusOptions"
                placeholder="全部状态"
                clearable
                size="small"
                class="status-select"
              />
              <span class="filter-tip">点击行直接打开任务详情处理，无需跳转项目</span>
            </div>
            <div v-else-if="tab === 'worklogs'" class="filter-bar">
              <NSelect
                v-model:value="worklogStatus"
                :options="worklogStatusOptions"
                placeholder="全部状态"
                clearable
                size="small"
                class="status-select"
              />
              <NDatePicker
                v-model:formatted-value="worklogDateRange"
                type="daterange"
                value-format="yyyy-MM-dd"
                size="small"
                clearable
                class="date-range"
              />
              <NButton size="small" type="primary" @click="worklogsRef?.openCreate()">记工时</NButton>
            </div>
          </template>
          <NTab name="tasks" tab="我的任务" />
          <NTab name="approvals">
            待我审批
            <NBadge v-if="approvalCount > 0" :value="approvalCount" :max="99" type="warning" class="tab-badge" />
          </NTab>
          <NTab name="worklogs" tab="我的工时" />
        </NTabs>
      </template>

      <div class="tab-panes">
        <div v-show="tab === 'tasks'" class="tab-pane">
          <MyTasksTab :status="taskStatus" />
        </div>
        <div v-if="mountedTabs.includes('approvals')" v-show="tab === 'approvals'" class="tab-pane">
          <MyApprovalsTab @changed="refreshCount" />
        </div>
        <div v-if="mountedTabs.includes('worklogs')" v-show="tab === 'worklogs'" class="tab-pane">
          <MyWorklogsTab ref="worklogsRef" :status="worklogStatus" :date-range="worklogDateRange" />
        </div>
      </div>
    </PvPage>
  </div>
</template>

<style scoped>
.tab-badge {
  margin-left: 6px;
}
/* 页签宽度收到内容宽，底线只压在页签下方；筛选条跟在页签后面同排 */
.head-tabs {
  width: fit-content;
  max-width: 100%;
}
.tab-panes {
  flex: 1 1 auto;
  min-height: 0;
}
/* 筛选条：与页签栏同排（suffix 自带 16px 左内边距） */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
}
.status-select {
  width: 140px;
}
.date-range {
  width: 260px;
}
.filter-tip {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
/* 窄屏下提示语让位，避免把页签栏挤到横向溢出 */
@media (max-width: 1200px) {
  .filter-tip {
    display: none;
  }
}
</style>

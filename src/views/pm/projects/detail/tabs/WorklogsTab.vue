<script setup lang="ts">
// 20261127-chenweihua：工时 tab——记录/审批队列/统计三视图；
// 任务下拉与任务名映射同源一次拉取（pmTaskApi.page），写操作后跨 pane 联动刷新。
import { ref, watch } from 'vue';
import { pmTaskApi } from '@/service/api/pm';
import type { PmTask } from '@/types/api/pm';
import { pmSettle } from '../../components/pm-data';
import WorklogRecords from '../components/worklog/WorklogRecords.vue';
import WorklogApprovals from '../components/worklog/WorklogApprovals.vue';
import WorklogStats from '../components/worklog/WorklogStats.vue';

const props = defineProps<{ projectId: string }>();

const tasks = ref<PmTask[]>([]);
const recordsRef = ref<InstanceType<typeof WorklogRecords> | null>(null);
const approvalsRef = ref<InstanceType<typeof WorklogApprovals> | null>(null);
const statsRef = ref<InstanceType<typeof WorklogStats> | null>(null);

async function loadTasks() {
  // 任务选择上限 500：超出时下拉可搜索但建议后端补轻量任务选择端点（缺口已报告）
  const res = await pmSettle(() => pmTaskApi.page({ projectId: props.projectId, pageNum: 1, pageSize: 500 }));
  if (res.ok) tasks.value = res.data?.rows ?? [];
}

watch(
  () => props.projectId,
  () => {
    loadTasks();
  },
  { immediate: true }
);

/** 记录侧变更（提交/删除/红冲/新增）→ 审批队列与统计同步 */
function onRecordsChanged() {
  approvalsRef.value?.load();
  statsRef.value?.load();
}

/** 审批侧变更（通过/驳回）→ 记录与统计同步 */
function onApprovalsChanged() {
  recordsRef.value?.load();
  statsRef.value?.load();
}
</script>

<template>
  <div class="worklogs-tab">
    <NTabs type="line" animated display-directive="show:lazy">
      <NTabPane name="records" tab="工时记录">
        <WorklogRecords
          ref="recordsRef"
          :project-id="projectId"
          :tasks="tasks"
          :reload-tasks="loadTasks"
          @changed="onRecordsChanged"
        />
      </NTabPane>
      <NTabPane name="approvals" tab="审批队列">
        <WorklogApprovals ref="approvalsRef" :project-id="projectId" :tasks="tasks" @changed="onApprovalsChanged" />
      </NTabPane>
      <NTabPane name="stats" tab="统计">
        <WorklogStats ref="statsRef" :project-id="projectId" />
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.worklogs-tab {
  padding-top: 4px;
}
</style>

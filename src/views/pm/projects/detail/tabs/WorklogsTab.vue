<script setup lang="ts">
// 20261127-chenweihua：工时 tab——记录/审批队列/统计三视图；
// 任务下拉与任务名映射同源一次拉取（pmTaskApi.page），写操作后跨 pane 联动刷新。
import { ref, watch } from 'vue';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmTaskApi } from '@/service/api/pm';
import type { PmTask } from '@/types/api/pm';
import { pmSettle } from '../../components/pm-data';
import WorklogRecords from '../components/worklog/WorklogRecords.vue';
import WorklogApprovals from '../components/worklog/WorklogApprovals.vue';
import WorklogStats from '../components/worklog/WorklogStats.vue';
import { WORKLOG_STATUS_OPTIONS } from '../components/worklog/worklogShared';

const props = defineProps<{ projectId: string }>();

/** 当前视图：用于把对应视图的操作条渲染到页签行（suffix），与页签同一行 */
type WorklogTabKey = 'records' | 'approvals' | 'stats';
const tab = ref<WorklogTabKey>('records');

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
    <!-- 20261127-chenweihua：受控页签 + suffix 放操作条，使「页签 + 操作条」同一行；三个视图不再各自渲染工具条，状态仍留在各自组件里 -->
    <NTabs
      :value="tab"
      type="line"
      animated
      display-directive="show:lazy"
      @update:value="v => (tab = String(v) as WorklogTabKey)"
    >
      <template #suffix>
        <div v-if="tab === 'records'" class="wl-tools">
          <NSelect
            size="small"
            :value="recordsRef?.statusFilter ?? null"
            :options="WORKLOG_STATUS_OPTIONS"
            placeholder="全部状态"
            clearable
            class="wl-tools__select"
            @update:value="v => recordsRef?.setStatus(v)"
          />
          <NButton
            size="small"
            :disabled="!recordsRef?.checkedIds.length"
            :loading="recordsRef?.submitting"
            @click="recordsRef?.batchSubmit()"
          >
            批量提交{{ recordsRef?.checkedIds.length ? `（${recordsRef.checkedIds.length}）` : '' }}
          </NButton>
          <span class="wl-tools__hint">草稿/已驳回可编辑删除；已通过仅可红冲</span>
          <NButton size="small" quaternary :loading="recordsRef?.loading" @click="recordsRef?.load()">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
          <NButton size="small" type="primary" @click="recordsRef?.openCreate()">
            <template #icon>
              <NIcon><AddOutline /></NIcon>
            </template>
            记工时
          </NButton>
        </div>

        <div v-else-if="tab === 'approvals'" class="wl-tools">
          <NButton
            size="small"
            type="primary"
            :disabled="!approvalsRef?.checkedIds.length"
            :loading="approvalsRef?.busy"
            @click="approvalsRef?.approveSelected()"
          >
            批量通过{{ approvalsRef?.checkedIds.length ? `（${approvalsRef.checkedIds.length}）` : '' }}
          </NButton>
          <NButton
            size="small"
            type="error"
            quaternary
            :disabled="!approvalsRef?.checkedIds.length"
            @click="approvalsRef?.rejectSelected()"
          >
            批量驳回
          </NButton>
          <span class="wl-tools__hint">审批人：项目负责人或管理员；通过后计入实际成本，驳回退回草稿</span>
          <NButton size="small" quaternary :loading="approvalsRef?.loading" @click="approvalsRef?.load()">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
        </div>

        <div v-else class="wl-tools">
          <NDatePicker
            size="small"
            :formatted-value="statsRef?.range ?? null"
            type="daterange"
            value-format="yyyy-MM-dd"
            clearable
            class="wl-tools__range"
            @update:formatted-value="v => statsRef?.setRange(v)"
          />
          <span class="wl-tools__hint">口径：已通过工时（含红冲负数冲销）</span>
          <NButton size="small" quaternary :loading="statsRef?.loading" @click="statsRef?.load()">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
        </div>
      </template>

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
/* 页签行的操作条：与页签基线居中对齐，不换行；提示文字右侧留白后再接按钮 */
.wl-tools {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: nowrap;
  padding-left: 16px;
}
.wl-tools__select {
  width: 140px;
}
.wl-tools__range {
  width: 260px;
}
.wl-tools__hint {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
@media (max-width: 1200px) {
  /* 窄屏先藏提示文案，保证按钮不被挤掉 */
  .wl-tools__hint {
    display: none;
  }
}
</style>

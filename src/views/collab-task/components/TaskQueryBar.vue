<script setup lang="ts">
/**
 * 任务查询条（§6.5.4 高级筛选）：关键词/状态/优先级/负责人/仅逾期/仅阻塞
 */
import { ref } from 'vue';
import { NButton, NCheckbox, NInput, NSelect, NSpace } from 'naive-ui';
import {
  PRIORITY_LABEL,
  type Priority,
  TASK_STATUS_LABEL,
  type TaskQuery,
  type TaskStatus
} from '@/types/api/collab-task';
import UserSelect from './UserSelect.vue';

const emit = defineEmits<{ (e: 'search', query: TaskQuery): void }>();

const keyword = ref('');
const status = ref<TaskStatus | ''>('');
const priority = ref<Priority | ''>('');
const assigneeId = ref<string>('');
const overdueOnly = ref(false);
const blockedOnly = ref(false);

const statusOptions = Object.entries(TASK_STATUS_LABEL).map(([value, label]) => ({ label, value }));
const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([value, label]) => ({
  label,
  value: Number(value) as Priority
}));

/** 触发查询 */
function doSearch() {
  emit('search', {
    keyword: keyword.value || undefined,
    status: status.value || undefined,
    priority: priority.value || undefined,
    assigneeId: assigneeId.value || undefined,
    overdueOnly: overdueOnly.value || undefined,
    blockedOnly: blockedOnly.value || undefined,
    page: 1
  });
}

defineExpose({ doSearch });
</script>

<template>
  <NSpace :wrap="true" align="center">
    <NInput
      v-model:value="keyword"
      placeholder="搜索标题/编号"
      clearable
      style="width: 200px"
      @keyup.enter="doSearch"
    />
    <NSelect v-model:value="status" :options="statusOptions" placeholder="状态" clearable style="width: 130px" />
    <NSelect v-model:value="priority" :options="priorityOptions" placeholder="优先级" clearable style="width: 110px" />
    <UserSelect v-model:value="assigneeId" placeholder="负责人" style="width: 140px" />
    <NCheckbox v-model:checked="overdueOnly">仅逾期</NCheckbox>
    <NCheckbox v-model:checked="blockedOnly">仅阻塞</NCheckbox>
    <NButton type="primary" @click="doSearch">查询</NButton>
  </NSpace>
</template>

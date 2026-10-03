<script setup lang="ts">
/**
 * 任务表单抽屉（§6.2.1 任务新建/编辑）
 * - 手动创建全部基础字段；编辑时关键字段（截止/负责人/优先级）变更需填写原因（§6.6.5②）；
 * - 支持父任务选择（层级结构）与里程碑标记。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import { createTask, fetchTaskPage, updateTask } from '@/service/api/collab-task';
import type { Priority, Task, TaskInput, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import UserSelect from './UserSelect.vue';

const props = defineProps<{ show: boolean; task?: Task | null; template?: Partial<TaskInput> | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved', task: Task): void }>();

const message = useMessage();
const saving = ref(false);

const form = ref<TaskInput>({});
const changeReason = ref('');

const typeOptions = ['需求', '开发', '测试', '设计', '文档', '会议', '运营'].map(v => ({ label: v, value: v }));
const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: Number(v) as Priority
}));
const statusOptions = (Object.entries(TASK_STATUS_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: v as TaskStatus
}));
const parentOptions = ref<{ label: string; value: string }[]>([]);

/** 重置表单（打开时） */
watch(
  () => props.show,
  async show => {
    if (!show) return;
    form.value = props.task ? { ...props.task } : { priority: 2, status: 'TODO', tags: [], ...props.template };
    changeReason.value = '';
    const res = await fetchTaskPage({ page: 1, pageSize: 100 });
    parentOptions.value = res.data.list
      .filter(t => t.id !== props.task?.id)
      .map(t => ({ label: `${t.code} ${t.title}`, value: t.id }));
  }
);

/** 编辑时是否触发"变更原因"（关键字段修改，§6.6.5②） */
const needReason = computed(() => {
  if (!props.task) return false;
  const t = props.task;
  return [
    form.value.planEnd !== t.planEnd,
    form.value.assigneeId !== t.assigneeId,
    form.value.priority !== t.priority
  ].some(Boolean);
});

async function save() {
  if (!form.value.title?.trim()) {
    message.warning('请填写任务标题');
    return;
  }
  saving.value = true;
  try {
    const res = props.task
      ? await updateTask(props.task.id, form.value, needReason.value ? changeReason.value : undefined)
      : await createTask(form.value);
    message.success(props.task ? '任务已更新' : '任务已创建');
    emit('saved', res.data);
    emit('update:show', false);
  } catch (e: any) {
    message.error(e.message || '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NDrawer :show="show" :width="560" placement="right" @update:show="v => emit('update:show', v)">
    <NDrawerContent :title="task ? '编辑任务' : '新建任务'" closable>
      <NForm label-placement="left" label-width="90">
        <NFormItem label="标题" required>
          <NInput v-model:value="form.title" placeholder="任务标题" />
        </NFormItem>
        <NFormItem label="任务类型">
          <NSelect v-model:value="form.type" :options="typeOptions" />
        </NFormItem>
        <NFormItem label="优先级">
          <NSelect v-model:value="form.priority" :options="priorityOptions" />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect v-model:value="form.status" :options="statusOptions" />
        </NFormItem>
        <NFormItem label="负责人">
          <UserSelect v-model:value="form.assigneeId" />
        </NFormItem>
        <NFormItem label="参与人">
          <UserSelect v-model:value="form.participantIds" multiple />
        </NFormItem>
        <NFormItem label="抄送人">
          <UserSelect v-model:value="form.ccIds" multiple />
        </NFormItem>
        <NFormItem label="父任务">
          <NSelect
            v-model:value="form.parentId"
            :options="parentOptions"
            clearable
            filterable
            placeholder="不选则为一级任务"
          />
        </NFormItem>
        <NFormItem label="计划开始">
          <NDatePicker v-model:value="form.planStart" value-format="yyyy-MM-dd" type="date" style="width: 100%" />
        </NFormItem>
        <NFormItem label="计划截止">
          <NDatePicker v-model:value="form.planEnd" value-format="yyyy-MM-dd" type="date" style="width: 100%" />
        </NFormItem>
        <NFormItem label="工时预估(h)">
          <NInputNumber v-model:value="form.estHours" :min="0" style="width: 100%" />
        </NFormItem>
        <NFormItem label="里程碑">
          <NSwitch v-model:value="form.milestone" />
        </NFormItem>
        <NFormItem v-if="form.milestone" label="里程碑级">
          <NSelect
            v-model:value="form.milestoneLevel"
            :options="[
              { label: '一级', value: 1 },
              { label: '二级', value: 2 }
            ]"
          />
        </NFormItem>
        <NFormItem label="标签">
          <NSelect v-model:value="form.tags" multiple filterable tag :options="[]" placeholder="输入后回车创建标签" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="form.description" type="textarea" :rows="4" placeholder="任务目标、交付物与验收标准" />
        </NFormItem>
        <NFormItem v-if="needReason" label="变更原因" required>
          <NInput
            v-model:value="changeReason"
            type="textarea"
            :rows="2"
            placeholder="截止时间/负责人/优先级变更需填写原因"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="emit('update:show', false)">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

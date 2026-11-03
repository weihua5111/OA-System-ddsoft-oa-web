<script setup lang="ts">
/**
 * 任务新增 / 编辑弹窗
 *
 * 20261026-chenweihua：
 * - 关联业务（线索 / 客户 / 商机 / 订单）由跳转方通过 query 带入，这里只读展示 ——
 *   任务是从某条业务派生出来的，允许随手改关联对象会让「这条任务属于谁」失真；
 * - 任务状态不在表单里改，只能由「完成」「取消」两个动作推进（后端有状态流转判定）。
 */
import { computed, reactive, watch } from 'vue';
import { OFFICE_TASK_TYPE_OPTIONS } from '@/views/crms/office/components/officeDict';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmBizType, CrmTask, CrmTaskCmd, CrmTaskType } from '@/types/api/crms';

interface Props {
  /** 编辑时的原始任务；为 null 表示新增 */
  task: CrmTask | null;
  /** 预填的关联业务类型 */
  bizType?: CrmBizType | null;
  /** 预填的关联业务 id */
  bizId?: string | null;
  /** 预填的关联业务名称 */
  bizName?: string | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmTaskCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  title: '',
  taskType: 'normal' as CrmTaskType,
  bizType: null as CrmBizType | null,
  bizId: null as string | null,
  bizName: '',
  startTime: null as string | null,
  deadline: null as string | null,
  content: '',
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.task !== null);

/** 任务自身字段 */
function fillTaskBase(source: CrmTask | null): void {
  form.title = source?.title ?? '';
  form.taskType = source?.taskType ?? 'normal';
  form.startTime = source?.startTime ?? null;
  form.deadline = source?.deadline ?? null;
  form.content = source?.content ?? '';
  form.remark = source?.remark ?? '';
}

/** 关联与归属字段：新建时用跳转方带来的业务上下文 */
function fillTaskRelations(source: CrmTask | null): void {
  form.bizType = source?.bizType ?? props.bizType ?? null;
  form.bizId = source?.bizId ?? props.bizId ?? null;
  form.bizName = source?.bizName ?? props.bizName ?? '';
  form.ownerId = source?.ownerId ?? null;
}

watch(
  () => [show.value, props.task] as const,
  () => {
    if (!show.value) return;
    fillTaskBase(props.task);
    fillTaskRelations(props.task);
  },
  { immediate: true }
);

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.task?.ownerId === ownerId ? (props.task.ownerName ?? undefined) : undefined;
}

function onTypeChange(value: string | null): void {
  form.taskType = (value ?? 'normal') as CrmTaskType;
}

function handleSubmit(): void {
  if (!form.title.trim()) return;
  const payload: CrmTaskCmd = {
    title: form.title.trim(),
    taskType: form.taskType,
    bizType: form.bizType,
    bizId: form.bizId,
    bizName: form.bizName || undefined,
    startTime: form.startTime,
    deadline: form.deadline,
    content: form.content.trim() || undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.task) payload.id = props.task.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="office-task-form"
    :title="isEdit ? '编辑任务' : '新增任务'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="任务标题" required>
        <NInput :value="form.title" placeholder="一句话说清要做什么" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="任务类型">
        <NSelect :value="form.taskType" :options="OFFICE_TASK_TYPE_OPTIONS" @update:value="onTypeChange" />
      </NFormItem>
      <NFormItem label="关联业务">
        <NInput :value="form.bizName || '无（独立任务）'" disabled />
      </NFormItem>
      <NFormItem label="开始时间">
        <NDatePicker
          :formatted-value="form.startTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="office-task-form__field"
          @update:formatted-value="v => (form.startTime = v)"
        />
      </NFormItem>
      <NFormItem label="截止时间">
        <NDatePicker
          :formatted-value="form.deadline"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="office-task-form__field"
          @update:formatted-value="v => (form.deadline = v)"
        />
      </NFormItem>
      <NFormItem label="负责人">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择负责人"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="任务内容">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="4"
          placeholder="任务要求与验收标准"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.office-task-form__field {
  width: 100%;
}
</style>

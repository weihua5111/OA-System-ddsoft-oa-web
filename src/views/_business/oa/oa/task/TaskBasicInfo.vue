<script setup lang="ts">
/**
 * 任务基本信息组件
 * @author chenweihua
 * @description 任务基本信息编辑表单
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NColorPicker,
  NDatePicker,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';
import {
  type Task,
  type TaskCreateDTO,
  type TaskEmergencyLevel,
  type TaskPriority,
  type TaskStatus,
  fetchTaskCreate,
  fetchTaskDetail,
  fetchTaskUpdate
} from './api';

const props = defineProps<{
  taskId?: string;
  projectId?: string;
  defaultData?: Partial<TaskCreateDTO>;
}>();

const emit = defineEmits<{
  (e: 'submit', data: TaskCreateDTO): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const isEdit = computed(() => Boolean(props.taskId));

// 表单数据
const formData = reactive<TaskCreateDTO>({
  title: '',
  type: 1,
  emergencyLevel: 1,
  priority: 1,
  projectId: props.projectId || '',
  stageId: undefined,
  planStartTime: '',
  planEndTime: '',
  workHour: undefined,
  comment: '',
  titleColor: ''
});

// 任务类型选项
const typeOptions = computed(() => [
  { label: $t('oa.task.type.normal'), value: 1 },
  { label: $t('oa.task.type.stage'), value: 2 },
  { label: $t('oa.task.type.milestone'), value: 3 }
]);

// 紧急程度选项
const emergencyOptions = computed(() => [
  { label: $t('oa.task.level.normal'), value: 1 },
  { label: $t('oa.task.level.urgent'), value: 2 },
  { label: $t('oa.task.level.critical'), value: 3 }
]);

// 优先级选项
const priorityOptions = computed(() => [
  { label: $t('oa.task.level.normal'), value: 1 },
  { label: $t('oa.task.level.important'), value: 2 },
  { label: $t('oa.task.level.urgent'), value: 3 },
  { label: $t('oa.task.level.veryImportant'), value: 4 }
]);

// 加载任务详情
async function loadDetail() {
  if (!props.taskId) return;

  loading.value = true;
  try {
    const detail = await fetchTaskDetail(props.taskId);
    Object.assign(formData, {
      title: detail.title,
      type: detail.type,
      emergencyLevel: detail.emergencyLevel,
      priority: detail.priority,
      projectId: detail.projectId,
      stageId: detail.stageId,
      planStartTime: detail.planStartTime,
      planEndTime: detail.planEndTime,
      workHour: detail.workHour,
      comment: detail.comment,
      titleColor: detail.titleColor
    });
  } catch (error) {
    message.error($t('oa.task.loadDetailFailed'));
  } finally {
    loading.value = false;
  }
}

// 提交
async function handleSubmit() {
  if (!formData.title?.trim()) {
    message.error($t('oa.task.titleRequired'));
    return;
  }

  submitting.value = true;
  try {
    if (isEdit.value && props.taskId) {
      await fetchTaskUpdate(props.taskId, formData);
      message.success($t('common.updateSuccess'));
    } else {
      await fetchTaskCreate(formData);
      message.success($t('oa.task.createSuccess'));
    }
    emit('submit', formData);
  } catch (error) {
    message.error($t('common.operationFailed'));
  } finally {
    submitting.value = false;
  }
}

// 取消
function handleCancel() {
  emit('cancel');
}

// 监听任务ID变化
watch(
  () => props.taskId,
  () => {
    if (props.taskId) {
      loadDetail();
    } else if (props.defaultData) {
      Object.assign(formData, props.defaultData);
    }
  },
  { immediate: true }
);

// 监听默认数据变化
watch(
  () => props.defaultData,
  data => {
    if (data) {
      Object.assign(formData, data);
    }
  },
  { deep: true }
);
</script>

<template>
  <div class="task-basic-info">
    <NForm ref="formRef" :model="formData" label-placement="top" require-mark-placement="right-hanging">
      <NGrid :cols="2" :x-gap="24">
        <!-- 任务名称 -->
        <NGridItem :span="2">
          <NFormItem :label="$t('oa.task.title')" path="title" required>
            <NSpace align="center" :wrap="false">
              <NInput
                v-model:value="formData.title"
                :placeholder="$t('oa.task.titlePlaceholder')"
                :disabled="loading"
              />
              <NColorPicker
                v-model:value="formData.titleColor"
                :swatches="['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#eb2f96']"
                :show-alpha="false"
                @update:value="(v: string) => (formData.titleColor = v)"
              />
            </NSpace>
          </NFormItem>
        </NGridItem>

        <!-- 任务类型 -->
        <NGridItem>
          <NFormItem :label="$t('oa.task.type.label')" path="type">
            <NSelect
              v-model:value="formData.type"
              :options="typeOptions"
              :placeholder="$t('oa.task.type.placeholder')"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>

        <!-- 紧急程度 -->
        <NGridItem>
          <NFormItem :label="$t('oa.task.emergency.label')" path="emergencyLevel">
            <NSelect
              v-model:value="formData.emergencyLevel"
              :options="emergencyOptions"
              :placeholder="$t('oa.task.emergency.placeholder')"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>

        <!-- 优先级 -->
        <NGridItem>
          <NFormItem :label="$t('oa.task.priority.label')" path="priority">
            <NSelect
              v-model:value="formData.priority"
              :options="priorityOptions"
              :placeholder="$t('oa.task.priority.placeholder')"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>

        <!-- 预计工时 -->
        <NGridItem>
          <NFormItem :label="$t('oa.task.estimatedWorkHours')" path="workHour">
            <NInputNumber
              v-model:value="formData.workHour"
              :min="0"
              :precision="1"
              :placeholder="$t('oa.task.estimatedWorkHoursPlaceholder')"
              :disabled="loading"
              style="width: 100%"
            />
          </NFormItem>
        </NGridItem>

        <!-- 计划开始时间 -->
        <NGridItem>
          <NFormItem :label="$t('oa.task.planStartTime')" path="planStartTime">
            <NDatePicker
              v-model:value="formData.planStartTime"
              type="datetime"
              :placeholder="$t('oa.task.planStartTimePlaceholder')"
              :disabled="loading"
              style="width: 100%"
              clearable
              @update:value="(v: number) => (formData.planStartTime = v ? new Date(v).toISOString() : '')"
            />
          </NFormItem>
        </NGridItem>

        <!-- 计划结束时间 -->
        <NGridItem>
          <NFormItem :label="$t('oa.task.planEndTime')" path="planEndTime">
            <NDatePicker
              v-model:value="formData.planEndTime"
              type="datetime"
              :placeholder="$t('oa.task.planEndTimePlaceholder')"
              :disabled="loading"
              style="width: 100%"
              clearable
              @update:value="(v: number) => (formData.planEndTime = v ? new Date(v).toISOString() : '')"
            />
          </NFormItem>
        </NGridItem>

        <!-- 任务描述 -->
        <NGridItem :span="2">
          <NFormItem :label="$t('oa.task.description')" path="comment">
            <NInput
              v-model:value="formData.comment"
              type="textarea"
              :rows="4"
              :placeholder="$t('oa.task.descriptionPlaceholder')"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NForm>

    <!-- 操作按钮 -->
    <div class="form-actions">
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? $t('common.save') : $t('oa.task.create') }}
        </NButton>
      </NSpace>
    </div>
  </div>
</template>

<style scoped>
.task-basic-info {
  padding: 16px 0;
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
</style>

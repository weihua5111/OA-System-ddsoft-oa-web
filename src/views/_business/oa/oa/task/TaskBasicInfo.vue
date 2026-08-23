<script setup lang="ts">
/**
 * 任务基本信息组件
 * @author chenweihua
 * @description 任务基本信息编辑表单
 */
import { ref, reactive, watch, computed } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NDatePicker,
  NSwitch,
  NColorPicker,
  NButton,
  NSpace,
  NGrid,
  NGridItem,
  useMessage
} from 'naive-ui';
import {
  fetchTaskDetail,
  fetchTaskCreate,
  fetchTaskUpdate,
  type Task,
  type TaskCreateDTO,
  type TaskStatus,
  type TaskPriority,
  type TaskEmergencyLevel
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
const isEdit = computed(() => !!props.taskId);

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
const typeOptions = [
  { label: '普通任务', value: 1 },
  { label: '阶段任务', value: 2 },
  { label: '里程碑', value: 3 }
];

// 紧急程度选项
const emergencyOptions = [
  { label: '普通', value: 1 },
  { label: '紧急', value: 2 },
  { label: '非常紧急', value: 3 }
];

// 优先级选项
const priorityOptions = [
  { label: '普通', value: 1 },
  { label: '重要', value: 2 },
  { label: '紧急', value: 3 },
  { label: '非常重要', value: 4 }
];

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
    message.error('加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

// 提交
async function handleSubmit() {
  if (!formData.title?.trim()) {
    message.error('请输入任务名称');
    return;
  }

  submitting.value = true;
  try {
    if (isEdit.value && props.taskId) {
      await fetchTaskUpdate(props.taskId, formData);
      message.success('更新成功');
    } else {
      await fetchTaskCreate(formData);
      message.success('创建成功');
    }
    emit('submit', formData);
  } catch (error) {
    message.error('操作失败');
  } finally {
    submitting.value = false;
  }
}

// 取消
function handleCancel() {
  emit('cancel');
}

// 监听任务ID变化
watch(() => props.taskId, () => {
  if (props.taskId) {
    loadDetail();
  } else if (props.defaultData) {
    Object.assign(formData, props.defaultData);
  }
}, { immediate: true });

// 监听默认数据变化
watch(() => props.defaultData, (data) => {
  if (data) {
    Object.assign(formData, data);
  }
}, { deep: true });
</script>

<template>
  <div class="task-basic-info">
    <NForm
      ref="formRef"
      :model="formData"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <NGrid :cols="2" :x-gap="24">
        <!-- 任务名称 -->
        <NGridItem :span="2">
          <NFormItem label="任务名称" path="title" required>
            <NSpace align="center" :wrap="false">
              <NInput
                v-model:value="formData.title"
                placeholder="请输入任务名称"
                :disabled="loading"
              />
              <NColorPicker
                v-model:value="formData.titleColor"
                :swatches="['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#eb2f96']"
                :show-alpha="false"
                @update:value="(v: string) => formData.titleColor = v"
              />
            </NSpace>
          </NFormItem>
        </NGridItem>

        <!-- 任务类型 -->
        <NGridItem>
          <NFormItem label="任务类型" path="type">
            <NSelect
              v-model:value="formData.type"
              :options="typeOptions"
              placeholder="请选择任务类型"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>

        <!-- 紧急程度 -->
        <NGridItem>
          <NFormItem label="紧急程度" path="emergencyLevel">
            <NSelect
              v-model:value="formData.emergencyLevel"
              :options="emergencyOptions"
              placeholder="请选择紧急程度"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>

        <!-- 优先级 -->
        <NGridItem>
          <NFormItem label="优先级" path="priority">
            <NSelect
              v-model:value="formData.priority"
              :options="priorityOptions"
              placeholder="请选择优先级"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>

        <!-- 预计工时 -->
        <NGridItem>
          <NFormItem label="预计工时（小时）" path="workHour">
            <NInputNumber
              v-model:value="formData.workHour"
              :min="0"
              :precision="1"
              placeholder="请输入预计工时"
              :disabled="loading"
              style="width: 100%"
            />
          </NFormItem>
        </NGridItem>

        <!-- 计划开始时间 -->
        <NGridItem>
          <NFormItem label="计划开始时间" path="planStartTime">
            <NDatePicker
              v-model:value="formData.planStartTime"
              type="datetime"
              placeholder="请选择计划开始时间"
              :disabled="loading"
              style="width: 100%"
              clearable
              @update:value="(v: number) => formData.planStartTime = v ? new Date(v).toISOString() : ''"
            />
          </NFormItem>
        </NGridItem>

        <!-- 计划结束时间 -->
        <NGridItem>
          <NFormItem label="计划结束时间" path="planEndTime">
            <NDatePicker
              v-model:value="formData.planEndTime"
              type="datetime"
              placeholder="请选择计划结束时间"
              :disabled="loading"
              style="width: 100%"
              clearable
              @update:value="(v: number) => formData.planEndTime = v ? new Date(v).toISOString() : ''"
            />
          </NFormItem>
        </NGridItem>

        <!-- 任务描述 -->
        <NGridItem :span="2">
          <NFormItem label="任务描述" path="comment">
            <NInput
              v-model:value="formData.comment"
              type="textarea"
              :rows="4"
              placeholder="请输入任务描述"
              :disabled="loading"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NForm>

    <!-- 操作按钮 -->
    <div class="form-actions">
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? '保存' : '创建' }}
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
  border-top: 1px solid #f0f0f0;
}
</style>

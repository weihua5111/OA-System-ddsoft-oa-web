<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NAlert,
  NTabs,
  NTabPane,
  NCollapse,
  NCollapseItem,
  useMessage
} from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import {
  fetchSchedulerTaskDetail,
  fetchAddSchedulerTask,
  fetchUpdateSchedulerTask,
  fetchValidateCronExpression,
  getCronDescription,
  type SchedulerTask,
  type TaskType
} from '@/service/api/monitor/scheduler';
import {
  TASK_TYPE_OPTIONS,
  CRON_PRESETS,
  HTTP_METHOD_OPTIONS,
  TASK_FORM_DEFAULTS
} from '@/service/api/monitor/types';
import { $t } from '@/locales';

defineOptions({ name: 'SchedulerTaskForm' });

interface Props {
  taskId?: string | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  success: [];
  cancel: [];
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const loading = ref(false);
const submitting = ref(false);
const cronDescription = ref('');
const nextExecTimes = ref<string[]>([]);
const activeTab = ref('basic');

const isEdit = computed(() => !!props.taskId);
const title = computed(() => (isEdit.value ? '编辑任务' : '新增任务'));

const formData = ref<Partial<SchedulerTask>>({
  ...TASK_FORM_DEFAULTS
});

const rules: FormRules = {
  taskName: {
    required: true,
    message: '请输入任务名称',
    trigger: ['blur', 'input']
  },
  taskType: {
    required: true,
    message: '请选择任务类型',
    trigger: ['blur', 'change']
  },
  cronExpression: {
    required: true,
    message: '请输入Cron表达式',
    trigger: ['blur', 'input']
  },
  execTarget: {
    required: true,
    message: '请输入执行目标',
    trigger: ['blur', 'input']
  }
};

const taskTypeOptions = [
  { label: TASK_TYPE_OPTIONS.HTTP.label, value: 'HTTP' },
  { label: TASK_TYPE_OPTIONS.SCRIPT.label, value: 'SCRIPT' },
  { label: TASK_TYPE_OPTIONS.JAVA_CLASS.label, value: 'JAVA_CLASS' }
];

const execTargetPlaceholder = computed(() => {
  switch (formData.value.taskType) {
    case 'HTTP':
      return '请输入HTTP请求URL，如：https://api.example.com/task';
    case 'SCRIPT':
      return '请输入脚本内容或脚本路径';
    case 'JAVA_CLASS':
      return '请输入Java类全限定名，如：com.example.task.TestTask';
    default:
      return '请输入执行目标';
  }
});

async function loadDetail() {
  if (!props.taskId) return;
  loading.value = true;
  try {
    const data = await fetchSchedulerTaskDetail(props.taskId);
    formData.value = { ...data };
    if (data.cronExpression) {
      cronDescription.value = getCronDescription(data.cronExpression);
    }
  } catch {
    message.error('加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

async function validateCron() {
  if (!formData.value.cronExpression) {
    cronDescription.value = '';
    nextExecTimes.value = [];
    return;
  }
  const { data } = await fetchValidateCronExpression(formData.value.cronExpression);
  if (data) {
    cronDescription.value = data.description || (data.valid ? '表达式有效' : '表达式无效');
    if (data.valid && data.nextExecTime) {
      nextExecTimes.value = [data.nextExecTime];
    }
  }
}

function applyCronPreset(preset: typeof CRON_PRESETS[number]) {
  formData.value.cronExpression = preset.value;
  cronDescription.value = preset.description;
}

async function handleSubmit() {
  if (!formRef.value) return;
  await formRef.value.validate(async (errors) => {
    if (errors) return;
    submitting.value = true;
    try {
      if (isEdit.value) {
        await fetchUpdateSchedulerTask(formData.value);
        message.success('修改成功');
      } else {
        await fetchAddSchedulerTask(formData.value);
        message.success('新增成功');
      }
      emit('success');
    } catch {
      message.error(isEdit.value ? '修改失败' : '新增失败');
    } finally {
      submitting.value = false;
    }
  });
}

function handleCancel() {
  emit('cancel');
}

watch(
  () => props.taskId,
  () => {
    if (props.taskId) {
      loadDetail();
    } else {
      formData.value = { ...TASK_FORM_DEFAULTS };
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="h-full flex flex-col">
    <NAlert v-if="isEdit" type="info" class="mb-16px">
      编辑模式下仅可修改基本配置，如需修改触发器配置请到任务列表操作。
    </NAlert>

    <NForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="120"
      require-mark-placement="right-hanging"
      class="flex-1 overflow-auto"
    >
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 基础配置 -->
        <NTabPane name="basic" tab="基础配置">
          <div class="py-16px">
            <NGrid :cols="1" :x-gap="16" :y-gap="16">
              <NGi>
                <NFormItem label="任务名称" path="taskName">
                  <NInput
                    v-model:value="formData.taskName"
                    placeholder="请输入任务名称"
                    :disabled="isEdit"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="任务类型" path="taskType">
                  <NSelect
                    v-model:value="formData.taskType"
                    :options="taskTypeOptions"
                    placeholder="请选择任务类型"
                    :disabled="isEdit"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="任务描述" path="description">
                  <NInput
                    v-model:value="formData.description"
                    type="textarea"
                    :rows="2"
                    placeholder="请输入任务描述（可选）"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="执行目标" path="execTarget">
                  <NInput
                    v-model:value="formData.execTarget"
                    type="textarea"
                    :rows="3"
                    :placeholder="execTargetPlaceholder"
                  />
                </NFormItem>
              </NGi>

              <NGi v-if="formData.taskType === 'HTTP'">
                <NFormItem label="HTTP方法" path="httpMethod">
                  <NSelect
                    v-model:value="formData.httpMethod"
                    :options="HTTP_METHOD_OPTIONS"
                    placeholder="请选择HTTP方法"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </div>
        </NTabPane>

        <!-- 调度配置 -->
        <NTabPane name="schedule" tab="调度配置">
          <div class="py-16px">
            <NGrid :cols="1" :x-gap="16" :y-gap="16">
              <NGi>
                <NFormItem label="Cron表达式" path="cronExpression">
                  <NInput
                    v-model:value="formData.cronExpression"
                    placeholder="请输入Cron表达式，如：0 0 0 * * ?"
                    @blur="validateCron"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NAlert v-if="cronDescription" :title="cronDescription" type="info" class="mb-16px">
                  <template v-if="nextExecTimes.length > 0">
                    下次执行时间：{{ nextExecTimes[0] }}
                  </template>
                </NAlert>
              </NGi>

              <NGi>
                <div class="mb-8px text-14px text-gray-5">常用表达式预设</div>
                <NSpace>
                  <NButton
                    v-for="preset in CRON_PRESETS"
                    :key="preset.value"
                    size="small"
                    @click="applyCronPreset(preset)"
                  >
                    {{ preset.label }}
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
        </NTabPane>

        <!-- 高级配置 -->
        <NTabPane name="advanced" tab="高级配置">
          <div class="py-16px">
            <NGrid :cols="2" :x-gap="16" :y-gap="16">
              <NGi>
                <NFormItem label="超时时间(ms)" path="timeout">
                  <NInputNumber
                    v-model:value="formData.timeout"
                    :min="1000"
                    :max="300000"
                    :step="1000"
                    placeholder="任务执行超时时间"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="重试次数" path="retryCount">
                  <NInputNumber
                    v-model:value="formData.retryCount"
                    :min="0"
                    :max="10"
                    placeholder="任务失败重试次数"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="重试间隔(s)" path="retryInterval">
                  <NInputNumber
                    v-model:value="formData.retryInterval"
                    :min="1"
                    :max="3600"
                    :step="10"
                    placeholder="重试间隔时间"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="任务参数" path="taskParams">
                  <NInput
                    v-model:value="formData.taskParams"
                    type="textarea"
                    :rows="2"
                    placeholder="JSON格式任务参数（可选）"
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mt-16px">
              <NGi>
                <NFormItem label="异步执行" path="asyncExec">
                  <NSwitch v-model:value="formData.asyncExec" />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="允许并发" path="concurrent">
                  <NSwitch v-model:value="formData.concurrent" />
                </NFormItem>
              </NGi>
            </NGrid>
          </div>
        </NTabPane>
      </NTabs>
    </NForm>

    <!-- 底部操作栏 -->
    <div class="flex justify-end gap-12px pt-16px border-t border-gray-200">
      <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
      <NButton type="primary" :loading="submitting" @click="handleSubmit">
        {{ $t('common.confirm') }}
      </NButton>
    </div>
  </div>
</template>

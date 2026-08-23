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
  useMessage
} from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import {
  fetchSnailJobDetail,
  fetchAddSnailJob,
  fetchUpdateSnailJob,
  type SnailJob
} from '@/service/api/monitor/snailjob';
import {
  EXECUTOR_TYPE_SELECT,
  TASK_TYPE_SELECT,
  CRON_PRESETS,
  SNAIL_JOB_FORM_DEFAULTS
} from '@/service/api/monitor/snailjob-types';
import { $t } from '@/locales';

defineOptions({ name: 'SnailJobForm' });

interface Props {
  jobId?: number | null;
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
const activeTab = ref('basic');

const isEdit = computed(() => !!props.jobId);
const title = computed(() => (isEdit.value ? '编辑任务' : '新增任务'));

const formData = ref<Partial<SnailJob>>({
  ...SNAIL_JOB_FORM_DEFAULTS
});

const rules: FormRules = {
  jobName: {
    required: true,
    message: '请输入任务名称',
    trigger: ['blur', 'input']
  },
  jobGroup: {
    required: true,
    message: '请输入任务组名',
    trigger: ['blur', 'input']
  },
  executorHandler: {
    required: true,
    message: '请输入执行器处理器',
    trigger: ['blur', 'input']
  },
  executorType: {
    required: true,
    message: '请选择执行器类型',
    trigger: ['blur', 'change']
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
  }
};

async function loadDetail() {
  if (!props.jobId) return;
  loading.value = true;
  try {
    const data = await fetchSnailJobDetail(props.jobId);
    formData.value = { ...data };
  } catch {
    message.error('加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

function applyCronPreset(preset: (typeof CRON_PRESETS)[number]) {
  formData.value.cronExpression = preset.value;
}

async function handleSubmit() {
  if (!formRef.value) return;
  await formRef.value.validate(async errors => {
    if (errors) return;
    submitting.value = true;
    try {
      if (isEdit.value) {
        await fetchUpdateSnailJob(props.jobId!, formData.value);
        message.success('修改成功');
      } else {
        await fetchAddSnailJob(formData.value);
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
  () => props.jobId,
  () => {
    if (props.jobId) {
      loadDetail();
    } else {
      formData.value = { ...SNAIL_JOB_FORM_DEFAULTS };
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="h-full flex flex-col">
    <NAlert v-if="isEdit" type="info" class="mb-16px">
      编辑模式下仅可修改基本配置，如需修改调度配置请到任务列表操作。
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
                <NFormItem label="任务名称" path="jobName">
                  <NInput
                    v-model:value="formData.jobName"
                    placeholder="请输入任务名称"
                    :disabled="isEdit"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="任务组" path="jobGroup">
                  <NInput
                    v-model:value="formData.jobGroup"
                    placeholder="请输入任务组名"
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
                <NFormItem label="执行器类型" path="executorType">
                  <NSelect
                    v-model:value="formData.executorType"
                    :options="EXECUTOR_TYPE_SELECT"
                    placeholder="请选择执行器类型"
                    :disabled="isEdit"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="执行器处理器" path="executorHandler">
                  <NInput
                    v-model:value="formData.executorHandler"
                    placeholder="请输入执行器处理器名称"
                    :disabled="isEdit"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="任务类型" path="taskType">
                  <NSelect
                    v-model:value="formData.taskType"
                    :options="TASK_TYPE_SELECT"
                    placeholder="请选择任务类型"
                    :disabled="isEdit"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="执行参数" path="executorParam">
                  <NInput
                    v-model:value="formData.executorParam"
                    type="textarea"
                    :rows="3"
                    placeholder="请输入执行参数（可选，JSON格式）"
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
                  />
                </NFormItem>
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
                <NFormItem label="失败重试次数" path="retryCount">
                  <NInputNumber
                    v-model:value="formData.retryCount"
                    :min="0"
                    :max="10"
                    placeholder="任务失败重试次数"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="超时时间(秒)" path="timeout">
                  <NInputNumber
                    v-model:value="formData.timeout"
                    :min="1"
                    :max="3600"
                    :step="10"
                    placeholder="任务执行超时时间"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="最大线程数" path="maxThreadNum">
                  <NInputNumber
                    v-model:value="formData.maxThreadNum"
                    :min="1"
                    :max="100"
                    placeholder="任务最大线程数"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="分片参数" path="shardingParam">
                  <NInput
                    v-model:value="formData.shardingParam"
                    placeholder="分片任务参数，如：0/2"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="机器地址" path="machineList">
                  <NInput
                    v-model:value="formData.machineList"
                    placeholder="多个用逗号分隔（可选）"
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="1" :x-gap="16" :y-gap="16" class="mt-16px">
              <NGi>
                <NFormItem label="备注" path="remark">
                  <NInput
                    v-model:value="formData.remark"
                    type="textarea"
                    :rows="2"
                    placeholder="请输入备注信息（可选）"
                  />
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

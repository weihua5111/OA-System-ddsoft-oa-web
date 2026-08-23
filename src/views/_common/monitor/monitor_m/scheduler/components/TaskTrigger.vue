<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NSpace,
  NAlert,
  NList,
  NListItem,
  NThing,
  NTag,
  useMessage
} from 'naive-ui';
import {
  fetchSchedulerTaskDetail,
  fetchUpdateSchedulerTask,
  fetchGetNextExecTimes,
  fetchValidateCronExpression,
  type SchedulerTask
} from '@/service/api/monitor/scheduler';
import { CRON_PRESETS } from '@/service/api/monitor/types';
import { $t } from '@/locales';

defineOptions({ name: 'SchedulerTaskTrigger' });

interface Props {
  taskId?: string | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
}>();

const message = useMessage();

const loading = ref(false);
const submitting = ref(false);
const taskData = ref<SchedulerTask | null>(null);
const cronDescription = ref('');
const nextExecTimes = ref<string[]>([]);

const formData = ref({
  cronExpression: ''
});

async function loadTaskDetail() {
  if (!props.taskId) return;
  loading.value = true;
  try {
    const data = await fetchSchedulerTaskDetail(props.taskId);
    taskData.value = data;
    formData.value.cronExpression = data.cronExpression || '';
    if (data.cronExpression) {
      await validateCronExpression(data.cronExpression);
    }
  } catch {
    message.error('加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

async function validateCronExpression(cron: string) {
  if (!cron) {
    cronDescription.value = '';
    nextExecTimes.value = [];
    return;
  }
  const { data } = await fetchValidateCronExpression(cron);
  if (data) {
    cronDescription.value = data.description || (data.valid ? '表达式有效' : '表达式无效');
    if (data.valid) {
      cronDescription.value = data.description || '表达式有效';
    } else {
      cronDescription.value = data.description || '表达式无效';
    }
  }

  if (cron) {
    try {
      const times = await fetchGetNextExecTimes(cron, 5);
      nextExecTimes.value = times || [];
    } catch {
      nextExecTimes.value = [];
    }
  }
}

function applyPreset(preset: typeof CRON_PRESETS[number]) {
  formData.value.cronExpression = preset.value;
  validateCronExpression(preset.value);
}

async function handleSave() {
  if (!props.taskId) return;
  submitting.value = true;
  try {
    await fetchUpdateSchedulerTask({
      taskId: props.taskId,
      cronExpression: formData.value.cronExpression
    });
    message.success('保存成功');
    emit('close');
  } catch {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

function handleClose() {
  emit('close');
}

function handleCronChange() {
  validateCronExpression(formData.value.cronExpression);
}

onMounted(() => {
  loadTaskDetail();
});
</script>

<template>
  <div class="h-full flex flex-col">
    <NAlert v-if="taskData" type="info" class="mb-16px">
      <template #header>
        当前任务: {{ taskData.taskName }}
      </template>
      <template v-if="taskData.description">
        {{ taskData.description }}
      </template>
    </NAlert>

    <NForm label-placement="left" label-width="120" class="flex-1 overflow-auto">
      <NFormItem label="Cron表达式" required>
        <NInput
          v-model:value="formData.cronExpression"
          placeholder="请输入Cron表达式，如：0 0 0 * * ?"
          @blur="handleCronChange"
        />
      </NFormItem>

      <NFormItem v-if="cronDescription" label="表达式说明">
        <div class="text-primary">{{ cronDescription }}</div>
      </NFormItem>

      <NFormItem label="常用预设">
        <NSpace vertical>
          <NSpace>
            <NButton
              v-for="preset in CRON_PRESETS"
              :key="preset.value"
              size="small"
              @click="applyPreset(preset)"
            >
              {{ preset.label }}
            </NButton>
          </NSpace>
          <div class="text-12px text-gray-5">
            {{ CRON_PRESETS[0].description }}
          </div>
        </NSpace>
      </NFormItem>

      <NFormItem v-if="nextExecTimes.length > 0" label="下次执行时间">
        <NList hoverable clickable size="small">
          <NListItem v-for="(time, index) in nextExecTimes" :key="index">
            <NThing>
              <template #avatar>
                <NTag :bordered="false" size="small" type="info">
                  {{ index + 1 }}
                </NTag>
              </template>
              <template #description>
                <span class="text-12px text-gray-5">{{ time }}</span>
              </template>
            </NThing>
          </NListItem>
        </NList>
      </NFormItem>
    </NForm>

    <div class="flex justify-end gap-12px pt-16px border-t border-gray-200">
      <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
      <NButton type="primary" :loading="submitting" @click="handleSave">
        {{ $t('common.save') }}
      </NButton>
    </div>
  </div>
</template>

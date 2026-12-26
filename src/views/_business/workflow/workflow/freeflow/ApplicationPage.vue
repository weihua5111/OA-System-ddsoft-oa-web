<script setup lang="ts">
/**
 * 自由流程申请页面
 * 自由流程是一种灵活的流程模式，用户可以自由选择下一步处理人
 */
import { defineOptions } from 'vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import * as workflowApi from '@/service/api/workflow';
import type { FlowDefinition } from '@/service/api/workflow/types';
import { $t } from '@/locales';

defineOptions({ name: 'WorkflowFreeFlowApplication' });

/**
 * 兼容桥接：fetchFreeFlowList/fetchFreeFlowApply 尚未在 src/service 层实现
 * （全仓无导出，旧前端与后端亦无对应端点）。service 补齐同名导出后自动启用；
 * 当前缺失时调用抛出明确错误，避免 undefined 调用的隐式异常。待 service 补接口后删除桥接。
 */
type FreeFlowListResult = { list?: FlowDefinition[]; total?: number };
type FreeFlowListApi = (params: { status?: string }) => Promise<{ data: FreeFlowListResult | null; error: unknown }>;
type FreeFlowApplyApi = (data: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
type WorkflowApiWithFreeFlow = typeof workflowApi & {
  fetchFreeFlowList?: FreeFlowListApi;
  fetchFreeFlowApply?: FreeFlowApplyApi;
};
const workflowApiBridge = workflowApi as unknown as WorkflowApiWithFreeFlow;
const fetchFreeFlowList: FreeFlowListApi =
  workflowApiBridge.fetchFreeFlowList ??
  (async () => {
    throw new Error('fetchFreeFlowList 服务接口尚未实现');
  });
const fetchFreeFlowApply: FreeFlowApplyApi =
  workflowApiBridge.fetchFreeFlowApply ??
  (async () => {
    throw new Error('fetchFreeFlowApply 服务接口尚未实现');
  });

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const definitionOptions = ref<{ label: string; value: string }[]>([]);

// 表单数据
const formData = reactive({
  definitionId: '',
  title: '',
  urgency: 'general',
  reason: '',
  targetUserId: '',
  targetUserName: ''
});

// 紧急程度选项
const urgencyOptions = [
  { label: '普通', value: 'general' },
  { label: '紧急', value: 'urgent' },
  { label: '非常紧急', value: 'very_urgent' }
];

// 计算属性
const isValid = computed(() => {
  return formData.definitionId && formData.title && formData.targetUserId;
});

// 方法

/** 加载流程列表 */
async function loadDefinitions() {
  loading.value = true;
  try {
    const res = await fetchFreeFlowList({ status: 'published' });
    const list = res.data?.list || [];
    definitionOptions.value = list.map((item: FlowDefinition) => ({
      label: item.name,
      value: item.id
    }));
  } catch {
    message.error('加载流程列表失败');
  } finally {
    loading.value = false;
  }
}

/** 选择处理人 */
function handleSelectUser() {
  // 用户选择器集成（需要与 UserSelector 组件对接）
  // 当前显示提示信息，待接入用户选择组件
  message.info('用户选择器集成中，请通过其他方式选择处理人');
}

/** 提交申请 */
async function handleSubmit() {
  if (!isValid.value) {
    message.warning('请填写完整的申请信息');
    return;
  }

  submitting.value = true;
  try {
    await fetchFreeFlowApply({
      definitionId: formData.definitionId,
      title: formData.title,
      urgency: formData.urgency,
      reason: formData.reason,
      targetUserId: formData.targetUserId,
      targetUserName: formData.targetUserName
    });
    message.success('申请提交成功');
    router.push('/workflow/task');
  } catch {
    message.error('申请提交失败');
  } finally {
    submitting.value = false;
  }
}

/** 重置表单 */
function handleReset() {
  formData.definitionId = '';
  formData.title = '';
  formData.urgency = 'general';
  formData.reason = '';
  formData.targetUserId = '';
  formData.targetUserName = '';
}

// 生命周期
onMounted(() => {
  loadDefinitions();
});
</script>

<template>
  <div class="h-full overflow-auto p-4">
    <NSpin :show="loading">
      <NCard :title="$t('workflow.freeflow.application')" class="mx-auto max-w-3xl">
        <NAlert type="info" class="mb-4">
          <template #header>
            <span class="font-medium">自由流程说明</span>
          </template>
          自由流程允许您自由选择下一步的处理人，适用于灵活审批场景。请填写以下信息提交申请。
        </NAlert>

        <NForm :model="formData" label-placement="top" require-mark-placement="right">
          <NFormItem :label="$t('workflow.processName')" required>
            <NSelect
              v-model:value="formData.definitionId"
              :options="definitionOptions"
              placeholder="请选择流程"
              filterable
            />
          </NFormItem>

          <NFormItem :label="$t('workflow.form.title')" required>
            <NInput v-model:value="formData.title" placeholder="请输入申请标题" maxlength="100" show-count />
          </NFormItem>

          <NFormItem :label="$t('workflow.urgency.level')">
            <NSelect v-model:value="formData.urgency" :options="urgencyOptions" placeholder="请选择紧急程度" />
          </NFormItem>

          <NFormItem :label="$t('workflow.freeflow.targetUser')" required>
            <NSpace vertical>
              <NInput
                v-model:value="formData.targetUserName"
                placeholder="请点击选择处理人"
                readonly
                style="width: 300px"
              >
                <template #suffix>
                  <NButton size="small" @click="handleSelectUser">选择</NButton>
                </template>
              </NInput>
            </NSpace>
          </NFormItem>

          <NFormItem :label="$t('workflow.form.reason')">
            <NInput
              v-model:value="formData.reason"
              type="textarea"
              placeholder="请输入申请原因"
              :rows="4"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem>
            <NSpace>
              <NButton type="primary" :loading="submitting" :disabled="!isValid" @click="handleSubmit">
                {{ $t('common.submit') }}
              </NButton>
              <NButton @click="handleReset">
                {{ $t('common.reset') }}
              </NButton>
              <NButton @click="router.back()">
                {{ $t('common.back') }}
              </NButton>
            </NSpace>
          </NFormItem>
        </NForm>
      </NCard>
    </NSpin>
  </div>
</template>

<script setup lang="ts">
/**
 * 步骤进度条 - 提交成功后展示流程处理进度
 * 对应j前端 processTaskTabs.vue 中的 a-steps 进度条
 *
 * 使用方式：
 * ```vue
 * <StepProgressBar
 *   :inst-id="instanceId"
 *   :step-id="currentStepId"
 *   @close="handleClose"
 * />
 * ```
 *
 * 后端 API：
 * - GET /process/getInstTypeDealList → 获取流程各步骤处理状态
 */
import { defineOptions } from 'vue';
import { onMounted, ref } from 'vue';
import { NButton, NCard, NIcon, NModal, NSpace, NSpin, NStep, NSteps, NTag, useMessage } from 'naive-ui';
import { fetchInstTypeDealList } from '@/service/api/workflow';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {});

const emit = defineEmits<Emits>();

defineOptions({ name: 'StepProgressBar' });

// Props & Emits

interface Props {
  /** 流程实例ID */
  instId: string;
  /** 当前步骤ID */
  stepId?: string;
}

interface Emits {
  (e: 'close'): void;
}

// 状态

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 步骤列表 */
const stepList = ref<StepDealItem[]>([]);

/** 当前步骤索引（1-based，用于 NSteps） */
const currentStepIndex = ref(1);

// 类型

interface StepDealItem {
  /** 步骤ID */
  stepId: string;
  /** 步骤名称 */
  stepName: string;
  /** 步骤状态：0=待处理，1=处理中，2=已完成 */
  status: number;
  /** 办理人ID */
  assigneeId?: string;
  /** 办理人名称 */
  assigneeName?: string;
  /** 办理时间 */
  dealTime?: string;
  /** 用户状态名称 */
  userStatusName?: string;
}

/** 原始步骤数据项 */
interface RawStepItem {
  stepId?: string;
  id?: string;
  stepName?: string;
  name?: string;
  step_id?: string;
  status?: number | string;
  assigneeId?: string;
  assignee_id?: string;
  userId?: string;
  assigneeName?: string;
  assignee_name?: string;
  userName?: string;
  dealTime?: string;
  deal_time?: string;
  endTime?: string;
  end_time?: string;
  userStatusName?: string;
  user_status_name?: string;
}

// 方法

/** 加载步骤处理进度 */
async function loadStepProgress() {
  if (!props.instId) return;

  loading.value = true;
  try {
    const res = await fetchInstTypeDealList({ instId: props.instId, stepId: props.stepId });
    // 服务层泛型为 Record<string, unknown>，后端稳定结构为 { data: [...] }；兼容直接数组
    const wrapper = res.data as Record<string, unknown> | RawStepItem[] | null;
    let data: RawStepItem[] = [];
    if (Array.isArray(wrapper)) {
      data = wrapper;
    } else if (Array.isArray(wrapper?.data)) {
      data = wrapper.data as RawStepItem[];
    }

    stepList.value = data.map((item: RawStepItem) => ({
      stepId: item.stepId || item.id || '',
      stepName: item.stepName || item.name || item.step_id || '未知步骤',
      status: mapStatus(item.status),
      assigneeId: item.assigneeId || item.assignee_id || item.userId || '',
      assigneeName: item.assigneeName || item.assignee_name || item.userName || '',
      dealTime: item.dealTime || item.deal_time || item.endTime || item.end_time || '',
      userStatusName: item.userStatusName || item.user_status_name || ''
    }));

    // 更新当前步骤索引
    if (props.stepId) {
      const idx = stepList.value.findIndex(s => s.stepId === props.stepId);
      if (idx >= 0) {
        currentStepIndex.value = idx + 1;
      }
    } else {
      // 找到第一个非完成状态的步骤
      const runningIdx = stepList.value.findIndex(s => s.status === 1);
      if (runningIdx >= 0) {
        currentStepIndex.value = runningIdx + 1;
      }
    }
  } catch (err) {
    console.error('加载步骤进度失败:', err);
    message.error('加载步骤进度失败');
  } finally {
    loading.value = false;
  }
}

/** 映射旧状态值到 NSteps status */
function mapStatus(status: number | string | undefined): number {
  if (status === 2 || status === 'completed' || status === 'finish') return 2; // 完成
  if (status === 1 || status === 'running' || status === 'process') return 1; // 进行中
  return 0; // 待处理
}

/** 获取 NSteps status 字符串 */
function getStepStatus(step: StepDealItem): 'finish' | 'process' | 'wait' {
  if (step.status === 2) return 'finish';
  if (step.status === 1) return 'process';
  return 'wait';
}

/** 步骤描述：办理人 + 办理时间（模板原引用但未定义，补齐展示逻辑） */
function getStepDescription(step: StepDealItem): string {
  return [step.assigneeName, step.dealTime].filter(Boolean).join(' · ');
}

/** 获取状态标签 */
function getStatusTag(step: StepDealItem) {
  if (step.status === 2) return { type: 'success' as const, text: '已完成' };
  if (step.status === 1) return { type: 'warning' as const, text: '处理中' };
  return { type: 'default' as const, text: '待处理' };
}

/** 刷新 */
function handleRefresh() {
  loadStepProgress();
}

/** 关闭 */
function handleClose() {
  emit('close');
}

// 生命周期

onMounted(() => {
  loadStepProgress();
});
</script>

<template>
  <NModal
    preset="card"
    class="step-progress-modal"
    style="width: 680px"
    title="提交成功 - 流程进度"
    :mask-closable="false"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <!-- 提示信息 -->
      <div class="success-tip">
        <Icon icon="ant-design:check-circle-filled" class="success-icon" aria-hidden="true" />
        <span>提交成功！流程已流转至下一步。</span>
      </div>

      <!-- 步骤进度条 -->
      <NSteps :current="currentStepIndex" class="mt-4" vertical>
        <NStep
          v-for="(step, index) in stepList"
          :key="step.stepId"
          :title="step.stepName"
          :description="getStepDescription(step)"
          :status="getStepStatus(step)"
        >
          <template #icon>
            <Icon
              v-if="step.status === 2"
              icon="ant-design:check-circle-filled"
              class="text-green-500"
              aria-hidden="true"
            />
            <Icon
              v-else-if="step.status === 1"
              icon="ant-design:loading-3-quarters-outlined"
              class="animate-spin text-yellow-500"
              aria-hidden="true"
            />
            <Icon v-else icon="ant-design:clock-circle-outlined" class="text-gray-400" aria-hidden="true" />
          </template>

          <template #default>
            <div class="step-footer">
              <NTag :type="getStatusTag(step).type" size="small">
                {{ getStatusTag(step).text }}
              </NTag>
              <span v-if="step.assigneeName" class="ml-2 text-xs text-gray-500">
                <Icon icon="material-symbols:person-outline" class="mr-1" aria-hidden="true" />
                {{ step.assigneeName }}
              </span>
              <span v-if="step.dealTime" class="ml-2 text-xs text-gray-400">
                {{ step.dealTime }}
              </span>
            </div>
          </template>
        </NStep>
      </NSteps>

      <!-- 无数据 -->
      <div v-if="!loading && stepList.length === 0" class="empty-tip">暂无步骤数据</div>
    </NSpin>

    <template #footer>
      <NSpace justify="space-between">
        <NButton @click="handleRefresh">
          <template #icon>
            <Icon icon="material-symbols:refresh" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton type="primary" @click="handleClose">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.step-progress-modal :deep(.n-card__content) {
  padding-bottom: 8px;
}

.success-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: #f0f9eb;
  border: 1px solid #e1f3d8;
  border-radius: 6px;
  color: #67c23a;
  font-size: 14px;
  font-weight: 500;
}

.success-icon {
  font-size: 18px;
  flex-shrink: 0;
}

.empty-tip {
  text-align: center;
  padding: 32px;
  color: var(--n-text-color-3);
}

.step-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.text-green-500 {
  color: #67c23a;
}

.text-yellow-500 {
  color: #e6a23c;
}

.text-gray-400 {
  color: var(--n-text-color-3);
}

.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>

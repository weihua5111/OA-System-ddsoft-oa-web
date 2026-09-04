<template>
  <div class="process-btn">
    <!-- 发起流程按钮 -->
    <NButton
      v-if="type === 'start'"
      type="primary"
      :loading="loading"
      :disabled="disabled"
      @click="handleStart"
    >
      <template #icon>
        <Icon :icon="icon || 'carbon:play'" aria-hidden="true" />
      </template>
      {{ text || '发起流程' }}
    </NButton>

    <!-- 提交按钮 -->
    <NButton
      v-if="type === 'submit'"
      type="primary"
      :loading="loading"
      :disabled="disabled"
      @click="handleSubmit"
    >
      <template #icon>
        <Icon :icon="icon || 'carbon:checkmark'" aria-hidden="true" />
      </template>
      {{ text || '提交' }}
    </NButton>

    <!-- 同意按钮 -->
    <NButton
      v-if="type === 'approve'"
      type="primary"
      :loading="loading"
      :disabled="disabled"
      @click="handleApprove"
    >
      <template #icon>
        <Icon :icon="icon || 'carbon:checkmark-filled'" aria-hidden="true" />
      </template>
      {{ text || '同意' }}
    </NButton>

    <!-- 拒绝按钮 -->
    <NButton
      v-if="type === 'reject'"
      type="error"
      :loading="loading"
      :disabled="disabled"
      @click="handleReject"
    >
      <template #icon>
        <Icon :icon="icon || 'carbon:close'" aria-hidden="true" />
      </template>
      {{ text || '拒绝' }}
    </NButton>

    <!-- 转交按钮 -->
    <NDropdown
      v-if="type === 'transfer'"
      :options="transferOptions"
      @select="handleTransferSelect"
    >
      <NButton :loading="loading" :disabled="disabled">
        <template #icon>
          <Icon :icon="icon || 'carbon:arrows-horizontal'" aria-hidden="true" />
        </template>
        {{ text || '转交' }}
      </NButton>
    </NDropdown>

    <!-- 退回按钮 -->
    <NDropdown
      v-if="type === 'back'"
      :options="backOptionsList"
      @select="handleBackSelect"
    >
      <NButton :loading="loading" :disabled="disabled">
        <template #icon>
          <Icon :icon="icon || 'carbon:undo'" aria-hidden="true" />
        </template>
        {{ text || '退回' }}
      </NButton>
    </NDropdown>

    <!-- 意见弹窗 -->
    <NModal v-model:show="opinionModalVisible">
      <NCard
        :title="opinionModalTitle"
        style="width: 500px"
        :bordered="false"
        role="dialog"
        aria-modal="true"
      >
        <NForm>
          <NFormItem label="审批意见">
            <NSpace vertical>
              <!-- 快捷意见 -->
              <NSpace :wrap="false">
                <NTag
                  v-for="opinion in quickOpinions"
                  :key="opinion"
                  closable
                  @click="appendOpinion(opinion)"
                >
                  {{ opinion }}
                </NTag>
              </NSpace>

              <NInput
                v-model:value="opinionText"
                type="textarea"
                :rows="4"
                placeholder="请输入审批意见"
              />
            </NSpace>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="opinionModalVisible = false">取消</NButton>
            <NButton type="primary" @click="confirmOpinion">确定</NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>

    <!-- 转交弹窗 -->
    <NModal v-model:show="transferModalVisible">
      <NCard title="转交任务" style="width: 500px" :bordered="false" role="dialog" aria-modal="true">
        <NForm>
          <NFormItem label="转交给">
            <NSelect
              v-model:value="transferUserId"
              placeholder="请选择转交对象"
              filterable
              clearable
              :options="userOptions"
            />
          </NFormItem>

          <NFormItem label="转交原因">
            <NInput v-model="transferReason" type="textarea" :rows="3" placeholder="请输入转交原因" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="transferModalVisible = false">取消</NButton>
            <NButton type="primary" @click="confirmTransfer">确定转交</NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>

    <!-- 退回弹窗 -->
    <NModal v-model:show="backModalVisible">
      <NCard title="退回任务" style="width: 500px" :bordered="false" role="dialog" aria-modal="true">
        <NForm>
          <NFormItem label="退回环节">
            <NSelect
              v-model:value="backStepKey"
              :options="backStepOptions"
              placeholder="请选择退回环节"
              clearable
            />
          </NFormItem>

          <NFormItem label="退回原因">
            <NInput v-model="backReason" type="textarea" :rows="3" placeholder="请输入退回原因" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="backModalVisible = false">取消</NButton>
            <NButton type="error" @click="confirmBack">确定退回</NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>
  </div>
</template>

<script setup lang="ts">
/**
 * 流程按钮组件
 * 支持发起、提交、审批、拒绝、转交、退回等操作
 */
import { ref, computed } from 'vue';
import { NButton, NDropdown, NModal, NCard, NForm, NFormItem, NInput, NSpace, NSelect, NTag, useMessage } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';


;;;
import Icon from '@/components/common/Icon.vue';
import {
  fetchStartProcess,
  fetchCompleteTask,
  fetchDelegateTask,
  fetchRejectToStep,
  fetchRejectableSteps,
  fetchBackPrevStep
} from '@/service/api/workflow';

interface Props {
  /** 按钮类型 */
  type: 'start' | 'submit' | 'approve' | 'reject' | 'transfer' | 'back';
  /** 按钮文本 */
  text?: string;
  /** 图标 */
  icon?: string;
  /** 加载状态 */
  loading?: boolean;
  /** 禁用状态 */
  disabled?: boolean;
  /** 流程Key */
  processKey?: string;
  /** 任务ID */
  taskId?: string;
  /** 退回步骤选项 */
  backSteps?: { label: string; value: string }[];
  /** 用户选项（转交时使用） */
  userOptions?: { label: string; value: number | string }[];
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  disabled: false,
  userOptions: () => []
});

const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'error', error: any): void;
  (e: 'click', type: string): void;
}>();

const message = useMessage();

// ==================== 意见弹窗 ====================
const opinionModalVisible = ref(false);
const opinionModalTitle = ref('审批意见');
const opinionText = ref('');
const opinionCallback = ref<(() => void) | null>(null);

// ==================== 转交弹窗 ====================
const transferModalVisible = ref(false);
const transferUserId = ref<number | string>();
const transferReason = ref('');

// ==================== 退回弹窗 ====================
const backModalVisible = ref(false);
const backStepKey = ref('');
const backReason = ref('');
const backOptions = computed(() => props.backSteps || []);
const backStepOptions = computed(() => props.backSteps || []);

// ==================== 配置数据 ====================
// 快捷意见
const quickOpinions = ['同意', '不同意', '已阅', '请按流程办理', '拟同意'];

// 转交选项
const transferOptions: DropdownOption[] = [
  { label: '转交给指定人', key: 'assignee' },
  { label: '转交给部门负责人', key: 'manager' }
];

// 退回选项
const backOptionsList: DropdownOption[] = [
  { label: '退回上一步', key: 'prev' },
  { label: '退回发起人', key: 'initiator' },
  { label: '退回指定步骤', key: 'step' }
];

// ==================== 事件处理 ====================
function handleStart() {
  emit('click', 'start');
  emit('success');
}

function handleSubmit() {
  emit('click', 'submit');
  emit('success');
}

function handleApprove() {
  opinionModalTitle.value = '同意';
  opinionCallback.value = async () => {
    try {
      await fetchCompleteTask({
        taskId: props.taskId!,
        opinion: opinionText.value,
        approvalResult: 'agree'
      });
      message.success('审批成功');
      opinionModalVisible.value = false;
      opinionText.value = '';
      emit('success');
    } catch (error: any) {
      message.error(error.message || '审批失败');
      emit('error', error);
    }
  };
  opinionModalVisible.value = true;
}

function handleReject() {
  opinionModalTitle.value = '拒绝';
  opinionCallback.value = async () => {
    try {
      await fetchRejectToStep({
        taskId: props.taskId!,
        targetStepId: '',
        opinion: opinionText.value
      });
      message.success('已拒绝');
      opinionModalVisible.value = false;
      opinionText.value = '';
      emit('success');
    } catch (error: any) {
      message.error(error.message || '操作失败');
      emit('error', error);
    }
  };
  opinionModalVisible.value = true;
}

function handleTransferSelect(key: string) {
  if (key === 'assignee') {
    transferModalVisible.value = true;
  }
}

function handleBackSelect(key: string) {
  if (key === 'prev') {
    // 退回上一步
    handleBackToPrev();
  } else if (key === 'initiator') {
    // 退回发起人
    handleBackToInitiator();
  } else if (key === 'step') {
    // 退回指定步骤
    backModalVisible.value = true;
  }
}

async function handleBackToPrev() {
  if (!props.taskId) return;
  try {
    await fetchBackPrevStep({
      taskId: props.taskId,
      opinion: '退回上一步'
    });
    message.success('退回成功');
    emit('success');
  } catch (error: any) {
    message.error(error.message || '退回失败');
    emit('error', error);
  }
}

async function handleBackToInitiator() {
  if (!props.taskId) return;
  try {
    await fetchRejectableSteps(props.taskId).then(async (res) => {
      const steps = res.data || [];
      const initiatorStep = steps.find((s: any) => s.isInitiator);
      if (initiatorStep) {
        await fetchRejectToStep({
          taskId: props.taskId!,
          targetStepId: initiatorStep.stepId,
          opinion: '退回发起人'
        });
        message.success('退回成功');
        emit('success');
      } else {
        message.warning('未找到发起人环节');
      }
    });
  } catch (error: any) {
    message.error(error.message || '退回失败');
    emit('error', error);
  }
}

// ==================== 弹窗操作 ====================
function appendOpinion(text: string) {
  opinionText.value = opinionText.value
    ? `${opinionText.value}\n${text}`
    : text;
}

function confirmOpinion() {
  if (opinionCallback.value) {
    opinionCallback.value();
  }
}

async function confirmTransfer() {
  if (!transferUserId.value) {
    message.warning('请选择转交对象');
    return;
  }
  try {
    await fetchDelegateTask({
      taskId: props.taskId!,
      targetUserId: String(transferUserId.value)
    });
    message.success('转交成功');
    transferModalVisible.value = false;
    transferUserId.value = undefined;
    transferReason.value = '';
    emit('success');
  } catch (error: any) {
    message.error(error.message || '转交失败');
    emit('error', error);
  }
}

async function confirmBack() {
  if (!backStepKey.value) {
    message.warning('请选择退回环节');
    return;
  }
  try {
    await fetchRejectToStep({
      taskId: props.taskId!,
      targetStepId: backStepKey.value,
      opinion: backReason.value
    });
    message.success('退回成功');
    backModalVisible.value = false;
    backStepKey.value = '';
    backReason.value = '';
    emit('success');
  } catch (error: any) {
    message.error(error.message || '退回失败');
    emit('error', error);
  }
}
</script>

<style scoped>
.process-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>

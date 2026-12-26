<script setup lang="ts">
/**
 * 流程审批 - 审批详情页面
 * 对应j前端 showForm.vue + approvalUpdateRecord.vue
 *
 * 功能:
 * 1. 表单内容展示
 * 2. 审批意见填写
 * 3. 审批操作（同意/驳回/转交）
 * 4. 审批历史时间线
 * 5. 操作日志
 */
import { defineOptions, onMounted } from 'vue';
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { NModal } from 'naive-ui';
import {
  NAlert,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSpace,
  NSpin,
  NStep,
  NSteps,
  NTag,
  NTimeline,
  NTimelineItem,
  useDialog,
  useMessage
} from 'naive-ui';
import { CheckCircleOutlined, CloseCircleOutlined, SendOutlined, SwapOutlined } from '@vicons/antd';
import {
  type FlowApprovalData,
  type SaveApprovalParams,
  fetchApprovalDetail,
  fetchOpinionUpdateRecord,
  fetchSaveApproval,
  fetchUserOperationAuth
} from '@/service/api/workflow/tableFlowData';
import { fetchTransferTask } from '@/service/api/workflow/task';
import { $t } from '@/locales';
import UrgeButton from '../components/UrgeButton.vue';
import UrgeHistoryModal from '../components/UrgeHistoryModal.vue';
import EntrustSelector from '../components/EntrustSelector.vue';
import TransferSelector from '../components/Selector/TransferSelector.vue';

defineOptions({ name: 'WorkflowApprovalDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const approvalData = ref<FlowApprovalData | null>(null);
// 服务层 fetchUserOperationAuth 返回 any，页面实际消费 canApprove 等权限字段
interface UserOperationAuthLike {
  canApprove?: boolean;
  [key: string]: unknown;
}
const authData = ref<UserOperationAuthLike | null>(null);
// 后端 findOpinionUpdateRecord 旧端口径字段（newOpinion/oldOpinion/modifyUserName 等），
// 服务层 OpinionRecord 类型为新口径（newContent/updateUserName 等），视图侧同时兼容两套字段
interface ApprovalOpinionRow {
  id: string;
  flowDataId?: string;
  opinionId?: string;
  oldContent?: string;
  newContent?: string;
  oldOpinion?: string;
  newOpinion?: string;
  updateUserId?: string;
  updateUserName?: string;
  modifyUserName?: string;
  updateTime?: string;
  modifyTime?: string;
  approvalDataId?: string;
  reason?: string;
}
const opinionRecords = ref<ApprovalOpinionRow[]>([]);
const showUrgeHistory = ref(false);

// 审批表单
const approvalForm = reactive({
  opinion: '',
  approvalResult: 'pass'
});

// 20260717-新增：委托/转交模态框状态
const entrustModalRef = ref<InstanceType<typeof NModal> | null>(null);
const transferModalRef = ref<InstanceType<typeof NModal> | null>(null);
const showEntrustModal = ref(false);
const showTransferModal = ref(false);

// 20260717-修复：审批提交逻辑
// - pass/reject：调用 fetchSaveApproval（带审批结果转换）
// - delegate：调用 fetchDelegateTask（独立接口）
// - transfer：调用 fetchTransferTask（独立接口）

// 方法

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const dataId = route.query.dataId as string;
    const formId = route.query.formId as string;

    if (!dataId || !formId) {
      message.error('参数错误');
      return;
    }

    // 并行请求详情、权限和审批记录（flat request 统一取 .data）
    const [detailRes, authRes, recordRes] = await Promise.all([
      fetchApprovalDetail(dataId),
      fetchUserOperationAuth(dataId),
      fetchOpinionUpdateRecord(dataId)
    ]);

    approvalData.value = detailRes.data;
    authData.value = (authRes.data ?? null) as UserOperationAuthLike | null;
    opinionRecords.value = (recordRes.data ?? []) as ApprovalOpinionRow[];
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 处理催办成功 */
function handleUrgeSuccess() {
  message.success('催办成功');
}

/** 显示催办历史 */
function handleShowUrgeHistory() {
  showUrgeHistory.value = true;
}

/** 打开委托模态框（20260717-修复委托功能） */
function handleOpenEntrust() {
  if (!approvalData.value) return;
  showEntrustModal.value = true;
}

/** 打开转交流态框（20260717-新增转交功能） */
function handleOpenTransfer() {
  if (!approvalData.value) return;
  showTransferModal.value = true;
}

/** 委托成功回调 */
async function handleEntrustSuccess() {
  message.success('委托成功');
  router.back();
}

/** 转交成功回调（20260717-修复转交功能） */
async function handleTransferSuccess(data?: { sponsorId?: string; participantIds?: string[]; opinion?: string }) {
  if (!approvalData.value) return;
  submitting.value = true;
  try {
    const targetUserId = data?.participantIds?.[0] || data?.sponsorId || '';
    await fetchTransferTask({
      taskId: approvalData.value.taskId || approvalData.value.dataId,
      targetUserId,
      opinion: approvalForm.opinion || data?.opinion || ''
    });
    message.success('转交成功');
    router.back();
  } catch {
    message.error('转交失败');
  } finally {
    submitting.value = false;
  }
}

/** 提交审批（20260717-修复委托/转交/参数映射）
 * - pass/reject：通过 fetchSaveApproval 提交
 * - delegate：调用 fetchDelegateTask（委托独立接口）
 * - transfer：调用 fetchTransferTask（转交独立接口）
 */
async function handleSubmit() {
  if (!approvalData.value) {
    message.error('数据加载失败');
    return;
  }

  const action = approvalForm.approvalResult;

  // 委托：打开委托选择器
  if (action === 'delegate') {
    showEntrustModal.value = true;
    return;
  }

  // 转交：打开转交选择器
  if (action === 'transfer') {
    showTransferModal.value = true;
    return;
  }

  // 驳回必须有意见
  if (action === 'reject' && !approvalForm.opinion) {
    message.warning('请填写驳回意见');
    return;
  }

  submitting.value = true;
  try {
    // 使用服务层 SaveApprovalParams 契约，并保留旧页面额外携带、但服务函数当前未转发的字段
    type ApprovalSubmitPayload = SaveApprovalParams & {
      // 服务函数参数要求 taskId（后端 TaskActionDTO @NotBlank），SaveApprovalParams 未声明，本地补齐
      taskId: string;
      approvalEnd?: number;
      urgency?: string;
      businessTitle?: string;
      businessKey?: string;
    };
    const payload: ApprovalSubmitPayload = {
      // taskId 必传：后端 TaskActionDTO 对它做 @NotBlank 校验，缺失会 400。
      // 审批列表页的旧接口不一定回传 taskId，退回 dataId，与下方转交逻辑同一兜底口径。
      taskId: approvalData.value.taskId || approvalData.value.dataId,
      dataId: approvalData.value.dataId,
      formId: approvalData.value.formId,
      instanceId: approvalData.value.instanceId,
      definitionId: approvalData.value.definitionId,
      stepId: approvalData.value.stepId,
      stepName: approvalData.value.stepName,
      opinion: approvalForm.opinion,
      approvalResult: action,
      approvalEnd: 1,
      urgency: approvalData.value.urgency,
      businessTitle: approvalData.value.businessTitle,
      businessKey: approvalData.value.businessKey
    };
    await fetchSaveApproval(payload);

    message.success('提交成功');
    router.back();
  } catch {
    message.error('提交失败');
  } finally {
    submitting.value = false;
  }
}

/** 返回 */
function handleBack() {
  router.back();
}

/** 获取审批结果标签类型 */
function getResultTagType(result: string): 'success' | 'error' | 'warning' | 'info' {
  switch (result) {
    case 'pass':
      return 'success';
    case 'reject':
      return 'error';
    case 'transfer':
      return 'warning';
    case 'delegate':
      return 'info';
    default:
      return 'info';
  }
}

/** 获取审批结果文本 */
function getResultText(result: string): string {
  switch (result) {
    case 'pass':
      return '同意';
    case 'reject':
      return '驳回';
    case 'transfer':
      return '转交';
    case 'delegate':
      return '委托';
    case 'cc':
      return '抄送';
    default:
      return result;
  }
}

// 生命周期
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="approval-detail-container">
    <NSpin :show="loading">
      <div class="detail-layout">
        <!-- 左侧：表单内容 -->
        <div class="form-section">
          <NCard title="表单内容" :bordered="false">
            <div class="form-content">
              <div v-if="approvalData" class="form-data">
                <div class="form-field">
                  <span class="field-label">业务标题：</span>
                  <span class="field-value">{{ approvalData.businessTitle || '-' }}</span>
                </div>
                <div class="form-field">
                  <span class="field-label">流水号：</span>
                  <span class="field-value">{{ approvalData.businessKey || '-' }}</span>
                </div>
                <div class="form-field">
                  <span class="field-label">申请人：</span>
                  <span class="field-value">{{ approvalData.userName || '-' }}</span>
                </div>
                <div class="form-field">
                  <span class="field-label">申请部门：</span>
                  <span class="field-value">{{ approvalData.deptName || '-' }}</span>
                </div>
                <div class="form-field">
                  <span class="field-label">申请时间：</span>
                  <span class="field-value">{{ approvalData.createTime || '-' }}</span>
                </div>
                <div class="form-field">
                  <span class="field-label">紧急程度：</span>
                  <NTag
                    :type="
                      approvalData.urgency === 'urgent'
                        ? 'warning'
                        : approvalData.urgency === 'very_urgent'
                          ? 'error'
                          : 'default'
                    "
                    size="small"
                  >
                    {{ approvalData.urgencyText || '一般' }}
                  </NTag>
                </div>
                <div class="form-field">
                  <span class="field-label">当前步骤：</span>
                  <span class="field-value">{{ approvalData.stepName || '-' }}</span>
                </div>
                <!-- 催办按钮 -->
                <div v-if="authData?.canUrge" class="form-field">
                  <span class="field-label">催办操作：</span>
                  <UrgeButton
                    :data-id="approvalData.dataId"
                    :form-id="approvalData.formId"
                    :show-urge-all="true"
                    @success="handleUrgeSuccess"
                    @history="handleShowUrgeHistory"
                  />
                </div>
              </div>
              <div v-else class="empty-data">暂无数据</div>
            </div>
          </NCard>

          <!-- 审批意见填写 -->
          <NCard v-if="authData?.canApprove" title="审批意见" :bordered="false" class="mt-4">
            <NForm :model="approvalForm" label-placement="top">
              <NFormItem label="审批操作">
                <NSelect
                  v-model:value="approvalForm.approvalResult"
                  :options="[
                    { label: '同意', value: 'pass' },
                    { label: '驳回', value: 'reject' },
                    { label: '转交', value: 'transfer' },
                    { label: '委托', value: 'delegate' }
                  ]"
                  style="width: 200px"
                />
              </NFormItem>
              <NFormItem label="审批意见">
                <NInput v-model:value="approvalForm.opinion" type="textarea" placeholder="请输入审批意见" :rows="4" />
              </NFormItem>
            </NForm>
            <div class="approval-actions">
              <NSpace>
                <NButton type="primary" :loading="submitting" @click="handleSubmit">
                  <template #icon>
                    <NIcon aria-hidden="true"><SendOutlined /></NIcon>
                  </template>
                  提交审批
                </NButton>
                <NButton @click="handleBack">返回</NButton>
              </NSpace>
            </div>
          </NCard>
        </div>

        <!-- 右侧：审批历史 -->
        <div class="history-section">
          <NCard title="审批历史" :bordered="false">
            <NTimeline v-if="opinionRecords.length > 0">
              <NTimelineItem
                v-for="record in opinionRecords"
                :key="record.id"
                :type="getResultTagType(record.newOpinion ? 'pass' : 'info')"
              >
                <template #header>
                  <span class="timeline-header">
                    <strong>{{ record.modifyUserName || '-' }}</strong>
                    <NTag :type="getResultTagType(record.approvalDataId || '')" size="small">
                      {{ record.newOpinion ? getResultText(record.newOpinion) : '提交' }}
                    </NTag>
                  </span>
                </template>
                <div class="timeline-content">
                  <p v-if="record.oldOpinion && record.newOpinion">
                    <span class="opinion-change">原意见：{{ record.oldOpinion }}</span>
                    <span class="opinion-arrow">→</span>
                    <span class="opinion-new">新意见：{{ record.newOpinion }}</span>
                  </p>
                  <p v-else-if="record.newOpinion">
                    {{ record.newOpinion }}
                  </p>
                  <p class="timeline-time">{{ record.modifyTime }}</p>
                </div>
              </NTimelineItem>
            </NTimeline>
            <NAlert v-else type="info" :show-icon="false">暂无审批记录</NAlert>
          </NCard>

          <!-- 操作日志 -->
          <NCard title="操作日志" :bordered="false" class="mt-4">
            <NAlert type="info" :show-icon="false">暂无操作日志</NAlert>
          </NCard>
        </div>
      </div>
    </NSpin>

    <!-- 催办历史弹窗 -->
    <UrgeHistoryModal v-model:show="showUrgeHistory" :data-id="approvalData?.dataId || ''" />

    <!-- 委托选择器弹窗（20260717-修复委托功能） -->
    <EntrustSelector
      v-model:visible="showEntrustModal"
      :inst-id="approvalData?.instanceId || ''"
      :task-id="approvalData?.taskId || approvalData?.dataId || ''"
      :step-id="approvalData?.stepId || ''"
      :bus-name="approvalData?.businessTitle || ''"
      @ok="handleEntrustSuccess"
    />

    <!-- 转交选择器弹窗（20260717-新增转交功能） -->
    <TransferSelector
      v-model:visible="showTransferModal"
      :inst-id="approvalData?.instanceId || ''"
      :task-id="approvalData?.taskId || approvalData?.dataId || ''"
      :step-id="approvalData?.stepId || ''"
      @confirm="handleTransferSuccess"
    />
  </div>
</template>

<style scoped>
.approval-detail-container {
  height: 100%;
  overflow: auto;
  padding: 16px;
}

.detail-layout {
  display: flex;
  gap: 16px;
  min-height: calc(100vh - 100px);
}

.form-section {
  flex: 1;
  min-width: 0;
}

.history-section {
  width: 400px;
  flex-shrink: 0;
}

.form-content {
  padding: 16px 0;
}

.form-data {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field-label {
  color: var(--text-2);
  font-size: 14px;
  min-width: 80px;
}

.field-value {
  color: var(--text-1);
  font-size: 14px;
}

.empty-data {
  text-align: center;
  color: var(--text-3);
  padding: 40px;
}

.mt-4 {
  margin-top: 16px;
}

.approval-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.timeline-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.timeline-content {
  margin-top: 8px;
  font-size: 14px;
}

.timeline-content p {
  margin: 4px 0;
}

.timeline-time {
  color: var(--text-3);
  font-size: 12px;
  margin-top: 4px;
}

.opinion-change {
  color: var(--text-3);
  text-decoration: line-through;
}

.opinion-arrow {
  margin: 0 8px;
  color: var(--text-3);
}

.opinion-new {
  color: var(--text-1);
}
</style>

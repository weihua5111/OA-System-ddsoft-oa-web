<script setup lang="ts">
/**
 * 合同审批节点占位组件
 * @author chenweihua
 * @description 用于OA审批流程中嵌入合同审批节点，后续与Flowable工作流引擎集成
 */
import { ref, computed } from 'vue';
import {
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NTag,
  NButton,
  NSpace,
  NInput,
  NAlert,
  NIcon,
  NDivider,
  useMessage
} from 'naive-ui';
;

/** 审批状态枚举 */
type ApprovalStatus = 'pending' | 'processing' | 'approved' | 'rejected';

/** 合同信息接口 */
interface ContractInfo {
  contractNo: string;
  contractName: string;
  contractAmount: number;
  partyA?: string;
  partyB?: string;
  signDate?: string;
}

/** 组件Props */
interface Props {
  /** 审批状态 */
  status?: ApprovalStatus;
  /** 合同信息 */
  contractInfo?: ContractInfo;
  /** 是否只读模式（查看已审批记录时） */
  readonly?: boolean;
  /** 审批节点ID（用于Flowable集成） */
  nodeId?: string;
  /** 流程实例ID（用于Flowable集成） */
  processInstanceId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  status: 'pending',
  contractInfo: () => ({
    contractNo: '',
    contractName: '',
    contractAmount: 0
  }),
  readonly: false,
  nodeId: '',
  processInstanceId: ''
});

const emit = defineEmits<{
  /** 审批通过 */
  (e: 'approve', opinion: string): void;
  /** 审批驳回 */
  (e: 'reject', opinion: string): void;
  /** 查看合同详情 */
  (e: 'viewContract'): void;
}>();

const message = useMessage();

// 审批意见
const opinion = ref('');

// 提交状态
const submitting = ref(false);

/** 状态配置 */
const statusConfig = computed(() => {
  const configMap: Record<ApprovalStatus, { label: string; type: 'default' | 'info' | 'success' | 'error'; icon: typeof TimeOutline }> = {
    pending: { label: '待审批', type: 'default', icon: TimeOutline },
    processing: { label: '审批中', type: 'info', icon: SyncOutline },
    approved: { label: '已通过', type: 'success', icon: CheckCircleOutline },
    rejected: { label: '已驳回', type: 'error', icon: CloseCircleOutline }
  };
  return configMap[props.status];
});

/** 格式化金额 */
function formatAmount(amount: number): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2
  }).format(amount);
}

/** 审批通过 */
async function handleApprove() {
  if (!props.readonly) {
    submitting.value = true;
    try {
      emit('approve', opinion.value);
      message.success('审批已通过');
    } catch {
      message.error('操作失败');
    } finally {
      submitting.value = false;
    }
  }
}

/** 审批驳回 */
async function handleReject() {
  if (!opinion.value.trim() && !props.readonly) {
    message.warning('请填写驳回意见');
    return;
  }
  if (!props.readonly) {
    submitting.value = true;
    try {
      emit('reject', opinion.value);
      message.success('已驳回');
    } catch {
      message.error('操作失败');
    } finally {
      submitting.value = false;
    }
  }
}

/** 查看合同详情 */
function handleViewContract() {
  emit('viewContract');
}
</script>

<template>
  <NCard class="contract-approval-node" :bordered="true" size="small">
    <template #header>
      <div class="card-header">
        <NSpace align="center" :size="12">
          <NIcon size="20" :component="DocumentTextOutline" aria-hidden="true" />
          <span class="header-title">合同审批节点</span>
          <NTag :type="statusConfig.type" size="small" round>
            {{ statusConfig.label }}
          </NTag>
        </NSpace>
      </div>
    </template>

    <!-- 审批状态卡片 -->
    <NAlert
      :type="statusConfig.type"
      :title="`当前状态: ${statusConfig.label}`"
      class="status-alert"
      size="small"
    >
      <template #icon>
        <NIcon :component="statusConfig.icon" aria-hidden="true" />
      </template>
      <template v-if="!readonly && (status === 'pending' || status === 'processing')">
        请填写审批意见并完成审批操作
      </template>
      <template v-else-if="status === 'approved'">
        该合同已通过审批
      </template>
      <template v-else-if="status === 'rejected'">
        该合同已被驳回
      </template>
    </NAlert>

    <NDivider />

    <!-- 合同信息预览 -->
    <div class="contract-info">
      <div class="info-title">合同信息</div>
      <NDescriptions :column="2" size="small" label-placement="left">
        <NDescriptionsItem label="合同编号">
          {{ contractInfo.contractNo || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="合同名称">
          {{ contractInfo.contractName || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="合同金额">
          <span class="amount">{{ formatAmount(contractInfo.contractAmount) }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="签订日期">
          {{ contractInfo.signDate || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="甲方">
          {{ contractInfo.partyA || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="乙方">
          {{ contractInfo.partyB || '-' }}
        </NDescriptionsItem>
      </NDescriptions>

      <div v-if="contractInfo.contractNo" class="view-detail">
        <NButton text type="primary" size="small" @click="handleViewContract">
          查看合同详情 &gt;
        </NButton>
      </div>
    </div>

    <NDivider />

    <!-- 审批意见填写区域 -->
    <div class="approval-opinion">
      <div class="opinion-title">审批意见</div>
      <NInput
        v-model:value="opinion"
        type="textarea"
        :rows="3"
        :placeholder="readonly ? '' : '请填写审批意见...'"
        :disabled="readonly"
        :maxlength="500"
        show-count
      />
    </div>

    <!-- 审批按钮 -->
    <template v-if="!readonly && (status === 'pending' || status === 'processing')">
      <NDivider />
      <div class="approval-actions">
        <NSpace justify="end">
          <NButton
            type="error"
            :loading="submitting"
            @click="handleReject"
          >
            驳回
          </NButton>
          <NButton
            type="success"
            :loading="submitting"
            @click="handleApprove"
          >
            通过
          </NButton>
        </NSpace>
      </div>
    </template>

    <!-- TODO: Flowable集成占位 -->
    <template v-if="nodeId || processInstanceId">
      <NDivider />
      <div class="flowable-placeholder">
        <NAlert type="info" size="small">
          <template #icon>
            <NIcon :component="SyncOutline" aria-hidden="true" />
          </template>
          <div>Flowable集成占位区域</div>
          <div class="placeholder-info">
            节点ID: {{ nodeId }}<br>
            流程实例ID: {{ processInstanceId }}
          </div>
        </NAlert>
      </div>
    </template>
  </NCard>
</template>

<style scoped>
.contract-approval-node {
  max-width: 600px;
}

.card-header {
  display: flex;
  align-items: center;
}

.header-title {
  font-weight: 500;
}

.status-alert {
  margin-bottom: 0;
}

.contract-info {
  margin-bottom: 0;
}

.info-title {
  font-weight: 500;
  margin-bottom: 8px;
  color: #333;
}

.amount {
  color: #ee0a24;
  font-weight: 500;
}

.view-detail {
  margin-top: 8px;
  text-align: right;
}

.approval-opinion {
  margin-bottom: 0;
}

.opinion-title {
  font-weight: 500;
  margin-bottom: 8px;
  color: #333;
}

.approval-actions {
  margin-bottom: 0;
}

.flowable-placeholder {
  margin-top: 0;
}

.placeholder-info {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
  line-height: 1.6;
}
</style>

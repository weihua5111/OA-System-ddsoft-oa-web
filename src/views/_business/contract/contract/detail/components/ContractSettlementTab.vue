<script setup lang="ts">
/**
 * 合同结算管理组件
 *
 * 功能说明：
 * 1. 结算统计展示
 * 2. 结算申请
 * 3. 结算审核
 * 4. 结算记录列表
 * 5. 结算详情查看
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NProgress,
  NRadio,
  NRadioGroup,
  NSelect,
  NSkeleton,
  NSpace,
  NStep,
  NSteps,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import type {
  ApprovalNode,
  PaymentPlanItem,
  SettlementFormData,
  SettlementItem,
  SettlementStats,
  SettlementStatus,
  SettlementType
} from '../../types';
import { SETTLEMENT_METHOD_OPTIONS, SETTLEMENT_STATUS_MAP, SETTLEMENT_TYPE_MAP } from '../../types';

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  stats: () => ({
    totalAmount: 0,
    settledAmount: 0,
    pendingAmount: 0,
    unsettledAmount: 0,
    settlementCount: 0
  }),
  paymentPlans: () => [],
  loading: false,
  canApply: true
});

const emit = defineEmits<{
  (e: 'apply', data: SettlementFormData): void;
  (e: 'approve', item: SettlementItem): void;
  (e: 'recall', item: SettlementItem): void;
  (e: 'refresh'): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

interface Props {
  /** 合同ID */
  contractId: string;
  /** 合同总金额 */
  contractAmount: number;
  /** 结算列表 */
  list: SettlementItem[];
  /** 结算统计 */
  stats: SettlementStats;
  /** 付款计划列表（用于关联） */
  paymentPlans?: PaymentPlanItem[];
  /** 加载状态 */
  loading?: boolean;
  /** 是否可申请结算 */
  canApply?: boolean;
}

const message = useMessage();

// 计算属性 - 替换模板中的toFixed方法调用
const settlementPercentDisplay = computed(() => `${statsComputed.value.settlementPercent.toFixed(1)}%`);

/** 结算统计计算 */
const statsComputed = computed(() => {
  const { totalAmount, settledAmount, pendingAmount } = props.stats;
  const unsettledAmount = totalAmount - settledAmount - pendingAmount;
  const settlementPercent = totalAmount > 0 ? (settledAmount / totalAmount) * 100 : 0;
  return {
    totalAmount,
    settledAmount,
    pendingAmount,
    unsettledAmount: Math.max(0, unsettledAmount),
    settlementPercent
  };
});

/** 表格列定义 */
const columns: DataTableColumns<SettlementItem> = [
  {
    title: '结算编号',
    key: 'settlementNo',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算类型',
    key: 'settlementType',
    width: 100,
    align: 'center',
    render(row) {
      const typeInfo = SETTLEMENT_TYPE_MAP[row.settlementType] || SETTLEMENT_TYPE_MAP.partial;
      return h(
        NTag,
        {
          size: 'small',
          type: 'default',
          bordered: false
        },
        { default: () => typeInfo.label }
      );
    }
  },
  {
    title: '结算金额',
    key: 'amount',
    width: 130,
    align: 'right',
    render(row) {
      return row.amount ? `￥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '结算日期',
    key: 'settlementDate',
    width: 120,
    render(row) {
      return row.settlementDate ? row.settlementDate.substring(0, 10) : '-';
    }
  },
  {
    title: '结算方式',
    key: 'settlementMethod',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      const method = SETTLEMENT_METHOD_OPTIONS.find(m => m.value === row.settlementMethod);
      return method?.label || row.settlementMethod || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
    render(row) {
      const statusInfo = SETTLEMENT_STATUS_MAP[row.status] || SETTLEMENT_STATUS_MAP.draft;
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: '申请人',
    key: 'applicantName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '申请时间',
    key: 'applyTime',
    width: 160,
    render(row) {
      return row.applyTime ? row.applyTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      // 查看详情
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => openDetailDrawer(row)
          },
          { default: () => '详情' }
        )
      );

      // 审核（仅待审核状态）
      if (row.status === 'pending') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleApprove(row)
            },
            { default: () => '审核' }
          )
        );
      }

      // 撤回（仅草稿状态）
      if (row.status === 'draft') {
        actions.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleRecall(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'warning', text: true }, { default: () => '撤回' }),
              default: () => '确定撤回该结算申请？'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const detailDrawerLoading = ref(false);
const currentSettlement = ref<SettlementItem | null>(null);

/** 申请表单抽屉 */
const applyDrawerVisible = ref(false);
const applyFormRef = ref();
const applyFormLoading = ref(false);

/** 申请表单数据 */
const applyFormData = ref<SettlementFormData>({
  settlementType: 'partial',
  amount: 0,
  taxRate: 0,
  settlementDate: Date.now(),
  settlementMethod: 'bank_transfer',
  basis: '',
  relatedPaymentPlanId: '',
  relatedInvoiceId: '',
  remark: ''
});

/** 表单验证规则 */
const formRules = {
  amount: {
    required: true,
    type: 'number',
    message: '请输入结算金额',
    trigger: ['blur', 'input']
  },
  settlementDate: {
    required: true,
    type: 'number',
    message: '请选择结算日期',
    trigger: ['blur', 'change']
  },
  settlementMethod: {
    required: true,
    message: '请选择结算方式',
    trigger: ['blur', 'change']
  }
};

/** 税率选项 */
const taxRateOptions = [
  { label: '0%', value: 0 },
  { label: '3%', value: 3 },
  { label: '6%', value: 6 },
  { label: '9%', value: 9 },
  { label: '13%', value: 13 }
];

/** 付款计划选项 */
const paymentPlanOptions = computed(() => {
  return (props.paymentPlans || []).map(plan => ({
    label: `第${plan.sequenceNo}期 - ${plan.condition || ''} (￥${plan.amount?.toLocaleString(getLocale()) || 0})`,
    value: plan.id || ''
  }));
});

/** 税额计算 */
const taxAmount = computed(() => {
  const { amount, taxRate } = applyFormData.value;
  if (!amount || !taxRate) return 0;
  return amount * (taxRate / 100);
});

/** 打开详情抽屉 */
function openDetailDrawer(item: SettlementItem) {
  currentSettlement.value = item;
  detailDrawerVisible.value = true;
}

/** 关闭详情抽屉 */
function closeDetailDrawer() {
  detailDrawerVisible.value = false;
  currentSettlement.value = null;
}

/** 打开申请抽屉 */
function openApplyDrawer() {
  // 重置表单
  applyFormData.value = {
    settlementType: 'partial',
    amount: 0,
    taxRate: 0,
    settlementDate: Date.now(),
    settlementMethod: 'bank_transfer',
    basis: '',
    relatedPaymentPlanId: '',
    relatedInvoiceId: '',
    remark: ''
  };
  applyDrawerVisible.value = true;
}

/** 关闭申请抽屉 */
function closeApplyDrawer() {
  applyDrawerVisible.value = false;
}

/** 提交申请 */
async function handleSubmitApply() {
  applyFormLoading.value = true;

  try {
    // 模拟提交
    emit('apply', applyFormData.value);
    message.success('结算申请提交成功');
    closeApplyDrawer();
  } catch (error) {
    message.error('提交失败');
  } finally {
    applyFormLoading.value = false;
  }
}

/** 处理审核 */
function handleApprove(item: SettlementItem) {
  emit('approve', item);
}

/** 处理撤回 */
function handleRecall(item: SettlementItem) {
  emit('recall', item);
}

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}

/** 格式化金额 */
function formatAmount(value: number | undefined): string {
  if (!value && value !== 0) return '-';
  return `￥${value.toLocaleString(getLocale())}`;
}
</script>

<template>
  <div class="contract-settlement-tab">
    <!-- 结算统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard class="stat-card stat-total">
          <div class="stat-content">
            <div class="stat-label">合同总金额</div>
            <div class="stat-value">{{ formatAmount(statsComputed.totalAmount) }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="ReceiptOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-settled">
          <div class="stat-content">
            <div class="stat-label">已结金额</div>
            <div class="stat-value success">{{ formatAmount(statsComputed.settledAmount) }}</div>
            <NProgress
              v-if="statsComputed.totalAmount > 0"
              type="line"
              :percentage="statsComputed.settlementPercent"
              :height="6"
              :border-radius="3"
              :fill-border-radius="3"
              color="#67c23a"
              rail-color="#e6f7ff"
              :show-indicator="false"
              class="stat-progress"
            />
            <div class="stat-percent">{{ settlementPercentDisplay }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="CheckmarkCircleOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-pending">
          <div class="stat-content">
            <div class="stat-label">待结金额</div>
            <div class="stat-value warning">{{ formatAmount(statsComputed.pendingAmount) }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="ArrowUndoOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-unsettled">
          <div class="stat-content">
            <div class="stat-label">未结金额</div>
            <div class="stat-value danger">{{ formatAmount(statsComputed.unsettledAmount) }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="RefreshOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <div class="action-bar">
      <div class="action-left">
        <NText depth="3">共 {{ list.length }} 条结算记录</NText>
      </div>
      <div class="action-right">
        <NButton size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton v-if="canApply" size="small" type="primary" @click="openApplyDrawer">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          申请结算
        </NButton>
      </div>
    </div>

    <!-- 结算记录列表 -->
    <NCard :bordered="false" class="list-card">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="false"
          :row-key="(row: SettlementItem) => row.id"
          striped
          size="small"
        />

        <NEmpty v-if="list.length === 0 && !loading" description="暂无结算记录" />
      </NSpin>
    </NCard>

    <!-- 详情抽屉 -->
    <NDrawer
      v-model:show="detailDrawerVisible"
      :width="560"
      placement="right"
      @update:show="(val: boolean) => !val && closeDetailDrawer()"
    >
      <NDrawerContent title="结算详情" closable>
        <template v-if="currentSettlement">
          <!-- 基本信息 -->
          <NDescriptions label-placement="left" column="1" bordered size="small">
            <NDescriptionsItem label="结算编号">
              {{ currentSettlement.settlementNo }}
            </NDescriptionsItem>
            <NDescriptionsItem label="结算类型">
              <NTag
                size="small"
                :type="SETTLEMENT_TYPE_MAP[currentSettlement.settlementType]?.color === '#0088fe' ? 'info' : 'warning'"
                round
              >
                {{ SETTLEMENT_TYPE_MAP[currentSettlement.settlementType]?.label || '-' }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="结算金额">
              <span class="amount-text">￥{{ formatNumber(currentSettlement.amount) }}</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="税率">
              {{ currentSettlement.taxRate !== undefined ? `${currentSettlement.taxRate}%` : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="税额">
              {{ currentSettlement.taxAmount ? `￥${formatNumber(currentSettlement.taxAmount)}` : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="结算日期">
              {{ currentSettlement.settlementDate?.substring(0, 10) || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="结算方式">
              {{
                SETTLEMENT_METHOD_OPTIONS.find(m => m.value === currentSettlement.settlementMethod)?.label ||
                currentSettlement.settlementMethod ||
                '-'
              }}
            </NDescriptionsItem>
            <NDescriptionsItem label="状态">
              <NTag :type="SETTLEMENT_STATUS_MAP[currentSettlement.status]?.type" size="small" round>
                {{ SETTLEMENT_STATUS_MAP[currentSettlement.status]?.label || '-' }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="申请人">
              {{ currentSettlement.applicantName || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="申请时间">
              {{ currentSettlement.applyTime?.substring(0, 19).replace('T', ' ') || '-' }}
            </NDescriptionsItem>
          </NDescriptions>

          <!-- 结算依据 -->
          <template v-if="currentSettlement.basis">
            <h4 class="section-title">结算依据</h4>
            <NInput :value="currentSettlement.basis" type="textarea" readonly :rows="3" />
          </template>

          <!-- 关联信息 -->
          <template v-if="currentSettlement.relatedPaymentPlanId || currentSettlement.relatedInvoiceId">
            <h4 class="section-title">关联信息</h4>
            <NDescriptions label-placement="left" column="1" bordered size="small">
              <NDescriptionsItem v-if="currentSettlement.relatedPaymentPlanId" label="关联付款计划">
                {{
                  paymentPlanOptions.find(p => p.value === currentSettlement.relatedPaymentPlanId)?.label ||
                  currentSettlement.relatedPaymentPlanId
                }}
              </NDescriptionsItem>
              <NDescriptionsItem v-if="currentSettlement.relatedInvoiceId" label="关联发票">
                {{ currentSettlement.relatedInvoiceId }}
              </NDescriptionsItem>
            </NDescriptions>
          </template>

          <!-- 附件列表 -->
          <template v-if="currentSettlement.attachments && currentSettlement.attachments.length > 0">
            <h4 class="section-title">附件</h4>
            <div class="attachment-list">
              <div v-for="(file, index) in currentSettlement.attachments" :key="index" class="attachment-item">
                <NIcon :component="ReceiptOutline" aria-hidden="true" />
                <span class="attachment-name">{{ file.name }}</span>
              </div>
            </div>
          </template>

          <!-- 审批流程 -->
          <template v-if="currentSettlement.approvalNodes && currentSettlement.approvalNodes.length > 0">
            <h4 class="section-title">审批流程</h4>
            <NSteps
              :current="currentSettlement.approvalNodes.findIndex(n => n.status === 'pending')"
              vertical
              size="small"
            >
              <NStep
                v-for="node in currentSettlement.approvalNodes"
                :key="node.id"
                :title="node.name"
                :description="node.approver"
                :status="node.status === 'approved' ? 'process' : node.status === 'rejected' ? 'error' : 'wait'"
              >
                <template v-if="node.comment">
                  <div class="approval-comment">{{ node.comment }}</div>
                </template>
                <template v-if="node.time">
                  <div class="approval-time">{{ node.time.substring(0, 19).replace('T', ' ') }}</div>
                </template>
              </NStep>
            </NSteps>
          </template>

          <!-- 备注 -->
          <template v-if="currentSettlement.remark">
            <h4 class="section-title">备注</h4>
            <NInput :value="currentSettlement.remark" type="textarea" readonly :rows="2" />
          </template>
        </template>

        <template v-else>
          <NSkeleton height="200px" />
        </template>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeDetailDrawer">关闭</NButton>
            <NButton
              v-if="currentSettlement?.status === 'pending'"
              type="success"
              @click="
                () => {
                  handleApprove(currentSettlement!);
                  closeDetailDrawer();
                }
              "
            >
              审核
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 申请表单抽屉 -->
    <NDrawer
      v-model:show="applyDrawerVisible"
      :width="480"
      placement="right"
      @update:show="(val: boolean) => !val && closeApplyDrawer()"
    >
      <NDrawerContent title="申请结算" closable>
        <NForm
          ref="applyFormRef"
          :model="applyFormData"
          :rules="formRules"
          label-placement="left"
          label-width="100"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="结算类型" path="settlementType">
            <NRadioGroup v-model:value="applyFormData.settlementType">
              <NRadio value="partial">部分结算</NRadio>
              <NRadio value="final">最终结算</NRadio>
            </NRadioGroup>
          </NFormItem>

          <NFormItem label="结算金额" path="amount">
            <NInputNumber
              v-model:value="applyFormData.amount"
              :min="0"
              :precision="2"
              :max="contractAmount"
              placeholder="请输入结算金额"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="税率" path="taxRate">
            <NSelect
              v-model:value="applyFormData.taxRate"
              :options="taxRateOptions"
              placeholder="选择税率"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="税额">
            <NText depth="3">
              {{ taxAmount > 0 ? `￥${formatNumber(taxAmount)}` : '自动计算' }}
            </NText>
          </NFormItem>

          <NFormItem label="结算日期" path="settlementDate">
            <NDatePicker
              v-model:value="applyFormData.settlementDate"
              type="date"
              placeholder="选择结算日期"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="结算方式" path="settlementMethod">
            <NSelect
              v-model:value="applyFormData.settlementMethod"
              :options="SETTLEMENT_METHOD_OPTIONS"
              placeholder="选择结算方式"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="关联付款计划">
            <NSelect
              v-model:value="applyFormData.relatedPaymentPlanId"
              :options="paymentPlanOptions"
              placeholder="选择关联付款计划（可选）"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="关联发票">
            <NInput v-model:value="applyFormData.relatedInvoiceId" placeholder="输入发票编号（可选）" />
          </NFormItem>

          <NFormItem label="结算依据">
            <NInput v-model:value="applyFormData.basis" type="textarea" placeholder="请输入结算依据" :rows="3" />
          </NFormItem>

          <NFormItem label="备注">
            <NInput v-model:value="applyFormData.remark" type="textarea" placeholder="请输入备注信息" :rows="2" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeApplyDrawer">取消</NButton>
            <NButton type="primary" :loading="applyFormLoading" @click="handleSubmitApply">提交申请</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-settlement-tab {
  padding: 16px;
}

/* 统计卡片样式 */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  position: relative;
  overflow: hidden;
}

.stat-card :deep(.n-card__content) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #333;
}

.stat-value.success {
  color: #67c23a;
}

.stat-value.warning {
  color: #e6a23c;
}

.stat-value.danger {
  color: #f56c6c;
}

.stat-progress {
  margin-top: 8px;
  margin-bottom: 4px;
}

.stat-percent {
  font-size: 12px;
  color: #67c23a;
}

.stat-icon {
  opacity: 0.6;
}

.stat-total .stat-icon {
  color: #0088fe;
}

.stat-settled .stat-icon {
  color: #67c23a;
}

.stat-pending .stat-icon {
  color: #e6a23c;
}

.stat-unsettled .stat-icon {
  color: #f56c6c;
}

/* 操作栏 */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-left {
  font-size: 13px;
}

.action-right {
  display: flex;
  gap: 8px;
}

/* 列表卡片 */
.list-card {
  border-radius: 8px;
}

/* 详情抽屉样式 */
.amount-text {
  font-weight: 600;
  color: #67c23a;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 20px 0 12px 0;
  padding-left: 8px;
  border-left: 3px solid #0088fe;
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  font-size: 13px;
}

.attachment-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.approval-comment {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

.approval-time {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
}
</style>

<script setup lang="ts">
/**
 * 合同计划页面
 *
 * 功能：
 * 1. 合同付款计划管理
 * 2. 计划项的新增、编辑、删除
 * 3. 计划进度跟踪
 * 4. 计划状态管理
 *
 * @author chenweihua
 * @version 1.0.0
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormRules, SelectOption } from 'naive-ui';
import dayjs from 'dayjs';
import { AddOutline, CloseOutline, SaveOutline } from '@vicons/ionicons5';

// 引入API和类型
import {
  type Contract,
  type ContractPlan,
  type PaymentPlanItem,
  fetchContractDetail,
  fetchContractPlanCreate,
  fetchContractPlanDelete,
  fetchContractPlanList,
  fetchContractPlanUpdate
} from '@/service/api/oa';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  mode: 'view'
});

// Emits定义
const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'close'): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// Props定义
interface Props {
  contractId?: string;
  mode?: 'view' | 'edit' | 'standalone';
}

// 路由
const router = useRouter();
const route = useRoute();

// 消息实例
const message = useMessage();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 合同ID */
const contractId = computed(() => {
  return props.contractId || (route.params.id as string) || (route.query.id as string) || '';
});

/** 合同详情 */
const contractDetail = ref<Contract | null>(null);

/** 付款计划列表 */
const paymentPlanList = ref<PaymentPlanItem[]>([]);

/** 当前Tab */
const currentTab = ref('payment');

/** 是否显示编辑弹窗 */
const showEditModal = ref(false);

/** 是否为编辑模式 */
const isEditMode = ref(false);

/** 当前编辑的付款计划 */
const editingPaymentPlan = ref<Partial<PaymentPlanItem>>({});

/** 当前编辑的合同计划 */
const editingContractPlan = ref<Partial<ContractPlan>>({});

// ==================== 表格列定义 ====================

/** 付款计划列 */
const paymentPlanColumns: DataTableColumns<PaymentPlanItem> = [
  {
    title: '总批次',
    key: 'totalBatch',
    width: 80
  },
  {
    title: '第几批次',
    key: 'currentBatch',
    width: 100
  },
  {
    title: '付款比例',
    key: 'paymentRatio',
    width: 100,
    render: row => `${row.paymentRatio || 0}%`
  },
  {
    title: '付款金额',
    key: 'paymentAmount',
    width: 120,
    render: row => `¥${(row.paymentAmount || 0).toLocaleString(getLocale())}`
  },
  {
    title: '付款条件',
    key: 'paymentCondition',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '验收标准',
    key: 'acceptanceStandard',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算方式',
    key: 'settlementMethod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '账期',
    key: 'accountPeriod',
    width: 100
  },
  {
    title: '任务时间',
    key: 'taskTime',
    width: 120
  },
  {
    title: '付款状态',
    key: 'statusName',
    width: 100,
    render: row => {
      const statusConfig = getStatusConfig(row.status);
      return h(NTag, { type: statusConfig.color as any, size: 'small' }, { default: () => statusConfig.label });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: (row, index) => {
      if (props.mode === 'edit' || isEditMode.value) {
        return h(
          NSpace,
          { size: 'small' },
          {
            default: () => [
              h(
                NButton,
                {
                  size: 'tiny',
                  type: 'primary',
                  quaternary: true,
                  onClick: () => handleEditPaymentPlan(row)
                },
                { default: () => '编辑' }
              ),
              h(
                NPopconfirm,
                {
                  onPositiveClick: () => handleDeletePaymentPlan(index)
                },
                {
                  trigger: () =>
                    h(
                      NButton,
                      {
                        size: 'tiny',
                        type: 'error',
                        quaternary: true
                      },
                      { default: () => '删除' }
                    ),
                  default: () => '确定删除该计划吗？'
                }
              )
            ]
          }
        );
      }
      return h(
        NButton,
        {
          size: 'tiny',
          type: 'primary',
          quaternary: true,
          onClick: () => handleEditPaymentPlan(row)
        },
        { default: () => '查看' }
      );
    }
  }
];

// ==================== 计算属性 ====================

/** 付款计划统计 */
const paymentPlanStats = computed(() => {
  const total = paymentPlanList.value.length;
  const paid = paymentPlanList.value.filter(p => p.status === 'paid').length;
  const pending = paymentPlanList.value.filter(p => p.status === 'pending').length;
  const overdue = paymentPlanList.value.filter(p => p.status === 'overdue').length;

  const totalAmount = paymentPlanList.value.reduce((sum, p) => sum + (p.paymentAmount || 0), 0);
  const paidAmount = paymentPlanList.value
    .filter(p => p.status === 'paid')
    .reduce((sum, p) => sum + (p.paymentAmount || 0), 0);

  return {
    total,
    paid,
    pending,
    overdue,
    totalAmount,
    paidAmount,
    progress: total > 0 ? Math.round((paid / total) * 100) : 0
  };
});

// ==================== 方法定义 ====================

/**
 * 获取状态配置
 */
function getStatusConfig(status: string): { label: string; color: string } {
  const statusMap: Record<string, { label: string; color: string }> = {
    pending: { label: '待付款', color: 'warning' },
    paid: { label: '已付款', color: 'success' },
    overdue: { label: '已逾期', color: 'error' },
    processing: { label: '处理中', color: 'info' },
    cancelled: { label: '已取消', color: 'default' }
  };
  return statusMap[status] || { label: status, color: 'default' };
}

/**
 * 加载合同详情
 */
async function loadContractDetail() {
  if (!contractId.value) return;

  try {
    const res = await fetchContractDetail(contractId.value);
    contractDetail.value = res;
  } catch (error) {
    console.error('Load contract detail error:', error);
  }
}

/**
 * 加载付款计划列表
 */
async function loadPaymentPlanList() {
  if (!contractId.value) return;

  loading.value = true;
  try {
    const res = await fetchContractPlanList(contractId.value);
    paymentPlanList.value = res;
  } catch (error) {
    console.error('Load payment plan error:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 编辑付款计划
 */
function handleEditPaymentPlan(plan?: PaymentPlanItem) {
  if (plan) {
    editingPaymentPlan.value = { ...plan };
    isEditMode.value = true;
  } else {
    editingPaymentPlan.value = {
      totalBatch: paymentPlanList.value.length + 1,
      currentBatch: paymentPlanList.value.length + 1,
      paymentRatio: 0,
      paymentAmount: 0,
      paymentCondition: '',
      paymentMethod: '',
      acceptanceStandard: '',
      settlementMethod: '',
      accountPeriod: '',
      taskTime: '',
      paymentReminder: '',
      remark: '',
      status: 'pending'
    };
    isEditMode.value = false;
  }
  showEditModal.value = true;
}

/**
 * 删除付款计划
 */
function handleDeletePaymentPlan(index: number) {
  paymentPlanList.value.splice(index, 1);
  // 重新计算总批次
  paymentPlanList.value.forEach((item, idx) => {
    item.totalBatch = paymentPlanList.value.length;
  });
  message.success('删除成功');
}

/**
 * 保存付款计划
 */
function handleSavePaymentPlan() {
  if (!editingPaymentPlan.value.currentBatch) {
    message.error('请输入批次号');
    return;
  }

  if (editingPaymentPlan.value.paymentAmount === undefined || editingPaymentPlan.value.paymentAmount <= 0) {
    message.error('请输入付款金额');
    return;
  }

  if (isEditMode.value) {
    // 更新
    const index = paymentPlanList.value.findIndex(p => p.currentBatch === editingPaymentPlan.value.currentBatch);
    if (index !== -1) {
      paymentPlanList.value[index] = { ...editingPaymentPlan.value } as PaymentPlanItem;
    }
    message.success('更新成功');
  } else {
    // 新增
    paymentPlanList.value.push({ ...editingPaymentPlan.value } as PaymentPlanItem);
    message.success('添加成功');
  }

  showEditModal.value = false;
}

/**
 * 添加付款计划行
 */
function addPaymentPlanRow() {
  handleEditPaymentPlan();
}

/**
 * 返回列表
 */
function handleBack() {
  if (props.mode === 'standalone') {
    router.push({ name: 'oa_contract_list' });
  } else {
    emit('close');
  }
}

/**
 * 保存所有计划
 */
async function handleSaveAll() {
  if (!contractId.value) return;

  loading.value = true;
  try {
    // 遍历保存每个付款计划
    for (const plan of paymentPlanList.value) {
      if (plan.id) {
        await fetchContractPlanUpdate(plan.id, plan as unknown as ContractPlan);
      } else {
        await fetchContractPlanCreate({
          ...plan,
          contractId: contractId.value
        } as unknown as ContractPlan);
      }
    }

    message.success('保存成功');
    emit('success');

    if (props.mode === 'standalone') {
      router.push({ name: 'oa_contract_detail', params: { id: contractId.value } });
    }
  } catch (error) {
    message.error('保存失败');
    console.error('Save payment plan error:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 取消编辑
 */
function handleCancel() {
  if (props.mode === 'standalone') {
    handleBack();
  } else {
    emit('close');
  }
}

// ==================== 生命周期 ====================

onMounted(async () => {
  if (contractId.value) {
    await Promise.all([loadContractDetail(), loadPaymentPlanList()]);
  }
});
</script>

<template>
  <div class="contract-plan-container">
    <!-- 页面标题 -->
    <NCard v-if="mode === 'standalone'" class="title-card" :bordered="false">
      <div class="page-header">
        <div class="header-left">
          <NButton text @click="handleBack">
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
          </NButton>
          <span class="page-title">合同计划</span>
          <NTag v-if="contractDetail" type="info" size="small">
            {{ contractDetail.title || contractDetail.name }}
          </NTag>
        </div>
        <div class="header-right">
          <NSpace>
            <NButton @click="handleCancel">取消</NButton>
            <NButton type="primary" :loading="loading" @click="handleSaveAll">
              <template #icon>
                <NIcon :component="SaveOutline" aria-hidden="true" />
              </template>
              保存
            </NButton>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- 统计卡片 -->
    <NGrid v-if="paymentPlanList.length > 0" :cols="4" :x-gap="12" class="stats-grid">
      <NGi>
        <NCard class="stat-card" size="small">
          <div class="stat-content">
            <div class="stat-value">{{ paymentPlanStats.total }}</div>
            <div class="stat-label">总批次</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" size="small">
          <div class="stat-content">
            <div class="stat-value" style="color: #52c41a">{{ paymentPlanStats.paid }}</div>
            <div class="stat-label">已完成</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" size="small">
          <div class="stat-content">
            <div class="stat-value" style="color: #faad14">{{ paymentPlanStats.pending }}</div>
            <div class="stat-label">待付款</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" size="small">
          <div class="stat-content">
            <div class="stat-value" style="color: #ff4d4f">{{ paymentPlanStats.overdue }}</div>
            <div class="stat-label">已逾期</div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 金额统计 -->
    <NCard v-if="paymentPlanList.length > 0" class="money-card" size="small">
      <NGrid :cols="4" :x-gap="24">
        <NGi>
          <div class="money-stat">
            <div class="money-label">计划总金额</div>
            <div class="money-value">¥{{ formatNumber(paymentPlanStats.totalAmount) }}</div>
          </div>
        </NGi>
        <NGi>
          <div class="money-stat">
            <div class="money-label">已付金额</div>
            <div class="money-value" style="color: #52c41a">¥{{ formatNumber(paymentPlanStats.paidAmount) }}</div>
          </div>
        </NGi>
        <NGi>
          <div class="money-stat">
            <div class="money-label">待付金额</div>
            <div class="money-value" style="color: #faad14">
              ¥{{ formatNumber(paymentPlanStats.totalAmount - paymentPlanStats.paidAmount) }}
            </div>
          </div>
        </NGi>
        <NGi>
          <div class="money-stat">
            <div class="money-label">完成进度</div>
            <NProgress type="line" :percentage="paymentPlanStats.progress" indicator-text-color="#333" />
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 付款计划列表 -->
    <NCard class="plan-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">付款计划</span>
          <NButton
            v-if="mode === 'edit' || mode === 'standalone'"
            type="primary"
            size="small"
            @click="addPaymentPlanRow"
          >
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            添加批次
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <NDataTable
          :columns="paymentPlanColumns"
          :data="paymentPlanList"
          :pagination="false"
          :row-key="(row: PaymentPlanItem, index: number) => row.id || `new-${index}`"
          :scroll-x="1500"
          bordered
          size="small"
          striped
        />

        <NEmpty v-if="paymentPlanList.length === 0 && !loading" description="暂无付款计划">
          <template #extra>
            <NButton
              v-if="mode === 'edit' || mode === 'standalone'"
              type="primary"
              size="small"
              @click="addPaymentPlanRow"
            >
              添加付款计划
            </NButton>
          </template>
        </NEmpty>
      </NSpin>
    </NCard>

    <!-- 编辑付款计划弹窗 -->
    <NModal
      v-model:show="showEditModal"
      preset="dialog"
      :title="isEditMode ? '编辑付款计划' : '新增付款计划'"
      style="width: 600px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="总批次">
          <NInputNumber v-model:value="editingPaymentPlan.totalBatch" :min="1" style="width: 100%" />
        </NFormItem>

        <NFormItem label="第几批次">
          <NInputNumber v-model:value="editingPaymentPlan.currentBatch" :min="1" style="width: 100%" />
        </NFormItem>

        <NFormItem label="付款比例(%)">
          <NInputNumber
            v-model:value="editingPaymentPlan.paymentRatio"
            :min="0"
            :max="100"
            :precision="2"
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="付款金额">
          <NInputNumber v-model:value="editingPaymentPlan.paymentAmount" :min="0" :precision="2" style="width: 100%" />
        </NFormItem>

        <NFormItem label="付款条件">
          <NInput v-model:value="editingPaymentPlan.paymentCondition" placeholder="请输入付款条件" />
        </NFormItem>

        <NFormItem label="付款方式">
          <NInput v-model:value="editingPaymentPlan.paymentMethod" placeholder="请输入付款方式" />
        </NFormItem>

        <NFormItem label="验收标准">
          <NInput v-model:value="editingPaymentPlan.acceptanceStandard" placeholder="请输入验收标准" />
        </NFormItem>

        <NFormItem label="结算方式">
          <NInput v-model:value="editingPaymentPlan.settlementMethod" placeholder="请输入结算方式" />
        </NFormItem>

        <NFormItem label="账期">
          <NInput v-model:value="editingPaymentPlan.accountPeriod" placeholder="请输入账期" />
        </NFormItem>

        <NFormItem label="任务时间">
          <NInput v-model:value="editingPaymentPlan.taskTime" placeholder="请输入任务时间" />
        </NFormItem>

        <NFormItem label="付款状态">
          <NSelect
            v-model:value="editingPaymentPlan.status"
            :options="[
              { label: '待付款', value: 'pending' },
              { label: '已付款', value: 'paid' },
              { label: '已逾期', value: 'overdue' },
              { label: '处理中', value: 'processing' },
              { label: '已取消', value: 'cancelled' }
            ]"
            placeholder="请选择状态"
          />
        </NFormItem>

        <NFormItem label="备注">
          <NInput v-model:value="editingPaymentPlan.remark" type="textarea" placeholder="请输入备注" :rows="2" />
        </NFormItem>
      </NForm>

      <template #action>
        <NSpace justify="end">
          <NButton @click="showEditModal = false">取消</NButton>
          <NButton type="primary" @click="handleSavePaymentPlan">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.contract-plan-container {
  padding: 16px;
  min-height: 100%;
}

/* 标题卡片 */
.title-card {
  margin-bottom: 12px;
  border-radius: 8px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

/* 统计卡片 */
.stats-grid {
  margin-bottom: 12px;
}

.stat-card {
  border-radius: 8px;
  background: linear-gradient(135deg, #ffffff 0%, #fafafa 100%);
}

.stat-content {
  text-align: center;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

/* 金额统计卡片 */
.money-card {
  margin-bottom: 12px;
  border-radius: 8px;
}

.money-stat {
  text-align: center;
}

.money-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.money-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

/* 计划卡片 */
.plan-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

/* 响应式 */
@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .stats-grid {
    flex-wrap: wrap;
  }

  .stats-grid > :deep(.n-gi) {
    flex: 0 0 50%;
  }
}
</style>

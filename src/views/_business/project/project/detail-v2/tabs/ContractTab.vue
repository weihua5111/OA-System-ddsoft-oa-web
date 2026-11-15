<script setup lang="ts">
/**
 * 合同管理标签页
 * 功能：项目合同管理页面，包含统计卡片、合同列表、合同360°看板弹窗
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NIcon,
  NModal,
  NProgress,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  CashOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  FilterOutline,
  ReceiptOutline,
  RefreshOutline,
  SearchOutline,
  SparklesOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { contractList, contractStats } from '../mock';

const message = useMessage();

/** 合同360°看板弹窗显示状态 */
const showContract360 = ref(false);
/** 当前选中的合同 */
const currentContract = ref<any>(null);
/** 合同360°看板当前激活tab */
const contract360ActiveTab = ref('info');

/** 统计卡片数据 */
const statCards = computed(() => [
  {
    key: 'yearSigned',
    label: '今年签约',
    value: contractStats.total,
    unit: '笔',
    subValue: formatAmount(contractStats.totalAmount),
    subUnit: '元',
    color: '#1890ff',
    icon: DocumentTextOutline
  },
  {
    key: 'monthSigned',
    label: '本月签约',
    value: formatAmount(350000),
    unit: '元',
    color: '#52c41a',
    icon: AddOutline
  },
  {
    key: 'monthReceived',
    label: '本月到账',
    value: formatAmount(contractStats.received),
    unit: '元',
    color: '#faad14',
    icon: CashOutline
  },
  {
    key: 'yearExpired',
    label: '今年到期',
    value: 0,
    unit: '份',
    color: '#722ed1',
    icon: RefreshOutline
  },
  {
    key: 'monthExpired',
    label: '本月到期',
    value: 0,
    unit: '份',
    color: '#eb2f96',
    icon: ReceiptOutline
  }
]);

/**
 * 格式化金额
 */
function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(2)}万`;
  }
  return amount.toLocaleString(getLocale());
}

/**
 * 计算收款进度百分比
 */
function getReceiveProgress(row: any): number {
  if (row.receivable === 0) return 0;
  return Math.round((row.received / row.receivable) * 100);
}

/**
 * 获取合同类型标签颜色
 */
function getContractTypeTag(type: string): {
  type: 'default' | 'info' | 'success' | 'warning' | 'error';
  text: string;
} {
  const map: Record<string, { type: any; text: string }> = {
    销售: { type: 'success', text: '销售' },
    采购: { type: 'warning', text: '采购' },
    EPC总包: { type: 'info', text: 'EPC总包' }
  };
  return map[type] || { type: 'default', text: type };
}

/**
 * 打开合同360°看板
 */
function openContract360(row: any) {
  currentContract.value = row;
  showContract360.value = true;
}

/** 表格列定义 */
const columns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '查看',
    key: 'view',
    width: 70,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NButton,
        {
          size: 'small',
          quaternary: true,
          onClick: () => openContract360(row)
        },
        {
          icon: () => h(NIcon, null, { default: () => h(EyeOutline) }),
          default: () => '查看'
        }
      )
  },
  {
    title: '合同编号',
    key: 'no',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '客户名称',
    key: 'customer',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同类型',
    key: 'type',
    width: 100,
    align: 'center' as const,
    render: (row: any) => {
      const tag = getContractTypeTag(row.type);
      return h(NTag, { type: tag.type, size: 'small' }, { default: () => tag.text });
    }
  },
  {
    title: '合同金额',
    key: 'amount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}`
  },
  {
    title: '签约日期',
    key: 'signDate',
    width: 110,
    align: 'center' as const
  },
  {
    title: '合同总额',
    key: 'totalAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}`
  },
  {
    title: '应收金额',
    key: 'receivable',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.receivable.toLocaleString(getLocale())}`
  },
  {
    title: '已收款',
    key: 'received',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.received.toLocaleString(getLocale())}`)
  },
  {
    title: '未收款',
    key: 'outstanding',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d;' }, `¥${row.outstanding.toLocaleString(getLocale())}`)
  },
  {
    title: '收款进度',
    key: 'progress',
    width: 140,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: getReceiveProgress(row),
          color: '#52c41a',
          railColor: '#f0f0f0',
          height: 6,
          showIndicator: false
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 36px;' }, `${getReceiveProgress(row)}%`)
      ])
  },
  {
    title: '开票金额',
    key: 'invoiceAmount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => `¥${row.invoiceAmount.toLocaleString(getLocale())}`
  },
  {
    title: '未开票',
    key: 'uninvoiced',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14;' }, `¥${row.uninvoiced.toLocaleString(getLocale())}`)
  },
  {
    title: '开票到期',
    key: 'invoiceDue',
    width: 110,
    align: 'center' as const,
    render: () => '-'
  },
  {
    title: '已开票',
    key: 'invoiced',
    width: 100,
    align: 'right' as const,
    render: (row: any) => `¥${row.invoiceAmount.toLocaleString(getLocale())}`
  },
  {
    title: '未开票金额',
    key: 'uninvoicedAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14;' }, `¥${row.uninvoiced.toLocaleString(getLocale())}`)
  },
  {
    title: '已收款金额',
    key: 'receivedAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.received.toLocaleString(getLocale())}`)
  }
];

/** AI功能标签 */
const aiFeatures = [
  { key: 'ai-recognition', label: 'AI智能识别', icon: SparklesOutline, color: '#1890ff' },
  { key: 'ai-compare', label: '跨文档对比', icon: DocumentTextOutline, color: '#52c41a' },
  { key: 'ai-audit', label: 'AI合同审核', icon: SearchOutline, color: '#722ed1' }
];

/** 合同360°执行率 */
const executionRate = 79;

/** 保证金(函)数据 */
const guaranteeList = [
  { id: 1, type: '履约保证金', amount: 50000, submitDate: '2024-06-20', dueDate: '2025-06-20', status: '有效' },
  { id: 2, type: '质量保证金', amount: 30000, submitDate: '2024-06-20', dueDate: '2026-06-20', status: '有效' }
];

/** 发票数据 */
const invoiceList = [
  { id: 1, no: 'INV-2024-06-001', amount: 120000, date: '2024-06-25', type: '增值税专用发票', status: '已开具' },
  { id: 2, no: 'INV-2024-09-002', amount: 300000, date: '-', type: '增值税专用发票', status: '待开具' }
];

/** 回款数据 */
const paymentList = [
  { id: 1, stage: '预付款', amount: 120000, dueDate: '2024-06-25', actualDate: '2024-06-28', status: '已收款' },
  { id: 2, stage: '进度款', amount: 300000, dueDate: '2024-09-30', actualDate: '-', status: '待收款' },
  { id: 3, stage: '验收款', amount: 180000, dueDate: '2024-12-31', actualDate: '-', status: '未到期' }
];

/** 退款数据 */
const refundList = [{ id: 1, reason: '无', amount: 0, date: '-', status: '-' }];

/** 结算数据 */
const settlementData = {
  totalAmount: 600000,
  settledAmount: 120000,
  unsettledAmount: 480000,
  settlementProgress: 20
};
</script>

<template>
  <div class="contract-tab">
    <!-- 顶部AI功能标签 -->
    <div class="ai-feature-bar">
      <div class="ai-feature-title">
        <NIcon :component="SparklesOutline" size="18" style="color: #1890ff" aria-hidden="true" />
        <span>AI+合同管理</span>
      </div>
      <div class="ai-feature-tags">
        <div
          v-for="feature in aiFeatures"
          :key="feature.key"
          class="ai-feature-tag"
          :style="{ borderColor: feature.color + '40', color: feature.color }"
        >
          <NIcon :component="feature.icon" size="14" aria-hidden="true" />
          <span>{{ feature.label }}</span>
        </div>
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div v-for="card in statCards" :key="card.key" class="stat-card">
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="20" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value">
            <span class="value-num">{{ card.value }}</span>
            <span class="value-unit">{{ card.unit }}</span>
          </div>
          <div v-if="card.subValue" class="stat-card-sub">{{ card.subValue }}{{ card.subUnit }}</div>
        </div>
      </div>
    </div>

    <!-- 合同列表卡片 -->
    <NCard class="list-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">合同列表</span>
          <NSpace size="small">
            <NButton size="small" quaternary>
              <template #icon>
                <NIcon :component="FilterOutline" aria-hidden="true" />
              </template>
              筛选
            </NButton>
            <NButton size="small" quaternary>
              <template #icon>
                <NIcon :component="DownloadOutline" aria-hidden="true" />
              </template>
              导出
            </NButton>
            <NButton size="small" type="primary">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              新增合同
            </NButton>
          </NSpace>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="contractList"
        :bordered="false"
        :single-line="false"
        size="small"
        striped
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
        scroll-x="2000"
      />
    </NCard>

    <!-- 合同360°看板弹窗 -->
    <NModal
      v-model:show="showContract360"
      preset="card"
      title="合同360°看板"
      :mask-closable="true"
      style="width: 900px"
      class="contract-360-modal"
    >
      <div class="contract-360-content">
        <!-- 顶部概览 -->
        <div class="contract-360-overview">
          <div class="overview-info">
            <h3 class="contract-no">{{ currentContract?.no }}</h3>
            <div class="contract-customer">{{ currentContract?.customer }}</div>
            <NTag type="info" size="small" style="margin-top: 8px">
              {{ currentContract?.type }}
            </NTag>
          </div>
          <div class="overview-chart">
            <div class="ring-progress">
              <svg viewBox="0 0 100 100" class="ring-svg">
                <circle cx="50" cy="50" r="40" fill="none" stroke="#f0f0f0" stroke-width="10" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#1890ff"
                  stroke-width="10"
                  stroke-linecap="round"
                  :stroke-dasharray="`${executionRate * 2.51} 251`"
                  :stroke-dashoffset="0"
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div class="ring-text">
                <div class="ring-value">{{ executionRate }}%</div>
                <div class="ring-label">执行率</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tab切换 -->
        <NTabs v-model:value="contract360ActiveTab" type="line" size="small">
          <!-- 合同信息 -->
          <NTabPane name="info" tab="合同信息">
            <NDescriptions :column="2" bordered size="small" label-style="width: 100px;">
              <NDescriptionsItem label="合同编号">{{ currentContract?.no }}</NDescriptionsItem>
              <NDescriptionsItem label="客户名称">{{ currentContract?.customer }}</NDescriptionsItem>
              <NDescriptionsItem label="合同类型">{{ currentContract?.type }}</NDescriptionsItem>
              <NDescriptionsItem label="合同金额">
                ¥{{ currentContract?.amount?.toLocaleString(getLocale()) }}
              </NDescriptionsItem>
              <NDescriptionsItem label="签约日期">{{ currentContract?.signDate }}</NDescriptionsItem>
              <NDescriptionsItem label="合同状态">{{ currentContract?.status }}</NDescriptionsItem>
              <NDescriptionsItem label="应收金额">
                ¥{{ currentContract?.receivable?.toLocaleString(getLocale()) }}
              </NDescriptionsItem>
              <NDescriptionsItem label="已收款">
                ¥{{ currentContract?.received?.toLocaleString(getLocale()) }}
              </NDescriptionsItem>
            </NDescriptions>
          </NTabPane>

          <!-- 保证金(函) -->
          <NTabPane name="guarantee" tab="保证金(函)">
            <NDataTable
              :columns="[
                { title: '序号', key: 'index', width: 60, render: (_: any, i: number) => i + 1 },
                { title: '保证金类型', key: 'type' },
                { title: '金额', key: 'amount', render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}` },
                { title: '提交日期', key: 'submitDate' },
                { title: '到期日期', key: 'dueDate' },
                {
                  title: '状态',
                  key: 'status',
                  render: (row: any) =>
                    h(
                      NTag,
                      { type: row.status === '有效' ? 'success' : 'warning', size: 'small' },
                      { default: () => row.status }
                    )
                }
              ]"
              :data="guaranteeList"
              :bordered="false"
              size="small"
              :pagination="false"
            />
          </NTabPane>

          <!-- 发票 -->
          <NTabPane name="invoice" tab="发票">
            <NDataTable
              :columns="[
                { title: '序号', key: 'index', width: 60, render: (_: any, i: number) => i + 1 },
                { title: '发票编号', key: 'no' },
                { title: '发票类型', key: 'type' },
                { title: '金额', key: 'amount', render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}` },
                { title: '开票日期', key: 'date' },
                {
                  title: '状态',
                  key: 'status',
                  render: (row: any) =>
                    h(
                      NTag,
                      { type: row.status === '已开具' ? 'success' : 'warning', size: 'small' },
                      { default: () => row.status }
                    )
                }
              ]"
              :data="invoiceList"
              :bordered="false"
              size="small"
              :pagination="false"
            />
          </NTabPane>

          <!-- 回款 -->
          <NTabPane name="payment" tab="回款">
            <NDataTable
              :columns="[
                { title: '序号', key: 'index', width: 60, render: (_: any, i: number) => i + 1 },
                { title: '回款阶段', key: 'stage' },
                { title: '金额', key: 'amount', render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}` },
                { title: '到期日期', key: 'dueDate' },
                { title: '实际到账', key: 'actualDate' },
                {
                  title: '状态',
                  key: 'status',
                  render: (row: any) => {
                    const typeMap: Record<string, any> = { 已收款: 'success', 待收款: 'warning', 未到期: 'default' };
                    return h(
                      NTag,
                      { type: typeMap[row.status] || 'default', size: 'small' },
                      { default: () => row.status }
                    );
                  }
                }
              ]"
              :data="paymentList"
              :bordered="false"
              size="small"
              :pagination="false"
            />
          </NTabPane>

          <!-- 退款 -->
          <NTabPane name="refund" tab="退款">
            <NDataTable
              :columns="[
                { title: '序号', key: 'index', width: 60, render: (_: any, i: number) => i + 1 },
                { title: '退款原因', key: 'reason' },
                {
                  title: '退款金额',
                  key: 'amount',
                  render: (row: any) => (row.amount ? `¥${row.amount.toLocaleString(getLocale())}` : '-')
                },
                { title: '退款日期', key: 'date' },
                { title: '状态', key: 'status' }
              ]"
              :data="refundList"
              :bordered="false"
              size="small"
              :pagination="false"
            />
          </NTabPane>

          <!-- 结算 -->
          <NTabPane name="settlement" tab="结算">
            <div class="settlement-content">
              <div class="settlement-stats">
                <div class="settlement-item">
                  <div class="settlement-label">合同总额</div>
                  <div class="settlement-value">¥{{ settlementData.totalAmount.toLocaleString(getLocale()) }}</div>
                </div>
                <div class="settlement-item">
                  <div class="settlement-label">已结算</div>
                  <div class="settlement-value" style="color: #52c41a">
                    ¥{{ settlementData.settledAmount.toLocaleString(getLocale()) }}
                  </div>
                </div>
                <div class="settlement-item">
                  <div class="settlement-label">未结算</div>
                  <div class="settlement-value" style="color: #f5222d">
                    ¥{{ settlementData.unsettledAmount.toLocaleString(getLocale()) }}
                  </div>
                </div>
              </div>
              <div class="settlement-progress">
                <div class="progress-label">结算进度</div>
                <NProgress
                  type="line"
                  :percentage="settlementData.settlementProgress"
                  color="#1890ff"
                  height="8"
                  :show-indicator="true"
                />
              </div>
            </div>
          </NTabPane>
        </NTabs>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.contract-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* AI功能栏 */
.ai-feature-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: linear-gradient(135deg, #f0f7ff 0%, #e6f4ff 100%);
  border-radius: 8px;
  border: 1px solid #bae0ff;
}

.ai-feature-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

.ai-feature-tags {
  display: flex;
  gap: 12px;
}

.ai-feature-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 16px;
  border: 1px solid;
  font-size: 12px;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.ai-feature-tag:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.stat-card-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.value-num {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.value-unit {
  font-size: 12px;
  color: var(--text-2);
}

.stat-card-sub {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 2px;
}

/* 列表卡片 */
.list-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

/* 合同360°看板 */
.contract-360-content {
  padding-top: 8px;
}

.contract-360-overview {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 16px;
  background: linear-gradient(135deg, #f0f7ff 0%, #e6f4ff 100%);
  border-radius: 8px;
  margin-bottom: 16px;
}

.overview-info {
  flex: 1;
}

.contract-no {
  margin: 0 0 4px 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.contract-customer {
  font-size: 13px;
  color: var(--text-2);
}

.overview-chart {
  flex-shrink: 0;
}

.ring-progress {
  position: relative;
  width: 80px;
  height: 80px;
}

.ring-svg {
  width: 100%;
  height: 100%;
}

.ring-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.ring-value {
  font-size: 18px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  line-height: 1.2;
}

.ring-label {
  font-size: 10px;
  color: var(--text-2);
}

/* 结算内容 */
.settlement-content {
  padding: 16px 0;
}

.settlement-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.settlement-item {
  text-align: center;
  padding: 16px;
  background: var(--fill-2);
  border-radius: 8px;
}

.settlement-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.settlement-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.settlement-progress {
  padding: 0 8px;
}

.progress-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
}
</style>

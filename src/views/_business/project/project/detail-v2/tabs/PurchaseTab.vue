<script setup lang="ts">
/**
 * 采购及分包管理标签页
 * 功能：采购管理页面，包含采购合同、分包管理等
 */
import { ref, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NTag,
  NDataTable,
  NSpace,
  NTabs,
  NTabPane,
  NGrid,
  NGi,
  NProgress,
  useMessage
} from 'naive-ui';
import {
  CartOutline,
  DocumentTextOutline,
  CashOutline,
  TrendingUpOutline,
  ReceiptOutline,
  PeopleOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  AlertCircleOutline,
  FileTrayOutline,
  DownloadOutline,
  AddOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { purchaseList, purchaseStats, subcontractList } from '../mock';

const message = useMessage();

/** AI智能识别&智能审核标签 */
const aiTags = [
  { key: 'contract', label: '采购/分包合同', icon: DocumentTextOutline, color: '#1890ff' },
  { key: 'payment', label: '请款单', icon: ReceiptOutline, color: '#52c41a' },
  { key: 'quote', label: '供应商报价单', icon: CartOutline, color: '#faad14' },
  { key: 'purchaseOrder', label: '采购单', icon: FileTrayOutline, color: '#722ed1' }
];

/** 采购统计卡片数据 */
const purchaseStatCards = computed(() => [
  {
    key: 'contractCount',
    label: '采购合同',
    value: purchaseStats.totalOrders,
    subValue: `¥${purchaseStats.totalAmount.toLocaleString(getLocale())}元`,
    color: '#1890ff',
    icon: DocumentTextOutline
  },
  {
    key: 'purchaseAmount',
    label: '采购金额',
    value: `¥${purchaseStats.paidAmount.toLocaleString(getLocale())}`,
    subValue: '',
    color: '#52c41a',
    icon: CashOutline
  },
  {
    key: 'paidAmount',
    label: '已付金额',
    value: `¥${purchaseStats.unpaidAmount.toLocaleString(getLocale())}`,
    subValue: '',
    color: '#faad14',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'paymentRate',
    label: '付款率',
    value: purchaseStats.paymentRate + '%',
    subValue: '',
    color: '#722ed1',
    icon: TrendingUpOutline
  }
]);

/** 采购合同列表列定义 */
const purchaseColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: any) => h(
      'span',
      { style: 'color: #1890ff; cursor: pointer;' },
      row.contractNo
    )
  },
  {
    title: '采购申请号',
    key: 'reqNo',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '供应商名称',
    key: 'supplier',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '签订日期',
    key: 'signDate',
    width: 110,
    align: 'center' as const
  },
  {
    title: '合同金额',
    key: 'amount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'font-weight: 500;' }, `¥${row.amount.toLocaleString(getLocale())}`)
  },
  {
    title: '实付金额',
    key: 'paidAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.paidAmount.toLocaleString(getLocale())}`
  },
  {
    title: '已付款',
    key: 'paid',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.paidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '未付款',
    key: 'unpaid',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d;' }, `¥${row.unpaidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '已付比例',
    key: 'paidRate',
    width: 120,
    render: (row: any) => {
      const rate = row.amount > 0 ? Math.round((row.paidAmount / row.amount) * 100) : 0;
      return h(
        'div',
        { style: 'display: flex; align-items: center; gap: 8px;' },
        [
          h(NProgress, {
            type: 'line',
            percentage: rate,
            color: '#1890ff',
            height: 4,
            showIndicator: false,
            style: 'width: 50px;'
          }),
          h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 36px;' }, `${rate}%`)
        ]
      );
    }
  },
  {
    title: '税率',
    key: 'taxRate',
    width: 70,
    align: 'center' as const,
    render: (row: any) => `${row.taxRate}%`
  },
  {
    title: '税额',
    key: 'taxAmount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => `¥${row.taxAmount.toLocaleString(getLocale())}`
  },
  {
    title: '已入库',
    key: 'inboundQty',
    width: 80,
    align: 'right' as const
  },
  {
    title: '退库数量',
    key: 'returnQty',
    width: 90,
    align: 'right' as const,
    render: (row: any) => row.returnQty > 0
      ? h('span', { style: 'color: #f5222d;' }, row.returnQty)
      : row.returnQty
  },
  {
    title: '已入库金额',
    key: 'inboundAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${(row.amount * (row.inboundQty / 10)).toLocaleString(getLocale())}`
  }
];

/** 创建采购合计行函数 */
function createPurchaseSummary(pageData: any[]) {
  const totalAmount = pageData.reduce((sum: number, item: any) => sum + item.amount, 0);
  const totalPaid = pageData.reduce((sum: number, item: any) => sum + item.paidAmount, 0);
  const totalUnpaid = pageData.reduce((sum: number, item: any) => sum + item.unpaidAmount, 0);
  const totalTax = pageData.reduce((sum: number, item: any) => sum + item.taxAmount, 0);
  const totalInbound = pageData.reduce((sum: number, item: any) => sum + item.inboundQty, 0);
  const totalReturn = pageData.reduce((sum: number, item: any) => sum + item.returnQty, 0);
  const totalInboundAmount = pageData.reduce(
    (sum: number, item: any) => sum + (item.amount * (item.inboundQty / 10)),
    0
  );
  const overallRate = totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0;

  return {
    index: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 5
    },
    signDate: {
      value: ''
    },
    amount: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${totalAmount.toLocaleString(getLocale())}`)
    },
    paidAmount: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${totalPaid.toLocaleString(getLocale())}`)
    },
    paid: {
      value: h('span', { style: 'font-weight: 600; color: #52c41a;' }, `¥${totalPaid.toLocaleString(getLocale())}`)
    },
    unpaid: {
      value: h('span', { style: 'font-weight: 600; color: #f5222d;' }, `¥${totalUnpaid.toLocaleString(getLocale())}`)
    },
    paidRate: {
      value: h(
        'div',
        { style: 'display: flex; align-items: center; gap: 8px;' },
        [
          h(NProgress, {
            type: 'line',
            percentage: overallRate,
            color: '#1890ff',
            height: 4,
            showIndicator: false,
            style: 'width: 50px;'
          }),
          h('span', { style: 'font-size: 12px; font-weight: 600; min-width: 36px;' }, `${overallRate}%`)
        ]
      )
    },
    taxRate: {
      value: ''
    },
    taxAmount: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${totalTax.toLocaleString(getLocale())}`)
    },
    inboundQty: {
      value: h('span', { style: 'font-weight: 600;' }, totalInbound)
    },
    returnQty: {
      value: h('span', { style: 'font-weight: 600; color: #f5222d;' }, totalReturn)
    },
    inboundAmount: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${totalInboundAmount.toLocaleString(getLocale())}`)
    }
  };
}

/** 分包管理激活Tab */
const activeSubcontractTab = ref('contract');

/** 分包管理子Tab配置 */
const subcontractTabOptions = [
  { key: 'contract', label: '分包合同' },
  { key: 'settlement', label: '分包结算' },
  { key: 'reward', label: '分包奖罚' },
  { key: 'outputReport', label: '产值汇报' }
];

/** 分包合同列表列定义 */
const subcontractColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 160,
    ellipsis: { tooltip: true },
    render: (row: any) => h(
      'span',
      { style: 'color: #1890ff; cursor: pointer;' },
      row.contractNo
    )
  },
  {
    title: '供应商名称',
    key: 'supplier',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '签订日期',
    key: 'signDate',
    width: 120,
    align: 'center' as const
  },
  {
    title: '合同金额',
    key: 'amount',
    width: 120,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'font-weight: 500;' }, `¥${row.amount.toLocaleString(getLocale())}`)
  },
  {
    title: '已付款',
    key: 'paidAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.paidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '未付款',
    key: 'unpaidAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d;' }, `¥${row.unpaidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '产值',
    key: 'outputValue',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.outputValue.toLocaleString(getLocale())}`
  },
  {
    title: '进度(%)',
    key: 'progress',
    width: 150,
    render: (row: any) => h(
      'div',
      { style: 'display: flex; align-items: center; gap: 8px;' },
      [
        h(NProgress, {
          type: 'line',
          percentage: row.progress,
          color: row.progress >= 80 ? '#52c41a' : row.progress >= 50 ? '#1890ff' : '#faad14',
          height: 6,
          showIndicator: false,
          style: 'flex: 1;'
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 36px;' }, `${row.progress}%`)
      ]
    )
  }
];

/** 创建分包合计行函数 */
function createSubcontractSummary(pageData: any[]) {
  const totalAmount = pageData.reduce((sum: number, item: any) => sum + item.amount, 0);
  const totalPaid = pageData.reduce((sum: number, item: any) => sum + item.paidAmount, 0);
  const totalUnpaid = pageData.reduce((sum: number, item: any) => sum + item.unpaidAmount, 0);
  const totalOutput = pageData.reduce((sum: number, item: any) => sum + item.outputValue, 0);
  const avgProgress = pageData.length > 0
    ? Math.round(pageData.reduce((sum: number, item: any) => sum + item.progress, 0) / pageData.length)
    : 0;

  return {
    index: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 4
    },
    signDate: {
      value: ''
    },
    amount: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${totalAmount.toLocaleString(getLocale())}`)
    },
    paidAmount: {
      value: h('span', { style: 'font-weight: 600; color: #52c41a;' }, `¥${totalPaid.toLocaleString(getLocale())}`)
    },
    unpaidAmount: {
      value: h('span', { style: 'font-weight: 600; color: #f5222d;' }, `¥${totalUnpaid.toLocaleString(getLocale())}`)
    },
    outputValue: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${totalOutput.toLocaleString(getLocale())}`)
    },
    progress: {
      value: h(
        'div',
        { style: 'display: flex; align-items: center; gap: 8px;' },
        [
          h(NProgress, {
            type: 'line',
            percentage: avgProgress,
            color: '#1890ff',
            height: 6,
            showIndicator: false,
            style: 'flex: 1;'
          }),
          h('span', { style: 'font-size: 12px; font-weight: 600; min-width: 36px;' }, `${avgProgress}%`)
        ]
      )
    }
  };
}
</script>

<template>
  <div class="purchase-tab">
    <!-- 顶部AI智能识别&智能审核标签 -->
    <div class="ai-bar">
      <span class="ai-label">
        <NIcon :component="CartOutline" size="16" style="color: #1890ff;" aria-hidden="true" />
        AI智能识别 &amp; 智能审核
      </span>
      <div class="ai-tags">
        <div
          v-for="tag in aiTags"
          :key="tag.key"
          class="ai-tag"
          :style="{ borderColor: tag.color + '40', background: tag.color + '08' }"
        >
          <NIcon :component="tag.icon" :size="14" :style="{ color: tag.color }" aria-hidden="true" />
          <span :style="{ color: tag.color }">{{ tag.label }}</span>
        </div>
      </div>
    </div>

    <!-- 采购统计卡片 -->
    <div class="purchase-stat-cards">
      <div
        v-for="card in purchaseStatCards"
        :key="card.key"
        class="purchase-stat-card"
      >
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value" :style="{ color: card.color }">
            {{ card.value }}
          </div>
          <div v-if="card.subValue" class="stat-card-sub">{{ card.subValue }}</div>
        </div>
      </div>
    </div>

    <!-- 采购合同列表 -->
    <NCard class="purchase-list-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title">
            <NIcon :component="DocumentTextOutline" size="16" style="color: #1890ff;" aria-hidden="true" />
            <span>采购合同列表</span>
            <NTag type="info" size="small" style="margin-left: 8px;">
              共 {{ purchaseList.length }} 笔
            </NTag>
          </div>
          <NSpace size="small">
            <NButton size="small" quaternary>
              <template #icon>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
              搜索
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
              新增采购
            </NButton>
          </NSpace>
        </div>
      </template>

      <NDataTable
        :columns="purchaseColumns"
        :data="purchaseList"
        :bordered="false"
        :single-line="false"
        size="small"
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
        :summary="createPurchaseSummary"
        scroll-x="1800"
      />
    </NCard>

    <!-- 分包管理子区域 -->
    <NCard class="subcontract-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title">
            <NIcon :component="PeopleOutline" size="16" style="color: #722ed1;" aria-hidden="true" />
            <span>分包管理</span>
          </div>
        </div>
      </template>

      <NTabs v-model:value="activeSubcontractTab" type="line" size="small" class="subcontract-tabs">
        <NTabPane
          v-for="tab in subcontractTabOptions"
          :key="tab.key"
          :name="tab.key"
          :tab="tab.label"
        >
          <div class="subcontract-tab-content">
            <!-- 分包合同列表 -->
            <template v-if="tab.key === 'contract'">
              <NDataTable
                :columns="subcontractColumns"
                :data="subcontractList"
                :bordered="false"
                :single-line="false"
                size="small"
                :pagination="{
                  pageSize: 10,
                  showSizePicker: true,
                  pageSizes: [10, 20, 50]
                }"
                :summary="createSubcontractSummary"
                scroll-x="1100"
              />
            </template>

            <!-- 其他子Tab占位 -->
            <template v-else>
              <div class="empty-tab">
                <NIcon :component="DocumentTextOutline" size="48" style="color: #d9d9d9;" aria-hidden="true" />
                <div class="empty-text">{{ tab.label }}功能开发中...</div>
              </div>
            </template>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.purchase-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* AI标签栏 */
.ai-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
}

.ai-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  flex-shrink: 0;
}

.ai-tags {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.ai-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 16px;
  border: 1px solid;
  font-size: 12px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.ai-tag:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* 采购统计卡片 */
.purchase-stat-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.purchase-stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.purchase-stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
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
  color: #6b7280;
  margin-bottom: 6px;
}

.stat-card-value {
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-card-sub {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 4px;
}

/* 卡片头部 */
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

/* 采购合同列表 */
.purchase-list-card {
  border-radius: 8px;
}

/* 分包管理卡片 */
.subcontract-card {
  border-radius: 8px;
}

.subcontract-tabs {
  padding: 0 16px;
}

.subcontract-tab-content {
  padding: 8px 16px 16px;
}

/* 空状态 */
.empty-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  gap: 12px;
}

.empty-text {
  font-size: 14px;
  color: #9ca3af;
}
</style>

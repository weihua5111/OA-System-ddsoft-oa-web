<script setup lang="ts">
/**
 * 分包管理标签页
 * 功能：项目分包管理页面，包含统计卡片、分包合同列表、分包结算、分包奖罚、产值汇报
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NIcon, NProgress, NSpace, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import {
  AddOutline,
  BriefcaseOutline,
  CashOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  FilterOutline,
  PeopleOutline,
  PieChartOutline,
  SearchOutline,
  SparklesOutline,
  TrendingDownOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { subcontractList } from '../mock';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('contract');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'contract', label: '分包合同' },
  { key: 'settlement', label: '分包结算' },
  { key: 'reward', label: '分包奖罚' },
  { key: 'output', label: '产值汇报' }
];

/**
 * 格式化金额
 */
function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(2)}万`;
  }
  return amount.toLocaleString(getLocale());
}

/** 分包统计数据 */
const subcontractStats = computed(() => {
  const totalContracts = subcontractList.length;
  const totalAmount = subcontractList.reduce((sum, item) => sum + item.amount, 0);
  const paidAmount = subcontractList.reduce((sum, item) => sum + item.paidAmount, 0);
  const unpaidAmount = subcontractList.reduce((sum, item) => sum + item.unpaidAmount, 0);
  const paymentRate = totalAmount > 0 ? ((paidAmount / totalAmount) * 100).toFixed(2) : '0.00';
  const supplierCount = new Set(subcontractList.map(item => item.supplier)).size;
  return {
    totalContracts,
    totalAmount,
    paidAmount,
    unpaidAmount,
    paymentRate,
    supplierCount
  };
});

/** 统计卡片 */
const statCards = computed(() => [
  {
    key: 'contractCount',
    label: '分包合同数',
    value: subcontractStats.value.totalContracts,
    unit: '份',
    color: '#1890ff',
    icon: BriefcaseOutline
  },
  {
    key: 'totalAmount',
    label: '分包总额',
    value: formatAmount(subcontractStats.value.totalAmount),
    unit: '元',
    color: '#722ed1',
    icon: DocumentTextOutline
  },
  {
    key: 'paidAmount',
    label: '已付款',
    value: formatAmount(subcontractStats.value.paidAmount),
    unit: '元',
    color: '#52c41a',
    icon: TrendingUpOutline
  },
  {
    key: 'unpaidAmount',
    label: '未付款',
    value: formatAmount(subcontractStats.value.unpaidAmount),
    unit: '元',
    color: '#faad14',
    icon: TrendingDownOutline
  },
  {
    key: 'paymentRate',
    label: '付款率',
    value: subcontractStats.value.paymentRate,
    unit: '%',
    color: '#eb2f96',
    icon: PieChartOutline
  },
  {
    key: 'supplierCount',
    label: '分包商数量',
    value: subcontractStats.value.supplierCount,
    unit: '家',
    color: '#13c2c2',
    icon: PeopleOutline
  }
]);

/** AI功能标签 */
const aiFeatures = [
  { key: 'ai-recognition', label: 'AI智能识别', icon: SparklesOutline, color: '#1890ff' },
  { key: 'ai-audit', label: '智能审核', icon: SearchOutline, color: '#52c41a' }
];

/**
 * 获取合同状态
 */
function getContractStatus(row: any): { type: 'info' | 'success' | 'warning'; text: string } {
  if (row.progress >= 100) {
    return { type: 'success', text: '已完成' };
  } else if (row.progress === 0) {
    return { type: 'warning', text: '已暂停' };
  }
  return { type: 'info', text: '执行中' };
}

/** 分包合同表格列 */
const contractColumns = [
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
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '分包商名称',
    key: 'supplier',
    width: 150,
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
    render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}`
  },
  {
    title: '已付款',
    key: 'paidAmount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.paidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '未付款',
    key: 'unpaidAmount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d;' }, `¥${row.unpaidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '产值',
    key: 'outputValue',
    width: 100,
    align: 'right' as const,
    render: (row: any) => `¥${row.outputValue.toLocaleString(getLocale())}`
  },
  {
    title: '进度(%)',
    key: 'progress',
    width: 150,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.progress,
          color: '#1890ff',
          railColor: '#f0f0f0',
          height: 6,
          showIndicator: false
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 36px; text-align: right;' }, `${row.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) => {
      const status = getContractStatus(row);
      return h(NTag, { type: status.type, size: 'small', round: true }, () => status.text);
    }
  },
  {
    title: '操作',
    key: 'action',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', quaternary: true, onClick: () => message.info(`查看合同：${row.contractNo}`) },
              {
                icon: () => h(NIcon, null, { default: () => h(EyeOutline) }),
                default: () => '查看'
              }
            )
          ]
        }
      )
  }
];

/** 分包结算数据 */
const settlementList = [
  {
    id: 1,
    settlementNo: 'FBJS-0001',
    contractNo: 'FBHT-0014',
    supplier: '成都云链IPaaS',
    amount: 1000.0,
    paidAmount: 1000.0,
    unpaidAmount: 0,
    date: '2025-10-15',
    status: '已结算'
  },
  {
    id: 2,
    settlementNo: 'FBJS-0002',
    contractNo: 'FBHT-0014',
    supplier: '成都云链IPaaS',
    amount: 750.0,
    paidAmount: 0,
    unpaidAmount: 750.0,
    date: '2025-11-20',
    status: '待结算'
  }
];

/** 分包结算表格列 */
const settlementColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '结算编号',
    key: 'settlementNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '分包商',
    key: 'supplier',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算金额',
    key: 'amount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}`
  },
  {
    title: '已付款',
    key: 'paidAmount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.paidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '未付款',
    key: 'unpaidAmount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d;' }, `¥${row.unpaidAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '结算日期',
    key: 'date',
    width: 110,
    align: 'center' as const
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'info' | 'default'> = {
        已结算: 'success',
        待结算: 'warning',
        结算中: 'info'
      };
      return h(NTag, { type: typeMap[row.status] || 'default', size: 'small', round: true }, () => row.status);
    }
  }
];

/** 分包奖罚数据 */
const rewardList = [
  {
    id: 1,
    rewardNo: 'FBJF-0001',
    contractNo: 'FBHT-0014',
    supplier: '成都云链IPaaS',
    type: '奖励',
    amount: 500.0,
    reason: '提前完成阶段性任务',
    date: '2025-10-20',
    handler: '超级用户'
  },
  {
    id: 2,
    rewardNo: 'FBJF-0002',
    contractNo: 'FBHT-0015',
    supplier: '成都云链IPaaS',
    type: '罚款',
    amount: 200.0,
    reason: '质量不达标',
    date: '2025-10-25',
    handler: '质检员'
  }
];

/** 分包奖罚表格列 */
const rewardColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '奖罚编号',
    key: 'rewardNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '分包商',
    key: 'supplier',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'type',
    width: 80,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'error'> = {
        奖励: 'success',
        罚款: 'error'
      };
      return h(NTag, { type: typeMap[row.type], size: 'small', round: true }, () => row.type);
    }
  },
  {
    title: '金额',
    key: 'amount',
    width: 100,
    align: 'right' as const,
    render: (row: any) => {
      const color = row.type === '奖励' ? '#52c41a' : '#f5222d';
      const prefix = row.type === '奖励' ? '+' : '-';
      return h(
        'span',
        { style: `color: ${color}; font-weight: 500;` },
        `${prefix}¥${row.amount.toLocaleString(getLocale())}`
      );
    }
  },
  {
    title: '原因',
    key: 'reason',
    ellipsis: { tooltip: true }
  },
  {
    title: '日期',
    key: 'date',
    width: 110,
    align: 'center' as const
  },
  {
    title: '经办人',
    key: 'handler',
    width: 100,
    align: 'center' as const
  }
];

/** 产值汇报数据 */
const outputList = [
  {
    id: 1,
    reportNo: 'CZHB-0001',
    contractNo: 'FBHT-0014',
    supplier: '成都云链IPaaS',
    period: '2025年10月',
    outputValue: 1750.0,
    completionRate: 87.5,
    reportDate: '2025-10-31',
    status: '已确认'
  },
  {
    id: 2,
    reportNo: 'CZHB-0002',
    contractNo: 'FBHT-0015',
    supplier: '成都云链IPaaS',
    period: '2025年10月',
    outputValue: 0,
    completionRate: 0,
    reportDate: '2025-10-31',
    status: '待确认'
  }
];

/** 产值汇报表格列 */
const outputColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '汇报编号',
    key: 'reportNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '分包商',
    key: 'supplier',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '汇报周期',
    key: 'period',
    width: 120,
    align: 'center' as const
  },
  {
    title: '申报产值',
    key: 'outputValue',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.outputValue.toLocaleString(getLocale())}`
  },
  {
    title: '完成率',
    key: 'completionRate',
    width: 140,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.completionRate,
          color: '#52c41a',
          railColor: '#f0f0f0',
          height: 6,
          showIndicator: false
        }),
        h(
          'span',
          { style: 'font-size: 12px; color: #6b7280; min-width: 36px; text-align: right;' },
          `${row.completionRate}%`
        )
      ])
  },
  {
    title: '汇报日期',
    key: 'reportDate',
    width: 110,
    align: 'center' as const
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'info'> = {
        已确认: 'success',
        待确认: 'warning',
        审核中: 'info'
      };
      return h(NTag, { type: typeMap[row.status] || 'default', size: 'small', round: true }, () => row.status);
    }
  }
];

/** 子Tab表格数据映射 */
const subTableData = computed(() => ({
  contract: subcontractList,
  settlement: settlementList,
  reward: rewardList,
  output: outputList
}));

/** 子Tab表格列映射 */
const subTableColumns: Record<string, any[]> = {
  contract: contractColumns,
  settlement: settlementColumns,
  reward: rewardColumns,
  output: outputColumns
};
</script>

<template>
  <div class="subcontract-tab">
    <!-- 顶部AI功能标签 -->
    <div class="ai-feature-bar">
      <div class="ai-feature-title">
        <NIcon :component="SparklesOutline" size="18" style="color: #1890ff" aria-hidden="true" />
        <span>AI+分包管理</span>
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
        </div>
      </div>
    </div>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <span class="card-title">分包管理</span>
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
              新增
            </NButton>
          </NSpace>
        </div>
      </template>

      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane v-for="tab in subTabOptions" :key="tab.key" :name="tab.key" :tab="tab.label">
          <div class="sub-tab-content">
            <NDataTable
              :columns="subTableColumns[tab.key]"
              :data="subTableData[tab.key]"
              :bordered="false"
              :single-line="false"
              size="small"
              striped
              :pagination="{
                pageSize: 10,
                showSizePicker: true,
                pageSizes: [10, 20, 50]
              }"
              :scroll-x="tab.key === 'contract' ? 1400 : 1200"
            />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.subcontract-tab {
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
  grid-template-columns: repeat(6, 1fr);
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

/* 子Tab卡片 */
.sub-tab-card {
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

.sub-tabs {
  padding: 0 16px;
}

.sub-tab-content {
  padding: 8px 16px 16px;
}
</style>

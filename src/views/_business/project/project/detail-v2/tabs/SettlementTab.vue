<script setup lang="ts">
/**
 * 结算管理标签页
 * 功能：项目结算管理页面，包含统计卡片、结算汇总、结算列表
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NIcon,
  NProgress,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  ArrowDownOutline,
  ArrowUpOutline,
  CalculatorOutline,
  CardOutline,
  CashOutline,
  DownloadOutline,
  FilterOutline,
  PieChartOutline,
  TrendingDownOutline,
  TrendingUpOutline,
  WalletOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('project');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'project', label: '项目结算' },
  { key: 'partyA', label: '甲方结算' },
  { key: 'subcontract', label: '分包结算' }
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

/** 顶部统计数据 */
const topStats = {
  contractTotal: 820000,
  settledAmount: 320000,
  unsettledAmount: 500000,
  settlementRate: 39.02,
  receivedAmount: 142000,
  paidAmount: 84000
};

/** 顶部统计卡片 */
const statCards = computed(() => [
  {
    key: 'contractTotal',
    label: '合同总额',
    value: formatAmount(topStats.contractTotal),
    unit: '元',
    color: '#1890ff',
    icon: CardOutline
  },
  {
    key: 'settledAmount',
    label: '已结算金额',
    value: formatAmount(topStats.settledAmount),
    unit: '元',
    color: '#52c41a',
    icon: TrendingUpOutline
  },
  {
    key: 'unsettledAmount',
    label: '待结算金额',
    value: formatAmount(topStats.unsettledAmount),
    unit: '元',
    color: '#faad14',
    icon: TrendingDownOutline
  },
  {
    key: 'settlementRate',
    label: '结算率',
    value: topStats.settlementRate,
    unit: '%',
    color: '#722ed1',
    icon: PieChartOutline
  },
  {
    key: 'receivedAmount',
    label: '已收款',
    value: formatAmount(topStats.receivedAmount),
    unit: '元',
    color: '#13c2c2',
    icon: ArrowUpOutline
  },
  {
    key: 'paidAmount',
    label: '已付款',
    value: formatAmount(topStats.paidAmount),
    unit: '元',
    color: '#eb2f96',
    icon: ArrowDownOutline
  }
]);

/** 收入明细 */
const incomeDetail = {
  contractAmount: 820000,
  changeAmount: 50000,
  claimAmount: 0,
  otherIncome: 10000
};

/** 支出明细 */
const expenseDetail = {
  laborCost: 120000,
  materialCost: 85000,
  subcontractCost: 2750,
  feeCost: 16000,
  otherCost: 8000
};

/** 计算总收入 */
const totalIncome = computed(() => {
  return incomeDetail.contractAmount + incomeDetail.changeAmount + incomeDetail.claimAmount + incomeDetail.otherIncome;
});

/** 计算总支出 */
const totalExpense = computed(() => {
  return (
    expenseDetail.laborCost +
    expenseDetail.materialCost +
    expenseDetail.subcontractCost +
    expenseDetail.feeCost +
    expenseDetail.otherCost
  );
});

/** 计算总利润 */
const totalProfit = computed(() => totalIncome.value - totalExpense.value);

/** 计算利润率 */
const profitRate = computed(() => {
  if (totalIncome.value === 0) return 0;
  return ((totalProfit.value / totalIncome.value) * 100).toFixed(2);
});

/** 项目结算列表数据 */
const projectSettlementList = [
  {
    id: 1,
    settlementNo: 'XMJS-202409-001',
    type: '进度结算',
    amount: 120000,
    date: '2024-09-30',
    handler: '超级用户',
    status: '已通过',
    remark: '第一期进度结算'
  },
  {
    id: 2,
    settlementNo: 'XMJS-202410-002',
    type: '进度结算',
    amount: 100000,
    date: '2024-10-31',
    handler: '超级用户',
    status: '审核中',
    remark: '第二期进度结算'
  },
  {
    id: 3,
    settlementNo: 'XMJS-202411-003',
    type: '中间结算',
    amount: 80000,
    date: '2024-11-15',
    handler: '赵天瑜',
    status: '待审核',
    remark: '设计变更中间结算'
  },
  {
    id: 4,
    settlementNo: 'XMJS-202408-004',
    type: '进度结算',
    amount: 20000,
    date: '2024-08-25',
    handler: '超级用户',
    status: '已驳回',
    remark: '资料不全，需补充'
  }
];

/** 甲方结算列表数据 */
const partyASettlementList = [
  {
    id: 1,
    settlementNo: 'JFJS-202409-001',
    type: '进度结算',
    amount: 120000,
    date: '2024-09-28',
    handler: '赵天瑜',
    status: '已通过',
    remark: '甲方确认第一期进度款'
  },
  {
    id: 2,
    settlementNo: 'JFJS-202410-002',
    type: '进度结算',
    amount: 100000,
    date: '2024-10-30',
    handler: '赵天瑜',
    status: '审核中',
    remark: '甲方第二期进度款审核中'
  },
  {
    id: 3,
    settlementNo: 'JFJS-202411-003',
    type: '中间结算',
    amount: 50000,
    date: '2024-11-20',
    handler: '赵天瑜',
    status: '待审核',
    remark: '变更签证结算'
  }
];

/** 分包结算列表数据 */
const subcontractSettlementList = [
  {
    id: 1,
    settlementNo: 'FBJS-0001',
    type: '进度结算',
    amount: 1000,
    date: '2025-10-15',
    handler: '皮成刚',
    status: '已通过',
    remark: '成都云链IPaaS第一期结算'
  },
  {
    id: 2,
    settlementNo: 'FBJS-0002',
    type: '进度结算',
    amount: 750,
    date: '2025-11-20',
    handler: '皮成刚',
    status: '待审核',
    remark: '成都云链IPaaS第二期结算'
  }
];

/** 结算列表表格列 */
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
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算类型',
    key: 'type',
    width: 100,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'info' | 'success' | 'warning'> = {
        进度结算: 'info',
        竣工结算: 'success',
        中间结算: 'warning'
      };
      return h(NTag, { type: typeMap[row.type] || 'default', size: 'small', round: true }, () => row.type);
    }
  },
  {
    title: '结算金额',
    key: 'amount',
    width: 120,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'font-weight: 500; color: #1f2937;' }, `¥${row.amount.toLocaleString(getLocale())}`)
  },
  {
    title: '结算日期',
    key: 'date',
    width: 120,
    align: 'center' as const
  },
  {
    title: '经办人',
    key: 'handler',
    width: 100,
    align: 'center' as const
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'default' | 'info' | 'success' | 'error'> = {
        待审核: 'default',
        审核中: 'info',
        已通过: 'success',
        已驳回: 'error'
      };
      return h(NTag, { type: typeMap[row.status] || 'default', size: 'small', round: true }, () => row.status);
    }
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true }
  }
];

/** 子Tab表格数据映射 */
const subTableData = computed(() => ({
  project: projectSettlementList,
  partyA: partyASettlementList,
  subcontract: subcontractSettlementList
}));
</script>

<template>
  <div class="settlement-tab">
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

    <!-- 项目结算汇总卡片 -->
    <NCard class="summary-card">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="CalculatorOutline" size="18" style="color: #1890ff" aria-hidden="true" />
            <span class="card-title">项目结算汇总</span>
          </div>
        </div>
      </template>

      <div class="summary-content">
        <!-- 收入明细 -->
        <div class="summary-section">
          <div class="section-title">
            <NIcon :component="ArrowUpOutline" size="16" style="color: #52c41a" aria-hidden="true" />
            <span>收入明细</span>
          </div>
          <div class="section-items">
            <div class="summary-item">
              <div class="item-label">合同金额</div>
              <div class="item-value income">¥{{ incomeDetail.contractAmount.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">变更金额</div>
              <div class="item-value income">¥{{ incomeDetail.changeAmount.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">索赔金额</div>
              <div class="item-value income">¥{{ incomeDetail.claimAmount.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">其他收入</div>
              <div class="item-value income">¥{{ incomeDetail.otherIncome.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item total">
              <div class="item-label">总收入</div>
              <div class="item-value">¥{{ totalIncome.toLocaleString(getLocale()) }}</div>
            </div>
          </div>
        </div>

        <!-- 分隔线 -->
        <div class="summary-divider"></div>

        <!-- 支出明细 -->
        <div class="summary-section">
          <div class="section-title">
            <NIcon :component="ArrowDownOutline" size="16" style="color: #f5222d" aria-hidden="true" />
            <span>支出明细</span>
          </div>
          <div class="section-items">
            <div class="summary-item">
              <div class="item-label">人工成本</div>
              <div class="item-value expense">¥{{ expenseDetail.laborCost.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">材料成本</div>
              <div class="item-value expense">¥{{ expenseDetail.materialCost.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">分包成本</div>
              <div class="item-value expense">¥{{ expenseDetail.subcontractCost.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">费用成本</div>
              <div class="item-value expense">¥{{ expenseDetail.feeCost.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item">
              <div class="item-label">其他成本</div>
              <div class="item-value expense">¥{{ expenseDetail.otherCost.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="summary-item total">
              <div class="item-label">总支出</div>
              <div class="item-value">¥{{ totalExpense.toLocaleString(getLocale()) }}</div>
            </div>
          </div>
        </div>

        <!-- 分隔线 -->
        <div class="summary-divider"></div>

        <!-- 利润 -->
        <div class="summary-section profit-section">
          <div class="section-title">
            <NIcon :component="WalletOutline" size="16" style="color: #1890ff" aria-hidden="true" />
            <span>利润</span>
          </div>
          <div class="profit-items">
            <div class="profit-item">
              <div class="profit-label">总利润</div>
              <div class="profit-value">¥{{ totalProfit.toLocaleString(getLocale()) }}</div>
            </div>
            <div class="profit-item">
              <div class="profit-label">利润率</div>
              <div class="profit-value rate">{{ profitRate }}%</div>
            </div>
            <div class="profit-progress">
              <div class="progress-label">利润率</div>
              <NProgress
                type="line"
                :percentage="Number(profitRate)"
                color="#1890ff"
                rail-color="#f0f0f0"
                :height="8"
                :show-indicator="false"
              />
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 结算列表子Tab -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <span class="card-title">结算列表</span>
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
              新增结算
            </NButton>
          </NSpace>
        </div>
      </template>

      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane v-for="tab in subTabOptions" :key="tab.key" :name="tab.key" :tab="tab.label">
          <div class="sub-tab-content">
            <NDataTable
              :columns="settlementColumns"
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
              :scroll-x="900"
            />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.settlement-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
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

/* 汇总卡片 */
.summary-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.summary-content {
  display: flex;
  align-items: stretch;
  gap: 24px;
}

.summary-section {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.section-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.summary-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px dashed var(--line-color);
}

.summary-item:last-child {
  border-bottom: none;
}

.summary-item.total {
  margin-top: 4px;
  padding-top: 10px;
  border-top: 1px solid var(--line-color);
  border-bottom: none;
}

.item-label {
  font-size: 12px;
  color: var(--text-2);
}

.item-value {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.item-value.income {
  color: #52c41a;
}

.item-value.expense {
  color: #f5222d;
}

.summary-item.total .item-label {
  font-weight: 600;
  color: var(--text-1);
}

.summary-item.total .item-value {
  font-size: 15px;
  font-weight: 600;
}

.summary-divider {
  width: 1px;
  background: #e8ecf0;
  flex-shrink: 0;
}

/* 利润区域 */
.profit-section {
  flex: 0.8;
}

.profit-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
}

.profit-item {
  text-align: center;
  padding: 12px;
  background: linear-gradient(135deg, #f0f7ff 0%, #e6f4ff 100%);
  border-radius: 8px;
}

.profit-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.profit-value {
  font-size: 22px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

.profit-value.rate {
  font-size: 20px;
}

.profit-progress {
  padding: 0 4px;
}

.progress-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 6px;
}

/* 子Tab卡片 */
.sub-tab-card {
  border-radius: 8px;
}

.sub-tabs {
  padding: 0 16px;
}

.sub-tab-content {
  padding: 8px 16px 16px;
}
</style>

<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 费用管理标签页
 * 功能：项目费用管理页面，包含费用统计、费用分类饼图、费用列表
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
  useMessage
} from 'naive-ui';
import {
  ReceiptOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  PieChartOutline,
  DownloadOutline,
  AddOutline,
  RefreshOutline,
  DocumentTextOutline
} from '@vicons/ionicons5';

// Mock数据
import { expenseList } from '../mock';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('reimburse');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'reimburse', label: '费用报销' },
  { key: 'plan', label: '费用计划' }
];

/**
 * 格式化金额
 */
function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return (amount / 10000).toFixed(2) + '万';
  }
  return amount.toLocaleString(getLocale());
}

/** 费用统计数据 */
const expenseStats = computed(() => {
  const totalAmount = expenseList.reduce((sum, item) => sum + item.amount, 0);
  const reimbursedAmount = expenseList
    .filter(item => item.status === '已报销')
    .reduce((sum, item) => sum + item.amount, 0);
  const pendingAmount = expenseList
    .filter(item => item.status !== '已报销')
    .reduce((sum, item) => sum + item.amount, 0);
  const reimburseRate = totalAmount > 0 ? ((reimbursedAmount / totalAmount) * 100).toFixed(2) : '0.00';
  return {
    totalAmount,
    reimbursedAmount,
    pendingAmount,
    reimburseRate
  };
});

/** 费用统计卡片 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '总费用',
    value: formatAmount(expenseStats.value.totalAmount),
    fullValue: expenseStats.value.totalAmount,
    color: '#1890ff',
    icon: ReceiptOutline
  },
  {
    key: 'reimbursed',
    label: '已报销',
    value: formatAmount(expenseStats.value.reimbursedAmount),
    fullValue: expenseStats.value.reimbursedAmount,
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'pending',
    label: '待报销',
    value: formatAmount(expenseStats.value.pendingAmount),
    fullValue: expenseStats.value.pendingAmount,
    color: '#faad14',
    icon: TimeOutline
  },
  {
    key: 'rate',
    label: '报销率',
    value: expenseStats.value.reimburseRate + '%',
    fullValue: expenseStats.value.reimburseRate,
    color: '#722ed1',
    icon: PieChartOutline
  }
]);

/** 费用分类饼图数据 */
const expenseCategoryData = [
  { name: '差旅费', value: 45.2, color: '#1890ff', amount: 8500 },
  { name: '招待费', value: 17.0, color: '#52c41a', amount: 3200 },
  { name: '办公费', value: 8.0, color: '#faad14', amount: 1500 },
  { name: '交通费', value: 14.9, color: '#722ed1', amount: 2800 },
  { name: '其他', value: 14.9, color: '#eb2f96', amount: 2800 }
];

/**
 * 计算环形图的路径数据
 */
const doughnutChartData = computed(() => {
  const data = expenseCategoryData;
  let currentAngle = -90;
  const outerRadius = 65;
  const innerRadius = 40;
  const cx = 80;
  const cy = 80;

  return data.map(item => {
    const angle = (item.value / 100) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    const x1 = cx + outerRadius * Math.cos(startRad);
    const y1 = cy + outerRadius * Math.sin(startRad);
    const x2 = cx + outerRadius * Math.cos(endRad);
    const y2 = cy + outerRadius * Math.sin(endRad);

    const x3 = cx + innerRadius * Math.cos(endRad);
    const y3 = cy + innerRadius * Math.sin(endRad);
    const x4 = cx + innerRadius * Math.cos(startRad);
    const y4 = cy + innerRadius * Math.sin(startRad);

    const largeArc = angle > 180 ? 1 : 0;

    const d = `M ${x1} ${y1} A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4} Z`;

    return {
      ...item,
      d
    };
  });
});

/** 费用报销表格列 */
const reimburseColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '费用类型',
    key: 'type',
    width: 100,
    align: 'center' as const
  },
  {
    title: '金额',
    key: 'amount',
    width: 120,
    align: 'right' as const,
    render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}`
  },
  {
    title: '申请人',
    key: 'applicant',
    width: 100,
    align: 'center' as const
  },
  {
    title: '申请日期',
    key: 'date',
    width: 120,
    align: 'center' as const
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'default'> = {
        '已报销': 'success',
        '审批中': 'warning',
        '待提交': 'default'
      };
      return h(NTag, { type: typeMap[row.status] || 'default', size: 'small', round: true }, () => row.status);
    }
  },
  {
    title: '所属部门',
    key: 'dept',
    width: 120,
    align: 'center' as const
  }
];

/** 费用计划mock数据 */
const expensePlanList = [
  {
    id: 1,
    type: '差旅费',
    budgetAmount: 12000,
    usedAmount: 8500,
    remainingAmount: 3500,
    usageRate: 70.83,
    dept: '项目部',
    period: '2024年Q2'
  },
  {
    id: 2,
    type: '招待费',
    budgetAmount: 5000,
    usedAmount: 3200,
    remainingAmount: 1800,
    usageRate: 64.00,
    dept: '商务部',
    period: '2024年Q2'
  },
  {
    id: 3,
    type: '办公费',
    budgetAmount: 3000,
    usedAmount: 1500,
    remainingAmount: 1500,
    usageRate: 50.00,
    dept: '综合部',
    period: '2024年Q2'
  },
  {
    id: 4,
    type: '交通费',
    budgetAmount: 4000,
    usedAmount: 2800,
    remainingAmount: 1200,
    usageRate: 70.00,
    dept: '项目部',
    period: '2024年Q2'
  }
];

/** 费用计划表格列 */
const planColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '费用类型',
    key: 'type',
    width: 100,
    align: 'center' as const
  },
  {
    title: '预算金额',
    key: 'budgetAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.budgetAmount.toLocaleString(getLocale())}`
  },
  {
    title: '已用金额',
    key: 'usedAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14;' }, `¥${row.usedAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '剩余金额',
    key: 'remainingAmount',
    width: 110,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, `¥${row.remainingAmount.toLocaleString(getLocale())}`)
  },
  {
    title: '使用率',
    key: 'usageRate',
    width: 120,
    align: 'center' as const,
    render: (row: any) => {
      const rate = row.usageRate;
      const color = rate > 80 ? '#f5222d' : rate > 60 ? '#faad14' : '#52c41a';
      return h(
        'div',
        { style: 'display: flex; align-items: center; justify-content: center; gap: 6px;' },
        [
          h('span', { style: `font-size: 12px; color: ${color}; font-weight: 500;` }, `${rate}%`)
        ]
      );
    }
  },
  {
    title: '所属部门',
    key: 'dept',
    width: 100,
    align: 'center' as const
  },
  {
    title: '预算周期',
    key: 'period',
    width: 100,
    align: 'center' as const
  }
];

/** 子Tab表格数据映射 */
const subTableData = computed(() => ({
  reimburse: expenseList,
  plan: expensePlanList
}));

/** 子Tab表格列映射 */
const subTableColumns: Record<string, any[]> = {
  reimburse: reimburseColumns,
  plan: planColumns
};
</script>

<template>
  <div class="expense-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="DocumentTextOutline" size="20" style="color: #1890ff;" aria-hidden="true" />
        <span>费用管理</span>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary>
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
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
          新增报销
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-card"
      >
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value" :style="{ color: card.color }">
            {{ card.value }}
          </div>
        </div>
      </div>
    </div>

    <!-- 主体内容：费用分类饼图 + 费用列表 -->
    <div class="main-content">
      <!-- 左侧费用分类饼图 -->
      <NCard class="pie-card">
        <template #header>
          <div class="card-header">
            <span class="card-title">费用分类占比</span>
          </div>
        </template>

        <div class="pie-chart-wrapper">
          <!-- 环形图 SVG -->
          <div class="pie-chart">
            <svg viewBox="0 0 160 160" width="160" height="160">
              <path
                v-for="(item, index) in doughnutChartData"
                :key="index"
                :d="item.d"
                :fill="item.color"
                stroke="#fff"
                stroke-width="2"
              />
            </svg>
            <div class="pie-center">
              <div class="pie-center-label">总费用</div>
              <div class="pie-center-value">{{ formatAmount(expenseStats.totalAmount) }}</div>
            </div>
          </div>

          <!-- 图例 -->
          <div class="pie-legend">
            <div
              v-for="item in expenseCategoryData"
              :key="item.name"
              class="legend-item"
            >
              <span class="legend-dot" :style="{ background: item.color }"></span>
              <span class="legend-name">{{ item.name }}</span>
              <span class="legend-value">{{ item.value }}%</span>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 右侧费用列表 -->
      <NCard class="list-card" content-style="padding: 0;">
        <template #header>
          <div class="card-header">
            <span class="card-title">费用列表</span>
            <NTag type="info" size="small">共 {{ expenseList.length }} 条</NTag>
          </div>
        </template>

        <NDataTable
          :columns="reimburseColumns"
          :data="expenseList"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="false"
        />
      </NCard>
    </div>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane
          v-for="tab in subTabOptions"
          :key="tab.key"
          :name="tab.key"
          :tab="tab.label"
        >
          <div class="sub-tab-content">
            <NDataTable
              :columns="subTableColumns[tab.key]"
              :data="subTableData[tab.key]"
              :bordered="false"
              :single-line="false"
              size="small"
              :pagination="{
                pageSize: 10,
                showSizePicker: true,
                pageSizes: [10, 20, 50]
              }"
            />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.expense-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 页面头部 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
}

.page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.stat-card:hover {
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

/* 主体内容 */
.main-content {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 12px;
}

.pie-card {
  border-radius: 8px;
}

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
  color: #1f2937;
}

/* 饼图 */
.pie-chart-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 0;
}

.pie-chart {
  position: relative;
  width: 160px;
  height: 160px;
}

.pie-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.pie-center-label {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 2px;
}

.pie-center-value {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

.pie-legend {
  width: 100%;
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-name {
  flex: 1;
  color: #6b7280;
}

.legend-value {
  color: #1f2937;
  font-weight: 500;
}

/* 子Tab */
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

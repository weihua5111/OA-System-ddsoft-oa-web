<script setup lang="ts">
/**
 * 预算/成本管理标签页
 * 功能：项目预算成本管理页面，包含预算汇总、明细、饼图分析、预算监控
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  BarChartOutline,
  DownloadOutline,
  PieChartOutline,
  RefreshOutline,
  SettingsOutline,
  TrendingUpOutline,
  WalletOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { budgetBreakdown, budgetCostPieData, budgetMonitorData, budgetSummary } from '../mock';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('material');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'material', label: '材料预算' },
  { key: 'subcontract', label: '分包预算' },
  { key: 'labor', label: '人工预算' },
  { key: 'equipment', label: '机具预算' },
  { key: 'expense', label: '费用预算' }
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

/** 预算汇总卡片数据 */
const summaryCards = computed(() => [
  {
    key: 'contract',
    label: '合同金额',
    value: formatAmount(budgetSummary.contractAmount),
    fullValue: budgetSummary.contractAmount,
    color: '#1890ff',
    icon: WalletOutline
  },
  {
    key: 'totalCost',
    label: '总成本',
    value: formatAmount(budgetSummary.totalCost),
    fullValue: budgetSummary.totalCost,
    color: '#faad14',
    icon: PieChartOutline
  },
  {
    key: 'grossProfit',
    label: '项目利润',
    value: formatAmount(budgetSummary.grossProfit),
    fullValue: budgetSummary.grossProfit,
    color: '#52c41a',
    icon: TrendingUpOutline
  },
  {
    key: 'grossProfitRate',
    label: '项目利润率',
    value: `${budgetSummary.grossProfitRate}%`,
    fullValue: budgetSummary.grossProfitRate,
    color: '#722ed1',
    icon: BarChartOutline
  }
]);

/** 预算明细表列定义 */
const budgetColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '分项预算',
    key: 'category',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '首次预算',
    key: 'firstBudget',
    width: 120,
    align: 'right' as const,
    render: (row: any) => `¥${row.firstBudget.toLocaleString(getLocale())}`
  },
  {
    title: '成本占比',
    key: 'costRate',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 6px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.costRate,
          color: '#1890ff',
          railColor: '#f0f0f0',
          height: 4,
          showIndicator: false,
          style: 'width: 40px;'
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280;' }, `${row.costRate}%`)
      ])
  },
  {
    title: '最新预算',
    key: 'latestBudget',
    width: 120,
    align: 'right' as const,
    render: (row: any) => `¥${row.latestBudget.toLocaleString(getLocale())}`
  },
  {
    title: '成本占比',
    key: 'latestCostRate',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 6px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.latestCostRate,
          color: '#52c41a',
          railColor: '#f0f0f0',
          height: 4,
          showIndicator: false,
          style: 'width: 40px;'
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280;' }, `${row.latestCostRate}%`)
      ])
  },
  {
    title: '差异',
    key: 'variance',
    width: 100,
    align: 'right' as const,
    render: (row: any) => {
      const diff = row.latestBudget - row.firstBudget;
      const color = diff > 0 ? '#f5222d' : diff < 0 ? '#52c41a' : '#6b7280';
      const prefix = diff > 0 ? '+' : '';
      return h(
        'span',
        { style: `color: ${color}; font-weight: 500;` },
        `${prefix}¥${diff.toLocaleString(getLocale())}`
      );
    }
  }
];

/** 预算明细合计行数据 */
const budgetTotalRow = computed(() => {
  const firstBudgetTotal = budgetBreakdown.reduce((sum, item) => sum + item.firstBudget, 0);
  const latestBudgetTotal = budgetBreakdown.reduce((sum, item) => sum + item.latestBudget, 0);
  const varianceTotal = latestBudgetTotal - firstBudgetTotal;
  return {
    category: '合计',
    firstBudget: firstBudgetTotal,
    costRate: 100,
    latestBudget: latestBudgetTotal,
    latestCostRate: 100,
    variance: varianceTotal
  };
});

/**
 * 计算饼图的路径数据
 */
const pieChartData = computed(() => {
  const data = budgetCostPieData;
  let currentAngle = -90;
  const radius = 60;
  const cx = 80;
  const cy = 80;

  return data.map(item => {
    const angle = (item.value / 100) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    const x1 = cx + radius * Math.cos(startRad);
    const y1 = cy + radius * Math.sin(startRad);
    const x2 = cx + radius * Math.cos(endRad);
    const y2 = cy + radius * Math.sin(endRad);

    const largeArc = angle > 180 ? 1 : 0;

    const d = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;

    return {
      ...item,
      d
    };
  });
});

/** 预算监控柱状图数据 */
const monitorBarData = computed(() => {
  const maxValue = Math.max(...budgetMonitorData.categories.map(c => c.total));
  return budgetMonitorData.categories.map(cat => ({
    ...cat,
    usedPercent: (cat.used / maxValue) * 100,
    totalPercent: (cat.total / maxValue) * 100,
    usageRate: Math.round((cat.used / cat.total) * 100)
  }));
});

/** 材料预算mock数据 */
const materialBudgetData = [
  {
    id: 1,
    name: '钣金-机柜',
    spec: '定制',
    unit: '套',
    qty: 2,
    unitPrice: 3500,
    total: 7000,
    usedQty: 1,
    usedAmount: 3500,
    remaining: 3500
  },
  {
    id: 2,
    name: '电气-电力设备',
    spec: '标准',
    unit: '台',
    qty: 5,
    unitPrice: 12000,
    total: 60000,
    usedQty: 3,
    usedAmount: 36000,
    remaining: 24000
  },
  {
    id: 3,
    name: '电缆-主电缆',
    spec: '3*120+2*70',
    unit: '米',
    qty: 500,
    unitPrice: 85,
    total: 42500,
    usedQty: 200,
    usedAmount: 17000,
    remaining: 25500
  }
];

/** 分包预算mock数据 */
const subcontractBudgetData = [
  {
    id: 1,
    name: '土建分包',
    contractor: '成都建筑工程公司',
    amount: 15000,
    usedAmount: 8000,
    remaining: 7000,
    progress: 53
  },
  {
    id: 2,
    name: '安装分包',
    contractor: '四川安装工程公司',
    amount: 9107.02,
    usedAmount: 5000,
    remaining: 4107.02,
    progress: 55
  }
];

/** 人工预算mock数据 */
const laborBudgetData = [
  { id: 1, role: '项目经理', hours: 160, rate: 150, total: 24000, usedHours: 80, usedAmount: 12000, remaining: 12000 },
  {
    id: 2,
    role: '高级工程师',
    hours: 200,
    rate: 120,
    total: 24000,
    usedHours: 100,
    usedAmount: 12000,
    remaining: 12000
  },
  { id: 3, role: '实施工程师', hours: 150, rate: 80, total: 12000, usedHours: 60, usedAmount: 4800, remaining: 7200 }
];

/** 机具预算mock数据 */
const equipmentBudgetData = [
  {
    id: 1,
    name: '吊车',
    spec: '50吨',
    unit: '台班',
    qty: 10,
    unitPrice: 1500,
    total: 15000,
    usedQty: 5,
    usedAmount: 7500,
    remaining: 7500
  },
  {
    id: 2,
    name: '叉车',
    spec: '3吨',
    unit: '台班',
    qty: 20,
    unitPrice: 500,
    total: 10000,
    usedQty: 8,
    usedAmount: 4000,
    remaining: 6000
  }
];

/** 费用预算mock数据 */
const expenseBudgetData = [
  { id: 1, type: '差旅费', budget: 5000, used: 2500, remaining: 2500 },
  { id: 2, type: '招待费', budget: 3000, used: 1800, remaining: 1200 },
  { id: 3, type: '办公费', budget: 2000, used: 800, remaining: 1200 },
  { id: 4, type: '交通费', budget: 1596.2, used: 600, remaining: 996.2 }
];

/** 子Tab表格列配置 */
const subTableColumns: Record<string, any[]> = {
  material: [
    { title: '序号', key: 'index', width: 60, align: 'center' as const, render: (_: any, i: number) => i + 1 },
    { title: '材料名称', key: 'name', width: 140 },
    { title: '规格型号', key: 'spec', width: 120 },
    { title: '单位', key: 'unit', width: 70, align: 'center' as const },
    { title: '预算数量', key: 'qty', width: 90, align: 'right' as const },
    {
      title: '单价',
      key: 'unitPrice',
      width: 90,
      align: 'right' as const,
      render: (r: any) => `¥${r.unitPrice.toLocaleString(getLocale())}`
    },
    {
      title: '预算总额',
      key: 'total',
      width: 100,
      align: 'right' as const,
      render: (r: any) => `¥${r.total.toLocaleString(getLocale())}`
    },
    { title: '已用数量', key: 'usedQty', width: 90, align: 'right' as const },
    {
      title: '已用金额',
      key: 'usedAmount',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #faad14;' }, `¥${r.usedAmount.toLocaleString(getLocale())}`)
    },
    {
      title: '剩余金额',
      key: 'remaining',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #52c41a;' }, `¥${r.remaining.toLocaleString(getLocale())}`)
    }
  ],
  subcontract: [
    { title: '序号', key: 'index', width: 60, align: 'center' as const, render: (_: any, i: number) => i + 1 },
    { title: '分包项目', key: 'name', width: 140 },
    { title: '分包商', key: 'contractor', width: 160 },
    {
      title: '预算金额',
      key: 'amount',
      width: 110,
      align: 'right' as const,
      render: (r: any) => `¥${r.amount.toLocaleString(getLocale())}`
    },
    {
      title: '已用金额',
      key: 'usedAmount',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #faad14;' }, `¥${r.usedAmount.toLocaleString(getLocale())}`)
    },
    {
      title: '剩余金额',
      key: 'remaining',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #52c41a;' }, `¥${r.remaining.toLocaleString(getLocale())}`)
    },
    {
      title: '执行进度',
      key: 'progress',
      width: 120,
      render: (r: any) =>
        h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
          h(NProgress, {
            type: 'line',
            percentage: r.progress,
            color: '#1890ff',
            height: 6,
            showIndicator: false,
            style: 'flex: 1;'
          }),
          h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 32px;' }, `${r.progress}%`)
        ])
    }
  ],
  labor: [
    { title: '序号', key: 'index', width: 60, align: 'center' as const, render: (_: any, i: number) => i + 1 },
    { title: '角色/岗位', key: 'role', width: 120 },
    { title: '预算工时', key: 'hours', width: 90, align: 'right' as const },
    { title: '小时费率', key: 'rate', width: 90, align: 'right' as const, render: (r: any) => `¥${r.rate}/h` },
    {
      title: '预算总额',
      key: 'total',
      width: 100,
      align: 'right' as const,
      render: (r: any) => `¥${r.total.toLocaleString(getLocale())}`
    },
    { title: '已用工时', key: 'usedHours', width: 90, align: 'right' as const },
    {
      title: '已用金额',
      key: 'usedAmount',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #faad14;' }, `¥${r.usedAmount.toLocaleString(getLocale())}`)
    },
    {
      title: '剩余金额',
      key: 'remaining',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #52c41a;' }, `¥${r.remaining.toLocaleString(getLocale())}`)
    }
  ],
  equipment: [
    { title: '序号', key: 'index', width: 60, align: 'center' as const, render: (_: any, i: number) => i + 1 },
    { title: '机具名称', key: 'name', width: 120 },
    { title: '规格', key: 'spec', width: 100 },
    { title: '单位', key: 'unit', width: 70, align: 'center' as const },
    { title: '预算数量', key: 'qty', width: 90, align: 'right' as const },
    {
      title: '单价',
      key: 'unitPrice',
      width: 90,
      align: 'right' as const,
      render: (r: any) => `¥${r.unitPrice.toLocaleString(getLocale())}`
    },
    {
      title: '预算总额',
      key: 'total',
      width: 100,
      align: 'right' as const,
      render: (r: any) => `¥${r.total.toLocaleString(getLocale())}`
    },
    { title: '已用数量', key: 'usedQty', width: 90, align: 'right' as const },
    {
      title: '已用金额',
      key: 'usedAmount',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #faad14;' }, `¥${r.usedAmount.toLocaleString(getLocale())}`)
    },
    {
      title: '剩余金额',
      key: 'remaining',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #52c41a;' }, `¥${r.remaining.toLocaleString(getLocale())}`)
    }
  ],
  expense: [
    { title: '序号', key: 'index', width: 60, align: 'center' as const, render: (_: any, i: number) => i + 1 },
    { title: '费用类型', key: 'type', width: 140 },
    {
      title: '预算金额',
      key: 'budget',
      width: 110,
      align: 'right' as const,
      render: (r: any) => `¥${r.budget.toLocaleString(getLocale())}`
    },
    {
      title: '已用金额',
      key: 'used',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #faad14;' }, `¥${r.used.toLocaleString(getLocale())}`)
    },
    {
      title: '剩余金额',
      key: 'remaining',
      width: 100,
      align: 'right' as const,
      render: (r: any) => h('span', { style: 'color: #52c41a;' }, `¥${r.remaining.toLocaleString(getLocale())}`)
    },
    {
      title: '使用率',
      key: 'usage',
      width: 120,
      render: (r: any) => {
        const rate = Math.round((r.used / r.budget) * 100);
        return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
          h(NProgress, {
            type: 'line',
            percentage: rate,
            color: rate > 80 ? '#f5222d' : rate > 60 ? '#faad14' : '#52c41a',
            height: 6,
            showIndicator: false,
            style: 'flex: 1;'
          }),
          h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 32px;' }, `${rate}%`)
        ]);
      }
    }
  ]
};

/** 子Tab表格数据映射 */
const subTableData: Record<string, any[]> = {
  material: materialBudgetData,
  subcontract: subcontractBudgetData,
  labor: laborBudgetData,
  equipment: equipmentBudgetData,
  expense: expenseBudgetData
};

/**
 * 创建预算明细表合计行
 */
function createBudgetSummary(pageData: any[]) {
  const firstBudgetTotal = budgetBreakdown.reduce((sum, item) => sum + item.firstBudget, 0);
  const latestBudgetTotal = budgetBreakdown.reduce((sum, item) => sum + item.latestBudget, 0);
  const varianceTotal = latestBudgetTotal - firstBudgetTotal;
  return {
    category: {
      value: '合计',
      colSpan: 2,
      rowSpan: 1
    },
    firstBudget: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${firstBudgetTotal.toLocaleString(getLocale())}`)
    },
    costRate: {
      value: h('span', { style: 'font-weight: 600;' }, '100%')
    },
    latestBudget: {
      value: h('span', { style: 'font-weight: 600;' }, `¥${latestBudgetTotal.toLocaleString(getLocale())}`)
    },
    latestCostRate: {
      value: h('span', { style: 'font-weight: 600;' }, '100%')
    },
    variance: {
      value: h(
        'span',
        {
          style: `font-weight: 600; color: ${varianceTotal > 0 ? '#f5222d' : varianceTotal < 0 ? '#52c41a' : '#6b7280'};`
        },
        `${varianceTotal > 0 ? '+' : ''}¥${varianceTotal.toLocaleString(getLocale())}`
      )
    }
  };
}
</script>

<template>
  <div class="budget-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="WalletOutline" size="20" style="color: #1890ff" aria-hidden="true" />
        <span>项目（实施）预算总表</span>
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
        <NButton size="small" quaternary>
          <template #icon>
            <NIcon :component="SettingsOutline" aria-hidden="true" />
          </template>
          设置
        </NButton>
      </NSpace>
    </div>

    <!-- 预算汇总卡片 -->
    <div class="summary-cards">
      <div v-for="card in summaryCards" :key="card.key" class="summary-card">
        <div class="summary-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="summary-card-content">
          <div class="summary-card-label">{{ card.label }}</div>
          <div class="summary-card-value" :style="{ color: card.color }">
            {{ card.value }}
          </div>
        </div>
      </div>
    </div>

    <!-- 主体内容：预算明细 + 饼图 -->
    <div class="main-content">
      <!-- 左侧预算明细 -->
      <NCard class="detail-card" content-style="padding: 0;">
        <template #header>
          <div class="card-header">
            <span class="card-title">预算明细</span>
            <NTag type="info" size="small">共 {{ budgetBreakdown.length }} 项</NTag>
          </div>
        </template>

        <NDataTable
          :columns="budgetColumns"
          :data="budgetBreakdown"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="false"
          :summary="createBudgetSummary"
        />
      </NCard>

      <!-- 右侧饼图 -->
      <NCard class="pie-card">
        <template #header>
          <div class="card-header">
            <span class="card-title">项目成本占比分析</span>
          </div>
        </template>

        <div class="pie-chart-wrapper">
          <!-- 饼图 SVG -->
          <div class="pie-chart">
            <svg viewBox="0 0 160 160" width="160" height="160">
              <path
                v-for="(item, index) in pieChartData"
                :key="index"
                :d="item.d"
                :fill="item.color"
                stroke="#fff"
                stroke-width="2"
              />
              <!-- 中心白色圆 -->
              <circle cx="80" cy="80" r="35" fill="#fff" />
            </svg>
            <div class="pie-center">
              <div class="pie-center-label">总成本</div>
              <div class="pie-center-value">{{ formatAmount(budgetSummary.totalCost) }}</div>
            </div>
          </div>

          <!-- 图例 -->
          <div class="pie-legend">
            <div v-for="item in budgetCostPieData" :key="item.name" class="legend-item">
              <span class="legend-dot" :style="{ background: item.color }"></span>
              <span class="legend-name">{{ item.name }}</span>
              <span class="legend-value">{{ item.value }}%</span>
            </div>
          </div>
        </div>
      </NCard>
    </div>

    <!-- 预算监控卡片 -->
    <NCard class="monitor-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">项目预算监控</span>
          <NSpace size="small">
            <NTag type="info" size="small">
              总预算：¥{{ budgetMonitorData.totalBudget.toLocaleString(getLocale()) }}
            </NTag>
            <NTag type="success" size="small">
              剩余：¥{{ budgetMonitorData.remainingBudget.toLocaleString(getLocale()) }}
            </NTag>
            <NTag type="warning" size="small">剩余比例：{{ budgetMonitorData.remainingRate }}%</NTag>
          </NSpace>
        </div>
      </template>

      <div class="monitor-content">
        <!-- 总览信息 -->
        <div class="monitor-overview">
          <div class="monitor-item">
            <div class="monitor-label">总预算</div>
            <div class="monitor-value primary">¥{{ budgetMonitorData.totalBudget.toLocaleString(getLocale()) }}</div>
          </div>
          <div class="monitor-item">
            <div class="monitor-label">剩余预算</div>
            <div class="monitor-value success">
              ¥{{ budgetMonitorData.remainingBudget.toLocaleString(getLocale()) }}
            </div>
          </div>
          <div class="monitor-item">
            <div class="monitor-label">剩余预算比例</div>
            <div class="monitor-value warning">{{ budgetMonitorData.remainingRate }}%</div>
          </div>
        </div>

        <!-- 柱状图 -->
        <div class="bar-chart">
          <div class="bar-chart-title">各分类预算使用情况</div>
          <div class="bar-chart-content">
            <div v-for="(item, index) in monitorBarData" :key="index" class="bar-item">
              <div class="bar-label">{{ item.name }}</div>
              <div class="bar-wrapper">
                <div class="bar-total" :style="{ width: item.totalPercent + '%' }"></div>
                <div class="bar-used" :style="{ width: item.usedPercent + '%' }"></div>
              </div>
              <div class="bar-info">
                <span class="bar-used-text">已用 {{ item.used }}</span>
                <span class="bar-total-text">/ 总 {{ item.total }}</span>
                <span class="bar-rate">({{ item.usageRate }}%)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane v-for="tab in subTabOptions" :key="tab.key" :name="tab.key" :tab="tab.label">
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
.budget-tab {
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
  border: 1px solid var(--line-color);
}

.page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

/* 汇总卡片 */
.summary-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.summary-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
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

.summary-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.summary-card-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.summary-card-content {
  flex: 1;
  min-width: 0;
}

.summary-card-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 6px;
}

.summary-card-value {
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
}

/* 主体内容 */
.main-content {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 12px;
}

.detail-card {
  border-radius: 8px;
}

.pie-card {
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
  color: var(--text-3);
  margin-bottom: 2px;
}

.pie-center-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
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
  color: var(--text-2);
}

.legend-value {
  color: var(--text-1);
  font-weight: 500;
}

/* 预算监控 */
.monitor-card {
  border-radius: 8px;
}

.monitor-content {
  padding: 8px 0;
}

.monitor-overview {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--line-color);
}

.monitor-item {
  text-align: center;
}

.monitor-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 6px;
}

.monitor-value {
  font-size: 20px;
  font-weight: 600;
}

.monitor-value.primary {
  color: rgb(var(--primary-color));
}

.monitor-value.success {
  color: #52c41a;
}

.monitor-value.warning {
  color: #faad14;
}

/* 柱状图 */
.bar-chart {
  padding: 0 8px;
}

.bar-chart-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 16px;
}

.bar-chart-content {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bar-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bar-label {
  width: 80px;
  font-size: 12px;
  color: var(--text-2);
  flex-shrink: 0;
  text-align: right;
}

.bar-wrapper {
  flex: 1;
  height: 20px;
  position: relative;
  background: var(--hover-bg-color);
  border-radius: 4px;
  overflow: hidden;
}

.bar-total {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 4px;
}

.bar-used {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  background: linear-gradient(90deg, #1890ff, #40a9ff);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.bar-info {
  width: 140px;
  font-size: 11px;
  flex-shrink: 0;
}

.bar-used-text {
  color: rgb(var(--primary-color));
  font-weight: 500;
}

.bar-total-text {
  color: var(--text-3);
}

.bar-rate {
  color: var(--text-2);
  margin-left: 4px;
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

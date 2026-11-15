<script setup lang="ts">
/**
 * 人力管理标签页
 * 功能：项目人力资源管理页面，包含统计卡片、工时排行、成本趋势、角色分布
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
  BarChartOutline,
  CashOutline,
  DownloadOutline,
  PeopleOutline,
  PersonOutline,
  PieChartOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline,
  TrophyOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const message = useMessage();

// ==================== Mock数据 ====================

/** 成员工时数据 */
const memberWorkhourData = [
  {
    rank: 1,
    name: '超级用户',
    role: '项目经理',
    dept: '项目一部',
    totalHours: 328,
    normalHours: 280,
    overtimeHours: 48,
    cost: 65600,
    utilization: 95
  },
  {
    rank: 2,
    name: '卜祥辉',
    role: '项目主管',
    dept: '项目部',
    totalHours: 312,
    normalHours: 272,
    overtimeHours: 40,
    cost: 56160,
    utilization: 91
  },
  {
    rank: 3,
    name: '技术部负责人',
    role: '技术经理',
    dept: '技术部',
    totalHours: 296,
    normalHours: 260,
    overtimeHours: 36,
    cost: 53280,
    utilization: 87
  },
  {
    rank: 4,
    name: '吴佳怡',
    role: '高级开发工程师',
    dept: '技术部',
    totalHours: 284,
    normalHours: 248,
    overtimeHours: 36,
    cost: 48280,
    utilization: 84
  },
  {
    rank: 5,
    name: '马三术',
    role: '高级开发工程师',
    dept: '技术部',
    totalHours: 272,
    normalHours: 240,
    overtimeHours: 32,
    cost: 46240,
    utilization: 80
  },
  {
    rank: 6,
    name: '赵天瑜',
    role: '测试工程师',
    dept: '测试部',
    totalHours: 256,
    normalHours: 224,
    overtimeHours: 32,
    cost: 38400,
    utilization: 75
  },
  {
    rank: 7,
    name: '皮成刚',
    role: '前端开发',
    dept: '技术部',
    totalHours: 248,
    normalHours: 220,
    overtimeHours: 28,
    cost: 39680,
    utilization: 73
  },
  {
    rank: 8,
    name: '市场部负责人',
    role: 'UI设计师',
    dept: '设计部',
    totalHours: 232,
    normalHours: 208,
    overtimeHours: 24,
    cost: 37120,
    utilization: 68
  },
  {
    rank: 9,
    name: '周强',
    role: '运维工程师',
    dept: '运维部',
    totalHours: 220,
    normalHours: 200,
    overtimeHours: 20,
    cost: 33000,
    utilization: 65
  },
  {
    rank: 10,
    name: '李娜',
    role: '后端开发',
    dept: '技术部',
    totalHours: 208,
    normalHours: 192,
    overtimeHours: 16,
    cost: 33280,
    utilization: 61
  },
  {
    rank: 11,
    name: '王磊',
    role: '测试工程师',
    dept: '测试部',
    totalHours: 196,
    normalHours: 180,
    overtimeHours: 16,
    cost: 29400,
    utilization: 58
  },
  {
    rank: 12,
    name: '张芳',
    role: '产品经理',
    dept: '产品部',
    totalHours: 188,
    normalHours: 176,
    overtimeHours: 12,
    cost: 33840,
    utilization: 55
  }
];

/** 近6个月人力成本趋势数据 */
const costTrendData = [
  { month: '3月', cost: 28.5, headcount: 10 },
  { month: '4月', cost: 32.8, headcount: 11 },
  { month: '5月', cost: 36.4, headcount: 12 },
  { month: '6月', cost: 42.7, headcount: 12 },
  { month: '7月', cost: 45.4, headcount: 12 },
  { month: '8月', cost: 51.2, headcount: 12 }
];

/** 角色分布数据 */
const roleDistribution = [
  { name: '项目经理', value: 2, color: '#1890ff' },
  { name: '开发工程师', value: 5, color: '#52c41a' },
  { name: '测试工程师', value: 2, color: '#faad14' },
  { name: '设计师', value: 1, color: '#722ed1' },
  { name: '运维工程师', value: 1, color: '#eb2f96' },
  { name: '产品经理', value: 1, color: '#13c2c2' }
];

/** 成员列表数据（子Tab） */
const memberListData = [
  {
    id: 1,
    name: '超级用户',
    role: '项目经理',
    dept: '项目一部',
    phone: '13800138001',
    email: 'admin@ddsoft.com',
    joinDate: '2024-01-15',
    status: '在职'
  },
  {
    id: 2,
    name: '卜祥辉',
    role: '项目主管',
    dept: '项目部',
    phone: '13800138002',
    email: 'bxh@ddsoft.com',
    joinDate: '2024-02-20',
    status: '在职'
  },
  {
    id: 3,
    name: '技术部负责人',
    role: '技术经理',
    dept: '技术部',
    phone: '13800138003',
    email: 'tech@ddsoft.com',
    joinDate: '2024-03-01',
    status: '在职'
  },
  {
    id: 4,
    name: '吴佳怡',
    role: '高级开发工程师',
    dept: '技术部',
    phone: '13800138004',
    email: 'wjy@ddsoft.com',
    joinDate: '2024-03-15',
    status: '在职'
  },
  {
    id: 5,
    name: '马三术',
    role: '高级开发工程师',
    dept: '技术部',
    phone: '13800138005',
    email: 'mss@ddsoft.com',
    joinDate: '2024-04-01',
    status: '在职'
  },
  {
    id: 6,
    name: '赵天瑜',
    role: '测试工程师',
    dept: '测试部',
    phone: '13800138006',
    email: 'zty@ddsoft.com',
    joinDate: '2024-04-10',
    status: '在职'
  },
  {
    id: 7,
    name: '皮成刚',
    role: '前端开发',
    dept: '技术部',
    phone: '13800138007',
    email: 'pcg@ddsoft.com',
    joinDate: '2024-05-01',
    status: '在职'
  },
  {
    id: 8,
    name: '市场部负责人',
    role: 'UI设计师',
    dept: '设计部',
    phone: '13800138008',
    email: 'design@ddsoft.com',
    joinDate: '2024-05-15',
    status: '在职'
  },
  {
    id: 9,
    name: '周强',
    role: '运维工程师',
    dept: '运维部',
    phone: '13800138009',
    email: 'zq@ddsoft.com',
    joinDate: '2024-06-01',
    status: '在职'
  },
  {
    id: 10,
    name: '李娜',
    role: '后端开发',
    dept: '技术部',
    phone: '13800138010',
    email: 'ln@ddsoft.com',
    joinDate: '2024-06-15',
    status: '在职'
  },
  {
    id: 11,
    name: '王磊',
    role: '测试工程师',
    dept: '测试部',
    phone: '13800138011',
    email: 'wl@ddsoft.com',
    joinDate: '2024-07-01',
    status: '在职'
  },
  {
    id: 12,
    name: '张芳',
    role: '产品经理',
    dept: '产品部',
    phone: '13800138012',
    email: 'zf@ddsoft.com',
    joinDate: '2024-07-15',
    status: '在职'
  }
];

/** 成本分析数据（子Tab） */
const costAnalysisData = [
  { dept: '技术部', headcount: 5, totalHours: 1308, totalCost: 220760, avgCost: 44152, costRatio: 43.1 },
  { dept: '项目一部', headcount: 1, totalHours: 328, totalCost: 65600, avgCost: 65600, costRatio: 12.8 },
  { dept: '项目部', headcount: 1, totalHours: 312, totalCost: 56160, avgCost: 56160, costRatio: 11.0 },
  { dept: '测试部', headcount: 2, totalHours: 452, totalCost: 67800, avgCost: 33900, costRatio: 13.2 },
  { dept: '设计部', headcount: 1, totalHours: 232, totalCost: 37120, avgCost: 37120, costRatio: 7.3 },
  { dept: '运维部', headcount: 1, totalHours: 220, totalCost: 33000, avgCost: 33000, costRatio: 6.5 },
  { dept: '产品部', headcount: 1, totalHours: 188, totalCost: 33840, avgCost: 33840, costRatio: 6.6 }
];

/** 子Tab激活项 */
const activeSubTab = ref('members');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'members', label: '成员列表' },
  { key: 'workhour', label: '工时统计' },
  { key: 'cost', label: '成本分析' }
];

// ==================== 计算属性 ====================

/** 格式化金额 */
function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(2)}万`;
  }
  return amount.toLocaleString(getLocale());
}

/** 统计卡片数据 */
const statCards = computed(() => {
  const totalMembers = memberWorkhourData.length;
  const totalHours = memberWorkhourData.reduce((sum, m) => sum + m.totalHours, 0);
  const totalCost = memberWorkhourData.reduce((sum, m) => sum + m.cost, 0);
  const avgHours = Math.round(totalHours / totalMembers);
  const avgUtilization = Math.round(memberWorkhourData.reduce((sum, m) => sum + m.utilization, 0) / totalMembers);
  const costRatio = '35.6'; // 人力成本占项目总成本比例

  return [
    {
      key: 'members',
      label: '项目成员数',
      value: totalMembers,
      unit: '人',
      color: '#1890ff',
      icon: PeopleOutline
    },
    {
      key: 'totalHours',
      label: '总工时',
      value: totalHours,
      unit: '小时',
      color: '#52c41a',
      icon: TimeOutline
    },
    {
      key: 'avgHours',
      label: '人均工时',
      value: avgHours,
      unit: '小时',
      color: '#faad14',
      icon: PersonOutline
    },
    {
      key: 'totalCost',
      label: '工时成本',
      value: formatAmount(totalCost),
      unit: '元',
      color: '#722ed1',
      icon: CashOutline
    },
    {
      key: 'costRatio',
      label: '人力成本占比',
      value: costRatio,
      unit: '%',
      color: '#eb2f96',
      icon: PieChartOutline
    },
    {
      key: 'utilization',
      label: '人员利用率',
      value: avgUtilization,
      unit: '%',
      color: '#13c2c2',
      icon: TrendingUpOutline
    }
  ];
});

// ==================== 工时排行表格列定义 ====================

const rankingColumns = [
  {
    title: '排名',
    key: 'rank',
    width: 70,
    align: 'center' as const,
    render: (row: any) => {
      const rankClass = row.rank <= 3 ? 'rank-top' : '';
      return h('div', { class: `rank-badge ${rankClass}`, 'data-rank': row.rank }, row.rank);
    }
  },
  {
    title: '姓名',
    key: 'name',
    width: 120,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(
          'div',
          {
            style: {
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              background: '#1890ff',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 500
            }
          },
          row.name.charAt(0)
        ),
        h('span', { style: 'font-size: 13px; color: #374151;' }, row.name)
      ])
  },
  {
    title: '角色',
    key: 'role',
    width: 120
  },
  {
    title: '部门',
    key: 'dept',
    width: 100
  },
  {
    title: '总工时',
    key: 'totalHours',
    width: 90,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #1890ff; font-weight: 600;' }, `${row.totalHours}h`)
  },
  {
    title: '正常工时',
    key: 'normalHours',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a; font-weight: 500;' }, `${row.normalHours}h`)
  },
  {
    title: '加班工时',
    key: 'overtimeHours',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14; font-weight: 500;' }, `${row.overtimeHours}h`)
  },
  {
    title: '工时成本',
    key: 'cost',
    width: 110,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'color: #722ed1; font-weight: 500;' }, `¥${row.cost.toLocaleString(getLocale())}`)
  },
  {
    title: '利用率',
    key: 'utilization',
    width: 150,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(
          'div',
          {
            style: {
              flex: 1,
              height: '6px',
              background: '#f0f0f0',
              borderRadius: '3px',
              overflow: 'hidden',
              minWidth: '60px'
            }
          },
          [
            h('div', {
              style: {
                width: `${row.utilization}%`,
                height: '100%',
                background: row.utilization >= 90 ? '#52c41a' : row.utilization >= 70 ? '#1890ff' : '#faad14',
                borderRadius: '3px'
              }
            })
          ]
        ),
        h(
          'span',
          { style: 'font-size: 12px; color: #6b7280; min-width: 36px; text-align: right;' },
          `${row.utilization}%`
        )
      ])
  }
];

// ==================== 图表计算 - 人力成本趋势折线图 ====================

const costTrendChart = computed(() => {
  const width = 560;
  const height = 240;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = Math.max(...costTrendData.map(d => d.cost));
  const yMax = Math.ceil(maxValue / 10) * 10 + 10;

  const points = costTrendData.map((d, i) => {
    const x = padding.left + (i / (costTrendData.length - 1)) * chartWidth;
    return {
      month: d.month,
      x,
      y: padding.top + chartHeight - (d.cost / yMax) * chartHeight,
      value: d.cost,
      headcount: d.headcount
    };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  // 填充区域路径
  const areaPathD = `${
    pathD
  } L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${points[0].x} ${padding.top + chartHeight} Z`;

  // Y轴刻度
  const yTicks = [];
  const tickCount = 5;
  for (let i = 0; i <= tickCount; i++) {
    const value = (yMax / tickCount) * i;
    const y = padding.top + chartHeight - (value / yMax) * chartHeight;
    yTicks.push({ value: Math.round(value), y });
  }

  return {
    width,
    height,
    padding,
    chartWidth,
    chartHeight,
    points,
    pathD,
    areaPathD,
    yTicks,
    yMax
  };
});

// ==================== 图表计算 - 角色分布环形图 ====================

const roleDonutChart = computed(() => {
  const total = roleDistribution.reduce((sum, item) => sum + item.value, 0);
  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  const segments = roleDistribution.map(item => {
    const percentage = item.value / total;
    const dashArray = circumference * percentage;
    const dashOffset = -currentOffset;
    currentOffset += dashArray;
    return {
      ...item,
      percentage: (percentage * 100).toFixed(1),
      strokeDasharray: `${dashArray} ${circumference}`,
      strokeDashoffset: dashOffset
    };
  });

  return {
    size,
    strokeWidth,
    radius,
    circumference,
    total,
    segments
  };
});

// ==================== 子Tab表格列定义 ====================

/** 成员列表列 */
const memberListColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '姓名',
    key: 'name',
    width: 120,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(
          'div',
          {
            style: {
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              background: '#1890ff',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 500
            }
          },
          row.name.charAt(0)
        ),
        h('span', { style: 'font-size: 13px; color: #374151;' }, row.name)
      ])
  },
  { title: '角色', key: 'role', width: 120 },
  { title: '部门', key: 'dept', width: 100 },
  { title: '手机号', key: 'phone', width: 130 },
  { title: '邮箱', key: 'email', width: 180, ellipsis: { tooltip: true } },
  { title: '加入日期', key: 'joinDate', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center' as const,
    render: (row: any) =>
      h(NTag, { type: row.status === '在职' ? 'success' : 'default', size: 'small' }, { default: () => row.status })
  }
];

/** 成本分析列 */
const costAnalysisColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  { title: '部门', key: 'dept', width: 120 },
  {
    title: '人数',
    key: 'headcount',
    width: 80,
    align: 'right' as const
  },
  {
    title: '总工时',
    key: 'totalHours',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #1890ff; font-weight: 500;' }, `${row.totalHours}h`)
  },
  {
    title: '总成本',
    key: 'totalCost',
    width: 120,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'color: #722ed1; font-weight: 600;' }, `¥${row.totalCost.toLocaleString(getLocale())}`)
  },
  {
    title: '人均成本',
    key: 'avgCost',
    width: 110,
    align: 'right' as const,
    render: (row: any) => `¥${row.avgCost.toLocaleString(getLocale())}`
  },
  {
    title: '成本占比',
    key: 'costRatio',
    width: 150,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(
          'div',
          {
            style: {
              flex: 1,
              height: '6px',
              background: '#f0f0f0',
              borderRadius: '3px',
              overflow: 'hidden',
              minWidth: '60px'
            }
          },
          [
            h('div', {
              style: {
                width: `${row.costRatio}%`,
                height: '100%',
                background: '#1890ff',
                borderRadius: '3px'
              }
            })
          ]
        ),
        h(
          'span',
          { style: 'font-size: 12px; color: #6b7280; min-width: 40px; text-align: right;' },
          `${row.costRatio}%`
        )
      ])
  }
];

// ==================== 方法 ====================

function handleRefresh() {
  message.info('刷新成功');
}

function handleExport() {
  message.info('正在导出人力数据...');
}
</script>

<template>
  <div class="hr-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="PeopleOutline" size="20" style="color: #1890ff" aria-hidden="true" />
        <span>项目人力管理</span>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" quaternary @click="handleExport">
          <template #icon>
            <NIcon :component="DownloadOutline" aria-hidden="true" />
          </template>
          导出
        </NButton>
      </NSpace>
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
            <span class="stat-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span class="stat-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 成员工时排行 -->
    <NCard class="ranking-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="TrophyOutline" size="16" style="color: #faad14" aria-hidden="true" />
            <span class="card-title">成员工时排行</span>
          </div>
          <NTag type="info" size="small">共 {{ memberWorkhourData.length }} 人</NTag>
        </div>
      </template>
      <NDataTable
        :columns="rankingColumns"
        :data="memberWorkhourData"
        :bordered="false"
        :single-line="false"
        size="small"
        :pagination="false"
      />
    </NCard>

    <!-- 图表区域 -->
    <NGrid :cols="2" :x-gap="12" class="chart-row">
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="TrendingUpOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">人力成本趋势</span>
              </div>
              <div class="line-legend">
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #1890ff"></span>
                  人力成本
                </span>
              </div>
            </div>
          </template>
          <div class="line-chart-container">
            <svg
              :width="costTrendChart.width"
              :height="costTrendChart.height"
              :viewBox="`0 0 ${costTrendChart.width} ${costTrendChart.height}`"
            >
              <!-- 网格线 -->
              <g class="grid-lines">
                <line
                  v-for="tick in costTrendChart.yTicks"
                  :key="tick.y"
                  :x1="costTrendChart.padding.left"
                  :y1="tick.y"
                  :x2="costTrendChart.width - costTrendChart.padding.right"
                  :y2="tick.y"
                  stroke="#f0f0f0"
                  stroke-width="1"
                />
              </g>
              <!-- Y轴刻度 -->
              <g class="y-ticks">
                <text
                  v-for="tick in costTrendChart.yTicks"
                  :key="'y-' + tick.y"
                  :x="costTrendChart.padding.left - 8"
                  :y="tick.y + 4"
                  text-anchor="end"
                  class="tick-label"
                >
                  {{ tick.value }}万
                </text>
              </g>
              <!-- X轴刻度 -->
              <g class="x-ticks">
                <text
                  v-for="point in costTrendChart.points"
                  :key="'x-' + point.month"
                  :x="point.x"
                  :y="costTrendChart.height - costTrendChart.padding.bottom + 16"
                  text-anchor="middle"
                  class="tick-label"
                >
                  {{ point.month }}
                </text>
              </g>
              <!-- 渐变填充区域 -->
              <defs>
                <linearGradient id="costGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style="stop-color: #1890ff; stop-opacity: 0.3" />
                  <stop offset="100%" style="stop-color: #1890ff; stop-opacity: 0.05" />
                </linearGradient>
              </defs>
              <path :d="costTrendChart.areaPathD" fill="url(#costGradient)" />
              <!-- 折线 -->
              <path
                :d="costTrendChart.pathD"
                fill="none"
                stroke="#1890ff"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 数据点 -->
              <circle
                v-for="(point, idx) in costTrendChart.points"
                :key="'point-' + idx"
                :cx="point.x"
                :cy="point.y"
                r="4"
                fill="#fff"
                stroke="#1890ff"
                stroke-width="2"
              >
                <title>{{ point.month }}: {{ point.value }}万 ({{ point.headcount }}人)</title>
              </circle>
            </svg>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="PieChartOutline" size="16" style="color: #52c41a" aria-hidden="true" />
                <span class="card-title">角色分布</span>
              </div>
            </div>
          </template>
          <div class="donut-chart-container">
            <div class="donut-chart">
              <svg
                :width="roleDonutChart.size"
                :height="roleDonutChart.size"
                :viewBox="`0 0 ${roleDonutChart.size} ${roleDonutChart.size}`"
              >
                <circle
                  :cx="roleDonutChart.size / 2"
                  :cy="roleDonutChart.size / 2"
                  :r="roleDonutChart.radius"
                  fill="none"
                  stroke="#f0f0f0"
                  :stroke-width="roleDonutChart.strokeWidth"
                />
                <circle
                  v-for="segment in roleDonutChart.segments"
                  :key="segment.name"
                  :cx="roleDonutChart.size / 2"
                  :cy="roleDonutChart.size / 2"
                  :r="roleDonutChart.radius"
                  fill="none"
                  :stroke="segment.color"
                  :stroke-width="roleDonutChart.strokeWidth"
                  :stroke-dasharray="segment.strokeDasharray"
                  :stroke-dashoffset="segment.strokeDashoffset"
                  stroke-linecap="butt"
                  transform="rotate(-90)"
                  :style="{ transformOrigin: `${roleDonutChart.size / 2}px ${roleDonutChart.size / 2}px` }"
                >
                  <title>{{ segment.name }}: {{ segment.percentage }}%</title>
                </circle>
                <text
                  :x="roleDonutChart.size / 2"
                  :y="roleDonutChart.size / 2 - 8"
                  text-anchor="middle"
                  class="donut-center-label"
                >
                  总人数
                </text>
                <text
                  :x="roleDonutChart.size / 2"
                  :y="roleDonutChart.size / 2 + 18"
                  text-anchor="middle"
                  class="donut-center-value"
                >
                  {{ roleDonutChart.total }}人
                </text>
              </svg>
            </div>
            <div class="donut-legend">
              <div v-for="item in roleDistribution" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}人</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane name="members" tab="成员列表">
          <div class="sub-tab-content">
            <NDataTable
              :columns="memberListColumns"
              :data="memberListData"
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
        <NTabPane name="workhour" tab="工时统计">
          <div class="sub-tab-content">
            <NDataTable
              :columns="rankingColumns"
              :data="memberWorkhourData"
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
        <NTabPane name="cost" tab="成本分析">
          <div class="sub-tab-content">
            <NDataTable
              :columns="costAnalysisColumns"
              :data="costAnalysisData"
              :bordered="false"
              :single-line="false"
              size="small"
              :pagination="false"
            />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.hr-tab {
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
  padding: 16px 14px;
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
  width: 42px;
  height: 42px;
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
  gap: 3px;
}

.stat-number {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  font-size: 11px;
  color: var(--text-3);
}

/* 排行榜卡片 */
.ranking-card {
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
  gap: 6px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

/* 排名徽章 */
.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--fill-3);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 600;
}

.rank-badge.rank-top {
  color: #fff;
}

.rank-badge[data-rank='1'] {
  background: linear-gradient(135deg, #ffd700, #ffb800);
}

.rank-badge[data-rank='2'] {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
}

.rank-badge[data-rank='3'] {
  background: linear-gradient(135deg, #cd7f32, #b87333);
}

/* 图表行 */
.chart-row {
  margin-top: 0;
}

.chart-card {
  border-radius: 8px;
}

/* 折线图 */
.line-chart-container {
  width: 100%;
  overflow-x: auto;
}

.tick-label {
  font-size: 11px;
  fill: var(--text-3);
}

/* 折线图图例 */
.line-legend {
  display: flex;
  gap: 14px;
}

.legend-item-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.legend-line {
  width: 18px;
  height: 3px;
  border-radius: 2px;
}

/* 环形图 */
.donut-chart-container {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
}

.donut-chart {
  flex-shrink: 0;
}

.donut-center-label {
  font-size: 12px;
  fill: var(--text-2);
}

.donut-center-value {
  font-size: 22px;
  font-weight: 600;
  fill: var(--text-1);
}

.donut-legend {
  flex: 1;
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
  font-weight: 600;
  color: var(--text-1);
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

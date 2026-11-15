<script setup lang="ts">
/**
 * 绩效管理标签页
 * 功能：项目绩效管理页面，包含绩效统计、成员排行、分布分析、趋势图、奖惩记录
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NIcon, NSpace, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  DownloadOutline,
  GiftOutline,
  MedalOutline,
  PieChartOutline,
  RefreshOutline,
  RibbonOutline,
  StarOutline,
  TrendingUpOutline,
  TrophyOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const message = useMessage();

// ==================== Mock数据 ====================

/** 成员绩效数据 */
const performanceData = [
  {
    rank: 1,
    name: '超级用户',
    role: '项目经理',
    taskCompletion: 95,
    hourCompletion: 98,
    qualityScore: 96,
    totalScore: 96.2,
    grade: '优秀'
  },
  {
    rank: 2,
    name: '卜祥辉',
    role: '项目主管',
    taskCompletion: 92,
    hourCompletion: 94,
    qualityScore: 93,
    totalScore: 92.8,
    grade: '优秀'
  },
  {
    rank: 3,
    name: '吴佳怡',
    role: '高级开发工程师',
    taskCompletion: 90,
    hourCompletion: 91,
    qualityScore: 92,
    totalScore: 91.0,
    grade: '良好'
  },
  {
    rank: 4,
    name: '技术部负责人',
    role: '技术经理',
    taskCompletion: 88,
    hourCompletion: 89,
    qualityScore: 90,
    totalScore: 89.0,
    grade: '良好'
  },
  {
    rank: 5,
    name: '马三术',
    role: '高级开发工程师',
    taskCompletion: 86,
    hourCompletion: 85,
    qualityScore: 88,
    totalScore: 86.4,
    grade: '良好'
  },
  {
    rank: 6,
    name: '皮成刚',
    role: '前端开发',
    taskCompletion: 84,
    hourCompletion: 82,
    qualityScore: 86,
    totalScore: 84.0,
    grade: '合格'
  },
  {
    rank: 7,
    name: '赵天瑜',
    role: '测试工程师',
    taskCompletion: 82,
    hourCompletion: 80,
    qualityScore: 85,
    totalScore: 82.4,
    grade: '合格'
  },
  {
    rank: 8,
    name: '市场部负责人',
    role: 'UI设计师',
    taskCompletion: 78,
    hourCompletion: 76,
    qualityScore: 82,
    totalScore: 78.8,
    grade: '合格'
  },
  {
    rank: 9,
    name: '周强',
    role: '运维工程师',
    taskCompletion: 75,
    hourCompletion: 74,
    qualityScore: 78,
    totalScore: 75.6,
    grade: '合格'
  },
  {
    rank: 10,
    name: '李娜',
    role: '后端开发',
    taskCompletion: 72,
    hourCompletion: 70,
    qualityScore: 75,
    totalScore: 72.4,
    grade: '合格'
  },
  {
    rank: 11,
    name: '王磊',
    role: '测试工程师',
    taskCompletion: 68,
    hourCompletion: 65,
    qualityScore: 70,
    totalScore: 67.6,
    grade: '不合格'
  },
  {
    rank: 12,
    name: '张芳',
    role: '产品经理',
    taskCompletion: 80,
    hourCompletion: 78,
    qualityScore: 83,
    totalScore: 80.4,
    grade: '合格'
  }
];

/** 绩效分布数据 */
const performanceDistribution = [
  { name: '优秀', value: 2, color: '#52c41a' },
  { name: '良好', value: 3, color: '#1890ff' },
  { name: '合格', value: 6, color: '#8c8c8c' },
  { name: '不合格', value: 1, color: '#f5222d' }
];

/** 近6个月绩效趋势数据 */
const performanceTrendData = [
  { month: '3月', avgScore: 78.5, excellentRate: 12.5, passRate: 87.5 },
  { month: '4月', avgScore: 80.2, excellentRate: 16.7, passRate: 91.7 },
  { month: '5月', avgScore: 82.6, excellentRate: 18.2, passRate: 90.9 },
  { month: '6月', avgScore: 81.8, excellentRate: 16.7, passRate: 91.7 },
  { month: '7月', avgScore: 84.2, excellentRate: 20.0, passRate: 93.3 },
  { month: '8月', avgScore: 85.6, excellentRate: 25.0, passRate: 91.7 }
];

/** 奖惩记录数据 */
const rewardPunishData = [
  {
    id: 1,
    person: '超级用户',
    type: '奖励',
    reason: '项目里程碑提前完成',
    amount: 2000,
    date: '2024-08-15',
    operator: 'PMO'
  },
  {
    id: 2,
    person: '卜祥辉',
    type: '奖励',
    reason: '解决关键技术难题',
    amount: 1500,
    date: '2024-08-10',
    operator: 'PMO'
  },
  {
    id: 3,
    person: '吴佳怡',
    type: '奖励',
    reason: '月度优秀员工',
    amount: 1000,
    date: '2024-08-05',
    operator: '人事部'
  },
  {
    id: 4,
    person: '王磊',
    type: '惩罚',
    reason: '任务延期未及时汇报',
    amount: -500,
    date: '2024-07-28',
    operator: '项目部'
  },
  {
    id: 5,
    person: '马三术',
    type: '奖励',
    reason: '代码质量提升贡献',
    amount: 800,
    date: '2024-07-20',
    operator: '技术部'
  },
  { id: 6, person: '赵天瑜', type: '奖励', reason: '发现重大Bug', amount: 600, date: '2024-07-15', operator: '测试部' },
  {
    id: 7,
    person: '皮成刚',
    type: '惩罚',
    reason: '代码规范违反',
    amount: -200,
    date: '2024-07-10',
    operator: '技术部'
  },
  {
    id: 8,
    person: '周强',
    type: '奖励',
    reason: '系统稳定运行保障',
    amount: 500,
    date: '2024-07-05',
    operator: '运维部'
  }
];

/** 子Tab激活项 */
const activeSubTab = ref('assessment');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'assessment', label: '绩效考核' },
  { key: 'ranking', label: '绩效排名' },
  { key: 'reward', label: '奖惩记录' }
];

// ==================== 计算属性 ====================

/** 绩效等级类型映射 */
const gradeTypeMap: Record<string, 'success' | 'info' | 'default' | 'error'> = {
  优秀: 'success',
  良好: 'info',
  合格: 'default',
  不合格: 'error'
};

/** 统计卡片数据 */
const statCards = computed(() => {
  const totalCount = performanceData.length;
  const excellentCount = performanceData.filter(p => p.grade === '优秀').length;
  const goodCount = performanceData.filter(p => p.grade === '良好').length;
  const passCount = performanceData.filter(p => p.grade === '合格').length;
  const avgScore = (performanceData.reduce((sum, p) => sum + p.totalScore, 0) / totalCount).toFixed(1);
  const pendingCount = 3; // 待考核人数

  const excellentRate = ((excellentCount / totalCount) * 100).toFixed(1);
  const goodRate = ((goodCount / totalCount) * 100).toFixed(1);
  const passRate = (((excellentCount + goodCount + passCount) / totalCount) * 100).toFixed(1);

  return [
    {
      key: 'total',
      label: '考核人数',
      value: totalCount,
      unit: '人',
      color: '#1890ff',
      icon: RibbonOutline
    },
    {
      key: 'excellentRate',
      label: '优秀率',
      value: excellentRate,
      unit: '%',
      color: '#52c41a',
      icon: StarOutline
    },
    {
      key: 'goodRate',
      label: '良好率',
      value: goodRate,
      unit: '%',
      color: '#1890ff',
      icon: MedalOutline
    },
    {
      key: 'passRate',
      label: '达标率',
      value: passRate,
      unit: '%',
      color: '#13c2c2',
      icon: CheckmarkCircleOutline
    },
    {
      key: 'avgScore',
      label: '平均得分',
      value: avgScore,
      unit: '分',
      color: '#722ed1',
      icon: TrophyOutline
    },
    {
      key: 'pending',
      label: '待考核人数',
      value: pendingCount,
      unit: '人',
      color: '#faad14',
      icon: AlertCircleOutline
    }
  ];
});

// ==================== 绩效排行表格列定义 ====================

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
  { title: '角色', key: 'role', width: 130 },
  {
    title: '任务完成率',
    key: 'taskCompletion',
    width: 120,
    render: (row: any) => renderProgressBar(row.taskCompletion)
  },
  {
    title: '工时完成率',
    key: 'hourCompletion',
    width: 120,
    render: (row: any) => renderProgressBar(row.hourCompletion)
  },
  {
    title: '质量评分',
    key: 'qualityScore',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        'span',
        {
          style: {
            color: row.qualityScore >= 90 ? '#52c41a' : row.qualityScore >= 80 ? '#1890ff' : '#faad14',
            fontWeight: 600
          }
        },
        row.qualityScore
      )
  },
  {
    title: '综合得分',
    key: 'totalScore',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h(
        'span',
        {
          style: {
            color:
              row.totalScore >= 90
                ? '#52c41a'
                : row.totalScore >= 80
                  ? '#1890ff'
                  : row.totalScore >= 70
                    ? '#faad14'
                    : '#f5222d',
            fontWeight: 700,
            fontSize: '14px'
          }
        },
        row.totalScore.toFixed(1)
      )
  },
  {
    title: '等级',
    key: 'grade',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        {
          type: gradeTypeMap[row.grade] || 'default',
          size: 'small',
          round: true
        },
        { default: () => row.grade }
      )
  }
];

/** 渲染进度条 */
function renderProgressBar(value: number) {
  return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
    h(
      'div',
      {
        style: {
          flex: 1,
          height: '6px',
          background: '#f0f0f0',
          borderRadius: '3px',
          overflow: 'hidden',
          minWidth: '50px'
        }
      },
      [
        h('div', {
          style: {
            width: `${value}%`,
            height: '100%',
            background: value >= 90 ? '#52c41a' : value >= 80 ? '#1890ff' : value >= 70 ? '#faad14' : '#f5222d',
            borderRadius: '3px'
          }
        })
      ]
    ),
    h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 36px; text-align: right;' }, `${value}%`)
  ]);
}

// ==================== 图表计算 - 绩效分布饼图 ====================

const performancePieChart = computed(() => {
  const total = performanceDistribution.reduce((sum, item) => sum + item.value, 0);
  const size = 180;
  const radius = size / 2 - 10;
  const cx = size / 2;
  const cy = size / 2;

  let startAngle = -Math.PI / 2;

  const slices = performanceDistribution.map(item => {
    const percentage = item.value / total;
    const endAngle = startAngle + percentage * Math.PI * 2;

    const x1 = cx + radius * Math.cos(startAngle);
    const y1 = cy + radius * Math.sin(startAngle);
    const x2 = cx + radius * Math.cos(endAngle);
    const y2 = cy + radius * Math.sin(endAngle);

    const largeArc = percentage > 0.5 ? 1 : 0;

    const pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;

    startAngle = endAngle;

    return {
      ...item,
      percentage: (percentage * 100).toFixed(1),
      pathD
    };
  });

  return {
    size,
    radius,
    cx,
    cy,
    total,
    slices
  };
});

// ==================== 图表计算 - 绩效趋势折线图 ====================

const performanceTrendChart = computed(() => {
  const width = 560;
  const height = 240;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = 100;
  const yMax = 100;

  const points = performanceTrendData.map((d, i) => {
    const x = padding.left + (i / (performanceTrendData.length - 1)) * chartWidth;
    return {
      month: d.month,
      x,
      avgScore: {
        y: padding.top + chartHeight - (d.avgScore / yMax) * chartHeight,
        value: d.avgScore
      },
      excellentRate: {
        y: padding.top + chartHeight - (d.excellentRate / yMax) * chartHeight,
        value: d.excellentRate
      },
      passRate: {
        y: padding.top + chartHeight - (d.passRate / yMax) * chartHeight,
        value: d.passRate
      }
    };
  });

  const avgScorePathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.avgScore.y}`).join(' ');
  const excellentRatePathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.excellentRate.y}`).join(' ');
  const passRatePathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.passRate.y}`).join(' ');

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
    avgScorePathD,
    excellentRatePathD,
    passRatePathD,
    yTicks,
    yMax
  };
});

// ==================== 子Tab表格列定义 ====================

/** 绩效考核列（同排名列，增加操作列） */
const assessmentColumns = [
  ...rankingColumns,
  {
    title: '操作',
    key: 'actions',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NButton,
        {
          size: 'tiny',
          type: 'primary',
          quaternary: true,
          onClick: () => handleViewDetail(row)
        },
        { default: () => '查看详情' }
      )
  }
];

/** 奖惩记录列 */
const rewardPunishColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '人员',
    key: 'person',
    width: 100,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(
          'div',
          {
            style: {
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              background: '#1890ff',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontWeight: 500
            }
          },
          row.person.charAt(0)
        ),
        h('span', { style: 'font-size: 13px; color: #374151;' }, row.person)
      ])
  },
  {
    title: '类型',
    key: 'type',
    width: 80,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        {
          type: row.type === '奖励' ? 'success' : 'error',
          size: 'small'
        },
        {
          default: () =>
            h('span', { style: 'display: flex; align-items: center; gap: 4px;' }, [
              h(NIcon, { size: 12, component: row.type === '奖励' ? GiftOutline : CloseCircleOutline }),
              row.type
            ])
        }
      )
  },
  { title: '原因', key: 'reason', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '金额',
    key: 'amount',
    width: 110,
    align: 'right' as const,
    render: (row: any) =>
      h(
        'span',
        {
          style: {
            color: row.amount > 0 ? '#52c41a' : '#f5222d',
            fontWeight: 600
          }
        },
        row.amount > 0
          ? `+¥${row.amount.toLocaleString(getLocale())}`
          : `-¥${Math.abs(row.amount).toLocaleString(getLocale())}`
      )
  },
  { title: '日期', key: 'date', width: 110 },
  { title: '操作人', key: 'operator', width: 100 }
];

// ==================== 方法 ====================

function handleRefresh() {
  message.info('刷新成功');
}

function handleExport() {
  message.info('正在导出绩效数据...');
}

function handleViewDetail(row: any) {
  message.info(`查看 ${row.name} 的绩效详情`);
}
</script>

<template>
  <div class="performance-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="RibbonOutline" size="20" style="color: #1890ff" aria-hidden="true" />
        <span>项目绩效管理</span>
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

    <!-- 成员绩效排行 -->
    <NCard class="ranking-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="TrophyOutline" size="16" style="color: #faad14" aria-hidden="true" />
            <span class="card-title">成员绩效排行</span>
          </div>
          <NTag type="info" size="small">共 {{ performanceData.length }} 人</NTag>
        </div>
      </template>
      <NDataTable
        :columns="rankingColumns"
        :data="performanceData"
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
                <NIcon :component="PieChartOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">绩效分布</span>
              </div>
            </div>
          </template>
          <div class="pie-chart-container">
            <div class="pie-chart">
              <svg
                :width="performancePieChart.size"
                :height="performancePieChart.size"
                :viewBox="`0 0 ${performancePieChart.size} ${performancePieChart.size}`"
              >
                <path
                  v-for="slice in performancePieChart.slices"
                  :key="slice.name"
                  :d="slice.pathD"
                  :fill="slice.color"
                  stroke="#fff"
                  stroke-width="2"
                >
                  <title>{{ slice.name }}: {{ slice.value }}人 ({{ slice.percentage }}%)</title>
                </path>
              </svg>
            </div>
            <div class="pie-legend">
              <div v-for="item in performanceDistribution" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}人</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="TrendingUpOutline" size="16" style="color: #52c41a" aria-hidden="true" />
                <span class="card-title">绩效趋势</span>
              </div>
              <div class="line-legend">
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #1890ff"></span>
                  平均分
                </span>
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #52c41a"></span>
                  优秀率
                </span>
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #13c2c2"></span>
                  达标率
                </span>
              </div>
            </div>
          </template>
          <div class="line-chart-container">
            <svg
              :width="performanceTrendChart.width"
              :height="performanceTrendChart.height"
              :viewBox="`0 0 ${performanceTrendChart.width} ${performanceTrendChart.height}`"
            >
              <!-- 网格线 -->
              <g class="grid-lines">
                <line
                  v-for="tick in performanceTrendChart.yTicks"
                  :key="tick.y"
                  :x1="performanceTrendChart.padding.left"
                  :y1="tick.y"
                  :x2="performanceTrendChart.width - performanceTrendChart.padding.right"
                  :y2="tick.y"
                  stroke="#f0f0f0"
                  stroke-width="1"
                />
              </g>
              <!-- Y轴刻度 -->
              <g class="y-ticks">
                <text
                  v-for="tick in performanceTrendChart.yTicks"
                  :key="'y-' + tick.y"
                  :x="performanceTrendChart.padding.left - 8"
                  :y="tick.y + 4"
                  text-anchor="end"
                  class="tick-label"
                >
                  {{ tick.value }}
                </text>
              </g>
              <!-- X轴刻度 -->
              <g class="x-ticks">
                <text
                  v-for="point in performanceTrendChart.points"
                  :key="'x-' + point.month"
                  :x="point.x"
                  :y="performanceTrendChart.height - performanceTrendChart.padding.bottom + 16"
                  text-anchor="middle"
                  class="tick-label"
                >
                  {{ point.month }}
                </text>
              </g>
              <!-- 达标率折线 -->
              <path
                :d="performanceTrendChart.passRatePathD"
                fill="none"
                stroke="#13c2c2"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-dasharray="4,2"
              />
              <!-- 优秀率折线 -->
              <path
                :d="performanceTrendChart.excellentRatePathD"
                fill="none"
                stroke="#52c41a"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 平均分折线 -->
              <path
                :d="performanceTrendChart.avgScorePathD"
                fill="none"
                stroke="#1890ff"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 数据点 - 平均分 -->
              <circle
                v-for="(point, idx) in performanceTrendChart.points"
                :key="'avg-' + idx"
                :cx="point.x"
                :cy="point.avgScore.y"
                r="3.5"
                fill="#fff"
                stroke="#1890ff"
                stroke-width="2"
              >
                <title>平均分: {{ point.avgScore.value }}</title>
              </circle>
              <!-- 数据点 - 优秀率 -->
              <circle
                v-for="(point, idx) in performanceTrendChart.points"
                :key="'exc-' + idx"
                :cx="point.x"
                :cy="point.excellentRate.y"
                r="3"
                fill="#fff"
                stroke="#52c41a"
                stroke-width="2"
              >
                <title>优秀率: {{ point.excellentRate.value }}%</title>
              </circle>
              <!-- 数据点 - 达标率 -->
              <circle
                v-for="(point, idx) in performanceTrendChart.points"
                :key="'pass-' + idx"
                :cx="point.x"
                :cy="point.passRate.y"
                r="3"
                fill="#fff"
                stroke="#13c2c2"
                stroke-width="2"
              >
                <title>达标率: {{ point.passRate.value }}%</title>
              </circle>
            </svg>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane name="assessment" tab="绩效考核">
          <div class="sub-tab-content">
            <NDataTable
              :columns="assessmentColumns"
              :data="performanceData"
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
        <NTabPane name="ranking" tab="绩效排名">
          <div class="sub-tab-content">
            <NDataTable
              :columns="rankingColumns"
              :data="performanceData"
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
        <NTabPane name="reward" tab="奖惩记录">
          <div class="sub-tab-content">
            <NDataTable
              :columns="rewardPunishColumns"
              :data="rewardPunishData"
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
.performance-tab {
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

/* 饼图 */
.pie-chart-container {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
}

.pie-chart {
  flex-shrink: 0;
}

.pie-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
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

<script setup lang="ts">
/**
 * 工时管理标签页
 * 功能：项目工时管理页面，包含工时统计排行榜、工时占比分析、工时日报/周报
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NIcon, NSpace, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import {
  CalendarOutline,
  CashOutline,
  DownloadOutline,
  EyeOutline,
  PersonOutline,
  PieChartOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline,
  TrophyOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { workhourList, workhourPieData, workhourStats } from '../mock';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('daily');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'daily', label: '项目日报' },
  { key: 'weekly', label: '项目周报' }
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

/** 工时汇总统计 */
const workhourSummary = computed(() => {
  const totalNormal = workhourStats.reduce((sum, item) => sum + item.normal, 0);
  const totalOvertime = workhourStats.reduce((sum, item) => sum + item.overtime, 0);
  const totalCost = workhourStats.reduce((sum, item) => sum + item.cost, 0);
  const totalHours = totalNormal + totalOvertime;
  return [
    {
      key: 'totalHours',
      label: '总工时',
      value: totalHours,
      unit: '小时',
      color: '#1890ff',
      icon: TimeOutline
    },
    {
      key: 'normalHours',
      label: '正常工时',
      value: totalNormal,
      unit: '小时',
      color: '#52c41a',
      icon: CalendarOutline
    },
    {
      key: 'overtimeHours',
      label: '加班工时',
      value: totalOvertime,
      unit: '小时',
      color: '#faad14',
      icon: TrendingUpOutline
    },
    {
      key: 'totalCost',
      label: '工时成本',
      value: formatAmount(totalCost),
      unit: '元',
      color: '#722ed1',
      icon: CashOutline
    }
  ];
});

/** 工时排行榜列定义 */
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
    title: '人员',
    key: 'person',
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
          row.person.charAt(0)
        ),
        h('span', { style: 'font-size: 13px; color: #374151;' }, row.person)
      ])
  },
  {
    title: '正常工时',
    key: 'normal',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a; font-weight: 500;' }, `${row.normal}h`)
  },
  {
    title: '加班工时',
    key: 'overtime',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14; font-weight: 500;' }, `${row.overtime}h`)
  },
  {
    title: '工时成本',
    key: 'cost',
    width: 120,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'color: #722ed1; font-weight: 500;' }, `¥${row.cost.toLocaleString(getLocale())}`)
  }
];

/**
 * 计算环形饼图的路径数据
 */
function computeDonutChart(data: Array<{ name: string; value: number; color: string }>, radius = 50, innerRadius = 30) {
  let currentAngle = -90;
  const cx = 80;
  const cy = 80;
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return data.map(item => {
    const angle = (item.value / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    // 外弧
    const x1 = cx + radius * Math.cos(startRad);
    const y1 = cy + radius * Math.sin(startRad);
    const x2 = cx + radius * Math.cos(endRad);
    const y2 = cy + radius * Math.sin(endRad);

    // 内弧
    const x3 = cx + innerRadius * Math.cos(endRad);
    const y3 = cy + innerRadius * Math.sin(endRad);
    const x4 = cx + innerRadius * Math.cos(startRad);
    const y4 = cy + innerRadius * Math.sin(startRad);

    const largeArc = angle > 180 ? 1 : 0;

    const d = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4} Z`;

    return {
      ...item,
      d
    };
  });
}

/** 角色工时饼图数据 */
const rolePieChartData = computed(() => computeDonutChart(workhourPieData));

/** 级别工时饼图数据（模拟数据） */
const levelPieData = [
  { name: '高级', value: 35.2, color: '#1890ff' },
  { name: '中级', value: 42.8, color: '#52c41a' },
  { name: '初级', value: 22.0, color: '#faad14' }
];

const levelPieChartData = computed(() => computeDonutChart(levelPieData));

/** 工时日报表格列定义 */
const dailyColumns = [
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
          size: 'tiny',
          quaternary: true,
          type: 'primary',
          onClick: () => handleViewDetail(row)
        },
        {
          icon: () => h(NIcon, { size: 14 }, { default: () => h(EyeOutline) }),
          default: () => '查看'
        }
      )
  },
  {
    title: '日期',
    key: 'date',
    width: 120
  },
  {
    title: '填报人',
    key: 'reporter',
    width: 100
  },
  {
    title: '一级节点',
    key: 'level1',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '二级节点',
    key: 'level2',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '三级节点',
    key: 'level3',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '节点名称',
    key: 'level4',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '工作内容',
    key: 'content',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '工时',
    key: 'workHour',
    width: 80,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a; font-weight: 500;' }, `${row.workHour.toFixed(2)}h`)
  },
  {
    title: '加班工时',
    key: 'overtime',
    width: 90,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14; font-weight: 500;' }, `${row.overtime.toFixed(2)}h`)
  },
  {
    title: '合计工时',
    key: 'total',
    width: 90,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #1890ff; font-weight: 600;' }, `${row.total.toFixed(2)}h`)
  }
];

/** 工时日报合计行 */
const dailySummary = computed(() => {
  const totalWorkHour = workhourList.reduce((sum, item) => sum + item.workHour, 0);
  const totalOvertime = workhourList.reduce((sum, item) => sum + item.overtime, 0);
  const total = totalWorkHour + totalOvertime;
  return {
    date: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 8,
      rowSpan: 1
    },
    reporter: { value: '' },
    level1: { value: '' },
    level2: { value: '' },
    level3: { value: '' },
    level4: { value: '' },
    content: { value: '' },
    workHour: {
      value: h('span', { style: 'font-weight: 600; color: #52c41a;' }, `${totalWorkHour.toFixed(2)}h`)
    },
    overtime: {
      value: h('span', { style: 'font-weight: 600; color: #faad14;' }, `${totalOvertime.toFixed(2)}h`)
    },
    total: {
      value: h('span', { style: 'font-weight: 600; color: #1890ff;' }, `${total.toFixed(2)}h`)
    }
  };
});

/** 周报模拟数据 */
const weeklyReportData = [
  {
    id: 1,
    week: '第24周 (06.10-06.16)',
    reporter: 'PMO',
    totalHours: 40,
    normal: 36,
    overtime: 4,
    cost: 4000,
    status: '已提交'
  },
  {
    id: 2,
    week: '第25周 (06.17-06.23)',
    reporter: '超级用户',
    totalHours: 48,
    normal: 40,
    overtime: 8,
    cost: 5200,
    status: '已提交'
  },
  {
    id: 3,
    week: '第26周 (06.24-06.30)',
    reporter: '赵强',
    totalHours: 42,
    normal: 38,
    overtime: 4,
    cost: 4400,
    status: '已提交'
  },
  {
    id: 4,
    week: '第27周 (07.01-07.07)',
    reporter: '周强',
    totalHours: 36,
    normal: 32,
    overtime: 4,
    cost: 3800,
    status: '待提交'
  }
];

/** 工时周报列定义 */
const weeklyColumns = [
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
          size: 'tiny',
          quaternary: true,
          type: 'primary',
          onClick: () => handleViewWeekly(row)
        },
        {
          icon: () => h(NIcon, { size: 14 }, { default: () => h(EyeOutline) }),
          default: () => '查看'
        }
      )
  },
  {
    title: '周次',
    key: 'week',
    width: 180
  },
  {
    title: '填报人',
    key: 'reporter',
    width: 100
  },
  {
    title: '正常工时',
    key: 'normal',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a; font-weight: 500;' }, `${row.normal}h`)
  },
  {
    title: '加班工时',
    key: 'overtime',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #faad14; font-weight: 500;' }, `${row.overtime}h`)
  },
  {
    title: '合计工时',
    key: 'totalHours',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #1890ff; font-weight: 600;' }, `${row.totalHours}h`)
  },
  {
    title: '工时成本',
    key: 'cost',
    width: 120,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'color: #722ed1; font-weight: 500;' }, `¥${row.cost.toLocaleString(getLocale())}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h(NTag, { type: row.status === '已提交' ? 'success' : 'warning', size: 'small' }, { default: () => row.status })
  }
];

/** 查看日报详情 */
function handleViewDetail(row: any) {
  message.info(`查看工时详情：${row.date} - ${row.reporter}`);
}

/** 查看周报详情 */
function handleViewWeekly(row: any) {
  message.info(`查看周报详情：${row.week}`);
}

/** 导出工时数据 */
function handleExport() {
  message.info('正在导出工时数据...');
}

/** 刷新数据 */
function handleRefresh() {
  message.info('刷新成功');
}
</script>

<template>
  <div class="workhour-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="TimeOutline" size="20" style="color: #1890ff" aria-hidden="true" />
        <span>项目工时管理</span>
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

    <!-- 工时统计卡片 -->
    <div class="stat-cards">
      <div v-for="card in workhourSummary" :key="card.key" class="stat-card">
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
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

    <!-- 工时排行榜 -->
    <NCard class="ranking-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="TrophyOutline" size="16" style="color: #faad14" aria-hidden="true" />
            <span class="card-title">工时排行榜</span>
          </div>
          <NTag type="info" size="small">共 {{ workhourStats.length }} 人</NTag>
        </div>
      </template>
      <NDataTable
        :columns="rankingColumns"
        :data="workhourStats"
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
                <span class="card-title">项目人工工时占比分析</span>
              </div>
            </div>
          </template>
          <div class="donut-chart-wrapper">
            <div class="donut-chart">
              <svg viewBox="0 0 160 160" width="160" height="160">
                <path
                  v-for="(item, index) in rolePieChartData"
                  :key="index"
                  :d="item.d"
                  :fill="item.color"
                  stroke="#fff"
                  stroke-width="2"
                />
              </svg>
              <div class="donut-center">
                <div class="donut-center-label">总工时</div>
                <div class="donut-center-value">{{ workhourSummary[0].value }}h</div>
              </div>
            </div>
            <div class="chart-legend">
              <div v-for="item in workhourPieData" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}%</span>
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
                <NIcon :component="PersonOutline" size="16" style="color: #52c41a" aria-hidden="true" />
                <span class="card-title">项目各级别工时占比分析</span>
              </div>
            </div>
          </template>
          <div class="donut-chart-wrapper">
            <div class="donut-chart">
              <svg viewBox="0 0 160 160" width="160" height="160">
                <path
                  v-for="(item, index) in levelPieChartData"
                  :key="index"
                  :d="item.d"
                  :fill="item.color"
                  stroke="#fff"
                  stroke-width="2"
                />
              </svg>
              <div class="donut-center">
                <div class="donut-center-label">总工时</div>
                <div class="donut-center-value">{{ workhourSummary[0].value }}h</div>
              </div>
            </div>
            <div class="chart-legend">
              <div v-for="item in levelPieData" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}%</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane name="daily" tab="项目日报">
          <div class="sub-tab-content">
            <NDataTable
              :columns="dailyColumns"
              :data="workhourList"
              :bordered="false"
              :single-line="false"
              size="small"
              :pagination="{
                pageSize: 10,
                showSizePicker: true,
                pageSizes: [10, 20, 50]
              }"
              :summary="() => dailySummary"
            />
          </div>
        </NTabPane>
        <NTabPane name="weekly" tab="项目周报">
          <div class="sub-tab-content">
            <NDataTable
              :columns="weeklyColumns"
              :data="weeklyReportData"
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
.workhour-tab {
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
  color: var(--text-2);
  margin-bottom: 6px;
}

.stat-card-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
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

/* 环形饼图 */
.donut-chart-wrapper {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 12px 0;
}

.donut-chart {
  position: relative;
  width: 160px;
  height: 160px;
  flex-shrink: 0;
}

.donut-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.donut-center-label {
  font-size: 11px;
  color: var(--text-3);
  margin-bottom: 2px;
}

.donut-center-value {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.chart-legend {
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
  color: var(--text-1);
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

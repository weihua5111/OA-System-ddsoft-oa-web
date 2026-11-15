<script setup lang="ts">
/**
 * 售后管理标签页
 * 功能：项目售后管理页面，包含售后统计、饼图分析、工单列表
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
  BuildOutline,
  CheckmarkCircleOutline,
  ConstructOutline,
  DownloadOutline,
  EyeOutline,
  PersonOutline,
  PieChartOutline,
  RefreshOutline,
  SparklesOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { aftersaleList, aftersalePieData, aftersaleStats } from '../mock';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('aftersale');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'aftersale', label: '售后工单' },
  { key: 'debug', label: '调试工单' }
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

    const x1 = cx + radius * Math.cos(startRad);
    const y1 = cy + radius * Math.sin(startRad);
    const x2 = cx + radius * Math.cos(endRad);
    const y2 = cy + radius * Math.sin(endRad);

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

/** 产品工时统计数据 */
const productStatsData = [
  { id: 1, productName: 'MES系统软件', workOrders: 32, workHours: 1280, laborCost: 38400 },
  { id: 2, productName: 'PLC控制系统', workOrders: 28, workHours: 960, laborCost: 28800 },
  { id: 3, productName: 'SCADA系统', workOrders: 18, workHours: 720, laborCost: 21600 },
  { id: 4, productName: '数据采集终端', workOrders: 16, workHours: 640, laborCost: 19200 }
];

/** 产品统计表格列定义 */
const productStatsColumns = [
  {
    title: '序号',
    key: 'index',
    width: 50,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '产品名称',
    key: 'productName',
    width: 110,
    ellipsis: { tooltip: true }
  },
  {
    title: '工单',
    key: 'workOrders',
    width: 60,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #1890ff; font-weight: 500;' }, row.workOrders)
  },
  {
    title: '工时',
    key: 'workHours',
    width: 70,
    align: 'right' as const,
    render: (row: any) => `${row.workHours}h`
  },
  {
    title: '工时成本',
    key: 'laborCost',
    width: 90,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'color: #722ed1; font-weight: 500;' }, `¥${row.laborCost.toLocaleString(getLocale())}`)
  }
];

/** 处理人工时统计数据 */
const handlerStatsData = [
  { id: 1, handler: '张总', workHours: 1280, laborCost: 38400 },
  { id: 2, handler: '李工', workHours: 960, laborCost: 28800 },
  { id: 3, handler: '王工', workHours: 720, laborCost: 21600 },
  { id: 4, handler: '赵工', workHours: 640, laborCost: 19200 },
  { id: 5, handler: '刘工', workHours: 600, laborCost: 18000 }
];

/** 处理人统计表格列定义 */
const handlerStatsColumns = [
  {
    title: '序号',
    key: 'index',
    width: 50,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '处理人',
    key: 'handler',
    width: 80,
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 6px;' }, [
        h(
          'div',
          {
            style: {
              width: '22px',
              height: '22px',
              borderRadius: '50%',
              background: '#1890ff',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontWeight: 500,
              flexShrink: 0
            }
          },
          row.handler.charAt(0)
        ),
        h('span', { style: 'font-size: 12px; color: #374151;' }, row.handler)
      ])
  },
  {
    title: '工时',
    key: 'workHours',
    width: 65,
    align: 'right' as const,
    render: (row: any) => `${row.workHours}h`
  },
  {
    title: '工时成本',
    key: 'laborCost',
    width: 85,
    align: 'right' as const,
    render: (row: any) =>
      h('span', { style: 'color: #722ed1; font-weight: 500;' }, `¥${row.laborCost.toLocaleString(getLocale())}`)
  }
];

/** 售后大类别占比饼图数据 */
const categoryPieChartData = computed(() => computeDonutChart(aftersalePieData));

/** 处理人工时占比饼图数据 */
const handlerPieData = computed(() => {
  const total = handlerStatsData.reduce((sum, item) => sum + item.workHours, 0);
  const colors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96'];
  return handlerStatsData.map((item, index) => ({
    name: item.handler,
    value: Number.parseFloat(((item.workHours / total) * 100).toFixed(1)),
    color: colors[index % colors.length]
  }));
});

const handlerPieChartData = computed(() => computeDonutChart(handlerPieData.value));

/** 紧急程度标签类型 */
const priorityTagType: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  紧急: 'error',
  高: 'warning',
  普通: 'info',
  低: 'default'
};

/** 状态标签类型 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  处理完成: 'success',
  处理中: 'info',
  待处理: 'warning',
  已关闭: 'default',
  已取消: 'error'
};

/** 售后工单列表列定义 */
const aftersaleColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '工单编号',
    key: 'orderNo',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: any) => h('span', { style: 'color: #1890ff; cursor: pointer;' }, row.orderNo)
  },
  {
    title: '流程步骤',
    key: 'type',
    width: 100,
    render: (row: any) => h(NTag, { size: 'small', type: 'info' }, { default: () => row.type })
  },
  {
    title: '故障主题',
    key: 'level',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '日期',
    key: 'date',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '报修人',
    key: 'reporter',
    width: 90
  },
  {
    title: '处理人',
    key: 'handler',
    width: 80
  },
  {
    title: '分类',
    key: 'category',
    width: 90,
    render: (row: any) => h(NTag, { size: 'small', type: 'default' }, { default: () => row.category })
  },
  {
    title: '紧急程度',
    key: 'priority',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { size: 'small', type: priorityTagType[row.priority] || 'default', round: true },
        { default: () => row.priority }
      )
  },
  {
    title: '处理进度',
    key: 'progress',
    width: 120,
    render: (row: any) => {
      const progress = row.status === '处理完成' ? 100 : row.status === '处理中' ? 60 : 0;
      return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: progress,
          color: '#1890ff',
          railColor: '#f0f0f0',
          height: 4,
          showIndicator: false,
          style: 'width: 60px;'
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280;' }, `${progress}%`)
      ]);
    }
  },
  {
    title: '处理结果',
    key: 'status',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h(NTag, { size: 'small', type: statusTagType[row.status] || 'default' }, { default: () => row.status })
  },
  {
    title: '工时',
    key: 'workHour',
    width: 80,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #1890ff; font-weight: 500;' }, `${row.workHour.toFixed(2)}h`)
  }
];

/** 售后工单合计行 */
const aftersaleSummary = computed(() => {
  const totalWorkHour = aftersaleList.reduce((sum, item) => sum + item.workHour, 0);
  return {
    index: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 11,
      rowSpan: 1
    },
    orderNo: { value: '' },
    type: { value: '' },
    level: { value: '' },
    date: { value: '' },
    reporter: { value: '' },
    handler: { value: '' },
    category: { value: '' },
    priority: { value: '' },
    progress: { value: '' },
    status: { value: '' },
    workHour: {
      value: h('span', { style: 'font-weight: 600; color: #1890ff;' }, `${totalWorkHour.toFixed(2)}h`)
    }
  };
});

/** 调试工单模拟数据 */
const debugWorkOrderList = [
  {
    id: 1,
    orderNo: '调试工单-20240927-0012',
    type: '现场调试',
    level: 'PLC程序调试',
    date: '2024/9/27 09:00:00',
    reporter: '系统管理员',
    handler: '李工',
    category: '设备调试',
    priority: '高',
    status: '处理中',
    workHour: 16.0
  },
  {
    id: 2,
    orderNo: '调试工单-20240927-0013',
    type: '远程调试',
    level: 'SCADA画面调整',
    date: '2024/9/28 10:30:00',
    reporter: '超级用户',
    handler: '王工',
    category: '系统调试',
    priority: '普通',
    status: '处理完成',
    workHour: 8.0
  },
  {
    id: 3,
    orderNo: '调试工单-20240928-0014',
    type: '现场调试',
    level: '数据采集调试',
    date: '2024/9/28 14:00:00',
    reporter: 'PMO',
    handler: '赵工',
    category: '设备调试',
    priority: '紧急',
    status: '待处理',
    workHour: 0.0
  }
];

/** 调试工单合计行 */
const debugSummary = computed(() => {
  const totalWorkHour = debugWorkOrderList.reduce((sum, item) => sum + item.workHour, 0);
  return {
    index: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 11,
      rowSpan: 1
    },
    orderNo: { value: '' },
    type: { value: '' },
    level: { value: '' },
    date: { value: '' },
    reporter: { value: '' },
    handler: { value: '' },
    category: { value: '' },
    priority: { value: '' },
    progress: { value: '' },
    status: { value: '' },
    workHour: {
      value: h('span', { style: 'font-weight: 600; color: #1890ff;' }, `${totalWorkHour.toFixed(2)}h`)
    }
  };
});

/** 查看工单详情 */
function handleViewOrder(row: any) {
  message.info(`查看工单：${row.orderNo}`);
}

/** 导出数据 */
function handleExport() {
  message.info('正在导出售后数据...');
}

/** 刷新数据 */
function handleRefresh() {
  message.info('刷新成功');
}

/** AI智能工单 */
function handleAIWorkOrder() {
  message.info('AI智能工单功能启动中...');
}
</script>

<template>
  <div class="aftersale-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="ConstructOutline" size="20" style="color: #1890ff" aria-hidden="true" />
        <span>项目售后管理</span>
        <NTag type="info" size="small" class="ai-tag" @click="handleAIWorkOrder">
          <template #icon>
            <NIcon :component="SparklesOutline" aria-hidden="true" />
          </template>
          AI智能工单
        </NTag>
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

    <!-- 售后统计区 -->
    <NGrid :cols="3" :x-gap="12" class="stats-section">
      <!-- 左侧：产品工时统计表格 -->
      <NGi>
        <NCard class="stats-card" content-style="padding: 0;">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="BuildOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">产品售后统计</span>
              </div>
              <NTag type="info" size="small">共 {{ productStatsData.length }} 项</NTag>
            </div>
          </template>
          <NDataTable
            :columns="productStatsColumns"
            :data="productStatsData"
            :bordered="false"
            :single-line="false"
            size="small"
            :pagination="false"
          />
        </NCard>
      </NGi>

      <!-- 中间：售后大类别占比饼图 -->
      <NGi>
        <NCard class="stats-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="PieChartOutline" size="16" style="color: #52c41a" aria-hidden="true" />
                <span class="card-title">售后大类别占比分析</span>
              </div>
            </div>
          </template>
          <div class="donut-chart-wrapper">
            <div class="donut-chart">
              <svg viewBox="0 0 160 160" width="140" height="140">
                <path
                  v-for="(item, index) in categoryPieChartData"
                  :key="index"
                  :d="item.d"
                  :fill="item.color"
                  stroke="#fff"
                  stroke-width="2"
                />
              </svg>
              <div class="donut-center">
                <div class="donut-center-label">总工单</div>
                <div class="donut-center-value">{{ aftersaleStats.totalWorkOrders }}</div>
              </div>
            </div>
            <div class="chart-legend">
              <div v-for="item in aftersalePieData" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}%</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧：处理人工时统计 + 饼图 -->
      <NGi>
        <NCard class="stats-card" content-style="padding: 0;">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="PersonOutline" size="16" style="color: #722ed1" aria-hidden="true" />
                <span class="card-title">处理人工时统计</span>
              </div>
            </div>
          </template>
          <div class="handler-stats-wrapper">
            <div class="handler-chart">
              <svg viewBox="0 0 160 160" width="100" height="100">
                <path
                  v-for="(item, index) in handlerPieChartData"
                  :key="index"
                  :d="item.d"
                  :fill="item.color"
                  stroke="#fff"
                  stroke-width="2"
                />
              </svg>
              <div class="handler-chart-center">
                <div class="handler-chart-value">{{ aftersaleStats.totalWorkHours }}h</div>
              </div>
            </div>
            <div class="handler-table-wrap">
              <NDataTable
                :columns="handlerStatsColumns"
                :data="handlerStatsData"
                :bordered="false"
                :single-line="false"
                size="small"
                :pagination="false"
              />
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane name="aftersale" tab="售后工单">
          <div class="sub-tab-content">
            <NDataTable
              :columns="aftersaleColumns"
              :data="aftersaleList"
              :bordered="false"
              :single-line="false"
              size="small"
              :pagination="{
                pageSize: 10,
                showSizePicker: true,
                pageSizes: [10, 20, 50]
              }"
              :summary="() => aftersaleSummary"
            />
          </div>
        </NTabPane>
        <NTabPane name="debug" tab="调试工单">
          <div class="sub-tab-content">
            <NDataTable
              :columns="aftersaleColumns"
              :data="debugWorkOrderList"
              :bordered="false"
              :single-line="false"
              size="small"
              :pagination="{
                pageSize: 10,
                showSizePicker: true,
                pageSizes: [10, 20, 50]
              }"
              :summary="() => debugSummary"
            />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.aftersale-tab {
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

.ai-tag {
  cursor: pointer;
  margin-left: 4px;
  background: linear-gradient(135deg, #e6f4ff, #f0f5ff);
  border: none;
}

/* 统计区 */
.stats-section {
  margin-top: 0;
}

.stats-card {
  border-radius: 8px;
  height: 100%;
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

/* 环形饼图 */
.donut-chart-wrapper {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 0;
}

.donut-chart {
  position: relative;
  width: 140px;
  height: 140px;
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
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.chart-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.legend-dot {
  width: 8px;
  height: 8px;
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

/* 处理人统计 */
.handler-stats-wrapper {
  display: flex;
  gap: 12px;
  padding: 8px 0;
}

.handler-chart {
  position: relative;
  width: 100px;
  height: 100px;
  flex-shrink: 0;
}

.handler-chart-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.handler-chart-value {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.handler-table-wrap {
  flex: 1;
  min-width: 0;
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

/* 响应式 */
@media (max-width: 1400px) {
  .stats-section {
    --n-cols: 1;
  }

  :deep(.n-grid) {
    grid-template-columns: 1fr !important;
  }
}

@media (max-width: 1200px) {
  .stats-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
}
</style>

<script setup lang="ts">
/**
 * 商机/销售管理标签页
 * 功能：销售商机管理页面
 */
import { h, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NProgress,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, EyeOutline, FilterOutline, SearchOutline } from '@vicons/ionicons5';
import * as echarts from 'echarts';

// Mock数据
import { salesFollowList, salesFunnelData } from '../mock';

const message = useMessage();

/** 当前激活的子标签页 */
const activeSubTab = ref('follow');

/** 子标签页配置 */
const subTabs = [
  { key: 'follow', label: '项目跟进' },
  { key: 'demand', label: '客户需求' },
  { key: 'solution', label: '解决方案' },
  { key: 'inquiry', label: '询价记录' },
  { key: 'totalQuote', label: '项目总报价' },
  { key: 'itemQuote', label: '单项报价' },
  { key: 'competitor', label: '竞争对手' }
];

/** 搜索关键词 */
const searchKeyword = ref('');

/** 销售漏斗图实例 */
let funnelChart: echarts.ECharts | null = null;
/** 销售趋势图实例 */
let trendChart: echarts.ECharts | null = null;

/** 销售漏斗图容器ref */
const funnelChartRef = ref<HTMLElement>();
/** 销售趋势图容器ref */
const trendChartRef = ref<HTMLElement>();

/**
 * 扩展跟进记录数据（补充表格所需字段）
 */
const followList = ref([
  {
    id: 1,
    index: 1,
    topic: '需求沟通会议',
    date: '2024-10-09',
    type: '需求沟通',
    executor: '赵天瑜',
    stage: '跟进中',
    status: '进行中',
    progress: 60,
    nextAction: '2024-06-28'
  },
  {
    id: 2,
    index: 2,
    topic: '详细需求调研',
    date: '2024-06-10',
    type: '上门拜访',
    executor: '超级用户',
    stage: '需求确认',
    status: '进行中',
    progress: 60,
    nextAction: '2024-06-29'
  },
  {
    id: 3,
    index: 3,
    topic: '沟通返修事宜',
    date: '2024-06-20',
    type: '电话沟通',
    executor: '超级用户',
    stage: '需求',
    status: '待跟进',
    progress: 50,
    nextAction: '-'
  },
  {
    id: 4,
    index: 4,
    topic: '初步需求沟通',
    date: '2024-04-10',
    type: '需求沟通',
    executor: '系统管理员',
    stage: '需求未明',
    status: '已暂停',
    progress: 30,
    nextAction: '-'
  },
  {
    id: 5,
    index: 5,
    topic: '项目介绍',
    date: '2024-04-10',
    type: '需求沟通',
    executor: '系统管理员',
    stage: '需求未明',
    status: '已暂停',
    progress: 30,
    nextAction: '-'
  }
]);

/**
 * 获取状态标签类型
 */
function getStatusType(status: string): 'success' | 'info' | 'warning' | 'error' | 'default' {
  const typeMap: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
    进行中: 'info',
    待跟进: 'warning',
    已完成: 'success',
    已暂停: 'default',
    已流失: 'error'
  };
  return typeMap[status] || 'default';
}

/**
 * 获取阶段标签类型
 */
function getStageType(stage: string): 'success' | 'info' | 'warning' | 'error' | 'default' {
  const typeMap: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
    跟进中: 'info',
    需求确认: 'primary',
    方案报价: 'warning',
    商务谈判: 'success',
    合同签约: 'success',
    需求: 'warning',
    需求未明: 'default'
  };
  return (typeMap[stage] as any) || 'default';
}

/** 表格列定义 */
const columns: DataTableColumns<any> = [
  {
    title: '序号',
    key: 'index',
    width: 70,
    align: 'center'
  },
  {
    title: '查看',
    key: 'view',
    width: 70,
    align: 'center',
    render() {
      return h(
        NButton,
        {
          size: 'small',
          text: true,
          type: 'primary',
          onClick: () => message.info('查看详情')
        },
        {
          icon: () => h(NIcon, null, { default: () => h(EyeOutline) })
        }
      );
    }
  },
  {
    title: '主题',
    key: 'topic',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '日期',
    key: 'date',
    width: 120,
    align: 'center'
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    align: 'center',
    render(row) {
      return h(NTag, { type: 'info', size: 'small', round: true }, { default: () => row.type });
    }
  },
  {
    title: '执行人',
    key: 'executor',
    width: 100,
    align: 'center'
  },
  {
    title: '阶段',
    key: 'stage',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { type: getStageType(row.stage) as any, size: 'small', round: true },
        { default: () => row.stage }
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      return h(NTag, { type: getStatusType(row.status), size: 'small', round: true }, { default: () => row.status });
    }
  },
  {
    title: '项目跟进程度',
    key: 'progress',
    width: 160,
    render(row) {
      return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.progress,
          height: 6,
          'show-indicator': false,
          color: '#1890ff'
        }),
        h('span', { style: 'font-size: 12px; color: #6b7280; min-width: 36px;' }, `${row.progress}%`)
      ]);
    }
  },
  {
    title: '下次跟进时间',
    key: 'nextAction',
    width: 140,
    align: 'center'
  }
];

/**
 * 初始化销售漏斗图
 */
function initFunnelChart() {
  if (!funnelChartRef.value) return;

  funnelChart = echarts.init(funnelChartRef.value);

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c}个 ({d}%)'
    },
    legend: {
      show: false
    },
    series: [
      {
        name: '销售漏斗',
        type: 'funnel',
        left: '10%',
        top: 20,
        bottom: 20,
        width: '80%',
        min: 0,
        max: 100,
        minSize: '20%',
        maxSize: '100%',
        sort: 'descending',
        gap: 4,
        label: {
          show: true,
          position: 'inside',
          formatter: '{b}\n{c}个',
          color: '#fff',
          fontSize: 12,
          fontWeight: 500
        },
        labelLine: {
          show: false
        },
        itemStyle: {
          borderColor: '#fff',
          borderWidth: 1
        },
        emphasis: {
          label: {
            fontSize: 14
          }
        },
        data: salesFunnelData.map((item: any) => ({
          name: item.stage,
          value: item.value,
          count: item.count,
          itemStyle: { color: item.color }
        }))
      }
    ]
  };

  funnelChart.setOption(option);
}

/**
 * 初始化销售趋势折线图
 */
function initTrendChart() {
  if (!trendChartRef.value) return;

  trendChart = echarts.init(trendChartRef.value);

  const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

  const option = {
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderColor: '#e8ecf0',
      borderWidth: 1,
      textStyle: {
        color: '#1f2937'
      }
    },
    legend: {
      data: ['跟进次数', '商机数量'],
      top: 0,
      right: 20,
      textStyle: {
        color: '#6b7280',
        fontSize: 12
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '15%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: months,
      axisLine: {
        lineStyle: { color: '#e8ecf0' }
      },
      axisLabel: {
        color: '#6b7280',
        fontSize: 11
      }
    },
    yAxis: {
      type: 'value',
      axisLine: {
        show: false
      },
      axisTick: {
        show: false
      },
      splitLine: {
        lineStyle: {
          color: '#f0f2f5',
          type: 'dashed'
        }
      },
      axisLabel: {
        color: '#6b7280',
        fontSize: 11
      }
    },
    series: [
      {
        name: '跟进次数',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        data: [8, 12, 10, 15, 18, 22, 20, 25, 28, 30, 26, 32],
        lineStyle: {
          color: '#1890ff',
          width: 2
        },
        itemStyle: {
          color: '#1890ff'
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(24, 144, 255, 0.25)' },
            { offset: 1, color: 'rgba(24, 144, 255, 0.02)' }
          ])
        }
      },
      {
        name: '商机数量',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        data: [3, 5, 4, 7, 9, 12, 10, 14, 16, 18, 15, 20],
        lineStyle: {
          color: '#52c41a',
          width: 2
        },
        itemStyle: {
          color: '#52c41a'
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(82, 196, 26, 0.2)' },
            { offset: 1, color: 'rgba(82, 196, 26, 0.02)' }
          ])
        }
      }
    ]
  };

  trendChart.setOption(option);
}

/**
 * 处理窗口大小变化
 */
function handleResize() {
  funnelChart?.resize();
  trendChart?.resize();
}

/**
 * 新增跟进记录
 */
function handleAddFollow() {
  message.info('新增跟进记录');
}

onMounted(() => {
  initFunnelChart();
  initTrendChart();
  window.addEventListener('resize', handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  funnelChart?.dispose();
  trendChart?.dispose();
});
</script>

<template>
  <div class="opportunity-tab">
    <!-- 顶部图表区域 -->
    <NGrid :cols="2" :x-gap="12" :y-gap="12" class="chart-section">
      <NGi>
        <NCard title="销售漏斗" :bordered="false" size="small" class="chart-card">
          <template #header-extra>
            <span class="card-extra">
              共 {{ salesFunnelData.reduce((sum: number, item: any) => sum + item.count, 0) }} 个商机
            </span>
          </template>
          <div ref="funnelChartRef" class="funnel-chart"></div>
        </NCard>
      </NGi>
      <NGi>
        <NCard title="销售趋势" :bordered="false" size="small" class="chart-card">
          <template #header-extra>
            <span class="card-extra">本年度</span>
          </template>
          <div ref="trendChartRef" class="trend-chart"></div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 子标签页区域 -->
    <NCard :bordered="false" size="small" class="content-card">
      <!-- 操作栏 -->
      <div class="action-bar">
        <div class="action-left">
          <NSpace size="small">
            <NButton size="small" type="primary" @click="handleAddFollow">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              新增跟进
            </NButton>
            <NButton size="small" quaternary>
              <template #icon>
                <NIcon :component="FilterOutline" aria-hidden="true" />
              </template>
              筛选
            </NButton>
          </NSpace>
        </div>
        <div class="action-right">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索跟进记录..."
            size="small"
            clearable
            style="width: 220px"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>
        </div>
      </div>

      <!-- 子标签导航 -->
      <div class="sub-tabs-wrapper">
        <div class="sub-tabs">
          <div
            v-for="tab in subTabs"
            :key="tab.key"
            class="sub-tab-item"
            :class="[{ active: activeSubTab === tab.key }]"
            role="button"
            tabindex="0"
            @click="activeSubTab = tab.key"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ tab.label }}
          </div>
        </div>
      </div>

      <!-- 跟进记录表格 -->
      <div v-if="activeSubTab === 'follow'" class="table-wrapper">
        <NDataTable :columns="columns" :data="followList" :bordered="false" :single-line="false" size="small" striped />
      </div>

      <!-- 其他子标签页占位 -->
      <div v-else class="empty-tab-content">
        <div class="empty-placeholder">
          <p class="empty-text">{{ subTabs.find(t => t.key === activeSubTab)?.label }} 模块开发中</p>
          <p class="empty-tip">敬请期待...</p>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.opportunity-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 图表区域 */
.chart-section {
  margin-bottom: 0;
}

.chart-card {
  border-radius: 8px;
}

.funnel-chart {
  width: 100%;
  height: 280px;
}

.trend-chart {
  width: 100%;
  height: 280px;
}

.card-extra {
  font-size: 12px;
  color: var(--text-2);
  font-weight: normal;
}

/* 内容卡片 */
.content-card {
  border-radius: 8px;
}

/* 操作栏 */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.action-left {
  display: flex;
  align-items: center;
}

.action-right {
  display: flex;
  align-items: center;
}

/* 子标签导航 */
.sub-tabs-wrapper {
  margin-bottom: 12px;
  border-bottom: 1px solid #f0f2f5;
}

.sub-tabs {
  display: flex;
  gap: 4px;
  position: relative;
  bottom: -1px;
}

.sub-tab-item {
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border-bottom: 2px solid transparent;
}

.sub-tab-item:hover {
  color: rgb(var(--primary-color));
}

.sub-tab-item.active {
  color: rgb(var(--primary-color));
  font-weight: 500;
  border-bottom-color: rgb(var(--primary-color));
}

/* 表格 */
.table-wrapper {
  margin-top: 8px;
}

/* 空内容占位 */
.empty-tab-content {
  padding: 40px 0;
}

.empty-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.empty-text {
  font-size: 14px;
  color: var(--text-2);
  margin: 0 0 8px 0;
}

.empty-tip {
  font-size: 12px;
  color: var(--text-3);
  margin: 0;
}

:deep(.n-card__content) {
  padding-top: 16px;
}

:deep(.n-data-table) {
  font-size: 12px;
}

:deep(.n-data-table .n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 500;
  color: var(--text-2);
}
</style>

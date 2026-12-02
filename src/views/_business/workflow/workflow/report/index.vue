<script setup lang="ts">
/**
 * 审批业务报表（20261117-chenweihua 新增）
 *
 * 页面定位：回答「量 / 快 / 质 / 负荷」四个问题，不做单条实例的操作。
 * - 筛选：时间区间 + 左侧流程分类树；
 * - KPI：发起量、办结量、办结率、平均办结时长、超时率、当前积压；
 * - 图表：发起/办结趋势、流程维度、部门维度、办结时长分布；
 * - 明细：服务端分页 + 当前筛选条件导出 CSV。
 *
 * 口径全部由后端计算，前端不做二次统计，避免同系统出现两套数字。
 */
import { computed, h, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import type { ECharts } from 'echarts';
import { DownloadOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import { fetchCategoryMonitorTree } from '@/service/api/workflow';
import {
  exportWorkflowReport,
  fetchWorkflowReportByCategory,
  fetchWorkflowReportByDept,
  fetchWorkflowReportDuration,
  fetchWorkflowReportInstances,
  fetchWorkflowReportSummary,
  fetchWorkflowReportTrend
} from '@/service/api/workflow/report';
import type { FlowCategory } from '@/service/api/workflow/types';
import type {
  WorkflowReportCategoryRow,
  WorkflowReportDeptRow,
  WorkflowReportDurationBucket,
  WorkflowReportInstanceRow,
  WorkflowReportSummary,
  WorkflowReportTrendPoint
} from '@/service/api/workflow/report';
import * as echarts from '@/utils/echarts';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import FlowChart from '@/components/workflow/FlowChart.vue';

defineOptions({ name: 'WorkflowReportIndex' });

const message = useMessage();

// 筛选

/** 默认近 30 天（含今天） */
function defaultRange(): [number, number] {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 29);
  return [start.getTime(), end.getTime()];
}

const dateRange = ref<[number, number] | null>(defaultRange());

// 分类树（左侧）
const categoryTree = ref<FlowCategory[]>([]);
const treeLoading = ref(false);
const selectedCategoryId = ref<string | null>(null);

/** 后端分类树 → NTree 数据（与业务监控页同一套转换规则） */
function transformTree(data: FlowCategory[]): TreeOption[] {
  if (!Array.isArray(data) || data.length === 0) return [];
  return data
    .filter(item => item && item.id)
    .map(item => {
      const children = item.children && item.children.length > 0 ? transformTree(item.children) : undefined;
      return {
        key: String(item.id),
        label: item.name || '未命名',
        isLeaf: !children,
        ...(children ? { children } : {})
      } as TreeOption;
    });
}

const treeData = computed(() => transformTree(categoryTree.value));
const hasCategoryData = computed(() => treeData.value.length > 0);

/** 本地日期 → yyyy-MM-dd（不能用 toISOString，会因时区偏移一天） */
function formatDay(ts: number): string {
  const date = new Date(ts);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 当前筛选条件；时间只传日期，后端把结束日期按包含当天处理 */
const filter = computed(() => ({
  start: dateRange.value ? formatDay(dateRange.value[0]) : undefined,
  end: dateRange.value ? formatDay(dateRange.value[1]) : undefined,
  categoryId: selectedCategoryId.value || undefined,
  scope: 'all' as const
}));

// 数据

const loading = ref(false);
const tableLoading = ref(false);
const exporting = ref(false);

const summary = ref<WorkflowReportSummary>({
  startedCount: 0,
  completedCount: 0,
  completionRate: 0,
  avgHours: 0,
  timeoutRate: 0,
  backlogCount: 0
});
const trendData = ref<WorkflowReportTrendPoint[]>([]);
const categoryData = ref<WorkflowReportCategoryRow[]>([]);
const deptData = ref<WorkflowReportDeptRow[]>([]);
const durationData = ref<WorkflowReportDurationBucket[]>([]);

const tableRows = ref<WorkflowReportInstanceRow[]>([]);
const total = ref(0);
const pagination = reactive({ page: 1, pageSize: 10 });

const tablePagination = computed(() => ({
  page: pagination.page,
  pageSize: pagination.pageSize,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    loadTable();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadTable();
  }
}));

// 图表

const trendRef = ref<HTMLDivElement | null>(null);
let trendChart: ECharts | null = null;

/** 趋势图：柱=发起/办结，折线=平均办结时长（双 Y 轴） */
function renderTrend() {
  if (!trendRef.value) return;
  if (!trendChart) {
    trendChart = echarts.init(trendRef.value);
  }
  const rows = trendData.value;
  trendChart.setOption(
    {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, data: ['发起量', '办结量', '平均办结时长(h)'] },
      grid: { left: 8, right: 8, top: 24, bottom: 44, containLabel: true },
      xAxis: { type: 'category', data: rows.map(row => row.date.slice(5)), boundaryGap: true },
      yAxis: [
        { type: 'value', name: '单量', minInterval: 1 },
        { type: 'value', name: '小时', splitLine: { show: false } }
      ],
      series: [
        {
          name: '发起量',
          type: 'bar',
          barMaxWidth: 18,
          data: rows.map(row => row.started),
          // 20261117-chenweihua：发起量统一用系统主色蓝，与流程/部门维度图保持一致
          itemStyle: { color: '#007AFF', borderRadius: [3, 3, 0, 0] }
        },
        {
          name: '办结量',
          type: 'bar',
          barMaxWidth: 18,
          data: rows.map(row => row.completed),
          itemStyle: { color: '#91CC75', borderRadius: [3, 3, 0, 0] }
        },
        {
          name: '平均办结时长(h)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: rows.map(row => row.avgHours),
          itemStyle: { color: '#EE6666' }
        }
      ]
    },
    true
  );
}

/** FlowChart 需要的 {name,value} 结构 */
const categoryChartData = computed(() =>
  categoryData.value.map(row => ({ name: row.procName || row.procKey, value: row.started }))
);
const deptChartData = computed(() => deptData.value.map(row => ({ name: row.deptName, value: row.started })));
const durationChartData = computed(() => durationData.value.map(row => ({ name: row.label, value: row.count })));

function handleResize() {
  trendChart?.resize();
}

// 加载

/** 加载左侧分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryMonitorTree();
    if (res.error) {
      message.error('分类加载失败');
      return;
    }
    categoryTree.value = res.data || [];
  } finally {
    treeLoading.value = false;
  }
}

/**
 * 并行加载 5 组聚合；任一组失败只降级该卡片，不整页报错。
 * 注意：request 是 flatRequest，HTTP/业务错误不会 reject，而是放在 res.error 上。
 */
async function loadAggregates() {
  loading.value = true;
  const params = filter.value;
  const results = await Promise.allSettled([
    fetchWorkflowReportSummary(params),
    fetchWorkflowReportTrend(params),
    fetchWorkflowReportByCategory({ ...params, limit: 10 }),
    fetchWorkflowReportByDept({ ...params, limit: 10 }),
    fetchWorkflowReportDuration(params)
  ]);

  if (results[0].status === 'fulfilled' && results[0].value.data) summary.value = results[0].value.data;
  if (results[1].status === 'fulfilled' && results[1].value.data) trendData.value = results[1].value.data;
  if (results[2].status === 'fulfilled' && results[2].value.data) categoryData.value = results[2].value.data;
  if (results[3].status === 'fulfilled' && results[3].value.data) deptData.value = results[3].value.data;
  if (results[4].status === 'fulfilled' && results[4].value.data) durationData.value = results[4].value.data;

  const failed = results.some(result => result.status === 'rejected' || result.value.error !== null);
  if (failed) {
    message.warning('部分报表数据加载失败，其余指标不受影响');
  }

  loading.value = false;
  await nextTick();
  renderTrend();
}

/** 加载明细分页 */
async function loadTable() {
  tableLoading.value = true;
  try {
    const res = await fetchWorkflowReportInstances({
      ...filter.value,
      page: pagination.page,
      size: pagination.pageSize
    });
    if (res.error) {
      tableRows.value = [];
      total.value = 0;
      message.error('明细加载失败');
      return;
    }
    tableRows.value = res.data.rows || [];
    total.value = Number(res.data.total || 0);
  } finally {
    tableLoading.value = false;
  }
}

/** 查询：聚合与明细一起刷新，明细回到第一页 */
function handleSearch() {
  pagination.page = 1;
  loadAggregates();
  loadTable();
}

/** 重置筛选 */
function handleReset() {
  dateRange.value = defaultRange();
  selectedCategoryId.value = null;
  handleSearch();
}

/** 左侧分类选择（NTree 的 key 类型是 string | number，统一转字符串） */
function handleTreeSelect(keys: Array<string | number>) {
  selectedCategoryId.value = keys.length > 0 ? String(keys[0]) : null;
  handleSearch();
}

/** 导出当前筛选条件下的明细 CSV */
async function handleExport() {
  exporting.value = true;
  try {
    const res = await exportWorkflowReport(filter.value);
    if (res.error || !res.data) {
      message.error('导出失败，请缩小筛选范围后重试');
      return;
    }
    // flatRequest 的二进制响应放在 data 上（transform 对 blob 直接返回 response.data）
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `审批业务报表_${formatDay(Date.now())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  } catch {
    message.error('导出失败，请缩小筛选范围后重试');
  } finally {
    exporting.value = false;
  }
}

// 明细列

/** 后端返回的 ISO / 空格时间统一成 yyyy-MM-dd HH:mm */
function formatTime(value: string | null): string {
  if (!value) return '—';
  return value.replace('T', ' ').slice(0, 16);
}

/** 后端全局把 Number 序列化成字符串，这里先转回数字再判，避免终态落到「已结束」 */
function statusText(status: number): string {
  const code = Number(status);
  if (code === 1) return '申请中';
  if (code === 2) return '执行中';
  if (code === 3) return '已办结';
  if (code === 4) return '已取消';
  if (code === 9) return '已结束';
  if (code === 99) return '已作废';
  return '已结束';
}

function statusType(status: number): 'warning' | 'info' | 'success' | 'error' | 'default' {
  const code = Number(status);
  if (code === 1) return 'warning';
  if (code === 2) return 'info';
  if (code === 3) return 'success';
  if (code === 9 || code === 99) return 'error';
  return 'default';
}

const tableColumns = computed<DataTableColumns<WorkflowReportInstanceRow>>(() => [
  { title: '流水号', key: 'sn', width: 150, ellipsis: { tooltip: true } },
  { title: '标题', key: 'title', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '流程名称', key: 'processName', width: 140, ellipsis: { tooltip: true } },
  { title: '发起人', key: 'starterName', width: 100, ellipsis: { tooltip: true } },
  { title: '发起部门', key: 'deptName', width: 120, render: row => row.deptName || '—' },
  { title: '发起时间', key: 'startTime', width: 150, render: row => formatTime(row.startTime) },
  { title: '办结时间', key: 'endTime', width: 150, render: row => formatTime(row.endTime) },
  {
    title: '总历时',
    key: 'durationHours',
    width: 100,
    render: row => (row.durationHours === null || row.durationHours === undefined ? '—' : `${row.durationHours} h`)
  },
  { title: '当前节点', key: 'currentStepName', width: 130, render: row => row.currentStepName || '—' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', bordered: false, type: statusType(row.status) },
        { default: () => statusText(row.status) }
      )
  },
  {
    title: '超时',
    key: 'timeOutStatus',
    width: 80,
    render: row =>
      row.timeOutStatus === 1
        ? h(NTag, { size: 'small', bordered: false, type: 'error' }, { default: () => '超时' })
        : '—'
  }
]);

// 生命周期

onMounted(async () => {
  window.addEventListener('resize', handleResize);
  await Promise.all([loadCategoryTree(), loadAggregates(), loadTable()]);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  trendChart?.dispose();
  trendChart = null;
});
</script>

<template>
  <TableSiderLayout sider-title="业务分类" :sider-width="200">
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-if="hasCategoryData"
          :data="treeData"
          :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
          block-line
          selectable
          @update:selected-keys="handleTreeSelect"
        />
        <NEmpty v-else-if="!treeLoading" description="暂无分类数据" class="py-8" />
      </NSpin>
    </template>

    <NCard :bordered="false" class="report-card h-full" content-class="report-card-content">
      <template #header>
        <!-- 20261118-chenweihua：筛选与标题操作合并到卡片头同一行，压缩头部纵向空间；窄屏由 flex-wrap 自动换行 -->
        <div class="flex flex-wrap items-center gap-12px">
          <span class="text-base font-medium">审批业务报表</span>
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            class="date-range"
            placeholder="发起时间"
            @update:value="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon><SearchOutline /></NIcon>
            </template>
            查询
          </NButton>
          <NButton @click="handleReset">重置</NButton>
          <!-- 20261118-chenweihua：口径说明紧跟重置按钮，便于对照筛选口径；靠右对齐让给导出/刷新 -->
          <span class="text-12px text-gray-400">口径：按发起时间统计，办结率 = 已办结 / 发起量</span>
          <NSpace class="ml-auto">
            <NButton :loading="exporting" @click="handleExport">
              <template #icon>
                <NIcon><DownloadOutline /></NIcon>
              </template>
              导出
            </NButton>
            <NButton @click="handleSearch">
              <template #icon>
                <NIcon><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <!-- KPI -->
        <NGrid :x-gap="12" :y-gap="12" item-responsive responsive="screen" cols="1 s:2 m:3 l:6">
          <NGi>
            <div class="kpi-card">
              <span class="kpi-label">发起量</span>
              <div class="kpi-value">
                {{ summary.startedCount }}
                <span class="kpi-unit">件</span>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="kpi-card">
              <span class="kpi-label">办结量</span>
              <div class="kpi-value">
                {{ summary.completedCount }}
                <span class="kpi-unit">件</span>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="kpi-card">
              <span class="kpi-label">办结率</span>
              <div class="kpi-value">
                {{ summary.completionRate }}
                <span class="kpi-unit">%</span>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="kpi-card">
              <span class="kpi-label">平均办结时长</span>
              <div class="kpi-value">
                {{ summary.avgHours }}
                <span class="kpi-unit">h</span>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="kpi-card">
              <span class="kpi-label">超时率</span>
              <div class="kpi-value">
                {{ summary.timeoutRate }}
                <span class="kpi-unit">%</span>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="kpi-card">
              <span class="kpi-label">当前积压</span>
              <div class="kpi-value">
                {{ summary.backlogCount }}
                <span class="kpi-unit">件</span>
              </div>
            </div>
          </NGi>
        </NGrid>

        <!-- 图表 -->
        <NGrid class="mt-12px" :x-gap="12" :y-gap="12" item-responsive responsive="screen" cols="1 l:2">
          <NGi>
            <NCard size="small" title="发起 / 办结趋势">
              <div ref="trendRef" class="chart-box"></div>
              <NEmpty v-if="!loading && trendData.length === 0" description="该条件下暂无数据" class="py-6" />
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" title="流程维度 Top10（按发起量）">
              <FlowChart type="bar" height="280px" :color="['#007AFF']" :data="categoryChartData" />
              <NEmpty v-if="!loading && categoryChartData.length === 0" description="暂无数据" class="py-6" />
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" title="部门维度 Top10（按发起量）">
              <FlowChart type="bar" height="280px" :color="['#007AFF']" :data="deptChartData" />
              <NEmpty v-if="!loading && deptChartData.length === 0" description="暂无数据" class="py-6" />
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" title="办结时长分布">
              <FlowChart type="bar" height="280px" :data="durationChartData" />
              <NEmpty v-if="!loading && durationChartData.length === 0" description="暂无数据" class="py-6" />
            </NCard>
          </NGi>
        </NGrid>
      </NSpin>

      <!-- 明细 -->
      <NCard size="small" title="报表明细" class="mt-12px">
        <NDataTable
          remote
          :loading="tableLoading"
          :columns="tableColumns"
          :data="tableRows"
          :pagination="tablePagination"
          :row-key="(row: WorkflowReportInstanceRow) => row.instId"
          :scroll-x="1400"
          striped
        />
        <NEmpty v-if="!tableLoading && tableRows.length === 0" description="该筛选条件下暂无数据" class="mt-6" />
      </NCard>
    </NCard>
  </TableSiderLayout>
</template>

<style scoped>
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border-radius: 8px;
  background: rgb(var(--base-text-color) / 0.03);
  border: 1px solid rgb(var(--base-text-color) / 0.06);
}
.kpi-label {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.6);
}
.kpi-value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: rgb(var(--base-text-color));
}
.kpi-unit {
  margin-left: 4px;
  font-size: 12px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.45);
}
.chart-box {
  width: 100%;
  height: 280px;
}
.date-range {
  width: 260px;
}

/* 20261128-chenweihua：修复「报表明细」与上方图表卡片重合。
   本页内容（KPI + 4 张图 + 明细表）总高远超一屏，而全局卡片规则
   （global.css 的 B)/E1 段）会把页面级大卡片钉在容器高度并裁切，内容区
   .n-card-content:has(.n-data-table) 又变成受高度约束的纵向 flex 容器：
   空间不足时子块按 shrink 压缩，NSpin 里的图表被压低后画布照旧按 280px
   绘制（溢出可见），随后排布的「报表明细」白底卡片就压在图表下半部分上。
   这里把内容区改回普通块级 + 内部纵向滚动：各块保持自然高度依次排开，
   超出部分滚动查看，不压缩也不重叠。
   两级类名（父卡片 + 内容区）保证特异性高于全局 :has 规则，不依赖加载顺序。 */
.report-card :deep(.report-card-content) {
  display: block;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
</style>

<!--
  20261006-chenweihua
  FlowReportViewer — 流程统计
  概览统计卡 + 类型分布条形图 + 部门分布

  20261217-chenweihua：接入真实数据（审批业务报表接口 /workflow/report/analysis/*，与业务报表页同源同口径）
  · 概览卡：GET /summary → 发起总数 / 待办结（backlogCount，当前未办结）/ 已完成 / 超时率；
  · 流程类型分布：GET /by-category?limit=6，取各流程发起量 started，条形宽度按最大项归一化；
  · 部门分布：GET /by-dept?limit=5，取各部门发起量 started，换算成占 Top5 合计的百分比；
  · 时间范围（本周 / 本月 / 本季度 / 本年）：按本地日期算出 start / end 传给接口（结束日期含当天由后端处理）；
  · 任一接口失败保留上一次数据（首次即 0 / 空），不弹提示 —— 画布上的组件不能因取数打断拖拽；
  · 交互：只有预览 / 运行态（interactive）才允许操作时间范围下拉，编辑态整块不接指针。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 流程统计：统计卡 + 条形图 + 部门分布
 * 20261217-chenweihua：数据改为实时请求审批业务报表接口
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  fetchWorkflowReportByCategory,
  fetchWorkflowReportByDept,
  fetchWorkflowReportSummary
} from '@/service/api/workflow/report';
import type {
  WorkflowReportCategoryRow,
  WorkflowReportDeptRow,
  WorkflowReportSummary
} from '@/service/api/workflow/report';

interface StatItem {
  label: string;
  value: number;
  icon: string;
  bgColor: string;
  /** 数值后缀（超时率用 %） */
  unit?: string;
}

interface FlowReportConfig {
  title?: string;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: FlowReportConfig;
    width?: number;
    height?: number;
    /** 仅预览 / 运行态为 true：这时才允许操作时间范围下拉 */
    interactive?: boolean;
  }>(),
  { width: 520, height: 400, interactive: false }
);

type TimeRange = 'week' | 'month' | 'quarter' | 'year';
const timeRange = ref<TimeRange>('month');

/** 图表配色（条形图与部门分布共用，按索引轮换） */
const CHART_COLORS = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#13c2c2', '#f5222d'];

/** 本地日期 → yyyy-MM-dd（不能用 toISOString：UTC 换算会让东八区日期偏一天） */
function formatDay(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 时间范围 → 起止日期：start 取该范围第一天，end 取今天（后端把结束日期按包含当天处理） */
function resolveRange(range: TimeRange): { start: string; end: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === 'week') {
    // 周一为一周起点：getDay() 周日为 0，回退 (day + 6) % 7 天
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  } else if (range === 'month') {
    start.setDate(1);
  } else if (range === 'quarter') {
    start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1);
  } else {
    start.setMonth(0, 1);
  }
  return { start: formatDay(start), end: formatDay(now) };
}

const summary = ref<WorkflowReportSummary | null>(null);
const categoryRows = ref<WorkflowReportCategoryRow[]>([]);
const deptRows = ref<WorkflowReportDeptRow[]>([]);

/** 四张概览卡：字段来自 /summary，未返回前统一显示 0，避免闪一下假数字 */
const stats = computed<StatItem[]>(() => {
  const s = summary.value;
  return [
    { label: '发起总数', value: s?.startedCount ?? 0, icon: '文', bgColor: '#1890ff' },
    { label: '待办结', value: s?.backlogCount ?? 0, icon: '审', bgColor: '#faad14' },
    { label: '已完成', value: s?.completedCount ?? 0, icon: '完', bgColor: '#52c41a' },
    { label: '超时率', value: s?.timeoutRate ?? 0, icon: '超', bgColor: '#f5222d', unit: '%' }
  ];
});

/** 流程类型分布：按发起量降序（后端已排），条形宽度相对最大项归一化到 0-100 */
const barData = computed(() => {
  const rows = categoryRows.value;
  const max = rows.reduce((m, row) => Math.max(m, Number(row.started) || 0), 0);
  return rows.map((row, index) => {
    const value = Number(row.started) || 0;
    return {
      name: row.procName || '未命名流程',
      value,
      percent: max > 0 ? Math.round((value / max) * 100) : 0,
      color: CHART_COLORS[index % CHART_COLORS.length]
    };
  });
});

/** 部门分布：取 Top5 发起量，换算成占 Top5 合计的百分比（后端只返回计数，不返回占比） */
const pieData = computed(() => {
  const rows = deptRows.value;
  const total = rows.reduce((sum, row) => sum + (Number(row.started) || 0), 0);
  return rows.map(row => ({
    name: row.deptName || '未知部门',
    value: total > 0 ? Math.round(((Number(row.started) || 0) / total) * 100) : 0
  }));
});

const title = computed(() => props.config?.title || '流程统计');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

/** 请求序号：快速切换时间范围时后发先至的旧响应直接丢弃，避免旧数据覆盖新选择 */
let loadSeq = 0;

/** 拉取当前时间范围的三组聚合（汇总 / 流程维度 / 部门维度）；失败保留上次数据，静默不提示 */
async function loadReport() {
  const seq = ++loadSeq;
  const { start, end } = resolveRange(timeRange.value);
  const params = { start, end };
  try {
    const [summaryRes, categoryRes, deptRes] = await Promise.all([
      fetchWorkflowReportSummary(params),
      fetchWorkflowReportByCategory({ ...params, limit: 6 }),
      fetchWorkflowReportByDept({ ...params, limit: 5 })
    ]);
    if (seq !== loadSeq) return;
    // flatRequest 的业务失败放在 error 上（HTTP 200 也可能是 error），逐项判断、互不影响
    if (!summaryRes.error && summaryRes.data) summary.value = summaryRes.data;
    if (!categoryRes.error && categoryRes.data) categoryRows.value = categoryRes.data;
    if (!deptRes.error && deptRes.data) deptRows.value = deptRes.data;
  } catch {
    /* 静默：画布组件取数失败不弹提示，保留上一次数据 */
  }
}

watch(timeRange, loadReport);
onMounted(loadReport);
</script>

<template>
  <div class="fr" :class="{ 'fr--interactive': interactive }" :style="rootStyle">
    <div class="fr__header">
      <h4 class="fr__title">{{ title }}</h4>
      <select v-model="timeRange" class="fr__select" :disabled="!interactive">
        <option value="week">本周</option>
        <option value="month">本月</option>
        <option value="quarter">本季度</option>
        <option value="year">本年</option>
      </select>
    </div>
    <div class="fr__body">
      <div class="fr__stats">
        <div v-for="stat in stats" :key="stat.label" class="fr__stat">
          <div class="fr__stat-icon" :style="{ background: stat.bgColor }">
            <span>{{ stat.icon }}</span>
          </div>
          <div class="fr__stat-info">
            <div class="fr__stat-value">
              {{ stat.value }}
              <em v-if="stat.unit" class="fr__stat-unit">{{ stat.unit }}</em>
            </div>
            <div class="fr__stat-label">{{ stat.label }}</div>
          </div>
        </div>
      </div>
      <div class="fr__charts">
        <div class="fr__chart">
          <div class="fr__chart-title">流程类型分布</div>
          <div v-if="barData.length > 0" class="fr__bars">
            <div v-for="item in barData" :key="item.name" class="fr__bar-row">
              <span class="fr__bar-label">{{ item.name }}</span>
              <div class="fr__bar-track">
                <div class="fr__bar-fill" :style="{ width: `${item.percent}%`, background: item.color }" />
              </div>
              <span class="fr__bar-value">{{ item.value }}</span>
            </div>
          </div>
          <div v-else class="fr__empty">暂无数据</div>
        </div>
        <div class="fr__chart">
          <div class="fr__chart-title">部门分布</div>
          <div v-if="pieData.length > 0" class="fr__pie">
            <div v-for="(item, index) in pieData" :key="item.name" class="fr__pie-row">
              <span class="fr__pie-color" :style="{ background: CHART_COLORS[index % CHART_COLORS.length] }" />
              <span class="fr__pie-label">{{ item.name }}</span>
              <span class="fr__pie-value">{{ item.value }}%</span>
            </div>
          </div>
          <div v-else class="fr__empty">暂无数据</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fr {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
  /* 编辑态不接指针（节点仍可拖拽 / 选中），预览态由 --interactive 打开 */
  pointer-events: none;
}
.fr--interactive {
  pointer-events: auto;
}
.fr__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.fr__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.fr__select {
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #374151;
  outline: none;
}
.fr__body {
  flex: 1;
  padding: 14px;
  overflow-y: auto;
}
.fr__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 14px;
}
.fr__stat {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  background: #f9fafb;
  border-radius: 8px;
}
.fr__stat-icon {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
}
.fr__stat-info {
  flex: 1;
  min-width: 0;
}
.fr__stat-value {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
}
.fr__stat-unit {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 500;
  font-style: normal;
  color: #6b7280;
}
.fr__stat-label {
  font-size: 11px;
  color: #6b7280;
}
.fr__charts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.fr__chart {
  padding: 12px;
  background: #f9fafb;
  border-radius: 8px;
}
.fr__chart-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 10px;
}
.fr__bars {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.fr__bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.fr__bar-label {
  width: 62px;
  font-size: 11px;
  color: #6b7280;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fr__bar-track {
  flex: 1;
  height: 12px;
  background: #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}
.fr__bar-fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.3s;
}
.fr__bar-value {
  width: 26px;
  font-size: 11px;
  color: #6b7280;
  text-align: right;
}
.fr__pie {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.fr__pie-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
}
.fr__pie-color {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  flex-shrink: 0;
}
.fr__pie-label {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fr__pie-value {
  font-size: 11px;
  font-weight: 600;
  color: #111827;
}
.fr__empty {
  padding: 18px 0;
  font-size: 12px;
  color: #9ca3af;
  text-align: center;
}
</style>

<script setup lang="ts">
/**
 * 工作报告统计（结构级 1:1 对齐原型《报告统计》）
 *
 * 20261027-chenweihua：原型版面 = 页签行 → 「日报 / 周报 / 月报」切换 → 周选择器（上一周 / 本周标题 / 下一周）
 * → 一张「人 × 周一~周日」的网格表（每格「已提交 / 未提交」，最后一列「完成率」）→ 分页器。
 * 本组件只画网格与周选择器，页签行由列表页（工作报告）统一承担。
 *
 * <p>20261027-chenweihua：**后端没有工作报告统计端点**，所以完成率是前端按
 * 「这一段时间里这个人有没有在每个周期粒度上提交过对应类型的报告」算出来的 ——
 * 与后端统计口径（是否按自然周补交、跨周是否顺延）不一定一致，页面上写明了口径。
 *
 * <p>20261027-chenweihua：三个粒度的「有效格」不同，这是原型的语义决定的：
 * - 日报：七天各算一格，当天提交过日报 → 已提交；
 * - 周报：一份周报覆盖整周，所以只有「周一」那一格有效，其余六格显示「—」；
 * - 月报：一份月报覆盖整月，所以只有「当月 1 号」那一格有效，其余显示「—」。
 * 硬把周报 / 月报摊到每一天上，得到的完成率是假的。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/crms';
import type { CrmDataScope, CrmWorkReport, CrmWorkReportType } from '@/types/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { crmScrollX } from '@/views/crms/utils/column';

interface Props {
  /** 当前统计粒度：日报 / 周报 / 月报 */
  reportType: CrmWorkReportType;
  /** 数据范围（后端按这个口径收敛取数） */
  scope?: CrmDataScope | null;
}

const props = defineProps<Props>();

/**
 * 20261027-chenweihua：粒度切换用显式 props + emits，不用 defineModel ——
 * defineModel 在 required:false 时事件载荷是 `T | undefined`，父组件侧会把 undefined 写回状态。
 */
const emit = defineEmits<{
  'update:reportType': [value: CrmWorkReportType];
}>();

/** 统计行（一个人一行的完成情况） */
interface StatsRow {
  key: string;
  name: string;
  /** 与 days 等长的格子取值：已提交 / 未提交 / — */
  cells: string[];
  /** 完成率（百分数数值） */
  rate: number;
}

/** 一天 */
interface DayCell {
  /** ISO 日期（YYYY-MM-DD） */
  date: string;
  /** 周几中文（周一…周日） */
  weekday: string;
  /** 「4/22」这样的月/日展示 */
  short: string;
}

const DAY_MS = 86400000;

const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const rows = ref<StatsRow[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
/** 当前周的周一（ISO 日期） */
const weekStart = ref<string>('');

function parseDate(value: string): Date {
  const parts = value.split('-').map(part => Number(part));
  const year = parts[0] ?? 1970;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  return new Date(year, month, day);
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 取所在周的周一 */
function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + diff);
  return next;
}

/** ISO 周序号（原型标题是「2019年第17周」这种写法） */
function isoWeekNumber(date: Date): number {
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayNumber = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNumber + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const firstDayNumber = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstDayNumber + 3);
  return 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * DAY_MS));
}

const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

/** 当前周的七个格子 */
const days = computed<DayCell[]>(() => {
  if (!weekStart.value) return [];
  const start = parseDate(weekStart.value);
  return weekDays.map((weekday, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return {
      date: formatDate(date),
      weekday,
      short: `${date.getMonth() + 1}/${date.getDate()}`
    };
  });
});

/** 周标题：「2019年第17周」 */
const weekTitle = computed(() => {
  if (!weekStart.value) return '';
  const start = parseDate(weekStart.value);
  return `${start.getFullYear()}年第${isoWeekNumber(start)}周`;
});

const weekRangeText = computed(() => {
  if (!days.value.length) return '';
  const first = days.value[0];
  const last = days.value[days.value.length - 1];
  return `${first.date} ~ ${last.date}`;
});

/**
 * 这一格里是否应该算「有效」（要提交一次报告的粒度落在这一格）。
 *
 * 20261027-chenweihua：日报每天有效；周报整周一份，落在周一；月报整月一份，落在当月 1 号。
 */
function isEffectiveDay(day: DayCell): boolean {
  if (props.reportType === 'daily') return true;
  if (props.reportType === 'weekly') return day.weekday === '周一';
  return day.date.endsWith('-01');
}

/**
 * 报告是否落在这一格对应的周期内。
 *
 * @param report 报告
 * @param day 目标格
 */
function reportHitsDay(report: CrmWorkReport, day: DayCell): boolean {
  const time = report.submitTime ?? report.createTime;
  if (!time) return false;
  const submitted = parseDate(time.slice(0, 10));
  if (props.reportType === 'daily') {
    return formatDate(submitted) === day.date;
  }
  if (props.reportType === 'weekly') {
    const week = formatDate(startOfWeek(submitted));
    return week === weekStart.value;
  }
  // 月报：当月内提交即算这一格
  const target = parseDate(day.date);
  return submitted.getFullYear() === target.getFullYear() && submitted.getMonth() === target.getMonth();
}

/** 按人分组：一行 = 一个人 */
function groupBySubmitter(reports: CrmWorkReport[]): Map<string, CrmWorkReport[]> {
  const grouped = new Map<string, CrmWorkReport[]>();
  reports.forEach(report => {
    const key = report.submitterId || report.submitterName || '';
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(report);
      return;
    }
    grouped.set(key, [report]);
  });
  return grouped;
}

/** 计算每个人的完成情况 */
function buildStats(reports: CrmWorkReport[]): StatsRow[] {
  const grouped = groupBySubmitter(reports);
  const roster = userOptions.value.map(item => ({
    key: item.value,
    name: item.label,
    reports: grouped.get(item.value) ?? []
  }));
  const known = new Set(roster.map(item => item.key));
  // 20261027-chenweihua：人员目录里没有但库里有的提交人也补进来 ——
  // 只按目录取人会把「目录已删、人还在提交报告」的人整行丢掉。
  grouped.forEach((items, key) => {
    if (known.has(key)) return;
    const name = items[0]?.submitterName || key;
    roster.push({ key, name, reports: items });
  });

  return roster.map(item => {
    const cells = days.value.map(day => {
      if (!isEffectiveDay(day)) return '—';
      const hit = item.reports.some(report => reportHitsDay(report, day));
      return hit ? '已提交' : '未提交';
    });
    const effective = cells.filter(cell => cell !== '—').length;
    const done = cells.filter(cell => cell === '已提交').length;
    const rate = effective ? Math.round((done / effective) * 1000) / 10 : 0;
    return { key: item.key, name: item.name, cells, rate };
  });
}

async function loadStats(): Promise<void> {
  if (!days.value.length) return;
  loading.value = true;
  try {
    const res = await crmWorkReportApi.page({
      pageNum: 1,
      // 20261027-chenweihua：统计要覆盖整周，取一次上限条数拿全量 ——
      // 分页取会漏掉第二页的人，完成率就成了「第一页的完成率」。
      pageSize: 200,
      dateStart: days.value[0].date,
      dateEnd: days.value[days.value.length - 1].date,
      reportType: props.reportType,
      scope: props.scope ?? undefined
    });
    const all = buildStats(res.rows);
    total.value = all.length;
    const start = (page.value - 1) * pageSize.value;
    rows.value = all.slice(start, start + pageSize.value);
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留上一屏数据不塞空表。
  } finally {
    loading.value = false;
  }
}

function shiftWeek(offset: number): void {
  const start = parseDate(weekStart.value);
  start.setDate(start.getDate() + offset * 7);
  weekStart.value = formatDate(start);
  page.value = 1;
  loadStats().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadStats().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadStats().catch(() => undefined);
}

/** 表格列：姓名 + 七个格子 + 完成率 */
const columns = computed<DataTableColumns<StatsRow>>(() => {
  const dayColumns: DataTableColumns<StatsRow> = days.value.map((day, index) => ({
    key: `day-${day.date}`,
    width: 140,
    align: 'center',
    // 20261029-chenweihua：同上 —— 表头两行必须用函数式 title，renderHeader 会被静默忽略
    title: () =>
      h(
        NSpace,
        { size: 0, vertical: true, align: 'center' },
        {
          default: () => [
            h('span', { style: 'font-weight:600' }, { default: () => day.weekday }),
            h('span', null, { default: () => day.short })
          ]
        }
      ),
    render: (row: StatsRow) => {
      const value = row.cells[index];
      if (value === '已提交') {
        return h(NTag, { type: 'success', size: 'small', bordered: false }, { default: () => '已提交' });
      }
      if (value === '未提交') {
        return h(NTag, { type: 'error', size: 'small', bordered: false }, { default: () => '未提交' });
      }
      return h('span', null, { default: () => '—' });
    }
  }));
  return [
    {
      title: '姓名',
      key: 'name',
      width: 140,
      fixed: 'left'
    },
    ...dayColumns,
    {
      title: '完成率',
      key: 'rate',
      width: 110,
      align: 'center',
      render: (row: StatsRow) => h('span', null, { default: () => `${row.rate}%` })
    }
  ];
});

watch(
  () => props.reportType,
  () => {
    page.value = 1;
    loadStats().catch(() => undefined);
  }
);

onMounted(() => {
  weekStart.value = formatDate(startOfWeek(new Date()));
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
      return loadStats();
    })
    .catch(() => undefined);
});
</script>

<template>
  <div class="crm-work-report-stats">
    <div class="crm-work-report-stats__bar">
      <NSpace :size="8" align="center">
        <NRadioGroup
          :value="reportType"
          size="small"
          @update:value="v => emit('update:reportType', v as CrmWorkReportType)"
        >
          <NRadioButton value="daily">日报</NRadioButton>
          <NRadioButton value="weekly">周报</NRadioButton>
          <NRadioButton value="monthly">月报</NRadioButton>
        </NRadioGroup>
      </NSpace>
      <NSpace :size="8" align="center">
        <NButton size="small" @click="shiftWeek(-1)">上一周</NButton>
        <span class="crm-work-report-stats__week">{{ weekTitle }}</span>
        <NButton size="small" @click="shiftWeek(1)">下一周</NButton>
      </NSpace>
    </div>

    <NAlert type="info" :bordered="false" size="small" class="crm-work-report-stats__tip">
      统计区间 {{ weekRangeText }}；完成率 = 该周期内「已提交」的有效格数 ÷ 有效格总数。
      日报按天算，周报按周算（只有周一那一格有效），月报按月算（只有 1 号那一格有效）。
      后端尚未提供统计端点，这里是前端按提交记录折算的结果。
    </NAlert>

    <NDataTable
      class="crm-work-report-stats__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="(row: StatsRow) => row.key"
      :scroll-x="crmScrollX(columns)"
      :pagination="false"
    />

    <div class="crm-work-report-stats__footer">
      <NText depth="3">共 {{ total }} 人</NText>
      <NPagination
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        show-size-picker
        :page-sizes="[10, 20, 50]"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>
  </div>
</template>

<style scoped>
.crm-work-report-stats__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-work-report-stats__week {
  font-weight: 600;
}

.crm-work-report-stats__tip {
  margin-bottom: 12px;
}

.crm-work-report-stats__table {
  margin-top: 12px;
}

.crm-work-report-stats__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 12px;
}
</style>

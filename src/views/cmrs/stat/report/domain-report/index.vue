<script setup lang="ts">
/**
 * 报告统计
 *
 * 20261028-chenweihua：原型《报告统计》的版面不是「筛选行 + 表格」——
 * 最上面是工作报告的页签（提交给我的 / 我提交的 / 我下属的 / 报告统计），
 * 再下面是报告类型页签（日报 / 周报 / 月报）与周期导航（2019年第17周 ‹ ›），
 * 最后是一张矩阵表：姓名 | 周一 4/22 | … | 周日 4/28 | 完成率，
 * 单元格是「✓已提交 / ⓘ未提交」。这张表在通用报表页的版式里放不下，单独成页。
 *
 * 20261028-chenweihua：数据来自工作报告列表接口（/crm/work-report/list）——
 * 后端没有「报告提交统计」聚合端点，这里取该周期的报告后在页面上按人 × 周期透视。
 * 人员名单取自人员选择组件（自己与可视下属），所以名单范围取决于该组件返回了什么，
 * 这一点在页面上写明，不假装是全公司名单。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/cmrs';
import type { CrmWorkReport } from '@/types/api/cmrs';
import { useCrmUserOptions } from '@/views/cmrs/customer/components/useCrmUserOptions';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatPagination from '@/views/cmrs/stat/components/CrmStatPagination.vue';

/** 报告类型 */
type ReportType = 'daily' | 'weekly' | 'monthly';

/** 报告类型页签（原型：日报 / 周报 / 月报） */
const TYPE_TABS: { label: string; value: ReportType }[] = [
  { label: '日报', value: 'daily' },
  { label: '周报', value: 'weekly' },
  { label: '月报', value: 'monthly' }
];

/** 工作报告列表页的页签（点过去是另一个页面，这里只保留入口） */
const LIST_TABS = [
  { label: '提交给我的', path: '/cmrs/office/work-report' },
  { label: '我提交的', path: '/cmrs/office/work-report' },
  { label: '我下属的', path: '/cmrs/office/work-report' }
];

/** 一个统计周期（矩阵的一列） */
interface StatPeriod {
  /** 周期标识 */
  key: string;
  /** 列头文案 */
  label: string;
  /** 周期起（yyyy-MM-dd） */
  start: string;
  /** 周期止（yyyy-MM-dd） */
  end: string;
}

/** 矩阵行 */
interface MatrixRow {
  /** 行标识（提交人 id） */
  key: string;
  /** 姓名 */
  name: string;
  /** 各周期的提交状态（key = 周期 key） */
  cells: Record<string, boolean>;
  /** 完成率（百分数） */
  finishRate: number;
}

defineOptions({ name: 'CrmStatReportDomainReport' });

const router = useRouter();
const userOptions = useCrmUserOptions();

/** 报告类型 */
const reportType = ref<ReportType>('daily');
/** 周期锚点：日报=某周一，周报=某月 1 号，月报=某年 1 月 1 号 */
const anchor = ref<Date>(mondayOf(new Date()));
/** 后端返回的报告列表 */
const reports = ref<CrmWorkReport[]>([]);
/** 加载中 */
const loading = ref(false);
/** 当前页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);

/** 日期 → yyyy-MM-dd */
function toDateText(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 取某天所在周的周一 */
function mondayOf(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
}

/**
 * ISO 周数（周一为一周之首）。
 *
 * 20261028-chenweihua：把日期挪到本周的周四再算 ——
 * ISO 周数由「周四落在哪一年」决定，跨年周才不会出现差一周。
 */
function isoWeekOf(date: Date): number {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  target.setUTCDate(target.getUTCDate() - ((target.getUTCDay() + 6) % 7) + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3);
  const days = Math.round((target.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return 1 + days;
}

/** 日报周期：选中周里的 7 天 */
function dailyPeriods(start: Date): StatPeriod[] {
  const weekDayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  return weekDayNames.map((name, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    const text = toDateText(date);
    return { key: text, label: `${name} ${date.getMonth() + 1}/${date.getDate()}`, start: text, end: text };
  });
}

/** 周报周期：选中月里与该月有交集的每一周 */
function weeklyPeriods(month: Date): StatPeriod[] {
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const periods: StatPeriod[] = [];
  let cursor = mondayOf(new Date(month.getFullYear(), month.getMonth(), 1));
  while (cursor <= lastDay) {
    const end = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 6);
    periods.push({
      key: toDateText(cursor),
      label: `第${isoWeekOf(cursor)}周 ${cursor.getMonth() + 1}/${cursor.getDate()}-${end.getMonth() + 1}/${end.getDate()}`,
      start: toDateText(cursor),
      end: toDateText(end)
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 7);
  }
  return periods;
}

/** 月报周期：选中年的 12 个月 */
function monthlyPeriods(year: Date): StatPeriod[] {
  return Array.from({ length: 12 }, (_item, index) => {
    const start = new Date(year.getFullYear(), index, 1);
    const end = new Date(year.getFullYear(), index + 1, 0);
    return {
      key: `${year.getFullYear()}-${String(index + 1).padStart(2, '0')}`,
      label: `${index + 1}月`,
      start: toDateText(start),
      end: toDateText(end)
    };
  });
}

/** 当前报告类型下的统计周期 */
const periods = computed<StatPeriod[]>(() => {
  if (reportType.value === 'daily') return dailyPeriods(anchor.value);
  if (reportType.value === 'weekly') return weeklyPeriods(anchor.value);
  return monthlyPeriods(anchor.value);
});

/** 周期导航标题 */
const periodTitle = computed(() => {
  if (reportType.value === 'daily') return `${anchor.value.getFullYear()}年第${isoWeekOf(anchor.value)}周`;
  if (reportType.value === 'weekly') return `${anchor.value.getFullYear()}年${anchor.value.getMonth() + 1}月`;
  return `${anchor.value.getFullYear()}年`;
});

/** 周期导航：前后翻一页 */
function shiftPeriod(step: number): void {
  const current = anchor.value;
  if (reportType.value === 'daily') {
    anchor.value = new Date(current.getFullYear(), current.getMonth(), current.getDate() + step * 7);
    return;
  }
  if (reportType.value === 'weekly') {
    anchor.value = new Date(current.getFullYear(), current.getMonth() + step, 1);
    return;
  }
  anchor.value = new Date(current.getFullYear() + step, 0, 1);
}

/** 人员名单：人员选择组件（自己与可视下属）+ 本期实际提交过的人 */
const people = computed(() => {
  const map = new Map<string, string>();
  userOptions.options.value.forEach(item => map.set(item.value, item.name));
  reports.value.forEach(report => {
    const id = report.submitterId;
    if (id && !map.has(id)) map.set(id, report.submitterName ?? id);
  });
  return map;
});

/** 提交人 id → 已提交的周期 key */
const submitted = computed(() => {
  const map = new Map<string, Set<string>>();
  const list = periods.value;
  reports.value.forEach(report => {
    const id = report.submitterId;
    if (!id || !report.submitTime) return;
    const period = list.find(item => report.submitTime >= item.start && report.submitTime <= `${item.end} 23:59:59`);
    if (!period) return;
    const set = map.get(id) ?? new Set<string>();
    set.add(period.key);
    map.set(id, set);
  });
  return map;
});

/** 矩阵行 */
const matrixRows = computed<MatrixRow[]>(() => {
  const list = periods.value;
  return [...people.value.entries()].map(([id, name]) => {
    const done = submitted.value.get(id) ?? new Set<string>();
    const cells: Record<string, boolean> = {};
    list.forEach(period => {
      cells[period.key] = done.has(period.key);
    });
    const finishRate = list.length ? Math.round((done.size / list.length) * 100) : 0;
    return { key: id, name, cells, finishRate };
  });
});

/** 当前页的矩阵行 */
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return matrixRows.value.slice(start, start + pageSize.value);
});

/** 表格列 */
const columns = computed<DataTableColumns<MatrixRow>>(() => {
  const list: DataTableColumns<MatrixRow> = [{ title: '姓名', key: 'name', width: 140, fixed: 'left' }];
  periods.value.forEach(period => {
    list.push({
      title: period.label,
      key: period.key,
      width: 130,
      render: row =>
        h(
          NTag,
          { type: row.cells[period.key] ? 'success' : 'error', size: 'small', bordered: false },
          {
            default: () => (row.cells[period.key] ? '已提交' : '未提交')
          }
        )
    });
  });
  list.push({
    title: '完成率',
    key: 'finishRate',
    width: 100,
    align: 'right',
    render: row => `${row.finishRate}%`
  });
  return list;
});

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  const list = periods.value;
  const start = list[0]?.start ?? '';
  const end = list[list.length - 1]?.end ?? '';
  try {
    reports.value = await crmWorkReportApi.list({
      reportType: reportType.value,
      dateStart: start,
      dateEnd: end,
      scope: 'subordinate'
    });
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 切换报告类型：周期锚点重置到当前周期 */
function handleTypeChange(type: ReportType): void {
  reportType.value = type;
  const now = new Date();
  if (type === 'daily') anchor.value = mondayOf(now);
  else if (type === 'weekly') anchor.value = new Date(now.getFullYear(), now.getMonth(), 1);
  else anchor.value = new Date(now.getFullYear(), 0, 1);
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 周期翻页 */
function handleShift(step: number): void {
  shiftPeriod(step);
  page.value = 1;
  loadData().catch(() => undefined);
}

onMounted(() => {
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="报告统计" description="按报告类型与周期看每个人的报告提交情况">
    <!-- 工作报告页签（前三项是列表页的视图，报告统计是本页） -->
    <div class="crm-report-stat__tabs">
      <NButton v-for="tab in LIST_TABS" :key="tab.label" size="small" @click="router.push(tab.path)">
        {{ tab.label }}
      </NButton>
      <NButton size="small" type="primary">报告统计</NButton>
    </div>

    <!-- 报告类型页签 + 周期导航 -->
    <div class="crm-report-stat__toolbar">
      <NSpace :size="8" align="center">
        <NButton
          v-for="tab in TYPE_TABS"
          :key="tab.value"
          size="small"
          :type="reportType === tab.value ? 'primary' : 'default'"
          @click="handleTypeChange(tab.value)"
        >
          {{ tab.label }}
        </NButton>
      </NSpace>

      <NSpace :size="8" align="center">
        <NButton size="small" @click="handleShift(-1)">‹</NButton>
        <NText class="crm-report-stat__period">{{ periodTitle }}</NText>
        <NButton size="small" @click="handleShift(1)">›</NButton>
      </NSpace>
    </div>

    <NAlert type="info" :bordered="false" class="crm-report-stat__notice">
      报告提交统计后端没有提供聚合端点，本页取该周期的工作报告列表后按「人 × 周期」透视；
      人员名单来自人员选择组件（自己与可视下属），不等于全公司名单。
    </NAlert>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="pageRows"
      :loading="loading"
      :pagination="false"
      :row-key="(row: MatrixRow) => row.key"
      :scroll-x="1200 + periods.length * 130"
    >
      <template #empty>
        <NEmpty description="该周期没有工作报告" size="small" />
      </template>
    </NDataTable>

    <CrmStatPagination
      :page="page"
      :page-size="pageSize"
      :item-count="matrixRows.length"
      @update:page="(v: number) => (page = v)"
      @update:page-size="(v: number) => (pageSize = v)"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-report-stat__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-report-stat__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.crm-report-stat__period {
  min-width: 120px;
  text-align: center;
  font-weight: 600;
}

.crm-report-stat__notice {
  margin-bottom: 12px;
  font-size: 12px;
}
</style>

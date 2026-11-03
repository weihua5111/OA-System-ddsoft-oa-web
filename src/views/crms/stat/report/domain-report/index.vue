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
 * 20261028-chenweihua：顶部三个页签（提交给我的 / 我提交的 / 我下属的）是工作报告列表页的视角，
 * 点过去跳列表页；列表页不接收页签入参，三个入口落点相同。
 *
 * 20261028-chenweihua：数据来自工作报告列表接口（/crm/work-report/page）——
 * 后端没有「报告提交统计」聚合端点，这里取该周期的报告后在页面上按人 × 周期透视。
 * 人员名单取自人员选择组件（自己与可视下属），所以名单范围取决于该组件返回了什么，
 * 这一点在页面上写明，不假装是全公司名单。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/crms';
import type { CrmWorkReport } from '@/types/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatPagination from '@/views/crms/stat/components/CrmStatPagination.vue';
import CrmWorkReportModal from '@/views/crms/stat/report/components/CrmWorkReportModal.vue';
import { crmScrollX } from '@/views/crms/utils/column';

/** 报告类型 */
type ReportType = 'daily' | 'weekly' | 'monthly';

/** 报告类型页签（原型：日报 / 周报 / 月报） */
const TYPE_TABS: { label: string; value: ReportType }[] = [
  { label: '日报', value: 'daily' },
  { label: '周报', value: 'weekly' },
  { label: '月报', value: 'monthly' }
];

/**
 * 顶部页签（原型：提交给我的 / 我提交的 / 我下属的 / 报告统计）。
 *
 * 20261028-chenweihua：前三个是工作报告列表页的视角，点过去跳列表页；
 * 列表页没有接收页签的入参，三个入口落点相同 —— 这条限制在交付说明里写明。
 *
 * 20261031-chenweihua（BP-13）：后端有了 `relation` 入参，三个页签就能真的分开了 ——
 * 页签跳转时把 relation 带过去，列表页据此落到对应的那一档。
 * 此前三个入口落点完全一样，页签切了等于没切。
 */
const TOP_TABS = [
  { key: 'pending', label: '提交给我的', relation: 'received' },
  { key: 'mine', label: '我提交的', relation: 'submitted' },
  { key: 'subordinate', label: '我下属的', relation: 'subordinate' }
];

/** 一个统计周期（矩阵的一列） */
interface StatPeriod {
  /** 周期标识 */
  key: string;
  /** 完整标题（工具提示用） */
  label: string;
  /** 表头第一行（周几 / 第几周 / 几月） */
  weekday: string;
  /** 表头第二行（几月几号 / 区间） */
  short: string;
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
/** 人员名单（自己与可视下属） */
const userOptions = ref<CrmPickerOption[]>([]);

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
/** 「写工作报告」弹窗是否打开（原型《报告统计》右上角有这个入口） */
const reportModalShow = ref(false);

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
    const short = `${date.getMonth() + 1}/${date.getDate()}`;
    return { key: text, label: `${name} ${short}`, weekday: name, short, start: text, end: text };
  });
}

/** 周报周期：选中月里与该月有交集的每一周 */
function weeklyPeriods(month: Date): StatPeriod[] {
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const periods: StatPeriod[] = [];
  let cursor = mondayOf(new Date(month.getFullYear(), month.getMonth(), 1));
  while (cursor <= lastDay) {
    const end = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 6);
    const weekNo = isoWeekOf(cursor);
    const short = `${cursor.getMonth() + 1}/${cursor.getDate()}-${end.getMonth() + 1}/${end.getDate()}`;
    periods.push({
      key: toDateText(cursor),
      label: `第${weekNo}周 ${short}`,
      weekday: `第${weekNo}周`,
      short,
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
    const short = `${index + 1}/1-${index + 1}/${end.getDate()}`;
    return {
      key: `${year.getFullYear()}-${String(index + 1).padStart(2, '0')}`,
      label: `${index + 1}月`,
      weekday: `${index + 1}月`,
      short,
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
  userOptions.value.forEach(item => map.set(item.value, item.name ?? item.label));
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
    const submitTime = report.submitTime;
    if (!id || !submitTime) return;
    const period = list.find(item => submitTime >= item.start && submitTime <= `${item.end} 23:59:59`);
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

/** 表格列：姓名 | 周期列（表头两行：周几在上、日期在下）| 完成率 */
const columns = computed<DataTableColumns<MatrixRow>>(() => {
  const list: DataTableColumns<MatrixRow> = [{ title: '姓名', key: 'name', width: 140, fixed: 'left' }];
  periods.value.forEach(period => {
    list.push({
      key: period.key,
      width: 130,
      align: 'center',
      // 20261029-chenweihua：表头两行（周几在上、日期在下），与原型的列头一致。
      //   Naive UI 没有 renderHeader 这个字段 —— 自定义表头只能用函数式 title
      //   （TableColumnTitle = string | ((column: TableBaseColumn) => VNodeChild)）。
      //   写成 renderHeader 编译期不报错（map 里推出来的对象不做多余属性检查），
      //   但运行期被静默忽略，表头就只剩一行。
      title: () =>
        h(
          NSpace,
          { size: 0, vertical: true, align: 'center' },
          {
            default: () => [
              h('span', { style: 'font-weight:600' }, { default: () => period.weekday }),
              h('span', null, { default: () => period.short })
            ]
          }
        ),
      render: row =>
        h(
          NTag,
          { type: row.cells[period.key] ? 'success' : 'error', size: 'small', bordered: false },
          {
            icon: () => h('span', row.cells[period.key] ? '✓' : '!'),
            default: () => (row.cells[period.key] ? '已提交' : '未提交')
          }
        )
    });
  });
  list.push({
    title: '完成率',
    key: 'finishRate',
    width: 100,
    align: 'center',
    render: row => `${row.finishRate}%`
  });
  return list;
});

/** 取数 */
/** 写完工作报告后刷新统计矩阵 */
function handleReportSaved(): void {
  loadData().catch(() => undefined);
}

async function loadData(): Promise<void> {
  loading.value = true;
  const list = periods.value;
  const start = list[0]?.start ?? '';
  const end = list[list.length - 1]?.end ?? '';
  try {
    // 20261028-chenweihua：统计要覆盖整段周期，取一次上限条数拿全量 ——
    // 分页取会漏掉后面几页的人，完成率就成了「第一页的完成率」。
    const res = await crmWorkReportApi.page({
      pageNum: 1,
      pageSize: 200,
      reportType: reportType.value,
      dateStart: start,
      dateEnd: end,
      scope: 'subordinate'
    });
    reports.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 切换报告类型：周期锚点重置到当前周期 */
function handleTypeChange(value: string | number | null): void {
  const type = value as ReportType;
  reportType.value = type;
  const now = new Date();
  if (type === 'daily') anchor.value = mondayOf(now);
  else if (type === 'weekly') anchor.value = new Date(now.getFullYear(), now.getMonth(), 1);
  else anchor.value = new Date(now.getFullYear(), 0, 1);
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 顶部页签：前三个跳工作报告列表页（带上 relation 落到对应那一档），「报告统计」是本页 */
function handleTopTabChange(key: string): void {
  if (key === 'stat') return;
  const tab = TOP_TABS.find(item => item.key === key);
  router.push({ path: '/crms/office/work-report', query: { relation: tab?.relation ?? '' } });
}

/** 周期翻页 */
function handleShift(step: number): void {
  shiftPeriod(step);
  page.value = 1;
  loadData().catch(() => undefined);
}

onMounted(() => {
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261028-chenweihua：失败已冒泡，人员名单暂时为空（表里只剩库里出现过的人）。
    });
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="报告统计" description="按报告类型与周期看每个人的报告提交情况">
    <template #extra>
      <NButton size="small" type="primary" @click="reportModalShow = true">写工作报告</NButton>
    </template>

    <!-- 原型的顶部页签：提交给我的 / 我提交的 / 我下属的 / 报告统计（本页选中） -->
    <NTabs type="line" value="stat" class="crm-report-stat__tabs" @update:value="handleTopTabChange">
      <NTabPane v-for="tab in TOP_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
      <NTabPane name="stat">
        <template #tab>报告统计</template>
      </NTabPane>
    </NTabs>

    <!-- 报告类型切换 + 周期导航（周期标题居中，翻页按钮在最右，与原型一致） -->
    <div class="crm-report-stat__toolbar">
      <NRadioGroup :value="reportType" size="small" @update:value="handleTypeChange">
        <NRadioButton v-for="tab in TYPE_TABS" :key="tab.value" :value="tab.value">
          {{ tab.label }}
        </NRadioButton>
      </NRadioGroup>

      <NText class="crm-report-stat__period">{{ periodTitle }}</NText>

      <NSpace :size="8" align="center" class="crm-report-stat__nav">
        <NButton size="small" @click="handleShift(-1)">‹</NButton>
        <NButton size="small" @click="handleShift(1)">›</NButton>
      </NSpace>
    </div>

    <!--
      20261030-chenweihua：原型的月视图演示的是 2019 年 4 月，
      本页按当前月份算真实周期，所以把原型的基准月标出来 ——
      否则用户看到的月份和原型对不上，不知道版式该怎么读。
    -->
    <NText v-if="reportType === 'monthly'" depth="3" class="crm-report-stat__baseline">
      原型的月视图基准月：2019年4月
    </NText>

    <NAlert type="info" :bordered="false" class="crm-report-stat__notice">
      报告提交统计后端没有提供聚合端点，本页取该周期的工作报告列表后按「人 × 周期」透视；
      人员名单来自人员选择组件（自己与可视下属），不等于全公司名单。
    </NAlert>

    <NDataTable
      size="small"
      :columns="columns"
      :data="pageRows"
      :loading="loading"
      :pagination="false"
      :row-key="(row: MatrixRow) => row.key"
      :scroll-x="crmScrollX(columns)"
    >
      <template #empty>
        <NEmpty description="该周期没有工作报告" size="small" />
      </template>
    </NDataTable>

    <CrmWorkReportModal
      :show="reportModalShow"
      @update:show="v => (reportModalShow = v)"
      @success="handleReportSaved"
    />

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
  margin-bottom: 12px;
}

.crm-report-stat__toolbar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.crm-report-stat__period {
  min-width: 120px;
  text-align: center;
  font-weight: 600;
}

.crm-report-stat__nav {
  justify-self: end;
}

.crm-report-stat__notice {
  margin-bottom: 12px;
  font-size: 12px;
}
</style>

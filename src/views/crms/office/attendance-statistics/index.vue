<script setup lang="ts">
/**
 * 考勤统计（结构级 1:1 对齐原型《考勤统计》）
 *
 * 20261027-chenweihua：原型的版面 = 筛选行（选择部门 / 选择人员 / 月份）→
 * 一张「人 × 当月每一天」的宽表（每天一个色点）→ 操作列「统计」→
 * 点开后是「某人某月考勤统计」面板（正常 / 请假 / 出差 / 缺卡 / 迟到 / 早退 / 工作时长 / 平均每天）
 * → 表格下方是色点图例（正常 / 请假 / 出差 / 异常）。
 *
 * <p>20261031-chenweihua：后端补齐了**管理端全员查询**端点
 * `GET /attendance/admin/userSummaries`（按部门 / 人员 + 日期区间取数），
 * 一次返回全员每天的状态与每个人的汇总，这一页改接这个新端点：
 * - 表格行 = 人员目录（CRM 人员目录）∪ 接口返回的人，按 userId 合并，
 *   接口返回的姓名 / 部门优先（目录只负责补足接口没返回的人）；
 * - 每天一列的色点取该人当天 `days[]` 里的状态；
 * - 「统计」面板改用**该行**的汇总数字，不再调「当前登录人」的统计接口。
 */
import { computed, h, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchAttendanceUserSummaries } from '@/service/api/modules/attendance';
import type {
  AttendanceUserDayItem,
  AttendanceUserSummary,
  AttendanceUserSummaryQuery
} from '@/service/api/modules/attendance';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { crmScrollX } from '@/views/crms/utils/column';

defineOptions({ name: 'CrmOfficeAttendanceStatistics' });

/**
 * 一天的考勤状态。
 *
 * 20261031-chenweihua：原型图例里的「请假 / 出差」在宿主考勤里**没有数据源**
 * （属请假 / 出差审批，不在考勤表里），接口给的状态只有 正常 / 迟到 / 早退 / 异常，
 * 所以色点状态只保留 normal / abnormal 两种，null = 当天没有记录。
 */
type DayStatus = 'normal' | 'abnormal' | null;

/** 表格行 */
interface StatsRow {
  key: string;
  name: string;
  deptId: string | null;
  deptName: string;
  /** 与当月天数等长的状态数组 */
  cells: DayStatus[];
  /** 该行的汇总（接口没返回这个人时为 null） */
  summary: AttendanceUserSummary | null;
}

const loading = ref(false);
const monthStart = ref('');
const userOptions = ref<CrmPickerOption[]>([]);
/** 管理端全员汇总（接口原样数据） */
const summaries = ref<AttendanceUserSummary[]>([]);
const page = ref(1);
const pageSize = ref(10);

/** 筛选：部门 / 人员 */
const filters = ref({
  deptId: null as string | null,
  userId: null as string | null
});

/** 统计面板 */
const panelShow = ref(false);
const panelTitle = ref('');
const panelSummary = ref<AttendanceUserSummary | null>(null);

const STATUS_COLORS: Record<'normal' | 'leave' | 'business' | 'abnormal', string> = {
  normal: '#18a058',
  leave: '#2080f0',
  business: '#f0a020',
  abnormal: '#d03050'
};

/**
 * 图例（原型表格下方）。
 *
 * 20261031-chenweihua：「请假 / 出差」按原型保留在图例里，
 * 但宿主考勤表里没有这两种记录，页面上永远画不出这两个颜色的点，
 * 所以在图例上直接标注「考勤表无此数据」，免得让人以为漏了颜色。
 */
const legendItems = [
  { key: 'normal', label: '正常', color: STATUS_COLORS.normal, note: '' },
  { key: 'leave', label: '请假', color: STATUS_COLORS.leave, note: '考勤表无此数据' },
  { key: 'business', label: '出差', color: STATUS_COLORS.business, note: '考勤表无此数据' },
  { key: 'abnormal', label: '异常', color: STATUS_COLORS.abnormal, note: '' }
];

function parseDate(value: string): Date {
  const parts = value.split('-').map(part => Number(part));
  return new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1);
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 月份标题：「2026年10月」 */
const monthTitle = computed(() => {
  if (!monthStart.value) return '';
  const date = parseDate(monthStart.value);
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
});

/** 当月天数 */
const dayCount = computed(() => {
  if (!monthStart.value) return 30;
  const start = parseDate(monthStart.value);
  return new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
});

/** 记一个部门（部门 id 与名称都齐全才收） */
function putDept(
  map: Map<string, string>,
  deptId: string | null | undefined,
  deptName: string | null | undefined
): void {
  if (!deptId || !deptName) return;
  map.set(String(deptId), deptName);
}

/** 部门选项（人员目录 + 接口返回，两边都可能有部门） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => putDept(map, item.deptId, item.deptName));
  summaries.value.forEach(item => putDept(map, item.deptId, item.deptName));
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** userId → 汇总 */
const summaryMap = computed(() => {
  const map = new Map<string, AttendanceUserSummary>();
  summaries.value.forEach(item => map.set(String(item.userId), item));
  return map;
});

/** userId →（当月第几天 → 当天记录） */
const dayMapByUser = computed(() => {
  const map = new Map<string, Map<number, AttendanceUserDayItem>>();
  summaries.value.forEach(item => {
    const days = new Map<number, AttendanceUserDayItem>();
    (item.days ?? []).forEach(day => {
      const dayNo = Number(day.checkDate.slice(8, 10));
      if (dayNo) days.set(dayNo, day);
    });
    map.set(String(item.userId), days);
  });
  return map;
});

/**
 * 当天的记录 → 色点状态。
 *
 * 20261031-chenweihua：接口给的状态只有 正常 / 迟到 / 早退 / 异常，
 * 「正常」是绿，其余都是异常色（红）；缺卡（absent === true）也算异常。
 * absent 为 null 只代表「当天没有缺卡记录」，不能当成缺卡，也不能当别的语义。
 */
function resolveDayStatus(day: AttendanceUserDayItem | undefined): DayStatus {
  if (!day) return null;
  if (day.absent === true) return 'abnormal';
  return day.status === '正常' ? 'normal' : 'abnormal';
}

/** 组装一行的来源：接口汇总优先，人员目录补足 */
interface RowSource {
  userId: string;
  /** 人员目录里的姓名 */
  name: string;
  deptId: string | null;
  deptName: string | null;
  summary: AttendanceUserSummary | null;
}

/** 组装一行：接口汇总优先，人员目录补足 */
function buildRow(source: RowSource): StatsRow {
  const days = dayMapByUser.value.get(source.userId) ?? new Map<number, AttendanceUserDayItem>();
  const cells: DayStatus[] = [];
  for (let day = 1; day <= dayCount.value; day += 1) {
    cells.push(resolveDayStatus(days.get(day)));
  }
  return {
    key: source.userId,
    name: source.summary?.userName || source.name,
    deptId: source.summary?.deptId || source.deptId,
    deptName: source.summary?.deptName || source.deptName || '—',
    cells,
    summary: source.summary
  };
}

/**
 * 表格行 = 人员目录 ∪ 接口返回的人。
 *
 * 20261031-chenweihua：接口只返回**有打卡 / 缺卡记录**的人，
 * 目录里的人若没被接口返回，说明这段时间没有考勤记录，格子留「—」。
 */
const mergedRows = computed<StatsRow[]>(() => {
  const rows: StatsRow[] = [];
  const seen = new Set<string>();
  userOptions.value.forEach(item => {
    seen.add(item.value);
    rows.push(
      buildRow({
        userId: item.value,
        name: item.name ?? item.label,
        deptId: item.deptId ?? null,
        deptName: item.deptName ?? null,
        summary: summaryMap.value.get(item.value) ?? null
      })
    );
  });
  summaries.value.forEach(item => {
    const userId = String(item.userId);
    if (seen.has(userId)) return;
    seen.add(userId);
    rows.push(
      buildRow({
        userId,
        name: item.userName,
        deptId: item.deptId ?? null,
        deptName: item.deptName ?? null,
        summary: item
      })
    );
  });
  return rows;
});

/** 客户端筛选（部门 / 人员筛选已同时传给后端，这里再收一遍保证两边口径一致） */
function matchFilter(row: StatsRow): boolean {
  if (filters.value.deptId && row.deptId !== filters.value.deptId) return false;
  if (filters.value.userId && row.key !== filters.value.userId) return false;
  return true;
}

/** 筛选后的行 */
const allRows = computed(() => mergedRows.value.filter(matchFilter));

/** 分页后的行 */
const rows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return allRows.value.slice(start, start + pageSize.value);
});

/** 列：姓名 / 所属部门 / 每天一列 / 操作 */
const columns = computed<DataTableColumns<StatsRow>>(() => {
  const dayColumns: DataTableColumns<StatsRow> = [];
  for (let day = 1; day <= dayCount.value; day += 1) {
    dayColumns.push({
      title: String(day),
      key: `day-${day}`,
      width: 42,
      align: 'center',
      render: (row: StatsRow) => {
        const status = row.cells[day - 1];
        if (!status) return h('span', null, { default: () => '—' });
        return h('span', {
          style: {
            display: 'inline-block',
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: STATUS_COLORS[status]
          }
        });
      }
    });
  }
  return [
    { title: '姓名', key: 'name', width: 120, fixed: 'left' },
    { title: '所属部门', key: 'deptName', width: 140, fixed: 'left' },
    ...dayColumns,
    {
      title: '操作',
      key: 'actions',
      width: 90,
      fixed: 'right',
      render: (row: StatsRow) =>
        h('a', { class: 'crm-attendance-statistics__link', onClick: () => openPanel(row) }, '统计')
    }
  ];
});

/** 查询参数：当月区间（1 号 ~ 最后一天）+ 当前筛选 */
function buildQuery(): AttendanceUserSummaryQuery {
  const start = parseDate(monthStart.value);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  const query: AttendanceUserSummaryQuery = {
    startDate: formatDate(start),
    endDate: formatDate(end)
  };
  if (filters.value.deptId) query.deptId = filters.value.deptId;
  if (filters.value.userId) query.userId = filters.value.userId;
  return query;
}

async function loadData(): Promise<void> {
  if (!monthStart.value) return;
  loading.value = true;
  try {
    summaries.value = (await fetchAttendanceUserSummaries(buildQuery())) ?? [];
  } catch {
    // 20261027-chenweihua：请求层已冒泡，表格保持上一次的数据。
  } finally {
    loading.value = false;
  }
}

/** 打开某人某月的考勤统计面板（数据取该行自带的汇总，不再单独请求） */
function openPanel(row: StatsRow): void {
  panelTitle.value = `${monthTitle.value} ${row.name}考勤统计`;
  panelSummary.value = row.summary;
  panelShow.value = true;
}

function shiftMonth(offset: number): void {
  const start = parseDate(monthStart.value);
  monthStart.value = formatDate(new Date(start.getFullYear(), start.getMonth() + offset, 1));
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { deptId: null, userId: null };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

/** 'HH:mm:ss' → 当天的第几分钟 */
function toMinutes(value: string): number | null {
  const parts = value.split(':');
  if (parts.length < 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

/** 上下班打卡时间差（分钟）；任一端没有打卡记录返回 null */
function punchDiffMinutes(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === null || to === null) return null;
  return to - from;
}

/**
 * 打卡时长合计（分钟）。
 *
 * 20261031-chenweihua：宿主接口**没有**工作时长字段，只有每天的上下班打卡时间。
 * 这里按接口真实给的 checkInTime / checkOutTime 逐天相减累加，
 * 只统计「上、下班都打卡」的日子；不扣休息时间（接口没给作息规则），
 * 所以面板上写明口径，不当成标准工时用。
 */
function calcPunchMinutes(summary: AttendanceUserSummary | null): number | null {
  if (!summary) return null;
  let total = 0;
  let counted = 0;
  summary.days?.forEach(day => {
    const minutes = punchDiffMinutes(day.checkInTime, day.checkOutTime);
    if (minutes === null) return;
    total += minutes;
    counted += 1;
  });
  return counted > 0 ? total : null;
}

/** 分钟 → 「x小时y分钟」 */
function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${hours}小时${minutes}分钟`;
}

/**
 * 统计面板里的行（原型：考勤类型 / 考勤统计）
 *
 * 20261031-chenweihua：每项都只用接口真实给的字段；
 * 请假 / 出差在考勤表里没有数据源，固定「—」并写明原因；
 * 「平均每天」分母不明确（接口不给应到 / 出勤天数），不做估算。
 */
const panelItems = computed(() => {
  const summary = panelSummary.value;
  const punchMinutes = calcPunchMinutes(summary);
  return [
    { label: '正常', value: summary ? `${summary.normalDays}天` : '—', note: '' },
    { label: '请假', value: '—', note: '宿主考勤表没有请假记录（请假走审批流）' },
    { label: '出差', value: '—', note: '宿主考勤表没有出差记录（出差走审批流）' },
    { label: '缺卡', value: summary ? `${summary.absentDays}天` : '—', note: '' },
    {
      label: '迟到',
      value: summary ? `${summary.lateDays}次（累计${summary.totalLateMinutes}分钟）` : '—',
      note: ''
    },
    {
      label: '早退',
      value: summary ? `${summary.earlyLeaveDays}次（累计${summary.totalEarlyLeaveMinutes}分钟）` : '—',
      note: ''
    },
    {
      label: '工作时长',
      value: punchMinutes === null ? '—' : formatMinutes(punchMinutes),
      note: '接口无工作时长字段；此值为每天「下班打卡 − 上班打卡」的累加（仅上下班都打卡的日子，未扣休息时间）'
    },
    { label: '平均每天', value: '—', note: '接口未给应到 / 出勤天数，分母不明确，不做估算' }
  ];
});

onMounted(() => {
  const now = new Date();
  monthStart.value = formatDate(new Date(now.getFullYear(), now.getMonth(), 1));
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
      return loadData();
    })
    .catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="考勤统计" description="按人查看当月每天的出勤状态与考勤汇总">
    <NSpace :size="8" align="center" :wrap="true" class="crm-attendance-statistics__filter">
      <NSelect
        :value="filters.deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-attendance-statistics__item"
        @update:value="v => (filters.deptId = v)"
      />
      <NSelect
        :value="filters.userId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-attendance-statistics__item"
        @update:value="v => (filters.userId = v)"
      />
      <NSpace :size="8" align="center">
        <NButton size="small" @click="shiftMonth(-1)">‹</NButton>
        <span class="crm-attendance-statistics__month">{{ monthTitle }}</span>
        <NButton size="small" @click="shiftMonth(1)">›</NButton>
      </NSpace>
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-attendance-statistics__tip">
      色点来自管理端全员考勤汇总接口（按所选部门 / 人员与月份区间取数）；
      格子显示「—」表示该人当天没有打卡或缺卡记录（人员目录里有、但这段时间没有任何考勤记录的人整行都是「—」）。
    </NAlert>

    <NDataTable
      class="crm-attendance-statistics__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="(row: StatsRow) => row.key"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
    />

    <div class="crm-attendance-statistics__legend">
      <NSpace :size="16" align="center">
        <span v-for="item in legendItems" :key="item.key" class="crm-attendance-statistics__legend-item">
          <span class="crm-attendance-statistics__dot" :style="{ background: item.color }" />
          {{ item.label }}
          <span v-if="item.note" class="crm-attendance-statistics__legend-note">{{ item.note }}</span>
        </span>
      </NSpace>
    </div>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="allRows.length"
      :selected-count="0"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <NModal
      :show="panelShow"
      preset="card"
      :style="{ width: '760px', maxHeight: '85vh' }"
      class="crm-attendance-statistics__panel"
      :title="panelTitle"
      :bordered="false"
      @update:show="v => (panelShow = v)"
    >
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="考勤类型">考勤统计</NDescriptionsItem>
        <NDescriptionsItem v-for="item in panelItems" :key="item.label" :label="item.label">
          <div>
            {{ item.value }}
            <div v-if="item.note" class="crm-attendance-statistics__panel-note">{{ item.note }}</div>
          </div>
        </NDescriptionsItem>
      </NDescriptions>
      <NAlert type="info" :bordered="false" size="small" class="crm-attendance-statistics__tip">
        数据来自管理端全员考勤汇总接口（/attendance/admin/userSummaries），按所选月份区间取该人的真实打卡记录；
        「请假与出差」在宿主考勤表里没有数据源，固定显示「—」。
      </NAlert>
    </NModal>
  </CrmPageShell>
</template>

<style scoped>
.crm-attendance-statistics__filter {
  margin-bottom: 12px;
}

.crm-attendance-statistics__item {
  width: 180px;
}

.crm-attendance-statistics__month {
  min-width: 96px;
  text-align: center;
  font-weight: 600;
}

.crm-attendance-statistics__tip {
  margin-bottom: 12px;
}

.crm-attendance-statistics__table {
  margin-top: 12px;
}

.crm-attendance-statistics__legend {
  margin-top: 12px;
}

.crm-attendance-statistics__legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.crm-attendance-statistics__legend-note {
  color: var(--text-3);
  font-size: 12px;
}

.crm-attendance-statistics__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.crm-attendance-statistics__panel-note {
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.5;
}

.crm-attendance-statistics__link {
  cursor: pointer;
  color: #2080f0;
}
</style>

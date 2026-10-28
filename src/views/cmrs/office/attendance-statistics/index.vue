<script setup lang="ts">
/**
 * 考勤统计（结构级 1:1 对齐原型《考勤统计》）
 *
 * 20261027-chenweihua：原型的版面 = 筛选行（选择部门 / 选择人员 / 月份）→
 * 一张「人 × 当月每一天」的宽表（每天一个色点）→ 操作列「统计」→
 * 点开后是「某人某月考勤统计」面板（正常 / 请假 / 出差 / 缺卡 / 迟到 / 早退 / 工作时长 / 平均每天）
 * → 表格下方是色点图例（正常 / 请假 / 出差 / 异常）。
 *
 * <p>20261027-chenweihua：**后端只提供「当前登录人」的考勤记录与统计接口**
 * （`/attendance/monthRecords`、`/attendance/statistics` 都是按登录人取数），
 * 没有「按部门 / 按人员查所有人的考勤」的管理端接口。
 * 所以这一页：
 * - 人员与部门两列是真实的人员目录；
 * - **当前登录人自己那一行**按真实打卡记录打点；
 * - 其他人的格子显示「—」，并在页面上写明缺的是哪个接口（BP 包）。
 * 硬把别人的格子也涂上色点，就是拿假数据冒充考勤数据。
 */
import { computed, h, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchAttendanceStatistics, fetchMonthRecords } from '@/service/api/modules/attendance';
import type { AttendanceMonthRecord, AttendanceStatistics } from '@/service/api/modules/attendance';
import { useAuthStore } from '@/store/modules/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';

defineOptions({ name: 'CrmOfficeAttendanceStatistics' });

/** 一天的考勤状态 */
type DayStatus = 'normal' | 'leave' | 'business' | 'abnormal' | null;

/** 统计行 */
interface StatsRow {
  key: string;
  name: string;
  deptName: string;
  /** 与当月天数等长的状态数组 */
  cells: DayStatus[];
}

const authStore = useAuthStore();
const currentUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));

const loading = ref(false);
const monthStart = ref('');
const userOptions = ref<CrmPickerOption[]>([]);
const myRecords = ref<AttendanceMonthRecord[]>([]);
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
const panelStats = ref<AttendanceStatistics | null>(null);

const STATUS_COLORS: Record<'normal' | 'leave' | 'business' | 'abnormal', string> = {
  normal: '#18a058',
  leave: '#2080f0',
  business: '#f0a020',
  abnormal: '#d03050'
};

/** 图例（原型表格下方） */
const legendItems = [
  { key: 'normal', label: '正常' },
  { key: 'leave', label: '请假' },
  { key: 'business', label: '出差' },
  { key: 'abnormal', label: '异常' }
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

/** 部门选项（从人员目录去重） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 我自己这个月的记录 → 每天的状态 */
const myStatusByDay = computed(() => {
  const map = new Map<number, DayStatus>();
  myRecords.value.forEach(record => {
    const day = Number(record.checkInDate.slice(8, 10));
    if (!day) return;
    const status: DayStatus = record.status === '正常' ? 'normal' : 'abnormal';
    // 一天两条记录（上班 + 下班）：任一条异常，这天就算异常
    const exist = map.get(day);
    if (exist === 'abnormal' || status === 'abnormal') map.set(day, 'abnormal');
    else if (!exist) map.set(day, status);
  });
  return map;
});

/** 表格行（按筛选后的可见人员） */
const allRows = computed<StatsRow[]>(() => {
  const list = userOptions.value.filter(item => {
    if (filters.value.deptId && String(item.deptId) !== filters.value.deptId) return false;
    if (filters.value.userId && item.value !== filters.value.userId) return false;
    return true;
  });
  return list.map(item => {
    const cells: DayStatus[] = [];
    for (let day = 1; day <= dayCount.value; day += 1) {
      // 20261027-chenweihua：只有当前登录人自己有真实打卡记录，其余人的格子留空（见页首说明）
      const status = item.value === currentUserId.value ? (myStatusByDay.value.get(day) ?? null) : null;
      cells.push(status);
    }
    return { key: item.value, name: item.name ?? item.label, deptName: item.deptName ?? '—', cells };
  });
});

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

async function loadData(): Promise<void> {
  if (!monthStart.value) return;
  loading.value = true;
  try {
    const start = parseDate(monthStart.value);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    myRecords.value = (await fetchMonthRecords(formatDate(start), formatDate(end))) ?? [];
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    loading.value = false;
  }
}

/** 打开某人某月的考勤统计面板 */
async function openPanel(row: StatsRow): Promise<void> {
  panelTitle.value = `${monthTitle.value}${row.name}考勤统计`;
  panelShow.value = true;
  panelStats.value = null;
  if (!monthStart.value) return;
  const start = parseDate(monthStart.value);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  try {
    panelStats.value = await fetchAttendanceStatistics(formatDate(start), formatDate(end));
  } catch {
    // 20261027-chenweihua：请求层已冒泡，统计项保持「—」。
  }
}

function shiftMonth(offset: number): void {
  const start = parseDate(monthStart.value);
  monthStart.value = formatDate(new Date(start.getFullYear(), start.getMonth() + offset, 1));
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleSearch(): void {
  page.value = 1;
}

function handleReset(): void {
  filters.value = { deptId: null, userId: null };
  page.value = 1;
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

/** 统计面板里的行（原型：考勤类型 / 考勤统计） */
const panelItems = computed(() => {
  const stats = panelStats.value;
  return [
    { label: '正常', value: stats ? `${stats.normalDays}天` : '—' },
    { label: '请假', value: stats ? `${stats.leaveDays}天` : '—' },
    { label: '出差', value: stats ? `${stats.businessTripDays}天` : '—' },
    { label: '缺卡', value: stats ? `${stats.absentDays}次` : '—' },
    { label: '迟到', value: stats ? `${stats.lateDays}次(累计${stats.totalLateMinutes}分钟)` : '—' },
    { label: '早退', value: stats ? `${stats.earlyLeaveDays}次(累计${stats.totalEarlyLeaveMinutes}分钟)` : '—' },
    { label: '工作时长', value: stats ? `${stats.actualAttendDays}天` : '—' },
    { label: '平均每天', value: stats ? `${stats.actualAttendDays}天` : '—' }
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

    <NAlert type="warning" :bordered="false" size="small" class="crm-attendance-statistics__tip">
      考勤模块目前只开放「当前登录人」的记录与统计接口，没有按部门 / 按人员查全员考勤的管理端接口；
      因此表格里**只有当前登录人自己那一行**有真实色点，其余行显示「—」（随 BP 包补管理端查询接口后自动回填）。
    </NAlert>

    <NDataTable
      class="crm-attendance-statistics__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="(row: StatsRow) => row.key"
      :scroll-x="1400"
      remote
      :pagination="false"
    />

    <div class="crm-attendance-statistics__legend">
      <NSpace :size="16" align="center">
        <span v-for="item in legendItems" :key="item.key" class="crm-attendance-statistics__legend-item">
          <span
            class="crm-attendance-statistics__dot"
            :style="{ background: STATUS_COLORS[item.key as 'normal' | 'leave' | 'business' | 'abnormal'] }"
          />
          {{ item.label }}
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
      class="crm-attendance-statistics__panel"
      :title="panelTitle"
      :bordered="false"
      @update:show="v => (panelShow = v)"
    >
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="考勤类型">考勤统计</NDescriptionsItem>
        <NDescriptionsItem v-for="item in panelItems" :key="item.label" :label="item.label">
          {{ item.value }}
        </NDescriptionsItem>
      </NDescriptions>
      <NAlert type="info" :bordered="false" size="small" class="crm-attendance-statistics__tip">
        统计面板的数据来自「当前登录人」的考勤统计接口；查看他人的考勤汇总需要管理端接口（BP 包）。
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

.crm-attendance-statistics__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.crm-attendance-statistics__link {
  cursor: pointer;
  color: #2080f0;
}
</style>

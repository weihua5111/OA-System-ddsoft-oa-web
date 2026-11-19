<script setup lang="ts">
// 20261116-chenweihua：考勤日汇总（P1 Task 9，FR-ATT-04/09 / TC-ATT-01/08）。只读投影列表：
// 月份筛选（默认当月，NDatePicker 时间戳↔月份串用本地 getters，R16）+员工/状态筛选+关键字+分页（引擎）；
// 工时/迟到早退分钟列；状态标签页面级 NTag 映射（HrStatusTag 为 P0 共享组件，本任务授权不含其修改）。
// 数据由 recalcDaily 重算引擎维护（打卡补录/导入/删除、假勤单据生效触发），本页不提供写入口；
// 月报聚合与锁定在 T10（锁定后 recalcDaily 跳过重算，本页随之不再变动）。
// 依赖：demo/store、共享组件。被依赖：/hr/attendance/daily 路由。
import { computed, h, ref } from 'vue';
import { NTag } from 'naive-ui';
import type { HrAttendanceDaily } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, localTimestamp } from '../demo/store';

// 考勤状态语义色走 Naive type（主题联动，不硬编码颜色）；late/early 同 warning、absent/missing 同 error。
const STATUS_META: Record<
  HrAttendanceDaily['status'],
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  normal: { label: '正常', type: 'success' },
  late: { label: '迟到', type: 'warning' },
  early: { label: '早退', type: 'warning' },
  absent: { label: '旷工', type: 'error' },
  missing: { label: '缺卡', type: 'error' },
  leave: { label: '请假', type: 'info' },
  rest: { label: '休息', type: 'default' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_META) as HrAttendanceDaily['status'][]).map(s => ({
  label: STATUS_META[s].label,
  value: s
}));

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const shiftMap = computed(() => new Map(hdb.shifts.map(s => [s.id, s.name])));
// 派生展示行（姓名/工号/班次名不落库）：日期倒序最新在前，同日按员工 id 稳定排序。
const dailyRows = computed(() =>
  hdb.attendanceDaily
    .map(r => ({
      ...r,
      userName: empMap.value.get(r.userId)?.name ?? r.userId,
      employeeNo: empMap.value.get(r.userId)?.employeeNo ?? '',
      shiftName: shiftMap.value.get(r.shiftId) ?? r.shiftId
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.userId.localeCompare(b.userId))
);

// 月份筛选：默认当月（种子日汇总覆盖当月）；清空=全部月份（日期空值 null 口径）。
const month = ref<string | null>(localTimestamp().slice(0, 7));
// R16：NDatePicker 时间戳→月份串用本地 getters（UTC toISOString 在 UTC+8 会退一天）；
// 反向构造取本地零点，与 getters 互逆。
const monthTs = computed(() =>
  month.value ? new Date(Number(month.value.slice(0, 4)), Number(month.value.slice(5, 7)) - 1, 1).getTime() : null
);
function onMonthUpdate(v: number | null) {
  if (v === null) {
    month.value = null;
    return;
  }
  const d = new Date(v);
  month.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const filterUserId = ref<string | null>(null);
const filterStatus = ref<string | null>(null);
const employeeOptions = computed(() =>
  hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const filteredRows = computed(() =>
  dailyRows.value.filter(r => {
    if (month.value && !r.date.startsWith(month.value)) return false;
    if (filterUserId.value && r.userId !== filterUserId.value) return false;
    if (filterStatus.value && r.status !== filterStatus.value) return false;
    return true;
  })
);

const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'date', title: '日期', width: 110 },
  { key: 'shiftName', title: '班次', width: 100 },
  {
    key: 'status',
    title: '状态',
    width: 90,
    render: (r: any) => {
      const meta = STATUS_META[r.status as HrAttendanceDaily['status']];
      return h(NTag, { size: 'small', type: meta.type, bordered: false }, () => meta.label);
    }
  },
  { key: 'workHours', title: '工时(h)', width: 90 },
  { key: 'lateMinutes', title: '迟到(分)', width: 90, render: (r: any) => r.lateMinutes || '—' },
  { key: 'earlyMinutes', title: '早退(分)', width: 90, render: (r: any) => r.earlyMinutes || '—' }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

defineExpose({ dailyRows, filteredRows, month, filterUserId, filterStatus });
</script>

<template>
  <HrPage title="考勤日汇总">
    <HrCrudTable
      ref="tableRef"
      :rows="filteredRows"
      :columns="columns"
      :search-keys="['userName', 'employeeNo', 'date', 'shiftName']"
    >
      <!-- 20261119-chenweihua：筛选行汇入标题行单行工具条 -->
      <template #toolbar>
        <NDatePicker
          :value="monthTs"
          type="month"
          clearable
          size="small"
          class="hr-daily__month"
          @update:value="onMonthUpdate"
        />
        <NSelect
          :value="filterUserId"
          :options="employeeOptions"
          placeholder="员工"
          filterable
          clearable
          size="small"
          class="hr-daily__filter"
          @update:value="(v: string | null) => (filterUserId = v)"
        />
        <NSelect
          :value="filterStatus"
          :options="STATUS_OPTIONS"
          placeholder="状态"
          clearable
          size="small"
          class="hr-daily__filter"
          @update:value="(v: string | null) => (filterStatus = v)"
        />
        <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23，打卡页同口径）。 -->
        <span class="hr-daily__total">共 {{ visibleRows.length }} 条</span>
      </template>
    </HrCrudTable>
  </HrPage>
</template>

<style scoped>
.hr-daily__month {
  width: 140px;
}
.hr-daily__filter {
  width: 160px;
}
.hr-daily__total {
  font-size: 12px;
  opacity: 0.7;
}
</style>

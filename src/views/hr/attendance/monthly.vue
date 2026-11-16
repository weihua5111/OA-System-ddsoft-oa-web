<script setup lang="ts">
// 20261116-chenweihua：考勤月报（P1 Task 10，FR-ATT-08 / TC-ATT-09/10/12）。人×月聚合投影列表
// （aggregateDaily 日汇总输入 + overtimeHours 从已生效加班单 payHours 回填，effects 层口径）+
// 月份/员工/锁定状态筛选；刷新（ATT_EDIT，已锁定行跳过）、锁定/解锁（ATT_LOCK+确认框+留痕）、
// 导出（exportRows，ATT_VIEW 受控入口）。锁定月报为 P2 薪酬核算输入：锁定后 recalcDaily 跳过
// 重算（T9 预留检查）、刷新跳过该行，计数冻结；解锁同权限+留痕，解锁后刷新可重算。
// 后台态：刷新走 reloadDataset 回填（月报由后端聚合服务产出）；锁定/解锁经 backendWrite，
// 成功以回填数组身份判定（leave-balance syncFailed 先例），失败提示可重试。
// 依赖：demo/store、demo/attendance-effects、demo/hr-io、core/perms、共享组件。
// 被依赖：/hr/attendance/monthly 路由。
// 约束：R31 写入口独立复核 hrCan（确认框正点再复核，roster 先例；本页无残留弹窗，R29 由正点复核兜底）；
// R44 异步写 in-flight 守卫（打卡/余额页先例）。
import { computed, h, ref } from 'vue';
import { NTag, useDialog } from 'naive-ui';
import type { HrAttendanceMonthly } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, localTimestamp, pushToast } from '../demo/store';
import { lockMonthly, refreshMonthly, unlockMonthly } from '../demo/attendance-effects';
import { exportRows } from '../demo/hr-io';
import { HR_PERMS, hrCan } from '../core/perms';

const dialog = useDialog();
const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));
const canLock = computed(() => hrCan(HR_PERMS.ATT_LOCK));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
// 派生展示行（姓名/工号/锁定文案不落库）：月份倒序最新在前，同月按员工 id 稳定排序。
const monthlyRows = computed(() =>
  hdb.attendanceMonthly
    .map(r => ({
      ...r,
      userName: nameOf(r.userId),
      employeeNo: empMap.value.get(r.userId)?.employeeNo ?? '',
      lockedText: r.locked ? '已锁定' : '未锁定'
    }))
    .sort((a, b) => b.month.localeCompare(a.month) || a.userId.localeCompare(b.userId))
);

// 月份筛选：默认当月（种子月报覆盖当月+前 5 月）；清空=全部月份（日期空值 null 口径）。
const month = ref<string | null>(localTimestamp().slice(0, 7));
// R16：NDatePicker 时间戳→月份串用本地 getters（UTC toISOString 在 UTC+8 会退一天），daily.vue 同口径。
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
const filterLocked = ref<string | null>(null);
const LOCK_OPTIONS = [
  { label: '已锁定', value: '1' },
  { label: '未锁定', value: '0' }
];
const employeeOptions = computed(() =>
  hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const filteredRows = computed(() =>
  monthlyRows.value.filter(r => {
    if (month.value && r.month !== month.value) return false;
    if (filterUserId.value && r.userId !== filterUserId.value) return false;
    if (filterLocked.value !== null && r.locked !== (filterLocked.value === '1')) return false;
    return true;
  })
);

const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'month', title: '月份', width: 90 },
  { key: 'shouldDays', title: '应出勤(天)', width: 100 },
  { key: 'actualDays', title: '实出勤(天)', width: 100 },
  { key: 'lateCount', title: '迟到(次)', width: 90 },
  { key: 'earlyCount', title: '早退(次)', width: 90 },
  { key: 'absentCount', title: '旷工(次)', width: 90 },
  { key: 'leaveHours', title: '请假(h)', width: 90 },
  { key: 'overtimeHours', title: '加班(h)', width: 90 },
  {
    key: 'lockedText',
    title: '锁定状态',
    width: 120,
    render: (r: any) =>
      h(NTag, { size: 'small', type: r.locked ? 'warning' : 'default', bordered: false }, () =>
        r.locked ? `已锁定·${r.lockedBy}` : '未锁定'
      )
  }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

// R44：后台态写是异步的，in-flight 期间刷新/锁定/解锁入口不得并发进入（余额页先例），finally 复位。
let writing = false;
async function onRefresh() {
  if (writing) {
    pushToast('error', '月报写入进行中');
    return;
  }
  // R31：刷新是派生数据写入口，独立复核，不信任按钮可见性。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  if (!month.value) {
    pushToast('error', '请先选择要刷新的月份');
    return;
  }
  writing = true;
  try {
    const r = await refreshMonthly(month.value);
    pushToast(r.ok ? 'success' : 'error', r.msg);
  } finally {
    writing = false;
  }
}
async function doLock(row: { id: string }) {
  if (writing) {
    pushToast('error', '月报写入进行中');
    return;
  }
  // R31：确认框存续期角色可能切换，真正写入前独立复核（roster 正点复核先例）。
  if (!canLock.value) {
    pushToast('error', '无月报锁定权限');
    return;
  }
  writing = true;
  try {
    const r = await lockMonthly(row.id);
    pushToast(r.ok ? 'success' : 'error', r.msg);
  } finally {
    writing = false;
  }
}
async function doUnlock(row: { id: string }) {
  if (writing) {
    pushToast('error', '月报写入进行中');
    return;
  }
  if (!canLock.value) {
    pushToast('error', '无月报锁定权限');
    return;
  }
  writing = true;
  try {
    const r = await unlockMonthly(row.id);
    pushToast(r.ok ? 'success' : 'error', r.msg);
  } finally {
    writing = false;
  }
}
function lockRow(row: HrAttendanceMonthly) {
  if (!canLock.value) {
    pushToast('error', '无月报锁定权限');
    return;
  }
  dialog.warning({
    title: '锁定月报',
    content: `锁定后 ${nameOf(row.userId)} ${row.month} 的月报不再随打卡/单据变化（P2 薪酬核算输入），是否继续？`,
    positiveText: '锁定',
    negativeText: '取消',
    onPositiveClick: () => doLock(row)
  });
}
function unlockRow(row: HrAttendanceMonthly) {
  if (!canLock.value) {
    pushToast('error', '无月报锁定权限');
    return;
  }
  dialog.warning({
    title: '解锁月报',
    content: `解锁后 ${nameOf(row.userId)} ${row.month} 的月报可被刷新重算，是否继续？`,
    positiveText: '解锁',
    negativeText: '取消',
    onPositiveClick: () => doUnlock(row)
  });
}
async function onExport() {
  // R49（R31 同口径）：导出是受控入口，按钮可见性不构成授权；考勤域无独立导出码，以 ATT_VIEW 复核。
  if (!hrCan(HR_PERMS.ATT_VIEW)) {
    pushToast('error', '无考勤查看权限');
    return;
  }
  const cols = columns.map(c => ({ key: c.key, title: c.title }));
  await exportRows(visibleRows.value, cols, '考勤月报');
  pushToast('success', `已导出 ${visibleRows.value.length} 条`);
}

defineExpose({
  monthlyRows,
  filteredRows,
  month,
  filterUserId,
  filterLocked,
  canEdit,
  canLock,
  onRefresh,
  onExport,
  lockRow,
  unlockRow,
  doLock,
  doUnlock
});
</script>

<template>
  <HrPage title="考勤月报">
    <div class="hr-monthly__filters">
      <NDatePicker
        :value="monthTs"
        type="month"
        clearable
        size="small"
        class="hr-monthly__month"
        @update:value="onMonthUpdate"
      />
      <NSelect
        :value="filterUserId"
        :options="employeeOptions"
        placeholder="员工"
        filterable
        clearable
        size="small"
        class="hr-monthly__filter"
        @update:value="(v: string | null) => (filterUserId = v)"
      />
      <NSelect
        :value="filterLocked"
        :options="LOCK_OPTIONS"
        placeholder="锁定状态"
        clearable
        size="small"
        class="hr-monthly__filter"
        @update:value="(v: string | null) => (filterLocked = v)"
      />
      <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23，日汇总页同口径）。 -->
      <span class="hr-monthly__total">共 {{ visibleRows.length }} 条</span>
    </div>
    <HrCrudTable
      ref="tableRef"
      :rows="filteredRows"
      :columns="columns"
      :search-keys="['userName', 'employeeNo', 'month']"
    >
      <template #toolbar>
        <div key="tools" class="hr-monthly__tools">
          <NButton v-if="canEdit" size="small" type="primary" @click="onRefresh">刷新月报</NButton>
          <NButton size="small" @click="onExport">导出</NButton>
        </div>
      </template>
      <template #actions="{ row }">
        <NButton v-if="canLock && !row.locked" text size="small" type="warning" @click="lockRow(row)">锁定</NButton>
        <NButton v-if="canLock && row.locked" text size="small" type="primary" @click="unlockRow(row)">解锁</NButton>
      </template>
    </HrCrudTable>
  </HrPage>
</template>

<style scoped>
.hr-monthly__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-monthly__month {
  width: 140px;
}
.hr-monthly__filter {
  width: 160px;
}
.hr-monthly__total {
  font-size: 12px;
  opacity: 0.7;
}
.hr-monthly__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
</style>

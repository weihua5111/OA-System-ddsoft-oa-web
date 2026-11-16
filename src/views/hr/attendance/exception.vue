<script setup lang="ts">
// 20261116-chenweihua：考勤异常处理（P1 Task 9，FR-ATT-09 / TC-ATT-08）。异常列表只取日汇总
// late/early/absent/missing 四态（normal/leave/rest 非异常）；员工/状态筛选+关键字+分页（引擎）。
// 处置两入口：「去补卡」router.push 假勤单据页携带 kind=punchFix/员工/日期预设（导航不构成写入，
// 无需 ATT_EDIT；request 页对 query 预设的消费为后续回填点，本任务授权不含 request.vue 修改）；
// 「标记已处理」ATT_EDIT 写入口（R31 独立复核）+logChange 留痕+幂等不重复标记。
// 口径：handled 为页面级会话态（刷新即失），持久化处置台账留后端异常处理服务阶段；
// 标记不改日汇总状态（异常事实保留，重算引擎仍以打卡/单据为准）。
// 依赖：demo/store、core/perms、共享组件。被依赖：/hr/attendance/exception 路由。
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import type { HrAttendanceDaily } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, logChange, pushToast } from '../demo/store';
import { HR_PERMS, hrCan } from '../core/perms';

// 与日汇总页同映射（页面级 NTag：HrStatusTag 为 P0 共享组件，本任务授权不含其修改）。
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
const EXCEPTION_STATUSES: HrAttendanceDaily['status'][] = ['late', 'early', 'absent', 'missing'];
const STATUS_OPTIONS = EXCEPTION_STATUSES.map(s => ({ label: STATUS_META[s].label, value: s }));

const router = useRouter();
const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));
// 页面级已处理集合（会话态）：ref 包 Set，Vue3 集合响应式保证 has/add 追踪触发。
// T9 审查 I2：键取 `id|status`——重算保留行 id，标记后状态变化（missing→normal→absent）是
// 新异常事实，按裸 id 键控会被旧标记吞掉；状态变化即视为未处理，须可重新标记。
const handled = ref<Set<string>>(new Set());
function handledKey(row: HrAttendanceDaily): string {
  return `${row.id}|${row.status}`;
}

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const shiftMap = computed(() => new Map(hdb.shifts.map(s => [s.id, s.name])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
// 派生展示行：日期倒序最新在前；isHandled 随集合响应式刷新。
const exceptionRows = computed(() =>
  hdb.attendanceDaily
    .filter(r => EXCEPTION_STATUSES.includes(r.status))
    .map(r => ({
      ...r,
      userName: nameOf(r.userId),
      employeeNo: empMap.value.get(r.userId)?.employeeNo ?? '',
      shiftName: shiftMap.value.get(r.shiftId) ?? r.shiftId,
      isHandled: handled.value.has(handledKey(r))
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.userId.localeCompare(b.userId))
);
const filterUserId = ref<string | null>(null);
const filterStatus = ref<string | null>(null);
const employeeOptions = computed(() =>
  hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const filteredRows = computed(() =>
  exceptionRows.value.filter(r => {
    if (filterUserId.value && r.userId !== filterUserId.value) return false;
    if (filterStatus.value && r.status !== filterStatus.value) return false;
    return true;
  })
);

// 去补卡：跳转假勤单据页并携带补卡预设（kind/员工/日期），由申请人在单据页完成提交送审。
function goFix(row: HrAttendanceDaily) {
  router.push({
    path: '/hr/attendance/request',
    query: { kind: 'punchFix', userId: row.userId, date: row.date }
  });
}
// 标记已处理：R31 写入口独立复核 ATT_EDIT，不信任按钮可见性；幂等短路防重复留痕。
function markHandled(row: HrAttendanceDaily) {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  const key = handledKey(row);
  if (handled.value.has(key)) return;
  handled.value.add(key);
  logChange({
    entity: 'attendanceDaily',
    entityId: row.id,
    entityName: `${nameOf(row.userId)} ${row.date}`,
    field: '异常处理',
    before: STATUS_META[row.status].label,
    after: '已标记处理'
  });
  pushToast('success', '已标记处理');
}

const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'date', title: '日期', width: 110 },
  { key: 'shiftName', title: '班次', width: 100 },
  {
    key: 'status',
    title: '异常',
    width: 90,
    render: (r: any) => {
      const meta = STATUS_META[r.status as HrAttendanceDaily['status']];
      return h(NTag, { size: 'small', type: meta.type, bordered: false }, () => meta.label);
    }
  },
  { key: 'lateMinutes', title: '迟到(分)', width: 90, render: (r: any) => r.lateMinutes || '—' },
  { key: 'earlyMinutes', title: '早退(分)', width: 90, render: (r: any) => r.earlyMinutes || '—' },
  {
    key: 'isHandled',
    title: '处理',
    width: 90,
    render: (r: any) =>
      h(NTag, { size: 'small', type: r.isHandled ? 'success' : 'default', bordered: false }, () =>
        r.isHandled ? '已处理' : '未处理'
      )
  }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

defineExpose({ exceptionRows, filteredRows, filterUserId, filterStatus, handled, goFix, markHandled });
</script>

<template>
  <HrPage title="考勤异常">
    <div class="hr-exception__filters">
      <NSelect
        :value="filterUserId"
        :options="employeeOptions"
        placeholder="员工"
        filterable
        clearable
        size="small"
        class="hr-exception__filter"
        @update:value="(v: string | null) => (filterUserId = v)"
      />
      <NSelect
        :value="filterStatus"
        :options="STATUS_OPTIONS"
        placeholder="异常类型"
        clearable
        size="small"
        class="hr-exception__filter"
        @update:value="(v: string | null) => (filterStatus = v)"
      />
      <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23，打卡页同口径）。 -->
      <span class="hr-exception__total">共 {{ visibleRows.length }} 条</span>
    </div>
    <HrCrudTable
      ref="tableRef"
      :rows="filteredRows"
      :columns="columns"
      :search-keys="['userName', 'employeeNo', 'date', 'shiftName']"
    >
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="goFix(row)">去补卡</NButton>
        <NButton v-if="canEdit && !row.isHandled" text size="small" type="success" @click="markHandled(row)">
          标记已处理
        </NButton>
      </template>
    </HrCrudTable>
  </HrPage>
</template>

<style scoped>
.hr-exception__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-exception__filter {
  width: 160px;
}
.hr-exception__total {
  font-size: 12px;
  opacity: 0.7;
}
</style>

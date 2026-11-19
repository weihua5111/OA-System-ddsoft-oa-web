<script setup lang="ts">
// 20261116-chenweihua：排班管理（P1 Task 5，FR-ATT-03/TC-ATT-03）。仅排班制（scheduled）组可排：
// 成员×日期月视图（NTable 日期列，月切换）；批量排班（日期范围×班次）；复制上周（目标周任一天→周一归一化映射）；
// 单元格点击改班（NSelect）。同日唯一口径见 upsertSchedule 注释。
// 依赖：demo/store、demo/source、demo/mode、core/perms、共享组件。被依赖：/hr/attendance/schedule 路由。
// 约束：R31 写入口独立复核 hrCan(ATT_EDIT)，不信任按钮可见性；R29 授权收回即关闭单元格编辑态；
// 批量/复制在后台态逐条经 backendWrite 路由（花名册导入同口径），本地不静默改。
import { computed, ref, watch } from 'vue';
import type { HrSchedule } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';

const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
// 20261116-chenweihua：R16——NDatePicker 时间戳→日期串用本地 getters（UTC toISOString 在 UTC+8 会退一天）；
// 日期串加减/周一归一化全 UTC 运算，输入日确定则输出确定，不受运行时时区跨日影响（种子 dayShift 同口径）。
function fmtLocal(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function dateShift(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function mondayOf(date: string): string {
  const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return dateShift(date, -dow);
}
function isWeekend(date: string): boolean {
  return [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
}

const now = new Date();
const month = ref(`${now.getFullYear()}-${pad2(now.getMonth() + 1)}`);
const monthDates = computed(() => {
  const days = new Date(Date.UTC(Number(month.value.slice(0, 4)), Number(month.value.slice(5, 7)), 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${month.value}-${pad2(i + 1)}`);
});
function stepMonth(delta: number) {
  const d = new Date(`${month.value}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + delta);
  month.value = d.toISOString().slice(0, 7);
}

// 仅排班制组可选：固定班/自由工时组的班次由组制度决定，不产生排班行。
const groupOptions = computed(() =>
  hdb.attendanceGroups.filter(g => g.kind === 'scheduled').map(g => ({ label: g.name, value: g.id }))
);
const groupId = ref<string | null>(null);
// 组被删/制度被改后残留选择失效：候选变化即回落到首个排班制组（无候选置空走空态）。
watch(
  groupOptions,
  opts => {
    if (!opts.some(o => o.value === groupId.value)) groupId.value = opts[0]?.value ?? null;
  },
  { immediate: true }
);
const currentGroup = computed(
  () => hdb.attendanceGroups.find(g => g.id === groupId.value && g.kind === 'scheduled') ?? null
);

interface MemberRow {
  id: string;
  name: string;
  employeeNo: string;
}
const members = computed<MemberRow[]>(() => {
  const g = currentGroup.value;
  if (!g) return [];
  return g.memberIds.flatMap(id => {
    const e = hdb.employees.find(x => x.id === id);
    return e ? [{ id: e.id, name: e.name, employeeNo: e.employeeNo }] : [];
  });
});
// 20261116-chenweihua：页容量 20——月视图最长 31 列，20 行≈620 单元格是单次渲染上限；
// 200 人组若整页渲染 6200+ 单元格会拖垮演示页，故分页（演示组 D10 约 17 人直接渲染）。
const MEMBER_PAGE_SIZE = 20;
const memberPage = ref(1);
const pagedMembers = computed(() =>
  members.value.slice((memberPage.value - 1) * MEMBER_PAGE_SIZE, memberPage.value * MEMBER_PAGE_SIZE)
);
const cellEdit = ref<{ userId: string; date: string } | null>(null);
watch(groupId, () => {
  memberPage.value = 1;
  cellEdit.value = null;
});
watch(month, () => {
  cellEdit.value = null;
});
// 成员收缩后停在旧页码会「有人却空页」，页码钳回末页（HrCrudTable 关键字回页同口径）。
watch(
  () => members.value.length,
  n => {
    const max = Math.max(1, Math.ceil(n / MEMBER_PAGE_SIZE));
    if (memberPage.value > max) memberPage.value = max;
  }
);
// R29：编辑权收回即关闭残留单元格编辑态（班次/考勤组页关弹窗同口径）。
watch(canEdit, v => {
  if (!v) cellEdit.value = null;
});

const shiftOptions = computed(() => hdb.shifts.map(s => ({ label: s.name, value: s.id })));
function shiftName(shiftId: string): string {
  return hdb.shifts.find(s => s.id === shiftId)?.name ?? '';
}
// 20261116-chenweihua：月视图性能——单元格查表走键索引：批量写入逐条触发重渲染，
// 若每格线性 find 则 成员×31×排班行数 叠加放大（200 人组不可用）；Map 每次失效重建一次、单格 O(1)。
const scheduleMap = computed(() => new Map(hdb.schedules.map(s => [`${s.userId}|${s.date}`, s])));
function scheduleOf(userId: string, date: string): HrSchedule | undefined {
  return scheduleMap.value.get(`${userId}|${date}`);
}
// 无排班行显示「—」（未排班）：周末无行=休是种子口径，页面不替用户推断休息日。
function cellText(userId: string, date: string): string {
  const s = scheduleOf(userId, date);
  return s ? shiftName(s.shiftId) : '—';
}
function openCellEdit(userId: string, date: string) {
  if (!canEdit.value) return;
  cellEdit.value = { userId, date };
}
// 20261116-chenweihua：R44 先例（reminder.vue）——后台态写是异步的，in-flight 期间三个写入口
// 不得并发进入：两次批量在回填前都读到「无行」，会各自 create 同人同日第二条（TC-ATT-03 破口）。
let writing = false;
async function onCellShift(userId: string, date: string, shiftId: string) {
  // R44：in-flight 即拒，finally 复位。
  if (writing) {
    pushToast('error', '排班写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任单元格可点状态。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  if (!currentGroup.value) {
    pushToast('error', '请先选择排班制考勤组');
    return;
  }
  // 成员归属复核：改班只允许当前组成员，防残留编辑态/直调给非组成员写排班（批量口径同源于组成员）。
  if (!currentGroup.value.memberIds.includes(userId)) {
    pushToast('error', '该员工不在当前考勤组');
    return;
  }
  if (!hdb.shifts.some(s => s.id === shiftId)) {
    pushToast('error', '班次不存在');
    return;
  }
  writing = true;
  try {
    await upsertSchedule({ userId, date, shiftId }, '改班');
    cellEdit.value = null;
  } finally {
    writing = false;
  }
}

// 20261116-chenweihua：TC-ATT-03「同人同日重复排班拒绝」口径——同人同日唯一：
// 批量/复制/改班命中已有行即更新 shiftId（覆盖语义），绝不插入同人同日第二条；同班次为 no-op（幂等零写入零留痕）。
async function upsertSchedule(
  cell: { userId: string; date: string; shiftId: string },
  field: string
): Promise<'create' | 'update' | ''> {
  const old = scheduleOf(cell.userId, cell.date);
  if (old && old.shiftId === cell.shiftId) return '';
  const op = old ? 'update' : 'create';
  const payload: HrSchedule = old
    ? { ...old, shiftId: cell.shiftId }
    : { id: nextId('SC'), userId: cell.userId, date: cell.date, shiftId: cell.shiftId };
  // backendWrite 返回 true 表示已走后台路由（含失败拦截），本地不再重复写（花名册导入同口径）。
  if (await backendWrite(hdb.schedules, op, payload)) return op;
  const name = hdb.employees.find(e => e.id === cell.userId)?.name ?? cell.userId;
  const after = `${cell.date} ${shiftName(cell.shiftId)}`;
  if (old) {
    const before = `${cell.date} ${shiftName(old.shiftId)}`;
    old.shiftId = cell.shiftId;
    logChange({ entity: 'schedule', entityId: old.id, entityName: name, field, before, after });
  } else {
    hdb.schedules.push(payload);
    logChange({ entity: 'schedule', entityId: payload.id, entityName: name, field, before: '', after });
  }
  return op;
}

const batchRange = ref<[number, number] | null>(null);
const batchShiftId = ref<string | null>(null);
// 20261116-chenweihua：批量上限 62 天——月视图最长 31 天，跨月批量放宽到两个月；
// 防误选多年范围一次生成数万行拖垮演示页。
const MAX_BATCH_DAYS = 62;
function rangeDates(range: [number, number]): string[] {
  const end = fmtLocal(range[1]);
  const out: string[] = [];
  let cur = fmtLocal(range[0]);
  while (cur <= end) {
    out.push(cur);
    cur = dateShift(cur, 1);
  }
  return out;
}
async function applyBatch() {
  // R44：in-flight 即拒，finally 复位。
  if (writing) {
    pushToast('error', '排班写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  if (!currentGroup.value) {
    pushToast('error', '请先选择排班制考勤组');
    return;
  }
  if (!members.value.length) {
    pushToast('error', '考勤组暂无成员');
    return;
  }
  if (!batchRange.value) {
    pushToast('error', '请选择日期范围');
    return;
  }
  const shiftId = batchShiftId.value;
  if (!shiftId) {
    pushToast('error', '请选择班次');
    return;
  }
  if (!hdb.shifts.some(s => s.id === shiftId)) {
    pushToast('error', '班次不存在');
    return;
  }
  const dates = rangeDates(batchRange.value);
  if (dates.length > MAX_BATCH_DAYS) {
    pushToast('error', `日期范围最长 ${MAX_BATCH_DAYS} 天`);
    return;
  }
  let created = 0;
  let updated = 0;
  writing = true;
  try {
    // 批量口径是全组成员（而非当前页）；周末亦可排班——排班制休息日由是否有排班行表达，不跳过。
    for (const m of members.value) {
      for (const date of dates) {
        // eslint-disable-next-line no-await-in-loop -- 后台态逐条同步后才写下一条（花名册导入同口径）
        const op = await upsertSchedule({ userId: m.id, date, shiftId }, '批量排班');
        if (op === 'create') created += 1;
        if (op === 'update') updated += 1;
      }
    }
    if (!created && !updated) {
      pushToast('info', '所选范围排班无变化');
      return;
    }
    // 后台态逐条同步可能部分失败，措辞不得宣称全部成功（花名册导入同口径）。
    if (demoMode.value) pushToast('success', `批量排班完成：新增 ${created} 条、更新 ${updated} 条`);
    else pushToast('success', `已提交 ${created + updated} 条（失败见逐条提示）`);
  } finally {
    writing = false;
  }
}

const copyTargetDate = ref<number | null>(null);
async function copyLastWeek() {
  // R44：in-flight 即拒，finally 复位。
  if (writing) {
    pushToast('error', '排班写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  if (!currentGroup.value) {
    pushToast('error', '请先选择排班制考勤组');
    return;
  }
  if (!members.value.length) {
    pushToast('error', '考勤组暂无成员');
    return;
  }
  if (copyTargetDate.value === null) {
    pushToast('error', '请选择目标周任一天');
    return;
  }
  const mon = mondayOf(fmtLocal(copyTargetDate.value));
  let changed = 0;
  let srcSeen = 0;
  writing = true;
  try {
    for (const m of members.value) {
      for (let i = 0; i < 7; i += 1) {
        const src = scheduleOf(m.id, dateShift(mon, i - 7));
        // 20261116-chenweihua：只写源周有排班行的日——无行即休，不造休息行，
        // 也不清除目标日既有排班（复制不是镜像删除，避免误删数据）。
        if (src) {
          srcSeen += 1;
          // eslint-disable-next-line no-await-in-loop -- 后台态逐条同步后才写下一条（花名册导入同口径）
          const op = await upsertSchedule({ userId: m.id, date: dateShift(mon, i), shiftId: src.shiftId }, '复制上周');
          changed += op ? 1 : 0;
        }
      }
    }
    // 区分空源与幂等：有源但逐日同班 no-op 时不得误报「上周无排班可复制」。
    if (!srcSeen) {
      pushToast('info', '上周无排班可复制');
      return;
    }
    if (!changed) {
      pushToast('info', '目标周与上周一致，无变化');
      return;
    }
    if (demoMode.value) pushToast('success', `已复制上周排班 ${changed} 条`);
    else pushToast('success', `已提交 ${changed} 条（失败见逐条提示）`);
  } finally {
    writing = false;
  }
}

defineExpose({
  groupOptions,
  groupId,
  month,
  monthDates,
  members,
  pagedMembers,
  memberPage,
  batchRange,
  batchShiftId,
  applyBatch,
  copyTargetDate,
  copyLastWeek,
  cellEdit,
  openCellEdit,
  onCellShift,
  scheduleOf
});
</script>

<template>
  <HrPage title="排班管理">
    <!--
 20261119-chenweihua：两组工具条汇入页框标题行（#toolbar 插槽），标题/考勤组/月份导航/
         批量排班/复制上周同行显示，窄屏自动换行；批量组仍受 canEdit 门控。 
-->
    <template #toolbar>
      <NSpace align="center" :size="8" class="hr-schedule__bar">
        <!--
 20261119-chenweihua：下拉菜单宽度不跟随触发器（consistent-menu-width=false），按最长选项
             文字自适应展开，考勤组/班次全称可见；单元格改班触发器受列宽约束保持原宽，菜单同样自适应，
             不撑破月视图网格。 
-->
        <NSelect
          :value="groupId"
          :options="groupOptions"
          size="small"
          :consistent-menu-width="false"
          class="hr-schedule__group-select"
          placeholder="选择排班制考勤组"
          @update:value="(v: string) => (groupId = v)"
        />
        <NButton size="small" @click="stepMonth(-1)">上一月</NButton>
        <span class="hr-schedule__month">{{ month }}</span>
        <NButton size="small" @click="stepMonth(1)">下一月</NButton>
      </NSpace>
      <NSpace v-if="canEdit" align="center" :size="8" class="hr-schedule__bar">
        <NDatePicker
          :value="batchRange"
          type="daterange"
          size="small"
          clearable
          class="hr-schedule__range"
          @update:value="(v: [number, number] | null) => (batchRange = v)"
        />
        <NSelect
          :value="batchShiftId"
          :options="shiftOptions"
          size="small"
          :consistent-menu-width="false"
          class="hr-schedule__shift-select"
          placeholder="班次"
          @update:value="(v: string) => (batchShiftId = v)"
        />
        <NButton size="small" type="primary" @click="applyBatch">批量排班</NButton>
        <NDatePicker
          :value="copyTargetDate"
          type="date"
          size="small"
          clearable
          placeholder="目标周任一天"
          class="hr-schedule__copy-date"
          @update:value="(v: number | null) => (copyTargetDate = v)"
        />
        <NButton size="small" @click="copyLastWeek">复制上周</NButton>
      </NSpace>
    </template>
    <div v-if="currentGroup && members.length" class="hr-schedule__grid-wrap">
      <NTable size="small" :bordered="true" :single-line="false">
        <thead>
          <tr>
            <th class="hr-schedule__member-col">成员</th>
            <th v-for="date in monthDates" :key="date" :class="{ 'hr-schedule__rest': isWeekend(date) }">
              {{ Number(date.slice(8)) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in pagedMembers" :key="m.id">
            <td class="hr-schedule__member-col">{{ m.name }}</td>
            <td v-for="date in monthDates" :key="date" class="hr-schedule__cell" @click="openCellEdit(m.id, date)">
              <NSelect
                v-if="cellEdit && cellEdit.userId === m.id && cellEdit.date === date"
                :value="scheduleOf(m.id, date)?.shiftId ?? null"
                :options="shiftOptions"
                size="small"
                :consistent-menu-width="false"
                @update:value="(v: string) => onCellShift(m.id, date, v)"
              />
              <span v-else>{{ cellText(m.id, date) }}</span>
            </td>
          </tr>
        </tbody>
      </NTable>
      <NSpace v-if="members.length > MEMBER_PAGE_SIZE" justify="end" align="center" class="hr-schedule__pager">
        <span class="hr-schedule__total">共 {{ members.length }} 名成员</span>
        <NPagination
          :page="memberPage"
          :page-size="MEMBER_PAGE_SIZE"
          :item-count="members.length"
          size="small"
          @update:page="(v: number) => (memberPage = v)"
        />
      </NSpace>
    </div>
    <div v-else class="hr-schedule__empty">
      <NEmpty
        :description="
          currentGroup ? '考勤组暂无成员，请先在考勤组页添加成员' : '暂无排班制考勤组，请先在考勤组页创建排班制组'
        "
      />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-schedule__bar {
  flex-wrap: wrap;
}
.hr-schedule__month {
  font-weight: 600;
}
.hr-schedule__group-select {
  width: 200px;
}
.hr-schedule__range {
  width: 240px;
}
.hr-schedule__shift-select {
  width: 130px;
}
.hr-schedule__copy-date {
  width: 150px;
}
.hr-schedule__grid-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-x: auto;
}
.hr-schedule__member-col {
  position: sticky;
  left: 0;
  min-width: 90px;
  /* 宿主 --container-bg-color 是 r g b 三元组（R49 同 --primary-color 口径）：裸 var 拼进 background
     整条声明无效被丢弃 → 粘滞列透明与滚动内容重叠；须 rgb() 包裹，兜底 255 255 255（global.css 同款）。 */
  background: rgb(var(--container-bg-color, 255 255 255));
}
.hr-schedule__cell {
  min-width: 84px;
  cursor: pointer;
  text-align: center;
}
/* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
.hr-schedule__rest {
  color: rgb(var(--primary-color));
}
.hr-schedule__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.hr-schedule__total {
  font-size: 12px;
  opacity: 0.7;
}
</style>

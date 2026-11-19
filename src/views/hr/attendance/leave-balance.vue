<script setup lang="ts">
// 20261116-chenweihua：假期余额账本（P1 Task 7，FR-ATT-06 / TC-ATT-11/12）。员工×类型×年度列表
// （quota/used/frozen/剩余=quota−used−frozen，单位天）+员工/类型/年度筛选；发放年假按司龄法定阶梯
// （annualQuotaBySeniority，写 grant 流水+余额，同年同类型重复发放拒绝）；流水抽屉 HrTimeline 按
// balanceId 倒序；离职结算调 settleAnnual 写 settle 流水并关闭该年度余额（折算天数供 P2 薪酬折薪）。
// 口径：司龄=workStartDate 至本地今天的周年差取整年（整月差/12 下取整，日不足减一月，与种子
// workMonths 同口径）；NaN 守卫 Number.isFinite（T2 交接）；结算须最后工作日年份与余额年度一致（T2 交接）。
// 并发口径：演示态顺序执行保证一致；后台态并发扣减一致性由后端乐观锁承担（TC-ATT-06），
// 本页 R44 in-flight 守卫只挡本页写入口并发进入，不承诺跨页/跨端一致性。
// 依赖：demo/store、demo/source、demo/logic-attendance、core/perms、共享组件。被依赖：/hr/attendance/leave-balance 路由。
// 约束：R31 写入口独立复核 hrCan(ATT_BALANCE)；R29 授权收回即关闭残留发放/结算弹窗（流水查看不收）。
import { computed, ref, watch } from 'vue';
import type { HrLeaveBalance, HrLeaveBalanceLog } from '@/types/api/hr/attendance';
import type { HrEmployee } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { annualQuotaBySeniority, settleAnnual } from '../demo/logic-attendance';
import { HR_PERMS, hrCan } from '../core/perms';
import LeaveBalanceLogs from './leave-balance-logs.vue';

const canBalance = computed(() => hrCan(HR_PERMS.ATT_BALANCE));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const typeMap = computed(() => new Map(hdb.leaveTypes.map(t => [t.id, t])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
// 派生展示行（姓名/类型名/剩余不落库）；剩余与规则层 deductBalance 同口径 quota−used−frozen。
const balanceRows = computed(() =>
  hdb.leaveBalances.map(b => ({
    ...b,
    userName: nameOf(b.userId),
    employeeNo: empMap.value.get(b.userId)?.employeeNo ?? '',
    typeName: typeMap.value.get(b.leaveTypeId)?.name ?? b.leaveTypeId,
    remain: round2(b.quota - b.used - b.frozen)
  }))
);

const filterUserId = ref<string | null>(null);
const filterTypeId = ref<string | null>(null);
const filterYear = ref<number | null>(null);
const filteredRows = computed(() =>
  balanceRows.value.filter(b => {
    if (filterUserId.value && b.userId !== filterUserId.value) return false;
    if (filterTypeId.value && b.leaveTypeId !== filterTypeId.value) return false;
    if (filterYear.value !== null && b.year !== filterYear.value) return false;
    return true;
  })
);
const employeeOptions = computed(() =>
  hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const typeOptions = computed(() => hdb.leaveTypes.map(t => ({ label: t.name, value: t.id })));
const yearOptions = computed(() => {
  const years = new Set(hdb.leaveBalances.map(b => b.year));
  years.add(Number(localTimestamp().slice(0, 4)));
  return Array.from(years)
    .sort((a, b) => b - a)
    .map(y => ({ label: `${y} 年`, value: y }));
});

const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'typeName', title: '假期类型', width: 100 },
  { key: 'year', title: '年度', width: 80 },
  { key: 'quota', title: '额度(天)', width: 90 },
  { key: 'used', title: '已用(天)', width: 90 },
  { key: 'frozen', title: '冻结(天)', width: 90 },
  { key: 'remain', title: '剩余(天)', width: 90 }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

// 20261116-chenweihua：司龄周年差取整年——整月差（日不足减一月）/12 下取整，与种子 workMonths
// 同口径保证 U2 的 119 整月落 5 天档；基准日取本地今天（R16，与 localTimestamp 同时钟）。
// 无效 workStartDate（空串/非数）经 Number.isFinite 守卫返回 NaN，调用方拒发（T2 交接）。
function seniorityYears(emp: HrEmployee): number {
  const start = emp.workStartDate ?? '';
  const today = localTimestamp().slice(0, 10);
  const parts = [
    start.slice(0, 4),
    start.slice(5, 7),
    start.slice(8, 10),
    today.slice(0, 4),
    today.slice(5, 7),
    today.slice(8, 10)
  ].map(Number);
  if (!parts.every(n => Number.isFinite(n) && n > 0)) return Number.NaN;
  const [sy, sm, sd, ty, tm, td] = parts;
  let months = (ty - sy) * 12 + (tm - sm);
  if (td < sd) months -= 1;
  return Math.floor(months / 12);
}

// R44：后台态写是异步的，in-flight 期间发放/结算入口不得并发进入（打卡页先例），finally 复位。
let writing = false;
const granting = ref<Record<string, any> | null>(null);
const settling = ref<Record<string, any> | null>(null);
const grantFormRef = ref<InstanceType<typeof HrForm>>();
const settleFormRef = ref<InstanceType<typeof HrForm>>();
// 发放仅限年度额度类型（年假）：非额度类型余额由单据生效联动入账（T8 调休 grant），不在此手工发放。
const grantTypeOptions = computed(() =>
  hdb.leaveTypes.filter(t => t.annualQuota).map(t => ({ label: t.name, value: t.id }))
);
// 离职/退休不产生新额度，发放对象仅限在职（试用+正式）。
const grantEmployeeOptions = computed(() =>
  hdb.employees
    .filter(e => e.empStatus === 'regular' || e.empStatus === 'probation')
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const grantSections = computed<HrSection[]>(() => [
  {
    title: '发放信息',
    fields: [
      { key: 'userId', label: '员工', type: 'select', required: true, options: grantEmployeeOptions.value },
      { key: 'leaveTypeId', label: '假期类型', type: 'select', required: true, options: grantTypeOptions.value },
      { key: 'year', label: '年度', type: 'number', required: true }
    ]
  }
]);
const settleSections = computed<HrSection[]>(() => [
  {
    title: '结算信息',
    fields: [
      { key: 'userId', label: '员工', type: 'select', required: true, options: employeeOptions.value },
      { key: 'lastWorkDate', label: '最后工作日', type: 'date', required: true }
    ]
  }
]);
const grantPreview = computed(() => {
  const m = granting.value;
  if (!m?.userId) return '';
  const emp = empMap.value.get(m.userId);
  if (!emp) return '';
  const years = seniorityYears(emp);
  if (!Number.isFinite(years)) return '累计工作年限无效，无法计算额度';
  const quota = annualQuotaBySeniority(years);
  return quota > 0 ? `司龄 ${years} 年，应发 ${quota} 天` : '累计工作未满 1 年，不发放';
});

// R29：余额管理权收回即关闭残留发放/结算弹窗（流水查看属 ATT_VIEW，不收）。
watch(canBalance, v => {
  if (!v) {
    granting.value = null;
    settling.value = null;
  }
});
function openGrant() {
  if (!canBalance.value) {
    pushToast('error', '无余额管理权限');
    return;
  }
  settling.value = null;
  granting.value = { userId: null, leaveTypeId: null, year: Number(localTimestamp().slice(0, 4)) };
}
function openSettle() {
  if (!canBalance.value) {
    pushToast('error', '无余额管理权限');
    return;
  }
  granting.value = null;
  settling.value = { userId: null, lastWorkDate: null };
}
// 成对写入逐笔成功判定（reminder.vue 先例）：backendWrite 返回 true 仅表示已路由不代表成功
// （source.ts 存量契约——hrCreate/hrUpdate 失败被 catch 吞错仍返回 true），成功回填必整体替换
// 数组（reloadDataset），故以回填数组身份判定：未变即失败，弹错由调用方中止后续写入、保留弹窗
// 可重试，杜绝流水永久缺口/折算天数丢失；跨记录非事务，整体原子性待后端批量端点，前端不承诺。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
async function saveGrant() {
  if (writing) {
    pushToast('error', '余额写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canBalance.value) {
    pushToast('error', '无余额管理权限');
    return;
  }
  const model = granting.value;
  if (!model || !grantFormRef.value?.validate()) return;
  const emp = empMap.value.get(model.userId);
  if (!emp) {
    pushToast('error', '员工不存在');
    return;
  }
  const type = typeMap.value.get(model.leaveTypeId);
  if (!type || !type.annualQuota) {
    pushToast('error', '仅年度额度类型支持发放');
    return;
  }
  const year = Number(model.year);
  if (!Number.isInteger(year) || year < 1970 || year > 2100) {
    pushToast('error', '年度须为有效年份');
    return;
  }
  const years = seniorityYears(emp);
  if (!Number.isFinite(years)) {
    pushToast('error', '累计工作年限无效，无法计算年假额度');
    return;
  }
  const quota = annualQuotaBySeniority(years);
  if (quota <= 0) {
    pushToast('error', '累计工作未满 1 年，不发放年假');
    return;
  }
  // 重复发放守卫先于 backendWrite：同人同年同类型只允许一笔额度（TC-ATT-11 年度发放唯一）。
  if (hdb.leaveBalances.some(b => b.userId === emp.id && b.leaveTypeId === type.id && b.year === year)) {
    pushToast('error', '该员工该年度已发放此假期类型，禁止重复发放');
    return;
  }
  const balance: HrLeaveBalance = {
    id: nextId('LB'),
    userId: emp.id,
    leaveTypeId: type.id,
    year,
    quota,
    used: 0,
    frozen: 0
  };
  const log: HrLeaveBalanceLog = {
    id: nextId('LBL'),
    balanceId: balance.id,
    kind: 'grant',
    amount: quota,
    time: localTimestamp(),
    sourceDoc: ''
  };
  writing = true;
  try {
    // 余额+流水成对写入：演示态顺序落库即原子；后台态逐笔判定成功，失败即中止（syncFailed 口径）。
    const beforeBalances = hdb.leaveBalances;
    const handled = await backendWrite(hdb.leaveBalances, 'create', balance);
    if (syncFailed(handled, beforeBalances, hdb.leaveBalances)) return;
    const beforeLogs = hdb.leaveBalanceLogs;
    await backendWrite(hdb.leaveBalanceLogs, 'create', log);
    if (syncFailed(handled, beforeLogs, hdb.leaveBalanceLogs)) return;
    if (!handled) {
      hdb.leaveBalances.push(balance);
      hdb.leaveBalanceLogs.push(log);
      logChange({
        entity: 'leaveBalance',
        entityId: balance.id,
        entityName: `${emp.name} ${type.name} ${year}`,
        field: '发放',
        before: '',
        after: `额度${quota}天（司龄${years}年）`
      });
      pushToast('success', `发放成功：${quota} 天`);
    }
    granting.value = null;
  } finally {
    writing = false;
  }
}
// 结算预检（T2/T7 交接）：年度匹配账本存在+未结算+无在途冻结；空串=通过。冻结是审批中预留，
// 在途单据未决就关闭余额会让后续扣减落空，先处理再结算。
function settlePrecheck(targets: HrLeaveBalance[]): string {
  if (!targets.length) return '该年度无年假余额可结算（最后工作日年份须与余额年度一致）';
  for (const b of targets) {
    if (hdb.leaveBalanceLogs.some(l => l.balanceId === b.id && l.kind === 'settle'))
      return '该年度年假已结算，禁止重复结算';
    if (b.frozen > 0) return '存在审批中冻结余额，请先处理在途单据';
  }
  return '';
}
async function saveSettle() {
  if (writing) {
    pushToast('error', '余额写入进行中');
    return;
  }
  // R31：结算也是写入口，独立复核。
  if (!canBalance.value) {
    pushToast('error', '无余额管理权限');
    return;
  }
  const model = settling.value;
  if (!model || !settleFormRef.value?.validate()) return;
  const emp = empMap.value.get(model.userId);
  // T10 携带（T7 交接）：手动结算仅离职员工——在职账本仍随单据变动；离职联动已自动结算，本入口是在途冻结兜底。
  if (!emp || emp.empStatus !== 'left') {
    pushToast('error', !emp ? '员工不存在' : '仅离职员工可结算年假');
    return;
  }
  const date = String(model.lastWorkDate ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    pushToast('error', '最后工作日须为有效日期');
    return;
  }
  // T2 交接：settleAnnual 按 lastWorkDate 年份折算，按年份精确匹配余额；预检抽 settlePrecheck（复杂度门禁）。
  const year = Number(date.slice(0, 4));
  const annualIds = new Set(hdb.leaveTypes.filter(t => t.annualQuota).map(t => t.id));
  const targets = hdb.leaveBalances.filter(b => b.userId === emp.id && annualIds.has(b.leaveTypeId) && b.year === year);
  const preErr = settlePrecheck(targets);
  if (preErr) {
    pushToast('error', preErr);
    return;
  }
  writing = true;
  try {
    let total = 0;
    for (const b of targets) {
      const days = settleAnnual(b, date);
      const log: HrLeaveBalanceLog = {
        id: nextId('LBL'),
        balanceId: b.id,
        kind: 'settle',
        amount: days,
        time: localTimestamp(),
        sourceDoc: ''
      };
      const before = `额度${b.quota}天/已用${b.used}天`;
      // 逐笔成功判定同 saveGrant（syncFailed）：流水失败不得关闭余额，否则折算天数（P2 折薪）永久丢失。
      const beforeLogs = hdb.leaveBalanceLogs;
      // eslint-disable-next-line no-await-in-loop -- 多额度类型须逐笔串行：后台态逐笔同步后才写下一笔
      const handled = await backendWrite(hdb.leaveBalanceLogs, 'create', log);
      if (syncFailed(handled, beforeLogs, hdb.leaveBalanceLogs)) return;
      const beforeBalances = hdb.leaveBalances;
      // eslint-disable-next-line no-await-in-loop -- 同上：流水与余额关闭成对串行写入
      await backendWrite(hdb.leaveBalances, 'update', { ...b, quota: b.used });
      if (syncFailed(handled, beforeBalances, hdb.leaveBalances)) return;
      if (!handled) {
        hdb.leaveBalanceLogs.push(log);
        // 账本闭环：结算后该年度年假关闭，quota 收敛为 used（frozen 已守卫为 0）→ 剩余归零；
        // settle 流水 amount=折算应折薪天数，供 P2 薪酬核算消费；已休超折算不倒扣（规则层钳 0）。
        b.quota = b.used;
        logChange({
          entity: 'leaveBalance',
          entityId: b.id,
          entityName: `${emp.name} ${typeMap.value.get(b.leaveTypeId)?.name ?? ''} ${b.year}`,
          field: '离职结算',
          before,
          after: `折算${days}天/余额关闭`
        });
      }
      total += days;
    }
    if (demoMode.value) pushToast('success', `结算完成：折算 ${round2(total)} 天`);
    settling.value = null;
  } finally {
    writing = false;
  }
}

const logBalance = ref<HrLeaveBalance | null>(null);
function openLogs(row: { id: string }) {
  // 按 id 重解析真源（R39 同口径）：列表行是派生副本，抽屉须跟随真源刷新。
  logBalance.value = hdb.leaveBalances.find(b => b.id === row.id) ?? null;
}

defineExpose({
  balanceRows,
  filteredRows,
  filterUserId,
  filterTypeId,
  filterYear,
  granting,
  settling,
  grantTypeOptions,
  openGrant,
  openSettle,
  saveGrant,
  saveSettle,
  openLogs,
  logBalance
});
</script>

<template>
  <HrPage title="假期余额">
    <HrCrudTable
      ref="tableRef"
      :rows="filteredRows"
      :columns="columns"
      :search-keys="['userName', 'employeeNo', 'typeName']"
    >
      <template #toolbar>
        <div key="tools" class="hr-balance__tools">
          <NButton v-if="canBalance" size="small" type="primary" @click="openGrant">发放年假</NButton>
          <NButton v-if="canBalance" size="small" @click="openSettle">离职结算</NButton>
        </div>
        <!-- 20261119-chenweihua：筛选行汇入标题行单行工具条 -->
        <NSelect
          :value="filterUserId"
          :options="employeeOptions"
          placeholder="员工"
          filterable
          clearable
          size="small"
          class="hr-balance__filter"
          @update:value="(v: string | null) => (filterUserId = v)"
        />
        <NSelect
          :value="filterTypeId"
          :options="typeOptions"
          placeholder="假期类型"
          clearable
          size="small"
          class="hr-balance__filter"
          @update:value="(v: string | null) => (filterTypeId = v)"
        />
        <NSelect
          :value="filterYear"
          :options="yearOptions"
          placeholder="年度"
          clearable
          size="small"
          class="hr-balance__filter"
          @update:value="(v: number | null) => (filterYear = v)"
        />
        <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23，打卡页同口径）。 -->
        <span class="hr-balance__total">共 {{ visibleRows.length }} 条</span>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openLogs(row)">流水</NButton>
      </template>
    </HrCrudTable>
    <NModal
      :show="!!granting"
      preset="card"
      title="发放年假"
      class="hr-balance__modal"
      @update:show="
        (v: boolean) => {
          if (!v) granting = null;
        }
      "
    >
      <template v-if="granting">
        <HrForm ref="grantFormRef" v-model="granting" :sections="grantSections" />
        <div class="hr-balance__preview">{{ grantPreview }}</div>
        <NButton type="primary" block class="hr-balance__save" @click="saveGrant">保存</NButton>
      </template>
    </NModal>
    <NModal
      :show="!!settling"
      preset="card"
      title="离职结算"
      class="hr-balance__modal"
      @update:show="
        (v: boolean) => {
          if (!v) settling = null;
        }
      "
    >
      <template v-if="settling">
        <HrForm ref="settleFormRef" v-model="settling" :sections="settleSections" />
        <NButton type="primary" block class="hr-balance__save" @click="saveSettle">保存</NButton>
      </template>
    </NModal>
    <LeaveBalanceLogs v-model:balance="logBalance" />
  </HrPage>
</template>

<style scoped>
.hr-balance__filter {
  width: 180px;
}
.hr-balance__total {
  font-size: 12px;
  opacity: 0.7;
}
.hr-balance__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-balance__modal) {
  width: 640px;
}
.hr-balance__preview {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-balance__save {
  margin-top: 12px;
}
</style>

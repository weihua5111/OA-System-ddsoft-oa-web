<script setup lang="ts">
// 20261116-chenweihua：工资条签收（P2 Task 8，FR-PAY-07 / TC-SEC-01）。
// HR 侧（PAY_VIEW）：按 run 筛选明细（员工/月份/签收状态）+签收率统计（已签收/总数，状态筛选不改分母）+
// 未签收提醒台账标记+导出未签收名单（R23 引擎关键字同口径，名单不含金额）+明细抽屉（复用 T7 run/detail-drawer）+
// 代签（线下确认后 HR 代登记）。employee 侧（PAY_PAYSLIP）：仅本人工资条卡片+签收+单人明细展开（payslip/slip-detail）。
// 本人隔离（TC-SEC-01）：演示态 employee 固定映射 U1（种子首人，验收矩阵口径）；后台态以登录 userId 为准，
// 服务端登录态是最终裁决，前端只做展示隔离与写前校验。金额可见性=SALARY_VIEW 或本人明细
// （employee 无 SALARY_VIEW 但自己的工资条必须能看，R49 本人例外）。
// 签收写守卫（本人或 PAY_VIEW，R31 写入口独立复核）；update 既有明细无草稿 id；R44 in-flight；
// 后台态 syncFailed 数组身份判定（social-enrollment 先例）；R29 授权收回关抽屉/清展开。
// 依赖：demo/store、demo/source、demo/hr-io、demo/logic-payroll、core/perms、共享组件与 run/payslip 子组件。
// 被依赖：/hr/payroll/payslip 路由。
import { computed, ref, watch } from 'vue';
import { hrMyPayslips, hrReceipt } from '@/service/api/hr-actions';
import { useAuthStore } from '@/store/modules/auth';
import type { HrPayrollDetail, HrPayrollRunStatus } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, localTimestamp, logChange, pushToast } from '../demo/store';
import { backendWrite, normalizeAmounts, reloadDataset } from '../demo/source';
import { demoMode } from '../demo/mode';
import { exportRows } from '../demo/hr-io';
import { round2 } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';
import RunDetailDrawer from './run/detail-drawer.vue';
import SlipDetail from './payslip/slip-detail.vue';

const canManage = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canSelf = computed(() => hrCan(HR_PERMS.PAY_PAYSLIP));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何明细）。
const selfUserId = computed(() => {
  if (demoMode.value) return 'U1';
  return String(useAuthStore().userInfo.user?.userId ?? '');
});

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const runMap = computed(() => new Map(hdb.payrollRuns.map(r => [r.id, r])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
function monthOf(runId: string): string {
  return runMap.value.get(runId)?.month ?? '';
}
// 金额可见性：SALARY_VIEW 授权或本人明细（本人例外只认 PAY_PAYSLIP+userId 匹配，不放行他人）。
function canSeeAmount(d: HrPayrollDetail): boolean {
  return canSalary.value || (canSelf.value && d.userId === selfUserId.value);
}
// 派生展示行（姓名/月份/签收文案/掩码不落库）；列表与本人卡片共用同一投影口径。
function toRow(d: HrPayrollDetail) {
  const emp = empMap.value.get(d.userId);
  return {
    ...d,
    userName: emp?.name ?? d.userId,
    employeeNo: emp?.employeeNo ?? '',
    month: d.month || monthOf(d.runId), // B4-T2：mine 出参自带月份（employee 无 run 列表权）
    receiptText: d.receipt ? '已签收' : '未签收',
    receiptTimeText: d.receiptTime || '—',
    netText: canSeeAmount(d) ? String(d.net) : '授权可见'
  };
}
function byMonthDesc(a: { month: string; userId: string }, b: { month: string; userId: string }): number {
  return b.month.localeCompare(a.month) || a.userId.localeCompare(b.userId);
}

const RUN_STATUS_TEXT: Record<HrPayrollRunStatus, string> = {
  draft: '草稿',
  calculated: '已核算',
  approved: '已审定',
  paid: '已发放',
  archived: '已归档'
};
const runFilter = ref<string | null>(null);
const statusFilter = ref<'all' | 'signed' | 'unsigned'>('all');
const runOptions = computed(() =>
  hdb.payrollRuns
    .map(r => ({ label: `${r.month}（${RUN_STATUS_TEXT[r.status]}）`, value: r.id, month: r.month }))
    .sort((a, b) => b.month.localeCompare(a.month))
);
const statusOptions = [
  { label: '全部状态', value: 'all' },
  { label: '已签收', value: 'signed' },
  { label: '未签收', value: 'unsigned' }
];
// 签收率分母=run 范围全量（状态筛选只收窄列表，不改统计口径，否则筛「未签收」会得 0%）。
const runScoped = computed(() => hdb.payrollDetails.filter(d => !runFilter.value || d.runId === runFilter.value));
const receiptStats = computed(() => {
  const total = runScoped.value.length;
  const signed = runScoped.value.filter(d => d.receipt).length;
  return { total, signed, rate: total ? round2((signed / total) * 100) : 0 };
});
const detailRows = computed(() =>
  runScoped.value
    .filter(d => {
      if (statusFilter.value === 'signed') return d.receipt;
      if (statusFilter.value === 'unsigned') return !d.receipt;
      return true;
    })
    .map(toRow)
    .sort(byMonthDesc)
);
const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'month', title: '月份', width: 90 },
  { key: 'netText', title: '实发', width: 110 },
  { key: 'receiptText', title: '签收状态', width: 90 },
  { key: 'receiptTimeText', title: '签收时间', width: 160 }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();

// employee 侧：本人明细投影（userId 强制本人，他人明细不进 DOM）；展开态按明细 id 键控。
// B4-T2：后台态 employee 无 SALARY_VIEW 不能列全量明细，改接 GET /hr/payrollDetail/mine
// （全月份，服务端登录态强制本人）；金额顶层字符串经 normalizeAmounts 归一。
const mineSlips = ref<HrPayrollDetail[]>([]);
async function loadMine(): Promise<void> {
  if (demoMode.value || !canSelf.value || canManage.value) {
    mineSlips.value = [];
    return;
  }
  try {
    const rows = await hrMyPayslips();
    mineSlips.value = normalizeAmounts('payrollDetail', rows) as HrPayrollDetail[];
  } catch {
    mineSlips.value = []; // 失败提示由全局请求层原样冒后端 msg；空态不回退假数据
  }
}
watch([demoMode, canSelf, canManage], loadMine, { immediate: true });
const mySlips = computed(() =>
  (demoMode.value ? hdb.payrollDetails.filter(d => d.userId === selfUserId.value) : mineSlips.value)
    .map(toRow)
    .sort(byMonthDesc)
);
const expanded = ref<Set<string>>(new Set());
function toggleExpand(id: string) {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}

const detailRunId = ref<string | null>(null);
function openDetails(row: { runId: string }) {
  if (!canManage.value) {
    pushToast('error', '无薪酬查看权限');
    return;
  }
  detailRunId.value = row.runId;
}
// R29：管理权收回即关残留明细抽屉；本人签收权收回即清展开（防残留明细继续可见）。
watch(canManage, v => {
  if (!v) detailRunId.value = null;
});
watch(canSelf, v => {
  if (!v) expanded.value = new Set();
});

// 签收写守卫：本人（PAY_PAYSLIP+userId 匹配）或 PAY_VIEW（HR 代签）。
function canSign(d: HrPayrollDetail): boolean {
  return canManage.value || (canSelf.value && d.userId === selfUserId.value);
}
// 后台态成功以回填数组身份判定（social-enrollment 先例）：未变即失败，不本地双写不本地留痕。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// R44：后台态写是异步的，in-flight 期间第二击拒绝，finally 复位。
let writing = false;
async function signReceipt(row: { id: string }) {
  if (writing) {
    pushToast('error', '签收写入进行中');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）；employee 侧真源是 mine 投影（B4-T2）。
  const d = hdb.payrollDetails.find(x => x.id === row.id) ?? mineSlips.value.find(x => x.id === row.id);
  if (!d) return;
  // R31：写入口独立复核权限，不信任按钮可见性；越权零写入。
  if (!canSign(d)) {
    pushToast('error', '无签收权限');
    return;
  }
  if (d.receipt) {
    pushToast('info', '该工资条已签收');
    return;
  }
  writing = true;
  try {
    if (!demoMode.value) {
      // B4-T2：改接 POST /hr/payrollDetail/{id}/receipt（本人或 PAY_VIEW 代签服务端裁决，
      // 代签留痕区分 operator≠userId）；HR 侧回填全量明细，employee 侧重拉 mine。
      try {
        await hrReceipt(d.id);
        if (canManage.value) await reloadDataset('payrollDetail');
        else await loadMine();
        pushToast('success', '签收成功');
      } catch {
        // 失败提示由全局请求层原样冒后端 msg；不本地双写不本地留痕
      }
      return;
    }
    const receiptTime = localTimestamp();
    const beforeDetails = hdb.payrollDetails;
    // 签收是 update 既有明细（无草稿 id）；receiptTime 本地时钟留痕（R16）。
    const handled = await backendWrite(hdb.payrollDetails, 'update', { ...d, receipt: true, receiptTime });
    if (syncFailed(handled, beforeDetails, hdb.payrollDetails)) return;
    if (!handled) {
      d.receipt = true;
      d.receiptTime = receiptTime;
      // 签收留痕只含状态与时刻，不含金额（签收状态非薪资派生，无需掩码）。
      logChange({
        entity: 'payrollDetail',
        entityId: d.id,
        entityName: `${nameOf(d.userId)} ${monthOf(d.runId)} 工资条`,
        field: '签收',
        before: '未签收',
        after: `已签收 ${receiptTime}`
      });
      pushToast('success', '签收成功');
    }
  } finally {
    writing = false;
  }
}

// 未签收提醒=台账标记（演示口径）：真实催办消息由后端消息服务承担，前端只留痕不发消息；
// 后台态 changeLogs 是后台真源，不写本地幻影台账，提示走后台发起。
function remindUnsigned() {
  if (!canManage.value) {
    pushToast('error', '无薪酬查看权限');
    return;
  }
  const targets = runScoped.value.filter(d => !d.receipt);
  if (!targets.length) {
    pushToast('info', '当前范围无未签收工资条');
    return;
  }
  if (!demoMode.value) {
    pushToast('info', '后台态催办由消息服务承担，请在后台发起');
    return;
  }
  targets.forEach(d =>
    logChange({
      entity: 'payrollDetail',
      entityId: d.id,
      entityName: `${nameOf(d.userId)} ${monthOf(d.runId)} 工资条`,
      field: '签收提醒',
      before: '未签收',
      after: '已发出催办标记'
    })
  );
  pushToast('success', `已标记未签收提醒 ${targets.length} 人`);
}
// 导出门 PAY_VIEW（T6 tax-deduction 同口径，PAY_EXPORT 留给 T9 银行代发）；
// 名单只含身份与签收状态，薪资明文不入导出；引擎关键字过滤同口径（R23）。
async function exportUnsigned() {
  if (!canManage.value) {
    pushToast('error', '无薪酬查看权限');
    return;
  }
  const source = tableRef.value?.filtered ?? detailRows.value;
  const rows = source.filter((r: any) => !r.receipt);
  if (!rows.length) {
    pushToast('info', '当前筛选无未签收记录');
    return;
  }
  const cols = [
    { key: 'userName', title: '员工' },
    { key: 'employeeNo', title: '工号' },
    { key: 'month', title: '月份' },
    { key: 'receiptText', title: '签收状态' }
  ];
  await exportRows(rows, cols, '未签收名单');
  pushToast('success', `已导出 ${rows.length} 条`);
}

defineExpose({
  canManage,
  canSelf,
  canSalary,
  selfUserId,
  runFilter,
  statusFilter,
  detailRows,
  receiptStats,
  mySlips,
  expanded,
  detailRunId,
  signReceipt,
  remindUnsigned,
  exportUnsigned,
  openDetails,
  toggleExpand
});
</script>

<template>
  <HrPage title="工资条">
    <template v-if="canManage">
      <div class="hr-slip__filters">
        <NSelect
          v-model:value="runFilter"
          :options="runOptions"
          clearable
          placeholder="全部核算单"
          size="small"
          class="hr-slip__run"
        />
        <NSelect v-model:value="statusFilter" :options="statusOptions" size="small" class="hr-slip__status" />
        <span class="hr-slip__stats">
          已签收 {{ receiptStats.signed }} / 总数 {{ receiptStats.total }}（签收率 {{ receiptStats.rate }}%）
        </span>
      </div>
      <HrCrudTable
        ref="tableRef"
        :rows="detailRows"
        :columns="columns"
        :search-keys="['userName', 'employeeNo', 'month', 'receiptText']"
        @row-click="openDetails"
      >
        <template #toolbar>
          <div key="tools" class="hr-slip__tools">
            <NButton size="small" @click="remindUnsigned">提醒未签收</NButton>
            <NButton size="small" type="primary" @click="exportUnsigned">导出未签收名单</NButton>
          </div>
        </template>
        <template #actions="{ row }">
          <NButton v-if="!row.receipt" text size="small" type="primary" @click="signReceipt(row)">签收</NButton>
          <NButton text size="small" @click="openDetails(row)">明细</NButton>
        </template>
      </HrCrudTable>
      <RunDetailDrawer :run-id="detailRunId" :can-salary="canSalary" @close="detailRunId = null" />
    </template>
    <template v-else-if="canSelf">
      <div v-if="mySlips.length" class="hr-slip__list">
        <div v-for="s in mySlips" :key="s.id" class="hr-slip__card">
          <div class="hr-slip__head">
            <span class="hr-slip__month">{{ s.month }} 工资条</span>
            <span>实发 {{ s.netText }}</span>
            <NTag :type="s.receipt ? 'success' : 'warning'" size="small">{{ s.receiptText }}</NTag>
            <span v-if="s.receiptTime" class="hr-slip__time">签收时间 {{ s.receiptTime }}</span>
            <NButton v-if="!s.receipt" size="small" type="primary" @click="signReceipt(s)">签收</NButton>
            <NButton text size="small" type="primary" @click="toggleExpand(s.id)">
              {{ expanded.has(s.id) ? '收起' : '展开' }}
            </NButton>
          </div>
          <SlipDetail v-if="expanded.has(s.id)" :detail="s" :can-amount="canSeeAmount(s)" />
        </div>
      </div>
      <div v-else class="hr-slip__empty">
        <NEmpty description="暂无工资条（尚未核算或后台未就绪）" />
      </div>
    </template>
    <div v-else class="hr-slip__denied">
      <NEmpty description="无工资条查看权限（hr:pay:payslip）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-slip__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}
.hr-slip__run {
  width: 220px;
}
.hr-slip__status {
  width: 140px;
}
.hr-slip__stats {
  font-size: 13px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-slip__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.hr-slip__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-slip__card {
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
  padding: 8px 10px;
}
.hr-slip__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: center;
  font-size: 13px;
}
.hr-slip__month {
  font-weight: 600;
  min-width: 110px;
}
.hr-slip__time {
  opacity: 0.65;
}
.hr-slip__empty,
.hr-slip__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

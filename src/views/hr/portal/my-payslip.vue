<script setup lang="ts">
// 20261117-chenweihua：我的工资条（P4 Task 3，FR-POR-01 / TC-SEC-01）。员工本人工资条卡片+签收+
// 单人明细展开（复用 P2 payslip/slip-detail，计税过程七字段）；本人隔离消费 P2 payslip.vue:31-34
// selfUserId 投影口径（演示态 U1/后台态登录 userId，他人明细不进 DOM，服务端登录态是最终裁决）。
// 金额可见性=SALARY_VIEW 或本人明细（R49 本人例外，只认 PAY_PAYSLIP+userId 匹配，不放行他人）；
// 签收写守卫=本人（PAY_PAYSLIP+userId 匹配），HR 代签走 /hr/payroll/payslip 不在自助页承载。
// POR_VIEW 页面守卫；R31 写入口独立复核；R29 授权收回清展开；R44 in-flight；
// 后台态 syncFailed 数组身份判定（social-enrollment 先例），update 既有明细无草稿 id。
// 依赖：demo/store、demo/source、demo/mode、core/perms、共享组件与 payslip/slip-detail。被依赖：/hr/portal/my-payslip 路由。
import { computed, ref, watch } from 'vue';
import { hrMyPayslips, hrReceipt } from '@/service/api/hr-actions';
import { useAuthStore } from '@/store/modules/auth';
import type { HrPayrollDetail } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import { hdb, localTimestamp, logChange, pushToast } from '../demo/store';
import { backendWrite, normalizeAmounts } from '../demo/source';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';
import SlipDetail from '../payroll/payslip/slip-detail.vue';

const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
const canPayslip = computed(() => hrCan(HR_PERMS.PAY_PAYSLIP));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何明细）。
const selfUserId = computed(() => {
  if (demoMode.value) return 'U1';
  return String(useAuthStore().userInfo.user?.userId ?? '');
});

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const runMap = computed(() => new Map(hdb.payrollRuns.map(r => [r.id, r])));
// 金额可见性：SALARY_VIEW 授权或本人明细（本人例外只认 PAY_PAYSLIP+userId 匹配，不放行他人）。
function canSeeAmount(d: HrPayrollDetail): boolean {
  return canSalary.value || (canPayslip.value && d.userId === selfUserId.value);
}
// 派生展示行（姓名/月份/签收文案/掩码不落库），与 P2 payslip toRow 同口径。
function toRow(d: HrPayrollDetail) {
  const emp = empMap.value.get(d.userId);
  return {
    ...d,
    userName: emp?.name ?? d.userId,
    employeeNo: emp?.employeeNo ?? '',
    month: d.month || runMap.value.get(d.runId)?.month || '', // B4-T2：mine 出参自带月份
    receiptText: d.receipt ? '已签收' : '未签收',
    receiptTimeText: d.receiptTime || '—',
    netText: canSeeAmount(d) ? String(d.net) : '授权可见'
  };
}
// 本人明细投影（userId 强制本人，他人明细不进 DOM）；月份倒序最新在前。
// B4-T2：后台态改接 GET /hr/payrollDetail/mine（全月份，服务端登录态强制本人——
// employee 无 SALARY_VIEW 不能列全量明细）；金额顶层字符串经 normalizeAmounts 归一。
const mineSlips = ref<HrPayrollDetail[]>([]);
async function loadMine(): Promise<void> {
  if (demoMode.value || !canPayslip.value) {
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
watch([demoMode, canPayslip], loadMine, { immediate: true });
const mySlips = computed(() =>
  (demoMode.value ? hdb.payrollDetails.filter(d => d.userId === selfUserId.value) : mineSlips.value)
    .map(toRow)
    .sort((a, b) => b.month.localeCompare(a.month) || a.id.localeCompare(b.id))
);
const expanded = ref<Set<string>>(new Set());
function toggleExpand(id: string) {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}
// R29：门户查看权/本人工资条码收回即清展开（防残留明细继续可见）。
watch([canView, canPayslip], ([view, slip]) => {
  if (!view || !slip) expanded.value = new Set();
});

// 后台态成功以回填数组身份判定：未变即失败，不本地双写不本地留痕（P2 payslip 同口径）。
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
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）；后台态真源是 mine 投影（B4-T2）。
  const d = hdb.payrollDetails.find(x => x.id === row.id) ?? mineSlips.value.find(x => x.id === row.id);
  if (!d) return;
  // R31：写入口独立复核——本人（PAY_PAYSLIP+userId 匹配）才可签收，越权零写入。
  if (!canView.value || !canPayslip.value || d.userId !== selfUserId.value) {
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
      // B4-T2：改接 POST /hr/payrollDetail/{id}/receipt（本人强制服务端裁决），成功后重拉 mine。
      try {
        await hrReceipt(d.id);
        await loadMine();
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
        entityName: `${empMap.value.get(d.userId)?.name ?? d.userId} ${runMap.value.get(d.runId)?.month ?? ''} 工资条`,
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

defineExpose({ canView, canPayslip, canSalary, selfUserId, mySlips, expanded, toggleExpand, signReceipt });
</script>

<template>
  <HrPage title="我的工资条">
    <template v-if="canView">
      <div v-if="mySlips.length" class="hr-my-slip__list">
        <div v-for="s in mySlips" :key="s.id" class="hr-my-slip__card">
          <div class="hr-my-slip__head">
            <span class="hr-my-slip__month">{{ s.month }} 工资条</span>
            <span>实发 {{ s.netText }}</span>
            <NTag :type="s.receipt ? 'success' : 'warning'" size="small">{{ s.receiptText }}</NTag>
            <span v-if="s.receiptTime" class="hr-my-slip__time">签收时间 {{ s.receiptTime }}</span>
            <NButton v-if="!s.receipt && canPayslip" size="small" type="primary" @click="signReceipt(s)">签收</NButton>
            <NButton text size="small" type="primary" @click="toggleExpand(s.id)">
              {{ expanded.has(s.id) ? '收起' : '展开' }}
            </NButton>
          </div>
          <SlipDetail v-if="expanded.has(s.id)" :detail="s" :can-amount="canSeeAmount(s)" />
        </div>
      </div>
      <div v-else class="hr-my-slip__empty">
        <NEmpty description="暂无工资条（尚未核算或后台未就绪）" />
      </div>
    </template>
    <div v-else class="hr-my-slip__empty">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-my-slip__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-my-slip__card {
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
  padding: 8px 10px;
}
.hr-my-slip__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: center;
  font-size: 13px;
}
.hr-my-slip__month {
  font-weight: 600;
  min-width: 110px;
}
.hr-my-slip__time {
  opacity: 0.65;
}
.hr-my-slip__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

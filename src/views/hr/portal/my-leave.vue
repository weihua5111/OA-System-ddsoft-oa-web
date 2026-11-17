<script setup lang="ts">
// 20261117-chenweihua：我的假期（P4 Task 3，FR-POR-01）。本人假期余额账本（消费 P1 leave-balance 口径：
// 剩余=quota−used−frozen，单位天）+流水抽屉（复用 P1 leave-balance-logs，HrTimeline 按 balanceId 倒序）。
// selfUserId 投影消费 P2 payslip.vue:31-34 口径（演示态 U1/后台态登录 userId，他人余额不进 DOM）。
// 只读页：发放/结算是 HR ATT_BALANCE 特权动作，走 /hr/attendance/leave-balance，不在自助页承载。
// POR_VIEW 页面守卫；R31 流水入口独立复核本人；R29 授权收回关流水抽屉。
// 依赖：demo/store、demo/source、demo/mode、core/perms、共享组件与 attendance/leave-balance-logs。
// 被依赖：/hr/portal/my-leave 路由。
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type { HrLeaveBalance } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, pushToast } from '../demo/store';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';
import LeaveBalanceLogs from '../attendance/leave-balance-logs.vue';

const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何余额）。
const selfUserId = computed(() => {
  if (demoMode.value) return 'U1';
  return String(useAuthStore().userInfo.user?.userId ?? '');
});
const typeMap = computed(() => new Map(hdb.leaveTypes.map(t => [t.id, t])));
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
// 派生展示行（类型名/剩余不落库）；剩余与规则层 deductBalance 同口径 quota−used−frozen。
const myBalances = computed(() =>
  hdb.leaveBalances
    .filter(b => b.userId === selfUserId.value)
    .map(b => ({
      ...b,
      typeName: typeMap.value.get(b.leaveTypeId)?.name ?? b.leaveTypeId,
      remain: round2(b.quota - b.used - b.frozen)
    }))
    .sort((a, b) => b.year - a.year || a.typeName.localeCompare(b.typeName))
);
const columns = [
  { key: 'typeName', title: '假期类型', width: 120 },
  { key: 'year', title: '年度', width: 90 },
  { key: 'quota', title: '额度(天)', width: 100 },
  { key: 'used', title: '已用(天)', width: 100 },
  { key: 'frozen', title: '冻结(天)', width: 100 },
  { key: 'remain', title: '剩余(天)', width: 100 }
];

const logBalance = ref<HrLeaveBalance | null>(null);
function openLogs(row: { id: string }) {
  // R31：入口独立复核门户查看权；按 id 重解析真源（R39），他人账本一律拒开。
  if (!canView.value) {
    pushToast('error', '无自助门户访问权限');
    return;
  }
  const b = hdb.leaveBalances.find(x => x.id === row.id);
  if (!b || b.userId !== selfUserId.value) {
    pushToast('error', '无权查看他人假期流水');
    return;
  }
  logBalance.value = b;
}
// R29：门户查看权收回即关闭残留流水抽屉。
watch(canView, v => {
  if (!v) logBalance.value = null;
});

defineExpose({ canView, selfUserId, myBalances, logBalance, openLogs });
</script>

<template>
  <HrPage title="我的假期">
    <template v-if="canView">
      <HrCrudTable :rows="myBalances" :columns="columns" :search-keys="['typeName']">
        <template #actions="{ row }">
          <NButton text size="small" type="primary" @click="openLogs(row)">流水</NButton>
        </template>
      </HrCrudTable>
      <LeaveBalanceLogs v-model:balance="logBalance" />
    </template>
    <div v-else class="my-leave__empty">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.my-leave__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

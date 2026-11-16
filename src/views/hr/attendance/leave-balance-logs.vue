<script setup lang="ts">
// 20261116-chenweihua：余额流水抽屉（P1 Task 7 子组件，leave-balance.vue 超 500 行按规范拆分）。
// 按 balanceId 投影 hdb.leaveBalanceLogs 为 HrTimeline 条目（倒序由本组件保证，HrTimeline 契约）；
// 打开/关闭状态（logBalance/openLogs）留在父页，本组件只做投影与展示，不承载写入口。
import { computed } from 'vue';
import type { HrLeaveBalance, HrLeaveBalanceLog } from '@/types/api/hr/attendance';
import HrTimeline from '../components/hr-timeline.vue';
import { hdb } from '../demo/store';

const props = defineProps<{ balance: HrLeaveBalance | null }>();
const emit = defineEmits<{ (e: 'update:balance', v: HrLeaveBalance | null): void }>();

const LOG_KIND: Record<HrLeaveBalanceLog['kind'], string> = {
  grant: '发放',
  deduct: '扣减',
  freeze: '冻结',
  unfreeze: '解冻',
  settle: '结算'
};
// 最新流水在最上；sourceDoc 非空时展示溯源单据（种子 U5 年假 deduct ↔ AR1 互溯）。
const items = computed(() => {
  const bal = props.balance;
  if (!bal) return [];
  return hdb.leaveBalanceLogs
    .filter(l => l.balanceId === bal.id)
    .sort((a, b) => b.time.localeCompare(a.time))
    .map(l => ({
      time: l.time,
      title: `${LOG_KIND[l.kind]} ${l.amount} 天`,
      detail: l.sourceDoc ? `来源单据：${l.sourceDoc}` : undefined
    }));
});
const title = computed(() => {
  const bal = props.balance;
  if (!bal) return '流水';
  const userName = hdb.employees.find(e => e.id === bal.userId)?.name ?? bal.userId;
  const typeName = hdb.leaveTypes.find(t => t.id === bal.leaveTypeId)?.name ?? bal.leaveTypeId;
  return `流水：${userName} · ${typeName} · ${bal.year}`;
});

defineExpose({ items });
</script>

<template>
  <NDrawer
    :show="!!balance"
    :width="520"
    @update:show="
      (v: boolean) => {
        if (!v) emit('update:balance', null);
      }
    "
  >
    <NDrawerContent :title="title" closable>
      <HrTimeline :items="items" />
    </NDrawerContent>
  </NDrawer>
</template>

<script setup lang="ts">
// 20261116-chenweihua：定薪版本链抽屉（P2 Task 4 子组件，salary-profile.vue 行数控）。
// 版本链以 salaryProfileVersions 为准——演示期与 P0 salaryHistory 双投影（P0 effectTransfer 只写
// salaryHistory，本页调薪只写本集合），后端统一后单一真源，此处不跨写 P0 集合。
// 金额按 SALARY_VIEW 掩码「授权可见」（P0 R49 口径，canSalary 由父页传入）；生效日/来源单据非金额字段可见。
// 倒序由本组件保证（HrTimeline 契约）；打开/关闭状态留在父页，本组件只做投影与展示，不承载写入口。
import { computed } from 'vue';
import type { HrSalaryProfile } from '@/types/api/hr/payroll';
import HrTimeline from '../../components/hr-timeline.vue';
import { hdb } from '../../demo/store';

const props = defineProps<{ profile: HrSalaryProfile | null; canSalary: boolean }>();
const emit = defineEmits<{ (e: 'update:profile', v: HrSalaryProfile | null): void }>();

function itemName(itemId: string): string {
  return hdb.salaryItems.find(it => it.id === itemId)?.name ?? itemId;
}
const items = computed(() => {
  const p = props.profile;
  if (!p) return [];
  return hdb.salaryProfileVersions
    .filter(v => v.profileId === p.id)
    .sort((a, b) => b.effectDate.localeCompare(a.effectDate))
    .map(v => ({
      time: v.effectDate,
      title: `${v.sourceDoc}${v.id === p.currentVersionId ? '（当前版本）' : ''}`,
      detail: v.items.map(x => `${itemName(x.itemId)}：${props.canSalary ? x.amount : '授权可见'}`).join('；')
    }));
});
const title = computed(() => {
  const p = props.profile;
  if (!p) return '版本链';
  const userName = hdb.employees.find(e => e.id === p.userId)?.name ?? p.userId;
  return `版本链：${userName}`;
});

defineExpose({ items });
</script>

<template>
  <NDrawer
    :show="!!profile"
    :width="520"
    @update:show="
      (v: boolean) => {
        if (!v) emit('update:profile', null);
      }
    "
  >
    <NDrawerContent :title="title" closable>
      <HrTimeline :items="items" />
    </NDrawerContent>
  </NDrawer>
</template>

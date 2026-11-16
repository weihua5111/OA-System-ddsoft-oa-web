<script setup lang="ts">
// 20261116-chenweihua：核算异常清单抽屉（P2 Task 7 子组件）。阻断（无定薪/月报未锁定——整批不执行）
// 与警告（无参保/缺基本工资行——按 0 放行）分级展示，逐人给因供经办补数后重算。
// 依赖：demo/payroll-effects（PayrollIssue 类型）。被依赖：payroll-run.vue。
import type { PayrollIssue } from '../../demo/payroll-effects';

defineProps<{ show: boolean; month: string; issues: PayrollIssue[] }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();
</script>

<template>
  <NDrawer :show="show" :width="480" @update:show="(v: boolean) => emit('update:show', v)">
    <NDrawerContent :title="`异常清单 ${month}`" closable>
      <div v-if="issues.length" class="hr-pi__list">
        <div v-for="(i, idx) in issues" :key="`${i.userId}-${idx}`" class="hr-pi__row">
          <NTag size="small" :type="i.level === 'block' ? 'error' : 'warning'" :bordered="false">
            {{ i.level === 'block' ? '阻断' : '警告' }}
          </NTag>
          <span class="hr-pi__name">{{ i.userName }}</span>
          <span>{{ i.reason }}</span>
        </div>
      </div>
      <div v-else class="hr-pi__empty">
        <NEmpty description="无异常" />
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.hr-pi__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-pi__row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
.hr-pi__name {
  font-weight: 600;
  min-width: 72px;
}
.hr-pi__empty {
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

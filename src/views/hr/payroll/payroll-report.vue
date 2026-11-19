<script setup lang="ts">
// 20261116-chenweihua：薪酬报表（P2 Task 9，FR-PAY-09）。月度人力成本（部门/序列维度切换）+
// 同比环比（无可比期落「—」不臆造）+社保公积金汇总（个人/单位四象限）。
// 聚合口径全部在 demo/logic-pay-report 纯函数（P4 驾驶舱消费同一套数据函数，不建第二份口径）；
// 本组件只做月份/维度选择与掩码投影。金额属薪资敏感口径：展示随 SALARY_VIEW 掩码「授权可见」
// （T5 I1 口径）；环比/同比是相对比率不含绝对金额，随 PAY_VIEW 可见（基期金额不展示）。
// 报表作为 bank-export.vue 的 tab 挂载（页面级 PAY_VIEW 门由父页承担），不另立路由。
// 依赖：demo/store、demo/logic-pay-report、core/perms、共享组件。被依赖：payroll/bank-export.vue。
import { computed, ref, watch } from 'vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb } from '../demo/store';
import { costCompare, monthlyCost, socialFundSummary } from '../demo/logic-pay-report';
import { HR_PERMS, hrCan } from '../core/perms';

const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 成本月选项：有 paid/archived 核算单的月份（口径与 monthlyCost 一致），倒序最新在前。
const monthOptions = computed(() =>
  [...new Set(hdb.payrollRuns.filter(r => r.status === 'paid' || r.status === 'archived').map(r => r.month))]
    .sort((a, b) => b.localeCompare(a))
    .map(m => ({ label: m, value: m }))
);
const month = ref('');
// 数据装载/切换后旧月份失效即回最新成本月；手动清空（''）不被此 watcher 拉回（options 未变不触发）。
watch(
  monthOptions,
  opts => {
    if (!opts.some(o => o.value === month.value)) month.value = opts[0]?.value ?? '';
  },
  { immediate: true }
);
const dimension = ref<'dept' | 'sequence'>('dept');
const dimensionOptions = [
  { label: '部门维度', value: 'dept' },
  { label: '序列维度', value: 'sequence' }
];

const cost = computed(() =>
  monthlyCost({
    month: month.value,
    runs: hdb.payrollRuns,
    details: hdb.payrollDetails,
    employees: hdb.employees,
    depts: hdb.depts,
    levels: hdb.levels
  })
);
const compare = computed(() => costCompare({ month: month.value, runs: hdb.payrollRuns, details: hdb.payrollDetails }));
const summary = computed(() =>
  socialFundSummary({
    month: month.value,
    runs: hdb.payrollRuns,
    details: hdb.payrollDetails,
    enrollments: hdb.socialEnrollments,
    schemes: hdb.socialSchemes
  })
);

// 掩码投影：无 SALARY_VIEW 金额一律「授权可见」（固定串不保留量级，R49 口径由 maskSalary 承载，
// 此处沿用页面先例文案「授权可见」）；人数/维度名非薪资派生不掩码。
function amountText(v: number): string {
  return canSalary.value ? String(v) : '授权可见';
}
const reportRows = computed(() =>
  (dimension.value === 'dept' ? cost.value.byDept : cost.value.bySequence).map(b => ({
    key: b.key || 'unknown',
    name: b.name,
    headcount: b.headcount,
    grossText: amountText(b.gross),
    netText: amountText(b.net),
    socialText: amountText(b.socialPersonal),
    fundText: amountText(b.housingFundPersonal),
    taxText: amountText(b.tax)
  }))
);
const columns = computed(() => [
  { key: 'name', title: dimension.value === 'dept' ? '部门' : '序列', width: 160 },
  { key: 'headcount', title: '人数', width: 70 },
  { key: 'grossText', title: '应发合计', width: 110 },
  { key: 'netText', title: '实发合计', width: 110 },
  { key: 'socialText', title: '社保个人', width: 110 },
  { key: 'fundText', title: '公积金个人', width: 110 },
  { key: 'taxText', title: '个税合计', width: 110 }
]);
// 比率展示：null=无可比期落「—」；正数带 + 号便于阅读涨跌方向。
function rateText(rate: number | null): string {
  if (rate === null) return '—';
  return `${rate > 0 ? '+' : ''}${rate}%`;
}

defineExpose({ canSalary, month, monthOptions, dimension, cost, compare, summary, reportRows });
</script>

<template>
  <div class="hr-pay-report">
    <div class="hr-pay-report__filters">
      <NSelect
        :value="month || null"
        :options="monthOptions"
        placeholder="成本月份"
        size="small"
        class="hr-pay-report__month"
        @update:value="(v: string | null) => (month = v ?? '')"
      />
      <NSelect
        :value="dimension"
        :options="dimensionOptions"
        size="small"
        class="hr-pay-report__dim"
        @update:value="(v: 'dept' | 'sequence') => (dimension = v)"
      />
    </div>
    <template v-if="cost.headcount">
      <div class="hr-pay-report__trend">
        <div class="hr-pay-report__card">
          <span class="hr-pay-report__label">本期应发合计</span>
          <span class="hr-pay-report__value">{{ amountText(compare.gross) }}</span>
        </div>
        <div class="hr-pay-report__card">
          <span class="hr-pay-report__label">环比（{{ compare.mom.baseMonth }}）</span>
          <span class="hr-pay-report__value">{{ rateText(compare.mom.rate) }}</span>
        </div>
        <div class="hr-pay-report__card">
          <span class="hr-pay-report__label">同比（{{ compare.yoy.baseMonth }}）</span>
          <span class="hr-pay-report__value">{{ rateText(compare.yoy.rate) }}</span>
        </div>
        <div class="hr-pay-report__card">
          <span class="hr-pay-report__label">成本人数</span>
          <span class="hr-pay-report__value">{{ cost.headcount }}</span>
        </div>
      </div>
      <HrCrudTable inline-toolbar :rows="reportRows" :columns="columns" :search-keys="['name']" row-key="key" />
      <div class="hr-pay-report__social">
        <div class="hr-pay-report__social-title">社保公积金汇总（{{ summary.month }}）</div>
        <div class="hr-pay-report__social-grid">
          <span>社保个人：{{ amountText(summary.socialPersonal) }}</span>
          <span>社保单位：{{ amountText(summary.socialUnit) }}</span>
          <span>公积金个人：{{ amountText(summary.fundPersonal) }}</span>
          <span>公积金单位：{{ amountText(summary.fundUnit) }}</span>
          <span class="hr-pay-report__social-total">合计：{{ amountText(summary.total) }}</span>
        </div>
        <div class="hr-pay-report__hint">
          单位侧按当月有效参保×方案比例投影（明细无单位侧字段），实缴以后端真源为准。
        </div>
      </div>
    </template>
    <div v-else class="hr-pay-report__empty">
      <NEmpty description="暂无已发放核算数据" />
    </div>
  </div>
</template>

<style scoped>
.hr-pay-report {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hr-pay-report__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.hr-pay-report__month {
  width: 160px;
}
.hr-pay-report__dim {
  width: 140px;
}
.hr-pay-report__trend {
  display: flex;
  flex-direction: row;
  gap: 12px;
  flex-wrap: wrap;
}
.hr-pay-report__card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 16px;
  min-width: 150px;
  border: 1px solid rgb(var(--primary-color) / 0.3);
  border-radius: var(--app-radius, 6px);
}
.hr-pay-report__label {
  font-size: 12px;
  opacity: 0.7;
}
.hr-pay-report__value {
  font-size: 18px;
  font-weight: 600;
}
.hr-pay-report__social {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-pay-report__social-title {
  font-size: 14px;
  font-weight: 600;
}
.hr-pay-report__social-grid {
  display: flex;
  flex-direction: row;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 13px;
}
.hr-pay-report__social-total {
  font-weight: 600;
}
.hr-pay-report__hint {
  font-size: 12px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-pay-report__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

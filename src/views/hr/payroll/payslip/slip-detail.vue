<script setup lang="ts">
// 20261116-chenweihua：工资条单人明细展开（P2 Task 8 子组件，主页面 ≤500 行拆分）。
// 金额摘要+薪资项来源逐行+计税过程七字段（与 T7 run/detail-drawer 同构，但只渲染单条明细——
// employee 本人视图不得复用整 run 抽屉，避免把他人明细带进 DOM，TC-SEC-01）。
// 金额可见性由父级 canAmount 决定（SALARY_VIEW 或本人明细），本组件不重复造权限门；
// 无授权时金额/税率一律「授权可见」，不以位数/量级泄露区间（R49 口径）。
// 依赖：types/api/hr/payroll、demo/logic-payroll（round2 税率展示）。被依赖：payslip.vue。
import type { HrPayrollDetail } from '@/types/api/hr/payroll';
import { round2 } from '../../demo/logic-payroll';

const props = defineProps<{ detail: HrPayrollDetail; canAmount: boolean }>();

function amountText(v: number): string {
  return props.canAmount ? String(v) : '授权可见';
}
// 计税过程七字段（taxProcess 契约冻结逐字对齐）；预扣率由薪资派生，随金额一并掩码。
const TAX_FIELDS: { key: keyof HrPayrollDetail['taxProcess']; label: string }[] = [
  { key: 'cumulativeIncome', label: '累计收入' },
  { key: 'cumulativeDeduction', label: '累计减除费用' },
  { key: 'cumulativeTaxable', label: '累计应纳税所得额' },
  { key: 'rate', label: '预扣率' },
  { key: 'quickDeduction', label: '速算扣除数' },
  { key: 'cumulativeTax', label: '累计应预扣税' },
  { key: 'prepaid', label: '已预缴' }
];
function taxText(key: keyof HrPayrollDetail['taxProcess']): string {
  if (!props.canAmount) return '授权可见';
  return key === 'rate' ? `${round2(props.detail.taxProcess.rate * 100)}%` : String(props.detail.taxProcess[key]);
}
</script>

<template>
  <div class="hr-sd">
    <div class="hr-sd__summary">
      <span>应发 {{ amountText(detail.gross) }}</span>
      <span>社保 {{ amountText(detail.socialPersonal) }}</span>
      <span>公积金 {{ amountText(detail.housingFundPersonal) }}</span>
      <span>个税 {{ amountText(detail.tax) }}</span>
      <span>其他扣款 {{ amountText(detail.otherDeduction) }}</span>
      <span class="hr-sd__net">实发 {{ amountText(detail.net) }}</span>
    </div>
    <table class="hr-sd__items">
      <thead>
        <tr>
          <th>薪资项</th>
          <th>金额</th>
          <th>来源</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(it, idx) in detail.items" :key="idx">
          <td>{{ it.name }}</td>
          <td>{{ amountText(it.amount) }}</td>
          <td>{{ it.source }}</td>
        </tr>
      </tbody>
    </table>
    <h4 class="hr-sd__tax-title">计税过程（累计预扣法留痕）</h4>
    <div class="hr-sd__tax">
      <div v-for="f in TAX_FIELDS" :key="f.key" class="hr-sd__tax-field">
        <span class="hr-sd__tax-label">{{ f.label }}</span>
        <span>{{ taxText(f.key) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hr-sd {
  margin-top: 8px;
}
.hr-sd__summary {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 13px;
  margin-bottom: 8px;
}
.hr-sd__net {
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.hr-sd__items {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.hr-sd__items th,
.hr-sd__items td {
  text-align: left;
  padding: 4px 8px;
  border-bottom: 1px solid var(--divider-color, #efeff5);
}
.hr-sd__tax-title {
  font-size: 13px;
  margin: 10px 0 6px;
}
.hr-sd__tax {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 16px;
  font-size: 12px;
}
.hr-sd__tax-field {
  display: flex;
  gap: 8px;
}
.hr-sd__tax-label {
  width: 130px;
  opacity: 0.65;
  flex-shrink: 0;
}
</style>

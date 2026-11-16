<script setup lang="ts">
// 20261116-chenweihua：核算明细抽屉（P2 Task 7 子组件，主页面 ≤500 行拆分）。逐人薪资项来源展开
// （定薪版本/考勤月报/参保登记/累计预扣/奖惩单逐行 source 溯源）+计税过程七字段留痕展示。
// SALARY_VIEW 展示掩码（R49，T5 I1 口径）：无授权时金额/税率一律「授权可见」，不以位数/量级泄露区间。
// 依赖：demo/store（只读投影）、demo/logic-payroll（round2 合计）。被依赖：payroll-run.vue。
import { computed, ref } from 'vue';
import type { HrPayrollDetail } from '@/types/api/hr/payroll';
import { hdb } from '../../demo/store';
import { round2 } from '../../demo/logic-payroll';

const props = defineProps<{ runId: string | null; canSalary: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const run = computed(() => hdb.payrollRuns.find(r => r.id === props.runId) ?? null);
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const details = computed(() => hdb.payrollDetails.filter(d => d.runId === props.runId));
const totals = computed(() => ({
  gross: round2(details.value.reduce((s, d) => s + d.gross, 0)),
  net: round2(details.value.reduce((s, d) => s + d.net, 0))
}));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
function amountText(v: number): string {
  return props.canSalary ? String(v) : '授权可见';
}
// 计税过程七字段（taxProcess 契约冻结逐字对齐）；预扣率由薪资派生，随 SALARY_VIEW 一并掩码。
const TAX_FIELDS: { key: keyof HrPayrollDetail['taxProcess']; label: string }[] = [
  { key: 'cumulativeIncome', label: '累计收入' },
  { key: 'cumulativeDeduction', label: '累计减除费用' },
  { key: 'cumulativeTaxable', label: '累计应纳税所得额' },
  { key: 'rate', label: '预扣率' },
  { key: 'quickDeduction', label: '速算扣除数' },
  { key: 'cumulativeTax', label: '累计应预扣税' },
  { key: 'prepaid', label: '已预缴' }
];
function taxText(d: HrPayrollDetail, key: keyof HrPayrollDetail['taxProcess']): string {
  if (!props.canSalary) return '授权可见';
  return key === 'rate' ? `${round2(d.taxProcess.rate * 100)}%` : String(d.taxProcess[key]);
}
// 展开态按 userId 键控（重算后明细 id 换新，展开不漂移）；整体替换 Set 触发响应式。
const expanded = ref<Set<string>>(new Set());
function toggle(userId: string) {
  const next = new Set(expanded.value);
  if (next.has(userId)) next.delete(userId);
  else next.add(userId);
  expanded.value = next;
}
</script>

<template>
  <NDrawer
    :show="!!runId"
    :width="720"
    @update:show="
      (v: boolean) => {
        if (!v) emit('close');
      }
    "
  >
    <NDrawerContent :title="`核算明细 ${run?.month ?? ''}`" closable>
      <div class="hr-pd__summary">
        共 {{ details.length }} 人 · 应发合计 {{ amountText(totals.gross) }} · 实发合计 {{ amountText(totals.net) }}
      </div>
      <div v-if="details.length" class="hr-pd__list">
        <div v-for="d in details" :key="d.id" class="hr-pd__person">
          <div class="hr-pd__head">
            <span class="hr-pd__name">{{ nameOf(d.userId) }}</span>
            <span>应发 {{ amountText(d.gross) }}</span>
            <span>社保 {{ amountText(d.socialPersonal) }}</span>
            <span>公积金 {{ amountText(d.housingFundPersonal) }}</span>
            <span>个税 {{ amountText(d.tax) }}</span>
            <span>其他扣款 {{ amountText(d.otherDeduction) }}</span>
            <span class="hr-pd__net">实发 {{ amountText(d.net) }}</span>
            <NButton text size="small" type="primary" @click="toggle(d.userId)">
              {{ expanded.has(d.userId) ? '收起' : '展开' }}
            </NButton>
          </div>
          <div v-if="expanded.has(d.userId)" class="hr-pd__body">
            <table class="hr-pd__items">
              <thead>
                <tr>
                  <th>薪资项</th>
                  <th>金额</th>
                  <th>来源</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in d.items" :key="idx">
                  <td>{{ it.name }}</td>
                  <td>{{ amountText(it.amount) }}</td>
                  <td>{{ it.source }}</td>
                </tr>
              </tbody>
            </table>
            <h4 class="hr-pd__tax-title">计税过程（累计预扣法留痕）</h4>
            <div class="hr-pd__tax">
              <div v-for="f in TAX_FIELDS" :key="f.key" class="hr-pd__tax-field">
                <span class="hr-pd__tax-label">{{ f.label }}</span>
                <span>{{ taxText(d, f.key) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="hr-pd__empty">
        <NEmpty description="暂无明细（尚未核算或后台未就绪）" />
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.hr-pd__summary {
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 600;
}
.hr-pd__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-pd__person {
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
  padding: 8px 10px;
}
.hr-pd__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: center;
  font-size: 13px;
}
.hr-pd__name {
  font-weight: 600;
  min-width: 72px;
}
.hr-pd__net {
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.hr-pd__body {
  margin-top: 8px;
}
.hr-pd__items {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.hr-pd__items th,
.hr-pd__items td {
  text-align: left;
  padding: 4px 8px;
  border-bottom: 1px solid var(--divider-color, #efeff5);
}
.hr-pd__tax-title {
  font-size: 13px;
  margin: 10px 0 6px;
}
.hr-pd__tax {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 16px;
  font-size: 12px;
}
.hr-pd__tax-field {
  display: flex;
  gap: 8px;
}
.hr-pd__tax-label {
  width: 130px;
  opacity: 0.65;
  flex-shrink: 0;
}
.hr-pd__empty {
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

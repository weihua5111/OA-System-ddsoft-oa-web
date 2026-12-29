<script setup lang="ts">
// 20261229-chenweihua：预算试算弹窗（调用 precheck，不落账；刚性拦截时给出差额并可一键跳转发起调整）。
// 决策文案与语义色统一取自 semantic/rules，页面不另写一套判定。
import { computed, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NForm, NFormItem, NInputNumber, NModal, NSelect, NSpace } from 'naive-ui';
import type {
  BudgetPeriod,
  BudgetScope,
  DeptOption,
  ExpenseSubject,
  PrecheckResult
} from '@/types/api/expense-control';
import ExpBadge from '../../components/ExpBadge.vue';
import { CONTROL_MODE_LABEL, MATCHED_BY_LABEL, REQUIREMENT_LABEL } from '../../components/labels';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { decisionLabel, decisionTone, formatMoney, formatPercent } from '../../ai-native/semantic';
import type { PrecheckAdjustPayload } from './types';

const props = defineProps<{
  show: boolean;
  periods: BudgetPeriod[];
  depts: DeptOption[];
  subjects: ExpenseSubject[];
}>();
const emit = defineEmits<{
  'update:show': [value: boolean];
  createAdjust: [payload: PrecheckAdjustPayload];
}>();

const running = ref(false);
const error = ref('');
const result = ref<PrecheckResult | null>(null);
const form = reactive({
  periodId: '',
  deptId: '' as string | null,
  subjectId: '' as string | null,
  amount: 0 as number | null,
  budgetScope: 'IN_BUDGET' as BudgetScope
});

const periodOptions = computed(() =>
  props.periods.map(p => ({ label: p.name, value: p.id, disabled: p.status === 'CLOSED' }))
);
const deptOptions = computed(() =>
  props.depts.filter(d => d.parentId !== null).map(d => ({ label: d.name, value: d.id }))
);
const subjectOptions = computed(() =>
  props.subjects.map(s => ({ label: `${s.parentId ? '\u3000' : ''}${s.name}`, value: s.id }))
);
const scopeOptions = [
  { label: '预算内（占用预算额度）', value: 'IN_BUDGET' },
  { label: '预算外（不占用预算额度，单独统计）', value: 'OUT_OF_BUDGET' }
];
const decisionToneValue = computed(() => (result.value ? decisionTone(result.value.decision) : 'default'));
const canAdjust = computed(() => Boolean(result.value && result.value.decision === 'BLOCK' && result.value.canAdjust));

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    result.value = null;
    error.value = '';
    const active = props.periods.find(p => p.status === 'ACTIVE') ?? props.periods.find(p => p.status === 'DRAFT');
    form.periodId = active?.id ?? props.periods[0]?.id ?? '';
    form.deptId = null;
    form.subjectId = null;
    form.amount = 0;
    form.budgetScope = 'IN_BUDGET';
  }
);

watch([() => form.periodId, () => form.deptId, () => form.subjectId, () => form.amount, () => form.budgetScope], () => {
  result.value = null;
});

async function run(): Promise<void> {
  error.value = '';
  result.value = null;
  if (!form.periodId || !form.deptId || !form.subjectId) {
    error.value = '请选择预算期间、承担部门与费用科目。';
    return;
  }
  if (!(Number(form.amount) > 0)) {
    error.value = '本次费用金额必须大于 0。';
    return;
  }
  running.value = true;
  try {
    result.value = await expenseDataSource.precheck({
      periodId: form.periodId,
      deptId: form.deptId,
      subjectId: form.subjectId,
      amount: Number(form.amount),
      budgetScope: form.budgetScope
    });
  } catch (err) {
    error.value = errorMessageOf(err, '预算试算失败');
  } finally {
    running.value = false;
  }
}

function goAdjust(): void {
  const r = result.value;
  if (!r || !form.deptId || !form.subjectId) return;
  emit('createAdjust', {
    periodId: form.periodId,
    deptId: form.deptId,
    subjectId: form.subjectId,
    amount: r.gap > 0 ? r.gap : Number(form.amount) || 0,
    reason: `处理超预算试算拦截（可用 ${formatMoney(r.budget?.availableAmount ?? 0)}，本次 ${formatMoney(Number(form.amount) || 0)}）`
  });
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="预算试算（不落账）"
    style="width: 700px; max-width: 94vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <div class="ec-form-grid">
        <NFormItem label="预算期间" required>
          <NSelect v-model:value="form.periodId" :options="periodOptions" />
        </NFormItem>
        <NFormItem label="费用金额（元）" required>
          <NInputNumber
            v-model:value="form.amount"
            :min="0"
            :precision="2"
            style="width: 100%"
            placeholder="本次申请/报销金额"
          />
        </NFormItem>
        <NFormItem label="承担部门" required>
          <NSelect v-model:value="form.deptId" :options="deptOptions" filterable clearable placeholder="选择部门" />
        </NFormItem>
        <NFormItem label="费用科目" required>
          <NSelect
            v-model:value="form.subjectId"
            :options="subjectOptions"
            filterable
            clearable
            placeholder="选择科目"
          />
        </NFormItem>
        <NFormItem class="span-2" label="预算属性">
          <NSelect v-model:value="form.budgetScope" :options="scopeOptions" />
        </NFormItem>
      </div>
      <NSpace justify="end" style="margin-bottom: 10px">
        <NButton type="primary" :loading="running" @click="run">开始试算</NButton>
      </NSpace>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
    </NForm>

    <div v-if="result" class="result-box" role="status">
      <div class="result-head">
        <ExpBadge :text="decisionLabel(result.decision)" :tone="decisionToneValue" />
        <span v-if="result.code" class="ec-muted">判定码：{{ result.code }}</span>
      </div>
      <p class="result-msg">{{ result.message }}</p>
      <div class="result-grid">
        <div>
          <span>本次金额</span>
          <b>{{ formatMoney(Number(form.amount) || 0) }}</b>
        </div>
        <div>
          <span>差额（缺口）</span>
          <b :class="{ 'is-bad': result.gap > 0 }">{{ formatMoney(result.gap) }}</b>
        </div>
        <div>
          <span>超预算金额</span>
          <b :class="{ 'is-bad': result.overAmount > 0 }">{{ formatMoney(result.overAmount) }}</b>
        </div>
        <div>
          <span>需填写原因</span>
          <b>{{ result.requireReason ? '是' : '否' }}</b>
        </div>
        <div>
          <span>需审批通过</span>
          <b>{{ result.requireApproval ? '是' : '否' }}</b>
        </div>
        <div>
          <span>可发起调整</span>
          <b>{{ result.canAdjust ? '是' : '否' }}</b>
        </div>
      </div>

      <div class="result-section">
        <h5>命中规则：{{ MATCHED_BY_LABEL[result.rule.matchedBy] || result.rule.matchedBy }}</h5>
        <p>
          控制方式：{{ CONTROL_MODE_LABEL[result.rule.mode] }} · 预警阈值 {{ result.rule.warnThreshold }}% · 超限阈值
          {{ result.rule.overThreshold }}% · 允许预算外：{{ result.rule.allowOutOfBudget ? '是' : '否' }} ·
          预算外要求：{{ REQUIREMENT_LABEL[result.rule.outOfBudgetRequirement] }}
        </p>
      </div>

      <div class="result-section">
        <h5>对应预算行</h5>
        <template v-if="result.budget">
          <p>
            {{ result.budget.deptName }} · {{ result.budget.subjectName }}：总额度
            {{ formatMoney(result.budget.totalAmount) }}，占用 {{ formatMoney(result.budget.committedAmount) }}，已用
            {{ formatMoney(result.budget.usedAmount) }}，可用
            <b :class="{ 'is-bad': result.budget.availableAmount < Number(form.amount) }">
              {{ formatMoney(result.budget.availableAmount) }}
            </b>
            ，执行率
            {{ formatPercent(result.budget.executionRate) }}
          </p>
        </template>
        <p v-else class="ec-muted">未找到该部门 + 科目 + 期间的生效预算行。</p>
      </div>

      <NAlert v-if="canAdjust" type="warning" :bordered="false">
        刚性控制已拦截本次费用，但可以走「调整 → 生效解除」闭环：发起预算追加调整，审批通过后即可解除拦截并重新提交。
        <div style="margin-top: 8px">
          <NButton size="small" type="primary" @click="goAdjust">
            去发起预算调整（带入差额 {{ formatMoney(result.gap) }}）→
          </NButton>
        </div>
      </NAlert>
      <NAlert v-else-if="result.decision === 'SOFT_PASS'" type="warning" :bordered="false">
        柔性控制放行：实际提交时需填写超预算原因，并计入超预算金额与预警清单。
      </NAlert>
      <NAlert v-else-if="result.decision === 'OUT_OF_BUDGET'" type="info" :bordered="false">
        预算外费用不扣减预算额度，但需按规则填写原因或完成审批，并单独计入预算外统计。
      </NAlert>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.err {
  margin: 0;
  font-size: 12px;
  color: var(--ec-error);
}
.result-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius);
  background: var(--ec-fill);
}
.result-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.result-msg {
  margin: 0;
  font-size: 13px;
  color: var(--ec-text);
}
.result-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 12px;
}
.result-grid div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius-sm);
  background: var(--ec-surface);
  font-size: 12px;
}
.result-grid span {
  color: var(--ec-muted);
}
.result-grid b {
  color: var(--ec-text);
  font-variant-numeric: tabular-nums;
}
.result-grid b.is-bad {
  color: var(--ec-error);
}
.result-section h5 {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ec-text);
}
.result-section p {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ec-text-2);
}
.result-section b.is-bad {
  color: var(--ec-error);
}
@media (max-width: 640px) {
  .result-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

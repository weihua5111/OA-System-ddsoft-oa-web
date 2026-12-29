<script setup lang="ts">
// 20261229-chenweihua：预算编制弹窗（部门 × 科目 × 年度总额 + 12 个月分解，均摊可手改）。
// 校验：月度分解合计必须等于年度预算（与 adapter 保存校验同口径），不一致禁止提交并给出差额。
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NInputNumber, NModal, NSelect, NSpace } from 'naive-ui';
import type { BudgetRow, DeptOption, ExpenseSubject } from '@/types/api/expense-control';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { round2 } from '../../ai-native/semantic';

const props = defineProps<{
  show: boolean;
  budget: BudgetRow | null;
  periodId: string;
  periodName: string;
  depts: DeptOption[];
  subjects: ExpenseSubject[];
}>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [budget: BudgetRow] }>();

const saving = ref(false);
const error = ref('');
const form = reactive({
  deptId: '' as string | null,
  subjectId: '' as string | null,
  budgetAmount: 0,
  monthly: Array.from({ length: 12 }, () => 0),
  remark: ''
});

const isEdit = computed(() => Boolean(props.budget));
const deptOptions = computed(() =>
  props.depts.filter(d => d.parentId !== null).map(d => ({ label: `${d.code} ${d.name}`, value: d.id }))
);
const subjectOptions = computed(() =>
  props.subjects.map(s => ({ label: `${s.parentId ? '\u3000' : ''}${s.code} ${s.name}`, value: s.id }))
);

const monthlySum = computed(() => round2(form.monthly.reduce((sum, v) => sum + (Number(v) || 0), 0)));
const diff = computed(() => round2((Number(form.budgetAmount) || 0) - monthlySum.value));
const balanced = computed(() => Math.abs(diff.value) < 0.01);

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    error.value = '';
    if (props.budget) {
      const monthly = Array.from({ length: 12 }, (_, index) => round2(props.budget?.monthly[index] ?? 0));
      Object.assign(form, {
        deptId: props.budget.deptId,
        subjectId: props.budget.subjectId,
        budgetAmount: props.budget.budgetAmount,
        monthly,
        remark: ''
      });
    } else {
      Object.assign(form, {
        deptId: null,
        subjectId: null,
        budgetAmount: 0,
        monthly: Array.from({ length: 12 }, () => 0),
        remark: ''
      });
    }
  }
);

function fillEven(): void {
  const total = round2(Number(form.budgetAmount) || 0);
  const base = round2(Math.floor((total / 12) * 100) / 100);
  const months = Array.from({ length: 12 }, () => base);
  months[11] = round2(total - base * 11);
  form.monthly = months;
}
function clearMonthly(): void {
  form.monthly = Array.from({ length: 12 }, () => 0);
}
function setMonth(index: number, value: number | null): void {
  form.monthly[index] = round2(Number(value) || 0);
}

async function submit(): Promise<void> {
  error.value = '';
  if (!form.deptId || !form.subjectId) {
    error.value = '请选择承担部门与费用科目。';
    return;
  }
  if ((Number(form.budgetAmount) || 0) < 0) {
    error.value = '年度预算不能为负数。';
    return;
  }
  if (!balanced.value) {
    error.value = `月度分解合计 ${monthlySum.value.toFixed(2)} 与年度预算 ${round2(Number(form.budgetAmount) || 0).toFixed(2)} 相差 ${diff.value.toFixed(2)}，请先调整月度分解。`;
    return;
  }
  saving.value = true;
  try {
    const saved = await expenseDataSource.saveBudget({
      ...(props.budget ? { id: props.budget.id } : {}),
      periodId: props.periodId,
      deptId: form.deptId,
      subjectId: form.subjectId,
      budgetAmount: round2(Number(form.budgetAmount) || 0),
      monthly: form.monthly.map(v => round2(Number(v) || 0)),
      remark: form.remark.trim()
    });
    emit('saved', saved);
    emit('update:show', false);
  } catch (err) {
    error.value = errorMessageOf(err, '保存预算行失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? `编辑预算行 · ${periodName}` : `新增预算行 · ${periodName}`"
    style="width: 760px; max-width: 94vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm label-placement="left" label-width="90" size="small">
      <div class="ec-form-grid">
        <NFormItem label="承担部门" required>
          <NSelect
            v-model:value="form.deptId"
            :options="deptOptions"
            filterable
            :disabled="isEdit"
            placeholder="选择部门"
          />
        </NFormItem>
        <NFormItem label="费用科目" required>
          <NSelect
            v-model:value="form.subjectId"
            :options="subjectOptions"
            filterable
            :disabled="isEdit"
            placeholder="选择科目"
          />
        </NFormItem>
      </div>

      <div class="amount-row">
        <NFormItem label="年度预算（元）" required style="margin-bottom: 0">
          <NInputNumber
            v-model:value="form.budgetAmount"
            :min="0"
            :precision="2"
            style="width: 200px"
            placeholder="年度总额"
          />
        </NFormItem>
        <NSpace>
          <NButton size="small" @click="fillEven">按 12 个月均摊</NButton>
          <NButton size="small" @click="clearMonthly">月度清零</NButton>
        </NSpace>
      </div>

      <div class="month-grid">
        <label v-for="(value, index) in form.monthly" :key="index" class="month-cell">
          <span class="month-label">{{ index + 1 }}月</span>
          <NInputNumber
            :value="value"
            :min="0"
            :precision="2"
            :show-button="false"
            size="small"
            style="width: 100%"
            @update:value="(v: number | null) => setMonth(index, v)"
          />
        </label>
      </div>

      <div class="sum-row" :class="{ 'is-bad': !balanced }">
        <span>
          年度预算：
          <b>{{ round2(Number(form.budgetAmount) || 0).toFixed(2) }}</b>
        </span>
        <span>
          月度合计：
          <b>{{ monthlySum.toFixed(2) }}</b>
        </span>
        <span v-if="balanced">✓ 合计一致</span>
        <span v-else>✗ 差额：{{ diff.toFixed(2) }}</span>
      </div>

      <NFormItem label="备注" style="margin-top: 12px">
        <NInput v-model:value="form.remark" type="textarea" :rows="2" placeholder="选填" />
      </NFormItem>
      <p class="hint">草稿保存后可提交审批；审批通过即生效并记入额度账（总额度 = 预算额 + 调整额）。</p>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" :disabled="!balanced" @click="submit">保存草稿</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.amount-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.amount-row :deep(.n-form-item-blank) {
  min-height: 30px;
}
.month-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}
.month-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.month-label {
  font-size: 11px;
  color: var(--ec-muted);
}
.sum-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 10px;
  padding: 8px 12px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius-sm);
  background: var(--ec-fill);
  font-size: 12px;
  color: var(--ec-text-2);
}
.sum-row b {
  color: var(--ec-text);
  font-variant-numeric: tabular-nums;
}
.sum-row.is-bad {
  border-color: var(--ec-error);
  color: var(--ec-error);
}
.hint {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--ec-muted);
}
.err {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--ec-error);
}
@media (max-width: 720px) {
  .month-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>

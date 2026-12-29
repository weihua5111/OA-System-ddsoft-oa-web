<script setup lang="ts">
// 20261229-chenweihua：预算调整单编辑弹窗（追加 ADD / 调减 CUT / 调剂 TRANSFER）。
// 校验：金额 > 0、原因必填；调剂调出方与目标不能相同；前端提示调出方可用额度（服务端仍强制校验）。
import { computed, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NForm, NFormItem, NInput, NInputNumber, NModal, NSelect, NSpace } from 'naive-ui';
import type {
  AdjustType,
  BudgetAdjust,
  BudgetAdjustSaveParams,
  BudgetPeriod,
  BudgetRow,
  DeptOption,
  ExpenseSubject
} from '@/types/api/expense-control';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { formatMoney, round2 } from '../../ai-native/semantic';
import { ADJUST_TYPE_LABEL, selectOptionsOf } from '../../components/labels';

const props = defineProps<{
  show: boolean;
  adjust: BudgetAdjust | null;
  periods: BudgetPeriod[];
  depts: DeptOption[];
  subjects: ExpenseSubject[];
  prefill?: Partial<BudgetAdjustSaveParams> | null;
}>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [adjust: BudgetAdjust] }>();

const saving = ref(false);
const error = ref('');
const fromBudget = ref<BudgetRow | null>(null);
const targetBudget = ref<BudgetRow | null>(null);
const form = reactive<BudgetAdjustSaveParams>({
  id: undefined,
  type: 'ADD',
  periodId: '',
  deptId: '',
  subjectId: '',
  fromDeptId: null,
  fromSubjectId: null,
  amount: 0,
  reason: '',
  sourceBizNo: '',
  sourceId: undefined,
  remark: ''
});

const isEdit = computed(() => Boolean(props.adjust));
const typeOptions = selectOptionsOf(ADJUST_TYPE_LABEL);
const periodOptions = computed(() =>
  props.periods.map(p => ({ label: p.name, value: p.id, disabled: p.status === 'CLOSED' }))
);
const deptOptions = computed(() =>
  props.depts.filter(d => d.parentId !== null).map(d => ({ label: d.name, value: d.id }))
);
const subjectOptions = computed(() =>
  props.subjects.map(s => ({ label: `${s.parentId ? '\u3000' : ''}${s.name}`, value: s.id }))
);

const targetLabel = computed(() => {
  if (form.type === 'TRANSFER') return '调入';
  if (form.type === 'CUT') return '调减';
  return '追加';
});
const fromAvailable = computed(() => fromBudget.value?.availableAmount ?? null);
const fromInsufficient = computed(
  () =>
    form.type === 'TRANSFER' && fromAvailable.value !== null && round2(Number(form.amount) || 0) > fromAvailable.value
);
const targetInsufficient = computed(
  () =>
    form.type === 'CUT' && targetBudget.value && round2(Number(form.amount) || 0) > targetBudget.value.availableAmount
);
const samePair = computed(
  () =>
    form.type === 'TRANSFER' &&
    Boolean(form.fromDeptId) &&
    Boolean(form.fromSubjectId) &&
    form.fromDeptId === form.deptId &&
    form.fromSubjectId === form.subjectId
);

function fillFromAdjust(a: BudgetAdjust): void {
  Object.assign(form, {
    id: a.id,
    type: a.type,
    periodId: a.periodId,
    deptId: a.deptId,
    subjectId: a.subjectId,
    fromDeptId: a.fromDeptId ?? null,
    fromSubjectId: a.fromSubjectId ?? null,
    amount: a.amount,
    reason: a.reason,
    sourceBizNo: a.sourceBizNo ?? '',
    sourceId: a.sourceId,
    remark: a.remark ?? ''
  });
}

function fillFromPrefill(): void {
  const p = props.prefill ?? {};
  const activePeriod = props.periods.find(item => item.status === 'ACTIVE');
  Object.assign(form, {
    id: undefined,
    type: (p.type as AdjustType) ?? 'ADD',
    periodId: p.periodId ?? activePeriod?.id ?? props.periods[0]?.id ?? '',
    deptId: p.deptId ?? '',
    subjectId: p.subjectId ?? '',
    fromDeptId: p.fromDeptId ?? null,
    fromSubjectId: p.fromSubjectId ?? null,
    amount: p.amount ?? 0,
    reason: p.reason ?? '',
    sourceBizNo: p.sourceBizNo ?? '',
    sourceId: p.sourceId,
    remark: p.remark ?? ''
  });
}

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    error.value = '';
    fromBudget.value = null;
    targetBudget.value = null;
    if (props.adjust) fillFromAdjust(props.adjust);
    else fillFromPrefill();
    loadPreview().catch(() => undefined);
  }
);

async function loadPreview(): Promise<void> {
  if (!props.show || !form.periodId) return;
  try {
    const list = await expenseDataSource.listBudgets({ periodId: form.periodId, includeChildren: false });
    targetBudget.value =
      form.deptId && form.subjectId
        ? (list.find(b => b.deptId === form.deptId && b.subjectId === form.subjectId && b.status === 'ACTIVE') ?? null)
        : null;
    fromBudget.value =
      form.type === 'TRANSFER' && form.fromDeptId && form.fromSubjectId
        ? (list.find(
            b => b.deptId === form.fromDeptId && b.subjectId === form.fromSubjectId && b.status === 'ACTIVE'
          ) ?? null)
        : null;
  } catch {
    fromBudget.value = null;
    targetBudget.value = null;
  }
}

watch(
  [
    () => form.periodId,
    () => form.deptId,
    () => form.subjectId,
    () => form.fromDeptId,
    () => form.fromSubjectId,
    () => form.type
  ],
  () => {
    loadPreview().catch(() => undefined);
  }
);

function onTypeChange(value: AdjustType): void {
  form.type = value;
  if (value !== 'TRANSFER') {
    form.fromDeptId = null;
    form.fromSubjectId = null;
  }
}

function transferErrorOf(amount: number): string {
  if (!form.fromDeptId || !form.fromSubjectId) return '调剂必须选择调出部门与调出科目。';
  if (samePair.value) return '调出与调入的部门、科目不能完全相同。';
  if (fromInsufficient.value) {
    return `调出方可用额度 ${formatMoney(fromAvailable.value)} 小于调出金额 ${formatMoney(amount)}，请调整金额或更换调出方。`;
  }
  return '';
}

function validateForm(amount: number): string {
  if (!form.periodId) return '请选择预算期间。';
  if (!form.deptId || !form.subjectId) return `请选择${targetLabel.value}部门与${targetLabel.value}科目。`;
  if (!(amount > 0)) return '调整金额必须大于 0。';
  if (!form.reason.trim()) return '请填写调整原因（审批留痕必填）。';
  if (form.type === 'TRANSFER') return transferErrorOf(amount);
  if (targetInsufficient.value) {
    return `调减金额 ${formatMoney(amount)} 超过目标预算当前可用 ${formatMoney(targetBudget.value?.availableAmount ?? 0)}，不能调减。`;
  }
  return '';
}

async function submit(): Promise<void> {
  error.value = '';
  const amount = round2(Number(form.amount) || 0);
  const message = validateForm(amount);
  if (message) {
    error.value = message;
    return;
  }
  saving.value = true;
  try {
    const saved = await expenseDataSource.saveAdjust({
      ...(props.adjust ? { id: props.adjust.id } : {}),
      type: form.type,
      periodId: form.periodId,
      deptId: form.deptId,
      subjectId: form.subjectId,
      fromDeptId: form.type === 'TRANSFER' ? form.fromDeptId : null,
      fromSubjectId: form.type === 'TRANSFER' ? form.fromSubjectId : null,
      amount,
      reason: form.reason.trim(),
      sourceBizNo: form.sourceBizNo?.trim() || undefined,
      sourceId: form.sourceId || undefined,
      remark: form.remark?.trim() || undefined
    });
    emit('saved', saved);
    emit('update:show', false);
  } catch (err) {
    error.value = errorMessageOf(err, '保存调整单失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? `编辑调整单 · ${adjust?.code ?? ''}` : '发起预算调整'"
    style="width: 680px; max-width: 94vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NAlert v-if="form.sourceBizNo" type="warning" :bordered="false" style="margin-bottom: 12px">
      来源单据：
      <b>{{ form.sourceBizNo }}</b>
      （超预算拦截单据，调整审批生效后自动解除拦截）
    </NAlert>
    <NForm label-placement="left" label-width="100" size="small">
      <div class="ec-form-grid">
        <NFormItem label="调整类型" required>
          <NSelect :value="form.type" :options="typeOptions" @update:value="(v: AdjustType) => onTypeChange(v)" />
        </NFormItem>
        <NFormItem label="预算期间" required>
          <NSelect v-model:value="form.periodId" :options="periodOptions" />
        </NFormItem>

        <template v-if="form.type === 'TRANSFER'">
          <NFormItem label="调出部门" required>
            <NSelect
              v-model:value="form.fromDeptId"
              :options="deptOptions"
              filterable
              clearable
              placeholder="选择调出部门"
            />
          </NFormItem>
          <NFormItem label="调出科目" required>
            <NSelect
              v-model:value="form.fromSubjectId"
              :options="subjectOptions"
              filterable
              clearable
              placeholder="选择调出科目"
            />
          </NFormItem>
        </template>

        <NFormItem :label="`${targetLabel}部门`" required>
          <NSelect v-model:value="form.deptId" :options="deptOptions" filterable clearable placeholder="选择部门" />
        </NFormItem>
        <NFormItem :label="`${targetLabel}科目`" required>
          <NSelect
            v-model:value="form.subjectId"
            :options="subjectOptions"
            filterable
            clearable
            placeholder="选择科目"
          />
        </NFormItem>
        <NFormItem label="调整金额（元）" required>
          <NInputNumber v-model:value="form.amount" :min="0" :precision="2" style="width: 100%" />
        </NFormItem>
        <NFormItem label="来源单据">
          <NInput v-model:value="form.sourceBizNo" placeholder="选填，如被拦截单据号" />
        </NFormItem>
        <NFormItem class="span-2" label="调整原因" required>
          <NInput v-model:value="form.reason" type="textarea" :rows="2" placeholder="说明为什么调整，审批人将看到" />
        </NFormItem>
        <NFormItem class="span-2" label="备注">
          <NInput v-model:value="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </NFormItem>
      </div>

      <div v-if="form.type === 'TRANSFER'" class="preview-box">
        <template v-if="fromBudget">
          <span>
            调出方当前可用：
            <b>{{ formatMoney(fromBudget.availableAmount) }}</b>
          </span>
          <span :class="{ 'is-bad': fromInsufficient }">
            调出后可用：
            <b>{{ formatMoney(fromBudget.availableAmount - round2(Number(form.amount) || 0)) }}</b>
          </span>
        </template>
        <span v-else class="ec-muted">选择调出部门与科目后显示其可用额度</span>
      </div>
      <div v-if="form.type === 'CUT' && targetBudget" class="preview-box">
        <span>
          目标预算当前可用：
          <b>{{ formatMoney(targetBudget.availableAmount) }}</b>
        </span>
        <span :class="{ 'is-bad': targetInsufficient }">
          调减后可用：
          <b>{{ formatMoney(targetBudget.availableAmount - round2(Number(form.amount) || 0)) }}</b>
        </span>
      </div>
      <p class="hint">调整单保存为草稿；提交后进入审批中，审批通过即生效并写入额度账流水。</p>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存草稿</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.preview-box {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 4px 0 8px;
  padding: 8px 12px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius-sm);
  background: var(--ec-fill);
  font-size: 12px;
  color: var(--ec-text-2);
}
.preview-box b {
  color: var(--ec-text);
  font-variant-numeric: tabular-nums;
}
.is-bad,
.is-bad b {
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
</style>

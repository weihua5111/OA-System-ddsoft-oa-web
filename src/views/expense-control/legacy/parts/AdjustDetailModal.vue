<script setup lang="ts">
// 20261229-chenweihua：预算调整单详情弹窗（调整前后额度对比、来源单据、按状态机的提交/审批/驳回/撤回）。
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDescriptions, NDescriptionsItem, NInput, NModal, NPopconfirm, NSpace, NSpin } from 'naive-ui';
import type { BudgetAdjust, BudgetRow } from '@/types/api/expense-control';
import ExpBadge from '../../components/ExpBadge.vue';
import {
  ADJUST_STATUS_LABEL,
  ADJUST_STATUS_TONE,
  ADJUST_TYPE_LABEL,
  ADJUST_TYPE_TONE,
  fmtDate
} from '../../components/labels';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { EXPENSE_ROUTES, formatMoney, round2 } from '../../ai-native/semantic';

const props = defineProps<{ show: boolean; adjust: BudgetAdjust | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean]; changed: [] }>();

const router = useRouter();
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const remark = ref('');
const targetBudget = ref<BudgetRow | null>(null);
const fromBudget = ref<BudgetRow | null>(null);
const current = ref<BudgetAdjust | null>(null);

const row = computed(() => current.value ?? props.adjust);

interface DiffItem {
  label: string;
  totalBefore: number;
  totalAfter: number;
  availableBefore: number;
  availableAfter: number;
}
function diffOf(input: { label: string; budget: BudgetRow; delta: number; applied: boolean }): DiffItem {
  // 已生效时当前额度已包含调整额：当前值=调整后，反推调整前；未生效时当前值=调整前
  const { label, budget, delta, applied } = input;
  if (applied) {
    return {
      label,
      totalBefore: round2(budget.totalAmount - delta),
      totalAfter: budget.totalAmount,
      availableBefore: round2(budget.availableAmount - delta),
      availableAfter: budget.availableAmount
    };
  }
  return {
    label,
    totalBefore: budget.totalAmount,
    totalAfter: round2(budget.totalAmount + delta),
    availableBefore: budget.availableAmount,
    availableAfter: round2(budget.availableAmount + delta)
  };
}
const diffs = computed<DiffItem[]>(() => {
  const a = row.value;
  if (!a) return [];
  const list: DiffItem[] = [];
  const applied = a.status === 'APPROVED';
  const sign = a.type === 'CUT' ? -1 : 1;
  if (targetBudget.value) {
    let label = '追加预算行';
    if (a.type === 'TRANSFER') label = '调入预算行';
    else if (a.type === 'CUT') label = '调减预算行';
    list.push(diffOf({ label, budget: targetBudget.value, delta: round2(sign * a.amount), applied }));
  }
  if (a.type === 'TRANSFER' && fromBudget.value) {
    list.push(diffOf({ label: '调出预算行', budget: fromBudget.value, delta: round2(-a.amount), applied }));
  }
  return list;
});

async function loadBudgets(): Promise<void> {
  const a = props.adjust;
  if (!a) return;
  loading.value = true;
  try {
    const list = await expenseDataSource.listBudgets({ periodId: a.periodId, includeChildren: false });
    targetBudget.value = list.find(b => b.deptId === a.deptId && b.subjectId === a.subjectId) ?? null;
    fromBudget.value =
      a.type === 'TRANSFER' && a.fromDeptId && a.fromSubjectId
        ? (list.find(b => b.deptId === a.fromDeptId && b.subjectId === a.fromSubjectId) ?? null)
        : null;
  } catch {
    targetBudget.value = null;
    fromBudget.value = null;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    current.value = props.adjust ? { ...props.adjust } : null;
    remark.value = '';
    error.value = '';
    loadBudgets().catch(() => undefined);
  }
);

async function run(action: 'submit' | 'approve' | 'reject' | 'cancel'): Promise<void> {
  const a = row.value;
  if (!a) return;
  busy.value = true;
  error.value = '';
  try {
    if (action === 'submit') current.value = await expenseDataSource.submitAdjust(a.id);
    if (action === 'approve') current.value = await expenseDataSource.approveAdjust(a.id);
    if (action === 'reject') current.value = await expenseDataSource.rejectAdjust(a.id, remark.value.trim());
    if (action === 'cancel') current.value = await expenseDataSource.cancelAdjust(a.id);
    remark.value = '';
    emit('changed');
    await loadBudgets();
  } catch (err) {
    error.value = errorMessageOf(err, '调整单操作失败');
  } finally {
    busy.value = false;
  }
}

function locateSource(): void {
  const bizNo = row.value?.sourceBizNo;
  if (!bizNo) return;
  emit('update:show', false);
  router.push({ path: EXPENSE_ROUTES.adjust, query: { keyword: bizNo } }).catch(() => undefined);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="`预算调整单详情 · ${row?.code ?? ''}`"
    style="width: 760px; max-width: 96vw"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <div v-if="row" class="detail-body">
      <NDescriptions :column="2" label-placement="left" size="small" bordered>
        <NDescriptionsItem label="调整单号">{{ row.code }}</NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <ExpBadge :text="ADJUST_STATUS_LABEL[row.status]" :tone="ADJUST_STATUS_TONE[row.status]" />
        </NDescriptionsItem>
        <NDescriptionsItem label="调整类型">
          <ExpBadge :text="ADJUST_TYPE_LABEL[row.type]" :tone="ADJUST_TYPE_TONE[row.type]" />
        </NDescriptionsItem>
        <NDescriptionsItem label="预算期间">{{ row.periodName }}</NDescriptionsItem>
        <NDescriptionsItem
          :label="
            row.type === 'TRANSFER' ? '调入部门 / 科目' : row.type === 'CUT' ? '调减部门 / 科目' : '追加部门 / 科目'
          "
        >
          {{ row.deptName }} / {{ row.subjectName }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="row.type === 'TRANSFER'" label="调出部门 / 科目">
          {{ row.fromDeptName || '—' }} / {{ row.fromSubjectName || '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="调整金额">
          <b class="ec-num">{{ formatMoney(row.amount) }}</b>
        </NDescriptionsItem>
        <NDescriptionsItem label="申请人 / 申请日期">{{ row.applicant }} · {{ row.applyDate }}</NDescriptionsItem>
        <NDescriptionsItem label="审批人 / 审批时间">
          {{ row.approver || '—' }}{{ row.approvedAt ? ` · ${fmtDate(row.approvedAt)}` : '' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="来源单据">
          <template v-if="row.sourceBizNo">
            <span>{{ row.sourceBizNo }}</span>
            <button type="button" class="ec-link" style="margin-left: 8px" @click="locateSource">定位来源单据 →</button>
          </template>
          <span v-else>—</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="调整原因" :span="2">{{ row.reason }}</NDescriptionsItem>
        <NDescriptionsItem v-if="row.remark" label="备注" :span="2">{{ row.remark }}</NDescriptionsItem>
      </NDescriptions>

      <section class="diff-section">
        <h4 class="diff-title">
          调整前后额度对比
          <span class="ec-muted">
            {{ row.status === 'APPROVED' ? '（已生效，调整前后为生效前与当前值）' : '（按当前额度测算生效后值）' }}
          </span>
        </h4>
        <div v-if="loading" class="diff-loading"><NSpin size="small" /></div>
        <table v-else-if="diffs.length" class="diff-table">
          <thead>
            <tr>
              <th>预算行</th>
              <th class="num">总额度（前）</th>
              <th class="num">总额度（后）</th>
              <th class="num">可用（前）</th>
              <th class="num">可用（后）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in diffs" :key="item.label">
              <td>{{ item.label }}</td>
              <td class="num">{{ formatMoney(item.totalBefore) }}</td>
              <td class="num">{{ formatMoney(item.totalAfter) }}</td>
              <td class="num">{{ formatMoney(item.availableBefore) }}</td>
              <td class="num">{{ formatMoney(item.availableAfter) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="ec-muted">未找到对应预算行，无法展示前后对比。</p>
      </section>

      <div v-if="row.status === 'PENDING'" class="reject-box">
        <NInput
          v-model:value="remark"
          size="small"
          placeholder="审批意见（驳回时建议填写；通过时选填）"
          :disabled="busy"
        />
      </div>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
    </div>

    <template #footer>
      <div class="footer-row">
        <NSpace>
          <NButton v-if="row?.status === 'DRAFT'" type="primary" :loading="busy" @click="run('submit')">
            提交审批
          </NButton>
          <NPopconfirm v-if="row?.status === 'PENDING'" @positive-click="run('approve')">
            <template #trigger>
              <NButton type="success" :loading="busy">审批通过</NButton>
            </template>
            审批通过后立即生效并写入额度账、更新预算可用额度，确认通过？
          </NPopconfirm>
          <NPopconfirm v-if="row?.status === 'PENDING'" @positive-click="run('reject')">
            <template #trigger>
              <NButton type="error" :loading="busy">驳回</NButton>
            </template>
            驳回后调整单不再生效，对应被拦截单据保持拦截，确认驳回？
          </NPopconfirm>
          <NPopconfirm v-if="row?.status === 'DRAFT' || row?.status === 'PENDING'" @positive-click="run('cancel')">
            <template #trigger>
              <NButton :loading="busy">撤回</NButton>
            </template>
            撤回后调整单作废且不可恢复，确认撤回？
          </NPopconfirm>
        </NSpace>
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.diff-section {
  min-width: 0;
}
.diff-title {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ec-text);
}
.diff-loading {
  padding: 12px 0;
}
.diff-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.diff-table th,
.diff-table td {
  padding: 6px 10px;
  border: 1px solid var(--ec-border-soft);
  text-align: left;
  color: var(--ec-text-2);
}
.diff-table th {
  background: var(--ec-fill);
  color: var(--ec-muted);
  font-weight: 500;
}
.diff-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--ec-text);
}
.reject-box {
  margin-top: 2px;
}
.err {
  margin: 0;
  font-size: 12px;
  color: var(--ec-error);
}
.footer-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
:deep(.n-descriptions-table-content) {
  font-size: 12px;
}
</style>

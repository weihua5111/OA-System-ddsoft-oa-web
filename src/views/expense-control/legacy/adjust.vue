<script setup lang="ts">
// 20261229-chenweihua：预算调整页（调整单列表 + 超预算拦截单据闭环 + 追加/调减/调剂）。
// 闭环：拦截单据卡片一键发起调整（带入差额与来源单据）→ 审批通过后自动解除拦截；驳回则保持拦截。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin } from 'naive-ui';
import type {
  AdjustStatus,
  AdjustType,
  BlockedRequest,
  BudgetAdjust,
  BudgetAdjustSaveParams
} from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import { ADJUST_STATUS_LABEL, ADJUST_TYPE_LABEL, PERIOD_STATUS_LABEL } from '../components/labels';
import { downloadCsv, fileStamp } from '../components/csv';
import { useExpenseMeta } from '../components/use-expense-meta';
import { demoMode } from '../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../adapter';
import { EXPENSE_ROUTES, buildExpensePageTask, formatMoney } from '../ai-native/semantic';
import { ADJUST_EXPORT_COLUMNS, createAdjustColumns } from './parts/adjust-columns';
import AdjustEditModal from './parts/AdjustEditModal.vue';
import AdjustDetailModal from './parts/AdjustDetailModal.vue';

const route = useRoute();
const router = useRouter();
const { periods, depts, subjects, periodOptions, deptOptions, subjectOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rows = ref<BudgetAdjust[]>([]);
const blocked = ref<BlockedRequest[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const typeFilter = ref<'ALL' | AdjustType>('ALL');
const statusFilter = ref<'ALL' | AdjustStatus>('ALL');
const keyword = ref('');
const showEdit = ref(false);
const showDetail = ref(false);
const editing = ref<BudgetAdjust | null>(null);
const detailTarget = ref<BudgetAdjust | null>(null);
const prefill = ref<Partial<BudgetAdjustSaveParams> | null>(null);

const typeOptions = [
  { label: '全部类型', value: 'ALL' },
  { label: ADJUST_TYPE_LABEL.ADD, value: 'ADD' },
  { label: ADJUST_TYPE_LABEL.CUT, value: 'CUT' },
  { label: ADJUST_TYPE_LABEL.TRANSFER, value: 'TRANSFER' }
];
const statusOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: ADJUST_STATUS_LABEL.DRAFT, value: 'DRAFT' },
  { label: ADJUST_STATUS_LABEL.PENDING, value: 'PENDING' },
  { label: ADJUST_STATUS_LABEL.APPROVED, value: 'APPROVED' },
  { label: ADJUST_STATUS_LABEL.REJECTED, value: 'REJECTED' },
  { label: ADJUST_STATUS_LABEL.CANCELLED, value: 'CANCELLED' }
];

const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const periodClosed = computed(() => currentPeriod.value?.status === 'CLOSED');
const pendingCount = computed(() => rows.value.filter(r => r.status === 'PENDING').length);
const approvedAmount = computed(() =>
  rows.value.filter(r => r.status === 'APPROVED').reduce((sum, r) => sum + r.amount, 0)
);
const blockedPending = computed(() => blocked.value.filter(b => b.status === 'BLOCKED').length);

const columns = createAdjustColumns({
  openDetail,
  openEdit,
  submitOne,
  approveOne,
  rejectOne,
  cancelOne
});

async function load(): Promise<void> {
  if (!periodId.value) return;
  loading.value = true;
  error.value = '';
  try {
    const [list, blockedList] = await Promise.all([
      expenseDataSource.listAdjusts({
        periodId: periodId.value,
        deptId: deptId.value || undefined,
        subjectId: subjectId.value || undefined,
        type: typeFilter.value === 'ALL' ? undefined : typeFilter.value,
        status: statusFilter.value === 'ALL' ? undefined : statusFilter.value,
        keyword: keyword.value.trim() || undefined
      }),
      expenseDataSource.listBlockedRequests(periodId.value)
    ]);
    rows.value = list;
    blocked.value = blockedList;
  } catch (err) {
    error.value = errorMessageOf(err, '加载预算调整数据失败');
    rows.value = [];
    blocked.value = [];
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editing.value = null;
  prefill.value = null;
  showEdit.value = true;
}
function openEdit(row: BudgetAdjust): void {
  editing.value = row;
  prefill.value = null;
  showEdit.value = true;
}
function openDetail(row: BudgetAdjust): void {
  detailTarget.value = row;
  showDetail.value = true;
}
function openFromBlocked(req: BlockedRequest): void {
  editing.value = null;
  prefill.value = {
    type: 'ADD',
    periodId: req.periodId,
    deptId: req.deptId,
    subjectId: req.subjectId,
    amount: req.gap,
    reason: `解除拦截单据 ${req.bizNo} 超预算差额（${req.title}）`,
    sourceBizNo: req.bizNo,
    sourceId: req.id
  };
  showEdit.value = true;
}

async function submitOne(row: BudgetAdjust): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.submitAdjust(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '提交调整单失败');
  }
}
async function approveOne(row: BudgetAdjust): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.approveAdjust(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '审批调整单失败');
  }
}
async function rejectOne(row: BudgetAdjust): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.rejectAdjust(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '驳回调整单失败');
  }
}
async function cancelOne(row: BudgetAdjust): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.cancelAdjust(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '撤回调整单失败');
  }
}

function exportCsv(): void {
  downloadCsv(
    `预算调整台账-${currentPeriod.value?.name ?? '期间'}-${fileStamp()}.csv`,
    ADJUST_EXPORT_COLUMNS,
    rows.value
  );
}
function goAi(prefix: '解读' | '分析' | '草稿'): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask(prefix, EXPENSE_ROUTES.adjust), from: EXPENSE_ROUTES.adjust }
    })
    .catch(() => undefined);
}

watch([deptId, subjectId, typeFilter, statusFilter], () => {
  if (periodId.value) load();
});
watch(keyword, () => {
  if (periodId.value) load();
});
watch(demoMode, () => {
  loadMeta().catch(() => undefined);
  load();
});

onMounted(async () => {
  try {
    await loadMeta();
    const q = route.query;
    const qp = String(q.periodId ?? '');
    periodId.value = periods.value.some(p => p.id === qp) ? qp : pickDefaultPeriodId(periods.value);
    if (typeof q.keyword === 'string') keyword.value = q.keyword;
    await load();
    if (q.create === '1' && q.deptId && q.subjectId) {
      editing.value = null;
      prefill.value = {
        type: 'ADD',
        periodId: q.periodId ? String(q.periodId) : periodId.value,
        deptId: String(q.deptId),
        subjectId: String(q.subjectId),
        amount: Number(q.amount) || 0,
        reason: q.reason ? String(q.reason) : '',
        sourceBizNo: q.sourceBizNo ? String(q.sourceBizNo) : ''
      };
      showEdit.value = true;
      router.replace({ path: route.path, query: {} }).catch(() => undefined);
    }
  } catch (err) {
    error.value = errorMessageOf(err, '加载基础数据失败');
    loading.value = false;
  }
});
</script>

<template>
  <ExpPage
    title="预算调整"
    desc="追加 / 调减 / 调剂预算并处理超预算拦截闭环：拦截单据一键发起调整（自动带入差额与来源单据），审批通过后生效并解除拦截，驳回则保持拦截。"
  >
    <template #nav>
      <div class="ec-toolbar no-print">
        <NSelect
          v-model:value="periodId"
          :options="periodOptions"
          style="width: 176px"
          size="small"
          @update:value="load"
        />
        <NSelect
          v-model:value="deptId"
          :options="deptOptions"
          filterable
          clearable
          placeholder="全部部门"
          style="width: 130px"
          size="small"
        />
        <NSelect
          v-model:value="subjectId"
          :options="subjectOptions"
          filterable
          clearable
          placeholder="全部科目"
          style="width: 160px"
          size="small"
        />
        <NSelect v-model:value="typeFilter" :options="typeOptions" style="width: 110px" size="small" />
        <NSelect v-model:value="statusFilter" :options="statusOptions" style="width: 112px" size="small" />
        <NInput
          v-model:value="keyword"
          clearable
          placeholder="单号/原因/申请人/来源单"
          style="width: 180px"
          size="small"
        />
      </div>
    </template>
    <template #actions>
      <NButton size="small" @click="goAi('解读')">AI 解读</NButton>
      <NButton size="small" @click="goAi('草稿')">AI 草稿</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" :disabled="periodClosed" @click="openCreate">＋ 新建调整单</NButton>
    </template>

    <div class="ec-summary-row no-print">
      <span>
        期间：
        <b>{{ currentPeriod?.name ?? '—' }}</b>
      </span>
      <span v-if="currentPeriod">
        状态：
        <b>{{ PERIOD_STATUS_LABEL[currentPeriod.status] }}</b>
      </span>
      <span>
        调整单：
        <b>{{ rows.length }}</b>
      </span>
      <span>
        审批中：
        <b>{{ pendingCount }}</b>
      </span>
      <span>
        已生效金额：
        <b>{{ formatMoney(approvedAmount) }}</b>
      </span>
      <span>
        待解除拦截单据：
        <b>{{ blockedPending }}</b>
      </span>
      <span v-if="periodClosed" class="ec-warn">该期间已关闭，不能新建或审批调整单。</span>
    </div>

    <NAlert v-if="error" type="error" closable class="no-print" @close="error = ''">{{ error }}</NAlert>

    <section class="ec-panel">
      <div class="ec-panel-head">
        <h3 class="ec-panel-title">超预算拦截单据（{{ blockedPending }} 待解除）</h3>
        <span class="ec-panel-extra">刚性控制拦截后：发起追加调整 → 审批通过 → 原单据自动解除拦截；驳回则保持拦截</span>
      </div>
      <div v-if="blocked.length" class="blocked-grid">
        <article
          v-for="req in blocked"
          :key="req.id"
          class="blocked-card"
          :class="{ 'is-resolved': req.status === 'ADJUSTED' }"
        >
          <header class="blocked-head">
            <span class="blocked-no ec-num">{{ req.bizNo }}</span>
            <ExpBadge
              :text="req.status === 'BLOCKED' ? '已拦截' : '已解除'"
              :tone="req.status === 'BLOCKED' ? 'error' : 'success'"
            />
          </header>
          <p class="blocked-title">{{ req.title }}</p>
          <dl class="blocked-meta">
            <div>
              <dt>部门 / 科目</dt>
              <dd>{{ req.deptName }} · {{ req.subjectName }}</dd>
            </div>
            <div>
              <dt>申请金额</dt>
              <dd class="ec-num">{{ formatMoney(req.amount) }}</dd>
            </div>
            <div>
              <dt>当前可用</dt>
              <dd class="ec-num">{{ formatMoney(req.available) }}</dd>
            </div>
            <div>
              <dt>差额（缺口）</dt>
              <dd class="ec-num is-bad">{{ formatMoney(req.gap) }}</dd>
            </div>
            <div>
              <dt>发生日期</dt>
              <dd>{{ req.occurDate }}</dd>
            </div>
            <div>
              <dt>控制方式</dt>
              <dd>刚性控制</dd>
            </div>
          </dl>
          <div class="blocked-foot">
            <template v-if="req.status === 'BLOCKED'">
              <NButton size="small" type="primary" :disabled="periodClosed" @click="openFromBlocked(req)">
                一键发起调整（带入差额 {{ formatMoney(req.gap) }}）
              </NButton>
            </template>
            <span v-else class="ec-muted">已由调整单 {{ req.adjustedBy || '—' }} 生效解除</span>
          </div>
        </article>
      </div>
      <NEmpty v-else description="当前期间没有待处理的超预算拦截单据" size="small" />
    </section>

    <div v-if="loading" class="ec-panel ec-state no-print"><NSpin size="small" description="正在加载调整单…" /></div>
    <template v-else>
      <div v-if="!rows.length" class="ec-panel ec-state">
        <NEmpty description="当前筛选条件下没有预算调整单，可点击「新建调整单」发起追加、调减或调剂。" />
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="rows"
        :row-key="(row: BudgetAdjust) => row.id"
        :pagination="{ pageSize: 15 }"
        :scroll-x="1520"
        size="small"
      />
    </template>

    <AdjustEditModal
      v-model:show="showEdit"
      :adjust="editing"
      :periods="periods"
      :depts="depts"
      :subjects="subjects"
      :prefill="prefill"
      @saved="load"
    />
    <AdjustDetailModal v-model:show="showDetail" :adjust="detailTarget" @changed="load" />
  </ExpPage>
</template>

<style scoped>
.ec-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 160px;
}
.ec-warn {
  color: var(--ec-warning);
}
.blocked-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}
.blocked-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--ec-border-soft);
  border-left: 3px solid var(--ec-error);
  border-radius: var(--ec-radius-sm);
  background: var(--ec-fill);
}
.blocked-card.is-resolved {
  border-left-color: var(--ec-success);
  opacity: 0.82;
}
.blocked-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.blocked-no {
  font-weight: 600;
  color: var(--ec-text);
}
.blocked-title {
  margin: 0;
  font-size: 12px;
  color: var(--ec-text-2);
}
.blocked-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 12px;
  margin: 0;
}
.blocked-meta div {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.blocked-meta dt {
  color: var(--ec-muted);
}
.blocked-meta dd {
  margin: 0;
  color: var(--ec-text);
  text-align: right;
}
.blocked-meta dd.is-bad {
  color: var(--ec-error);
  font-weight: 600;
}
.blocked-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>

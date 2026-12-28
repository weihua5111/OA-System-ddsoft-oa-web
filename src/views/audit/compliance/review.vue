<script setup lang="ts">
// 20261225-chenweihua：FE-W15-03 合规审查工作台（7 类送审筛选、分页、新建送审、进入审查跳转详情）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  ComplianceReview,
  ReviewCreateCmd,
  ReviewQuery,
  ReviewStage,
  ReviewType
} from '../demo/ext/compliance-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceReview' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceReview[]>([]);
const total = ref(0);

const query = reactive<ReviewQuery & { keyword: string; pageNum: number; pageSize: number }>({
  reviewType: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const TYPE_MAP: Record<ReviewType, string> = {
  STD: '制度',
  CONTRACT: '合同',
  DECISION: '重大决策',
  BID: '招投标',
  INVESTMENT: '对外投资',
  NEW_BIZ: '新业务',
  OTHER: '其他'
};
const TYPE_OPTIONS = (Object.keys(TYPE_MAP) as ReviewType[]).map(v => ({ label: TYPE_MAP[v], value: v }));

const STAGE_MAP: Record<ReviewStage, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  ACCEPTED: { label: '已受理', type: 'default' },
  REVIEWING: { label: '审查中', type: 'info' },
  APPROVED: { label: '已通过', type: 'success' },
  FEEDBACK: { label: '已反馈', type: 'warning' }
};
const STAGE_OPTIONS = (Object.keys(STAGE_MAP) as ReviewStage[]).map(v => ({ label: STAGE_MAP[v].label, value: v }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceApi.review.page({
      reviewType: query.reviewType,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
    toastError(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.reviewType = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function enterReview(row: ComplianceReview): void {
  router.push(`/audit/compliance/review/${row.id}`);
}

// ---------------- 新建送审 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    reviewType: 'STD' as ReviewType,
    title: '',
    applicantName: '',
    dept: '',
    subject: ''
  }
});

function openCreate(): void {
  modal.form = { reviewType: 'STD', title: '', applicantName: '', dept: '', subject: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写送审事项名称');
    return;
  }
  const cmd: ReviewCreateCmd = {
    reviewType: modal.form.reviewType,
    title: modal.form.title.trim(),
    applicantName: modal.form.applicantName.trim(),
    dept: modal.form.dept.trim(),
    subject: modal.form.subject.trim()
  };
  modal.saving = true;
  try {
    await complianceApi.review.create(cmd);
    toastOk('送审事项已提交受理');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- C02 深度：编辑/删除/导出/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '类型', format: (r: ComplianceReview) => TYPE_MAP[r.reviewType] },
  { title: '送审事项', key: 'title' },
  { title: '申请人', key: 'applicantName' },
  { title: '部门', key: 'dept' },
  { title: '提交日期', key: 'submitDate' },
  { title: '阶段', format: (r: ComplianceReview) => STAGE_MAP[r.stage].label },
  { title: '事项说明', key: 'subject' }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeReview,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<ComplianceReview>({
  entity: 'compliance-review',
  label: '合规审查',
  stateList: complianceState.reviews,
  baseName: '合规审查台账',
  wordTitle: '合规审查台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceApi.review.page({
      reviewType: query.reviewType,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: load
});

const editFields: DepthField[] = [
  { key: 'title', label: '送审事项', required: true, full: true },
  {
    key: 'reviewType',
    label: '送审类型',
    type: 'select',
    required: true,
    options: TYPE_OPTIONS
  },
  { key: 'applicantName', label: '申请人' },
  { key: 'dept', label: '所属部门' },
  { key: 'subject', label: '事项说明', type: 'textarea', full: true }
];

function saveReviewEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.title = String(form.title || row.title);
  row.reviewType = (form.reviewType as ReviewType) || row.reviewType;
  row.applicantName = String(form.applicantName || '');
  row.dept = String(form.dept || '');
  row.subject = String(form.subject || '');
  addTrace(traceKey('compliance-review', row.id), '编辑送审信息', `更新送审事项「${row.title}」`);
  toastOk('送审信息已更新（演示内存态）');
  modalShow.value = false;
  load();
}

const columns = [
  { title: '编号', key: 'code', width: 130, render: (r: ComplianceReview) => h('span', { class: 'mono' }, r.code) },
  {
    title: '类型',
    key: 'reviewType',
    width: 100,
    render: (r: ComplianceReview) =>
      h(NTag, { size: 'small', bordered: false, type: 'info' }, () => TYPE_MAP[r.reviewType])
  },
  {
    title: '送审事项',
    key: 'title',
    minWidth: 220,
    render: (r: ComplianceReview) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => enterReview(r) }, () => r.title),
        h('div', { class: 'cell-sub', title: r.subject }, r.subject)
      ])
  },
  { title: '申请人', key: 'applicantName', width: 90 },
  { title: '部门', key: 'dept', width: 120, ellipsis: { tooltip: true } },
  {
    title: '提交日期',
    key: 'submitDate',
    width: 110,
    render: (r: ComplianceReview) => h('span', { class: 'num' }, r.submitDate)
  },
  {
    title: '阶段',
    key: 'stage',
    width: 100,
    render: (r: ComplianceReview) =>
      h(NTag, { size: 'small', bordered: false, type: STAGE_MAP[r.stage].type }, () => STAGE_MAP[r.stage].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (r: ComplianceReview) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => enterReview(r) }, () => '进入审查'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReview(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除送审事项「${r.code}」？仅影响演示内存数据。`
          }
        )
      ];
      return h('div', { class: 'ops' }, ops);
    }
  }
];

onMounted(load);
</script>

<template>
  <AuditPage
    title="合规审查工作台"
    desc="制度 / 合同 / 重大决策 / 招投标 / 对外投资 / 新业务等事项送审受理、要点核对、条款匹配与意见书出具"
  >
    <PageAiAdvice page-key="compliance/review" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.reviewType"
          size="small"
          placeholder="送审类型"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审查阶段"
          clearable
          :options="STAGE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事项 / 申请人 / 部门"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建送审</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="送审事项清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceReview) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无送审事项，可新建送审并进入审查工作台" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新建送审</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 新建送审弹窗 -->
    <NModal v-model:show="modal.show" preset="card" title="新建送审" style="width: 680px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            送审类型
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.reviewType" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>申请人</label>
          <NInput v-model:value="modal.form.applicantName" size="small" placeholder="姓名" />
        </div>
        <div class="f-row span2">
          <label>
            送审事项名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="120" placeholder="如：年度框架合同送审" />
        </div>
        <div class="f-row">
          <label>所属部门</label>
          <NInput v-model:value="modal.form.dept" size="small" placeholder="部门" />
        </div>
        <div class="f-row span2">
          <label>事项说明</label>
          <NInput v-model:value="modal.form.subject" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">提交受理</NButton>
        </div>
      </template>
    </NModal>

    <DepthEditModal
      v-model:show="modalShow"
      :title="editing ? '编辑送审信息' : '编辑送审信息'"
      :fields="editFields"
      :row="editing"
      @save="saveReviewEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规审查操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 320px;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

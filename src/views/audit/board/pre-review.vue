<script setup lang="ts">
// 20261225-chenweihua：FE-W23-03 会前预审。
// 预审任务列表（议题/提交部门/预审人/意见类型/状态，状态与意见筛选 + 关键词 + 分页）；详情抽屉；
// 预审意见弹窗（通过 / 附条件 / 不通过，附条件须列出具体条件）。数据出口：boardCoreApi.preReview。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { gapAId, useGapAForm } from '../components/gap/gapA-kit';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PRE_REVIEW_OPINION_MAP, PRE_REVIEW_STATUS_MAP } from '../demo/ext/board-core';
import type { PreReviewOpinion, PreReviewStatus, PreReviewTask } from '../demo/ext/board-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditBoardPreReview' });

const query = reactive({
  status: null as PreReviewStatus | null,
  opinion: null as PreReviewOpinion | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 导出预审台账 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await boardCoreApi.preReview.page({
      status: query.status,
      opinion: query.opinion,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无预审任务可导出');
      return;
    }
    const header = ['议题', '会议届次', '提交部门', '预审人', '预审意见', '状态', '提交时间', '预审意见正文', '附条件'];
    const lines = p.rows.map(r =>
      [
        r.topic,
        r.meetingNo,
        r.dept,
        r.reviewer,
        r.opinion ? PRE_REVIEW_OPINION_MAP[r.opinion] : '',
        PRE_REVIEW_STATUS_MAP[r.status],
        r.submittedAt,
        r.comment,
        r.conditions.join('；')
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `董事会会前预审台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条预审记录`);
  } catch (e) {
    toastError(e);
  }
}

const OPINION_OPTIONS = [
  { label: '通过', value: 'PASS' },
  { label: '附条件', value: 'CONDITIONAL' },
  { label: '不通过', value: 'REJECT' }
];

const STATUS_OPTIONS = [
  { label: '待预审', value: 'PENDING' },
  { label: '已预审', value: 'DONE' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<PreReviewTask[]>([]);
const total = ref(0);

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function opinionTagType(opinion: PreReviewOpinion | null): 'default' | 'success' | 'warning' | 'error' {
  if (opinion === 'PASS') return 'success';
  if (opinion === 'CONDITIONAL') return 'warning';
  if (opinion === 'REJECT') return 'error';
  return 'default';
}

const columns = [
  {
    title: '议题',
    key: 'topic',
    minWidth: 200,
    render: (r: PreReviewTask) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.topic),
        h('div', { class: 'sub-text' }, r.meetingNo)
      ])
  },
  { title: '提交部门', key: 'dept', width: 130 },
  { title: '预审人', key: 'reviewer', width: 90 },
  {
    title: '意见类型',
    key: 'opinion',
    width: 100,
    render: (r: PreReviewTask) =>
      r.opinion
        ? h(
            NTag,
            { size: 'tiny', bordered: false, type: opinionTagType(r.opinion) },
            () => PRE_REVIEW_OPINION_MAP[r.opinion as keyof typeof PRE_REVIEW_OPINION_MAP]
          )
        : h('span', { class: 'muted' }, '待出具')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: PreReviewTask) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: r.status === 'DONE' ? 'success' : 'warning' },
        () => PRE_REVIEW_STATUS_MAP[r.status]
      )
  },
  {
    title: '提交时间',
    key: 'submittedAt',
    width: 120,
    render: (r: PreReviewTask) => h('span', { class: 'num' }, r.submittedAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (r: PreReviewTask) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'PENDING') {
        btns.push(
          h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openReview(r) }, () => '预审')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.preReview.page({
      status: query.status,
      opinion: query.opinion,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.opinion = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as PreReviewTask | null });

async function openDetail(item: PreReviewTask): Promise<void> {
  try {
    detail.item = await boardCoreApi.preReview.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 预审弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { opinion: 'PASS' as PreReviewOpinion, comment: '', conditionsText: '' }
});

function openReview(item: PreReviewTask): void {
  modal.id = item.id;
  modal.form = { opinion: 'PASS', comment: '', conditionsText: '' };
  modal.show = true;
}

function parseConditions(): string[] {
  return modal.form.conditionsText
    .split(/[、,，\n]/)
    .map(s => s.trim())
    .filter(Boolean);
}

const confirmState = reactive({ show: false, saving: false, conditions: [] as string[] });

/** 提交前校验，通过后弹出二次确认（通过/附条件/不通过均为正式评审结论） */
function submitReview(): void {
  if (!modal.form.comment.trim()) {
    toastError('请填写预审意见');
    return;
  }
  const conditions = parseConditions();
  if (modal.form.opinion === 'CONDITIONAL' && !conditions.length) {
    toastError('附条件通过时必须列出至少一项具体条件');
    return;
  }
  confirmState.conditions = conditions;
  confirmState.show = true;
}

async function confirmReview(): Promise<void> {
  modal.saving = true;
  confirmState.saving = true;
  try {
    await boardCoreApi.preReview.review(modal.id, {
      opinion: modal.form.opinion,
      comment: modal.form.comment.trim(),
      conditions: confirmState.conditions
    });
    toastOk('预审意见已提交并留痕');
    confirmState.show = false;
    modal.show = false;
    if (detail.item?.id === modal.id) await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
    confirmState.saving = false;
  }
}
// 20261227 L2-A：会前预审任务登记/删除演示内存态（预审意见流程沿用既有弹窗）
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openCreate: openGapACreate,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<PreReviewTask>(rows, {
  label: '会前预审任务',
  idPrefix: 'BR-PRE',
  fields: [
    { key: 'topic', label: '议题名称', required: true, span: true, placeholder: '请输入董事会议题名称' },
    { key: 'dept', label: '提报部门' },
    { key: 'reviewer', label: '预审人' },
    { key: 'deadline', label: '预审截止', type: 'date' },
    { key: 'meetingNo', label: '会议编号' }
  ],
  optionLabel: row => `${row.meetingNo || '未排会'} ${row.topic}`,
  build: values =>
    ({
      id: gapAId('BR-PRE'),
      topic: String(values.topic ?? ''),
      dept: String(values.dept ?? ''),
      reviewer: String(values.reviewer ?? ''),
      opinion: null,
      status: 'PENDING',
      submittedAt: '',
      deadline: String(values.deadline ?? ''),
      comment: '',
      conditions: [],
      meetingNo: String(values.meetingNo ?? '')
    }) as PreReviewTask
});
</script>

<template>
  <AuditPage title="会前预审" desc="董事会议题会前预审：部门提交议题后由预审人出具通过、附条件或不通过意见及补充条件">
    <PageAiAdvice page-key="board/pre-review" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="预审状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.opinion"
          size="small"
          placeholder="意见类型"
          clearable
          :options="OPINION_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="议题 / 部门 / 预审人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出预审台账（CSV）</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PreReviewTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无预审任务" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.topic }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="detail.item.status === 'DONE' ? 'success' : 'warning'">
              {{ PRE_REVIEW_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.meetingNo }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>提交部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>预审人</label>
            {{ detail.item.reviewer }}
          </div>
          <div>
            <label>答复期限</label>
            {{ detail.item.deadline }}
          </div>
        </div>

        <div class="d-block">
          <label>预审意见类型</label>
          <NTag v-if="detail.item.opinion" size="small" :bordered="false" :type="opinionTagType(detail.item.opinion)">
            {{ PRE_REVIEW_OPINION_MAP[detail.item.opinion] }}
          </NTag>
          <span v-else class="muted">尚未出具预审意见</span>
        </div>

        <div class="d-block">
          <label>预审意见</label>
          <p>{{ detail.item.comment || '尚未填写意见' }}</p>
        </div>

        <div v-if="detail.item.conditions.length" class="d-block">
          <label>附条件事项</label>
          <div class="chips">
            <NTag v-for="c in detail.item.conditions" :key="c" size="small" type="warning" :bordered="false">
              {{ c }}
            </NTag>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" secondary @click="exportCsv">导出预审台账（CSV）</NButton>
            <template v-if="detail.item">
              <NButton
                v-if="detail.item.status === 'PENDING'"
                size="small"
                type="primary"
                @click="openReview(detail.item)"
              >
                填写预审意见
              </NButton>
              <NButton v-else size="small" disabled title="预审意见提交后锁定，不可重复提交（状态机约束）">
                已预审 · 不可重复提交
              </NButton>
            </template>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 预审意见弹窗 -->
    <NModal v-model:show="modal.show" preset="card" title="填写预审意见" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row">
          <label>意见类型</label>
          <NSelect v-model:value="modal.form.opinion" size="small" :options="OPINION_OPTIONS" />
        </div>
        <div class="f-row">
          <label>答复期限</label>
          <span class="plain">{{ detail.item?.deadline || '-' }}</span>
        </div>
        <div class="f-row span2">
          <label>
            预审意见
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.comment" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>
            附条件事项
            <i v-if="modal.form.opinion === 'CONDITIONAL'">*</i>
          </label>
          <NInput
            v-model:value="modal.form.conditionsText"
            type="textarea"
            size="small"
            :rows="2"
            placeholder="附条件通过时必填，多项以顿号或换行分隔"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitReview">提交意见</NButton>
        </div>
      </template>
    </NModal>

    <!-- 预审结论二次确认 -->
    <NModal
      :show="confirmState.show"
      preset="card"
      title="确认提交预审结论"
      :style="{ width: '460px' }"
      @update:show="(v: boolean) => !v && (confirmState.show = false)"
    >
      <div class="c-body">
        <p>
          结论：
          <b>{{ OPINION_OPTIONS.find(o => o.value === modal.form.opinion)?.label }}</b>
        </p>
        <p>意见：{{ modal.form.comment }}</p>
        <p v-if="confirmState.conditions.length">附条件：{{ confirmState.conditions.join('；') }}</p>
        <p class="c-tip">提交后该议题预审任务将标记为已预审，不可重复提交。</p>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="confirmState.show = false">返回修改</NButton>
          <NButton size="small" type="primary" :loading="confirmState.saving" @click="confirmReview">确认提交</NButton>
        </div>
      </template>
    </NModal>
    <!-- 20261227 L2-A：预审任务登记/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="会前预审任务"
      :options="gapAOptions"
      :show-edit="false"
      create-text="新增预审议题"
      delete-text="删除议题"
      confirm-text="确认删除选中的会前预审议题？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据。"
      @create="openGapACreate"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="新增会前预审议题"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="登记议题"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
}
.dt :deep(.muted) {
  color: var(--pv-muted);
  font-size: 12px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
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
  flex-wrap: nowrap;
  align-items: center;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.plain {
  color: var(--pv-text);
  font-size: 12px;
}
.c-body {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.7;
}
.c-body p {
  margin: 0 0 8px;
}
.c-tip {
  color: var(--pv-muted);
  font-size: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

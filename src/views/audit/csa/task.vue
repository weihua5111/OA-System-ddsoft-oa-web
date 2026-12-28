<script setup lang="ts">
// 20261225-chenweihua：我的填报任务（FE-W01-07）。任务列表 + 问卷评分填报 + 草稿自动保存 + 提交校验 + 复核视图。
// 接口：/audit/v1/csa/task/**、/audit/v1/csa/scheme/{id}（取题目快照）。
// 20261225-chenweihua：演示态无文件服务，证据以「证据编号 / 链接」记录型录入（不做文件上传）；后台态若契约提供 upload 接口再接入。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import '../demo/ext/depth-advice-C03';
import { csaTestApi } from '../api/csa-test-api';
import { errText, toastError, toastOk } from '../feedback';
import { CSA_DIMENSION_MAP, CSA_TASK_STATUS_MAP, taskTagType } from '../constants-csa-test';
import type { CsaQuestion, CsaSchemeDetail, CsaTask, CsaTaskQuery } from '../types/csa-test';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const loading = ref(false);
const submitting = ref(false);
const err = ref('');
const rows = ref<CsaTask[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  status: null as string | null,
  orgName: null as string | null,
  pageNum: 1,
  pageSize: 10
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const q: CsaTaskQuery = {
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      respondentOrgName: query.orgName || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    };
    const res = await csaTestApi.csa.taskPage(q);
    rows.value = res.rows || [];
    total.value = res.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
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

/** 按当前筛选导出 CSA 填报任务全量 CSV */
async function exportTasks(): Promise<void> {
  try {
    const res = await csaTestApi.csa.taskPage({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      respondentOrgName: query.orgName || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = res.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的填报任务');
      return;
    }
    c03Csv(
      'CSA自评任务台账',
      [
        '任务编号',
        '方案编码',
        '填报单位',
        '流程',
        '控制编码',
        '控制名称',
        '填报人',
        '复核人',
        '状态',
        '得分',
        '题目数',
        '已答数',
        '提交时间',
        '复核时间',
        '复核意见'
      ],
      list.map(t => [
        t.taskNo,
        t.schemeCode,
        t.respondentOrgName,
        t.processName,
        t.controlCode || '',
        t.controlName || '',
        t.respondentName || '',
        t.reviewerName || '',
        CSA_TASK_STATUS_MAP[t.status as string] || t.status,
        t.totalScore ?? '',
        t.questionCount,
        t.answeredCount,
        t.submittedAt || '',
        t.reviewedAt || '',
        t.reviewComment || ''
      ])
    );
    toastOk(`已导出 ${list.length} 条任务（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.orgName = null;
  query.pageNum = 1;
  load();
}

const orgOptions = computed(() => {
  const names = Array.from(new Set(rows.value.map(t => t.respondentOrgName)));
  return names.map(n => ({ label: n, value: n }));
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

// ---------------- 填报视图 ----------------

interface Answer {
  score: number | null;
  evidenceIds: string;
  comment: string;
}

const drawer = reactive({
  show: false,
  loading: false,
  task: null as CsaTask | null,
  scheme: null as CsaSchemeDetail | null,
  questions: [] as CsaQuestion[],
  answers: {} as Record<string, Answer>,
  lastSavedAt: '',
  dirty: false,
  savingDraft: false
});

let draftTimer: ReturnType<typeof setTimeout> | null = null;

function editable(status: string): boolean {
  return status === 'DRAFT' || status === 'RETURNED';
}

function reviewable(status: string): boolean {
  return status === 'SUBMITTED';
}

async function openTask(t: CsaTask): Promise<void> {
  drawer.show = true;
  drawer.loading = true;
  drawer.task = t;
  drawer.scheme = null;
  drawer.questions = [];
  drawer.answers = {};
  drawer.lastSavedAt = '';
  drawer.dirty = false;
  try {
    const [detail, scheme, responses] = await Promise.all([
      csaTestApi.csa.taskDetail(t.id),
      csaTestApi.csa.schemeDetail(t.schemeId),
      csaTestApi.csa.responseList(t.id)
    ]);
    drawer.task = detail;
    drawer.scheme = scheme;
    drawer.questions = scheme.questions;
    const answerMap: Record<string, Answer> = {};
    scheme.questions.forEach(q => {
      const res = responses.find(r => r.questionId === q.id);
      answerMap[q.id] = {
        score: res ? res.score : null,
        evidenceIds: res?.evidenceIds || '',
        comment: res?.comment || ''
      };
    });
    drawer.answers = answerMap;
  } catch (e) {
    toastError(e);
  } finally {
    drawer.loading = false;
  }
}

function buildResponses(): Array<{ questionId: string; score: number | null; evidenceIds: string; comment: string }> {
  return drawer.questions.map(q => {
    const a = drawer.answers[q.id] || { score: null, evidenceIds: '', comment: '' };
    return { questionId: q.id, score: a.score, evidenceIds: a.evidenceIds.trim(), comment: a.comment.trim() };
  });
}

function scheduleDraft(): void {
  if (!drawer.task || !editable(drawer.task.status)) return;
  drawer.dirty = true;
  if (draftTimer) clearTimeout(draftTimer);
  draftTimer = setTimeout(() => saveDraft(), 600);
}

async function saveDraft(): Promise<void> {
  if (!drawer.task || drawer.savingDraft) return;
  drawer.savingDraft = true;
  try {
    const updated = await csaTestApi.csa.draft(drawer.task.id, { responses: buildResponses() });
    drawer.task = updated;
    drawer.lastSavedAt = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    drawer.dirty = false;
  } catch (e) {
    toastError(e, '草稿保存失败');
  } finally {
    drawer.savingDraft = false;
  }
}

function onAnswerChange(): void {
  scheduleDraft();
}

function validateSubmit(): string | null {
  for (const q of drawer.questions) {
    const a = drawer.answers[q.id] || { score: null, evidenceIds: '', comment: '' };
    if (a.score === null || Number.isNaN(Number(a.score))) return `题目「${q.title}」尚未评分`;
    const score = Number(a.score);
    if (score < 1 || score > 5) return `题目「${q.title}」评分须在 1~5 之间`;
    if (score < 4 && !a.evidenceIds.trim()) return `题目「${q.title}」评分低于 4 分，必须填写证据编号/链接`;
  }
  return null;
}

async function submitTask(): Promise<void> {
  if (!drawer.task || submitting.value) return;
  const invalid = validateSubmit();
  if (invalid) {
    toastError(invalid);
    return;
  }
  submitting.value = true;
  try {
    const updated = await csaTestApi.csa.submit(drawer.task.id, { responses: buildResponses() });
    drawer.task = updated;
    drawer.lastSavedAt = '';
    toastOk('答卷已提交，提交记录已留痕，等待复核');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    submitting.value = false;
  }
}

// ---------------- 复核 ----------------

const reviewModal = reactive({
  show: false,
  saving: false,
  approved: true,
  comment: ''
});

function openReview(): void {
  reviewModal.approved = true;
  reviewModal.comment = '';
  reviewModal.show = true;
}

async function submitReview(): Promise<void> {
  if (!drawer.task) return;
  if (!reviewModal.comment.trim()) {
    toastError('请填写复核意见');
    return;
  }
  reviewModal.saving = true;
  try {
    const updated = await csaTestApi.csa.review(drawer.task.id, {
      approved: reviewModal.approved,
      comment: reviewModal.comment.trim()
    });
    drawer.task = updated;
    reviewModal.show = false;
    toastOk(reviewModal.approved ? '已复核通过' : '已退回填报人修改');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

async function openTaskForReview(t: CsaTask): Promise<void> {
  await openTask(t);
  if (drawer.task && drawer.scheme) openReview();
}

function progressText(t: CsaTask): string {
  return `${t.answeredCount}/${t.questionCount}`;
}

function statusTagType(status: string): 'error' | 'warning' | 'info' | 'success' | 'default' {
  return taskTagType(status);
}

const columns = [
  { title: '任务号', key: 'taskNo', width: 110, render: (t: CsaTask) => h('span', { class: 'mono' }, t.taskNo) },
  {
    title: '填报单位',
    key: 'org',
    minWidth: 160,
    render: (t: CsaTask) =>
      h('div', {}, [
        h('div', { class: 'cell-main' }, t.respondentOrgName),
        h('div', { class: 'cell-sub' }, t.schemeCode)
      ])
  },
  {
    title: '流程 / 控制',
    key: 'process',
    minWidth: 180,
    render: (t: CsaTask) =>
      h('div', {}, [
        h('div', { class: 'cell-main' }, t.processName),
        h('div', { class: 'cell-sub' }, t.controlName || '-')
      ])
  },
  { title: '填报人', key: 'respondentName', width: 100, render: (t: CsaTask) => t.respondentName || '-' },
  { title: '复核人', key: 'reviewerName', width: 100, render: (t: CsaTask) => t.reviewerName || '-' },
  { title: '进度', key: 'progress', width: 90, render: (t: CsaTask) => h('span', { class: 'num' }, progressText(t)) },
  {
    title: '均分',
    key: 'totalScore',
    width: 80,
    render: (t: CsaTask) => h('span', { class: 'num' }, t.totalScore ?? '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (t: CsaTask) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: statusTagType(t.status) },
        () => CSA_TASK_STATUS_MAP[t.status] || t.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (t: CsaTask) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTask(t) }, () =>
          editable(t.status) ? '填报' : '查看'
        )
      ];
      if (reviewable(t.status)) {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTaskForReview(t) }, () => '复核')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
// 20261227 L2-A：CSA 自评任务删除入口（演示内存态；答卷、提交复核流程不变）
const {
  selectedId: gapASelectedId,
  rowOptions: gapAOptions,
  removeSelected: removeGapA
} = useGapAForm<CsaTask>(rows, {
  label: 'CSA 自评任务',
  idPrefix: 'CSA-TASK',
  fields: [],
  optionLabel: row => `${row.taskNo} ${row.respondentOrgName}`
});
</script>

<template>
  <AuditPage title="我的填报任务" desc="按方案问卷逐题评分并登记证据；草稿自动保存，低于 4 分题目须附证据后方可提交">
    <PageAiAdvice page-key="csa/task" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="任务号 / 流程 / 控制 / 填报人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="任务状态"
          clearable
          :options="[
            { label: '待填报', value: 'DRAFT' },
            { label: '已提交', value: 'SUBMITTED' },
            { label: '已复核', value: 'REVIEWED' },
            { label: '退回修改', value: 'RETURNED' }
          ]"
          style="width: 130px"
        />
        <NSelect
          v-model:value="query.orgName"
          size="small"
          placeholder="填报单位"
          clearable
          :options="orgOptions"
          style="width: 160px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportTasks">导出</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(t: CsaTask) => t.id"
        >
          <template #empty>
            <NEmpty description="暂无填报任务" size="small" />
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

    <!-- 填报视图 -->
    <NModal
      v-model:show="drawer.show"
      preset="card"
      :title="drawer.task ? `${drawer.task.taskNo} · ${drawer.task.respondentOrgName}` : '填报视图'"
      style="width: 880px"
    >
      <NSpin :show="drawer.loading">
        <template v-if="drawer.task">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(drawer.task.status)">
              {{ CSA_TASK_STATUS_MAP[drawer.task.status] || drawer.task.status }}
            </NTag>
            <span>流程：{{ drawer.task.processName }}</span>
            <span>控制：{{ drawer.task.controlName || '-' }}</span>
            <span>填报人：{{ drawer.task.respondentName || '-' }}</span>
            <span v-if="drawer.lastSavedAt">草稿已自动保存 {{ drawer.lastSavedAt }}</span>
            <span v-else-if="drawer.dirty" class="muted">有未保存改动…</span>
          </div>

          <div v-if="drawer.task.status === 'SUBMITTED' || drawer.task.status === 'REVIEWED'" class="review-note">
            <div v-if="drawer.task.reviewComment">
              <label>复核意见：</label>
              {{ drawer.task.reviewComment }}
            </div>
            <div v-if="drawer.task.submittedAt">提交时间：{{ drawer.task.submittedAt }}</div>
          </div>

          <div class="q-list">
            <div v-for="q in drawer.questions" :key="q.id" class="q-item">
              <div class="q-head">
                <span class="q-code">{{ q.code }}</span>
                <NTag size="tiny" :bordered="false">{{ CSA_DIMENSION_MAP[q.dimension] || q.dimension }}</NTag>
                <span class="q-title">{{ q.title }}</span>
              </div>
              <div v-if="q.description" class="q-desc">{{ q.description }}</div>
              <div v-if="q.scoreStd" class="q-std">{{ q.scoreStd }}</div>
              <div class="q-body">
                <div class="q-score">
                  <label>评分（1~5）</label>
                  <NInputNumber
                    v-model:value="drawer.answers[q.id].score"
                    size="small"
                    :min="1"
                    :max="5"
                    :step="0.5"
                    :disabled="!editable(drawer.task.status)"
                    @update:value="onAnswerChange"
                  />
                </div>
                <div class="q-evidence">
                  <label>
                    证据编号 / 链接
                    <template v-if="q.evidenceRequired">（必填）</template>
                  </label>
                  <NInput
                    v-model:value="drawer.answers[q.id].evidenceIds"
                    size="small"
                    placeholder="记录型证据：编号或链接，多个用分号分隔"
                    :disabled="!editable(drawer.task.status)"
                    @update:value="onAnswerChange"
                  />
                </div>
                <div class="q-comment">
                  <label>评语 / 说明</label>
                  <NInput
                    v-model:value="drawer.answers[q.id].comment"
                    type="textarea"
                    size="small"
                    :rows="2"
                    maxlength="300"
                    :disabled="!editable(drawer.task.status)"
                    @update:value="onAnswerChange"
                  />
                </div>
              </div>
            </div>
            <NEmpty v-if="!drawer.questions.length" description="方案尚未配置题目" size="small" />
          </div>
        </template>
      </NSpin>

      <template #footer>
        <div class="m-foot">
          <span v-if="drawer.task && editable(drawer.task.status)" class="m-foot-hint">
            输入停止 600ms 后自动存草稿；低于 4 分须附证据
          </span>
          <NButton v-if="drawer.task && reviewable(drawer.task.status)" size="small" type="primary" @click="openReview">
            复核
          </NButton>
          <NButton
            v-if="drawer.task && editable(drawer.task.status)"
            size="small"
            :loading="drawer.savingDraft"
            @click="saveDraft"
          >
            存草稿
          </NButton>
          <NPopconfirm
            v-if="drawer.task && editable(drawer.task.status)"
            positive-text="确认提交"
            negative-text="再检查一下"
            @positive-click="submitTask"
          >
            <template #trigger>
              <NButton size="small" type="primary" :loading="submitting">提交答卷</NButton>
            </template>
            提交后答卷将进入复核流程，确认提交当前评分与证据吗？
          </NPopconfirm>
        </div>
      </template>
    </NModal>

    <!-- 复核 -->
    <NModal v-model:show="reviewModal.show" preset="card" title="任务复核" style="width: 480px">
      <div class="form-grid">
        <div class="f-row">
          <label>复核结论</label>
          <div class="switch-line">
            <NSwitch v-model:value="reviewModal.approved" size="small" />
            <span>{{ reviewModal.approved ? '通过' : '退回修改' }}</span>
          </div>
        </div>
        <div class="f-row span2">
          <label>
            复核意见
            <i>*</i>
          </label>
          <NInput
            v-model:value="reviewModal.comment"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            placeholder="复核依据、问题说明或退回理由"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReview">确认复核</NButton>
        </div>
      </template>
    </NModal>
    <!-- 20261227 L2-A：任务删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="CSA 自评任务"
      :options="gapAOptions"
      :show-create="false"
      :show-edit="false"
      delete-text="删除任务"
      confirm-text="确认删除选中的 CSA 自评任务？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有任务、答卷与复核记录。"
      @delete="removeGapA"
    />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.cell-sub,
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ops,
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
  gap: 8px;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.muted {
  color: var(--pv-muted);
}
.review-note {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  font-size: 12px;
  color: var(--pv-text-2);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.review-note label {
  color: var(--pv-muted);
}
.q-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 12px;
  max-height: 480px;
  overflow-y: auto;
}
.q-item {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
}
.q-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.q-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.q-title {
  color: var(--pv-text);
  font-weight: 500;
}
.q-desc {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.q-std {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-text-2);
}
.q-body {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 12px;
  margin-top: 12px;
}
.q-score,
.q-evidence,
.q-comment {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.q-comment {
  grid-column: 1 / -1;
}
.q-score label,
.q-evidence label,
.q-comment label {
  color: var(--pv-muted);
}
.m-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.m-foot-hint {
  margin-right: auto;
  font-size: 11px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
.switch-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>

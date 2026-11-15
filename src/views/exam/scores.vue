<script setup lang="ts">
// 20261115-chenweihua：成绩管理（列表 + 发布/撤回 + 申诉处理 + 改判留痕 + 导出）。
// 依赖：demo/store、demo/grading、demo/io、logic/stats、ExPage/ExBadge/ExStatRow。
import { computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { ScoreRecord } from '@/types/api/exam';
import { currentUserName, db, pushToast } from './demo/store';
import { decideAppeal, publishScores, startAppealReview, unpublishScores } from './demo/grading';
import { exportScores } from './demo/io';
import { appealStatusBadge, passLabel, scoreStatusBadge } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExStatRow from './components/ExStatRow.vue';

const examFilter = ref<string>(db.exams.find(e => e.status === 'ended')?.id ?? db.exams[0]?.id ?? '');
const statusFilter = ref<string | null>(null);
const checkedIds = ref<string[]>([]);
const examOptions = computed(() => db.exams.map(e => ({ label: e.name, value: e.id })));
const exam = computed(() => db.exams.find(e => e.id === examFilter.value));
const paperTotal = computed(() => db.papers.find(p => p.id === exam.value?.paperId)?.totalScore ?? 100);

const candName = (id: string) => db.candidates.find(c => c.id === id)?.name ?? id;
const candDept = (id: string) => db.candidates.find(c => c.id === id)?.dept ?? '';

const filtered = computed(() =>
  db.scores
    .filter(s => s.examId === examFilter.value)
    .filter(s => !statusFilter.value || s.status === statusFilter.value)
    .sort((a, b) => a.rank - b.rank)
);
const stats = computed(() => {
  const list = db.scores.filter(s => s.examId === examFilter.value);
  return [
    { key: 'all', label: '成绩总数', value: list.length },
    { key: 'unpublished', label: '待公布', value: list.filter(s => s.status === 'unpublished').length },
    {
      key: 'published',
      label: '已公布',
      value: list.filter(s => s.status === 'published' || s.status === 'adjusted').length
    },
    {
      key: 'appealing',
      label: '申诉中',
      value: list.filter(s => s.appeal && s.appeal.status !== 'upheld' && s.appeal.status !== 'adjusted').length
    },
    { key: 'passed', label: '及格人数', value: list.filter(s => s.passed).length }
  ];
});

const columns: DataTableColumns<ScoreRecord> = [
  { type: 'selection' },
  { title: '排名', key: 'rank', width: 64 },
  { title: '姓名', key: 'name', width: 90, render: row => candName(row.candidateId) },
  { title: '部门', key: 'dept', width: 90, render: row => candDept(row.candidateId) },
  { title: '客观', key: 'objectiveScore', width: 64 },
  { title: '主观', key: 'subjectiveScore', width: 64 },
  { title: '总分', key: 'totalScore', width: 72, render: row => h('strong', row.totalScore) },
  {
    title: '结果',
    key: 'passed',
    width: 80,
    render: row => passLabel(row.disqualified, row.passed)
  },
  { title: '状态', key: 'status', width: 90, render: row => h(ExBadge, { conf: scoreStatusBadge[row.status] }) },
  {
    title: '申诉',
    key: 'appeal',
    width: 90,
    render: row => (row.appeal ? h(ExBadge, { conf: appealStatusBadge[row.appeal.status] }) : '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row => {
      const acts = [];
      if (row.appeal && (row.appeal.status === 'pending' || row.appeal.status === 'reviewing')) {
        acts.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'warning', onClick: () => openAppeal(row) },
            () => '处理申诉'
          )
        );
      }
      return h('div', { class: 'row-actions' }, acts);
    }
  }
];

function doPublish(): void {
  publishScores(examFilter.value, checkedIds.value.length ? checkedIds.value : undefined);
  checkedIds.value = [];
}
function doUnpublish(): void {
  if (checkedIds.value.length === 0) {
    pushToast('error', '请先勾选要撤回的成绩');
    return;
  }
  unpublishScores(examFilter.value, checkedIds.value);
  checkedIds.value = [];
}

// 申诉处理
const appealVisible = ref(false);
const appealRecord = ref<ScoreRecord | null>(null);
const adjustScore = ref<number>(0);
const decisionReason = ref('');
function openAppeal(row: ScoreRecord): void {
  appealRecord.value = row;
  adjustScore.value = row.totalScore;
  decisionReason.value = '';
  if (row.appeal?.status === 'pending') startAppealReview(row.id);
  appealVisible.value = true;
}
function decide(action: 'uphold' | 'adjust'): void {
  if (!appealRecord.value) return;
  decideAppeal(appealRecord.value.id, {
    action,
    newScore: action === 'adjust' ? adjustScore.value : undefined,
    reason: decisionReason.value,
    by: currentUserName.value,
    now: Date.now()
  });
  appealVisible.value = false;
}
</script>

<template>
  <ExPage title="成绩管理" desc="发布 · 撤回 · 申诉复核 · 改判留痕 · 导出">
    <template #actions>
      <NSelect
        :value="examFilter"
        size="small"
        :options="examOptions"
        class="exam-select"
        @update:value="(v: any) => (examFilter = v)"
      />
      <NButton size="small" @click="exportScores(filtered, exam?.name ?? '考试')">导出</NButton>
      <NButton size="small" @click="doUnpublish">撤回</NButton>
      <NButton size="small" type="primary" @click="doPublish">发布成绩</NButton>
    </template>

    <ExStatRow
      :items="stats"
      :active="statusFilter ?? 'all'"
      @select="(k: string) => (statusFilter = k === 'all' || k === 'passed' ? null : k)"
    />

    <NDataTable
      :columns="columns"
      :data="filtered"
      :row-key="(r: ScoreRecord) => r.id"
      :checked-row-keys="checkedIds"
      size="small"
      :bordered="false"
      :max-height="560"
      @update:checked-row-keys="(keys: string[]) => void (checkedIds = keys)"
    />

    <NModal
      :show="appealVisible"
      preset="card"
      title="申诉复核"
      class="appeal-modal"
      @update:show="(v: boolean) => (appealVisible = v)"
    >
      <template v-if="appealRecord">
        <div class="appeal-info">
          <p>
            <strong>{{ candName(appealRecord.candidateId) }}</strong>
            · 当前 {{ appealRecord.totalScore }} 分
          </p>
          <p class="appeal-reason">申诉理由：{{ appealRecord.appeal?.reason }}</p>
        </div>
        <NFormItem label="改判分数" label-placement="left" label-width="80">
          <NInputNumber
            :value="adjustScore"
            :min="0"
            :max="paperTotal"
            :step="0.5"
            @update:value="(v: any) => (adjustScore = v)"
          />
        </NFormItem>
        <NInput
          :value="decisionReason"
          type="textarea"
          :rows="2"
          placeholder="复核理由（必填，改判留痕）"
          @update:value="(v: any) => (decisionReason = v)"
        />
        <div v-if="appealRecord.appeal?.history.length" class="appeal-history">
          <h4>改判历史</h4>
          <div v-for="(hist, i) in appealRecord.appeal.history" :key="i" class="hist-row">
            {{ hist.from }} → {{ hist.to }} 分 · {{ hist.by }} · {{ hist.reason }}
          </div>
        </div>
      </template>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="appealVisible = false">关闭</NButton>
          <NButton size="small" @click="decide('uphold')">维持原分</NButton>
          <NButton size="small" type="primary" @click="decide('adjust')">确认改判</NButton>
        </div>
      </template>
    </NModal>
  </ExPage>
</template>

<style scoped>
.exam-select {
  width: 240px;
}
.row-actions {
  display: flex;
  gap: 2px;
}
.appeal-modal {
  width: 520px;
}
.appeal-info p {
  font-size: 13px;
  margin: 0 0 6px;
}
.appeal-reason {
  color: var(--ex-text-2);
}
.appeal-history {
  margin-top: 12px;
}
.appeal-history h4 {
  font-size: 12px;
  margin: 0 0 6px;
  color: var(--ex-muted);
}
.hist-row {
  font-size: 12px;
  color: var(--ex-text-2);
  padding: 4px 0;
  border-bottom: 1px solid var(--ex-border-soft);
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

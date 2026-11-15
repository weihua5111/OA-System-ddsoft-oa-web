<script setup lang="ts">
// 20261115-chenweihua：阅卷中心（主观题任务队列 + 匿名批改 + 评分标准 + 复核 + 进度看板）。
// 依赖：demo/store、demo/grading、ExPage/ExBadge/ExStatRow/ExQuestionView。
import { computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { GradingTask, Question } from '@/types/api/exam';
import { currentUserName, db } from './demo/store';
import { gradeTask, reviewTask } from './demo/grading';
import { C } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExStatRow from './components/ExStatRow.vue';

const examFilter = ref<string | null>(null);
const statusFilter = ref<string | null>('pending');
const anonymous = ref(true);
const active = ref<GradingTask | null>(null);
const scoreInput = ref<number>(0);
const commentInput = ref('');

const examOptions = computed(() => db.exams.map(e => ({ label: e.name, value: e.id })));
const statusOptions = [
  { label: '待批改', value: 'pending' },
  { label: '已批改', value: 'graded' },
  { label: '已复核', value: 'reviewed' }
];
const statusConf: Record<string, [string, string]> = {
  pending: ['待批改', C.amber],
  graded: ['已批改', C.blue],
  reviewed: ['已复核', C.green]
};

// 按 id 查题（含材料题子题）
function findQuestion(id: string): Question | undefined {
  for (const q of db.questions) {
    if (q.id === id) return q;
    const child = q.children.find(c => c.id === id);
    if (child) return child;
  }
  return undefined;
}

const filtered = computed(() =>
  db.gradingTasks.filter(t => {
    if (examFilter.value && t.examId !== examFilter.value) return false;
    if (statusFilter.value && t.status !== statusFilter.value) return false;
    return true;
  })
);
const stats = computed(() => [
  { key: 'pending', label: '待批改', value: db.gradingTasks.filter(t => t.status === 'pending').length },
  { key: 'graded', label: '已批改', value: db.gradingTasks.filter(t => t.status === 'graded').length },
  { key: 'reviewed', label: '已复核', value: db.gradingTasks.filter(t => t.status === 'reviewed').length },
  { key: 'total', label: '任务总数', value: db.gradingTasks.length }
]);

const candLabel = (id: string) =>
  anonymous.value ? `考生 ${id.slice(-4).toUpperCase()}` : (db.candidates.find(c => c.id === id)?.name ?? id);
const examName = (id: string) => db.exams.find(e => e.id === id)?.name ?? id;

const columns: DataTableColumns<GradingTask> = [
  { title: '考试', key: 'exam', minWidth: 160, ellipsis: { tooltip: true }, render: row => examName(row.examId) },
  { title: '考生', key: 'candidate', width: 110, render: row => candLabel(row.candidateId) },
  {
    title: '题目',
    key: 'question',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => findQuestion(row.questionId)?.stem ?? row.questionId
  },
  { title: '满分', key: 'maxScore', width: 64 },
  { title: '得分', key: 'score', width: 64, render: row => row.score ?? '—' },
  { title: '状态', key: 'status', width: 90, render: row => h(ExBadge, { conf: statusConf[row.status] }) },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row =>
      h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openTask(row) }, () =>
        row.status === 'pending' ? '批改' : '复核'
      )
  }
];

const activeQuestion = computed(() => (active.value ? findQuestion(active.value.questionId) : undefined));
function openTask(row: GradingTask): void {
  active.value = row;
  scoreInput.value = row.score ?? 0;
  commentInput.value = row.comment;
}
function saveGrade(): void {
  if (!active.value) return;
  const input = { score: scoreInput.value, comment: commentInput.value, grader: currentUserName.value };
  if (active.value.status === 'pending') gradeTask(active.value.id, input);
  else reviewTask(active.value.id, input);
  active.value = null;
}
</script>

<template>
  <ExPage title="阅卷中心" desc="客观题自动判分 · 主观题人工批改 · 支持匿名与复核">
    <template #actions>
      <label class="anon-toggle">
        <NSwitch :value="anonymous" size="small" @update:value="(v: any) => (anonymous = v)" />
        <span>匿名批改</span>
      </label>
    </template>

    <ExStatRow
      :items="stats"
      :active="statusFilter ?? ''"
      @select="(k: string) => (statusFilter = k === 'total' ? null : k)"
    />

    <div class="g-toolbar">
      <NSelect
        :value="examFilter"
        size="small"
        :options="examOptions"
        placeholder="按考试筛选"
        clearable
        class="tb-select"
        @update:value="(v: any) => (examFilter = v)"
      />
      <NSelect
        :value="statusFilter"
        size="small"
        :options="statusOptions"
        placeholder="状态"
        clearable
        class="tb-select"
        @update:value="(v: any) => (statusFilter = v)"
      />
    </div>

    <div class="g-layout">
      <div class="g-list">
        <NDataTable
          :columns="columns"
          :data="filtered"
          :row-key="(r: GradingTask) => r.id"
          size="small"
          :bordered="false"
          :max-height="520"
        />
      </div>
      <div class="g-panel">
        <NEmpty v-if="!active" description="选择左侧任务开始批改" />
        <template v-else>
          <div class="g-panel-head">
            <strong>{{ anonymous ? '匿名批改' : candLabel(active.candidateId) }}</strong>
            <span class="g-max">满分 {{ active.maxScore }}</span>
          </div>
          <div v-if="activeQuestion" class="g-question">
            <div class="g-stem">{{ activeQuestion.stem }}</div>
            <div v-if="activeQuestion.referenceAnswer" class="g-ref">
              <strong>参考答案 / 评分标准：</strong>
              {{ activeQuestion.referenceAnswer }}
            </div>
          </div>
          <div class="g-answer">
            <h4>考生作答</h4>
            <p>{{ active.answer.join('\n') || '（未作答）' }}</p>
          </div>
          <div class="g-score">
            <span>得分</span>
            <NInputNumber
              :value="scoreInput"
              :min="0"
              :max="active.maxScore"
              :step="0.5"
              size="small"
              class="score-input"
              @update:value="(v: any) => (scoreInput = v)"
            />
            <span>/ {{ active.maxScore }}</span>
          </div>
          <NInput
            :value="commentInput"
            type="textarea"
            :rows="2"
            placeholder="评语（可选）"
            @update:value="(v: any) => (commentInput = v)"
          />
          <div class="g-foot">
            <NButton size="small" @click="active = null">取消</NButton>
            <NButton size="small" type="primary" @click="saveGrade">
              {{ active.status === 'pending' ? '提交批改' : '保存复核' }}
            </NButton>
          </div>
        </template>
      </div>
    </div>
  </ExPage>
</template>

<style scoped>
.anon-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ex-text-2);
}
.g-toolbar {
  display: flex;
  gap: 8px;
}
.tb-select {
  width: 200px;
}
.g-layout {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 16px;
  align-items: start;
}
.g-panel {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 400px;
}
.g-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.g-max {
  font-size: 12px;
  color: var(--ex-muted);
}
.g-stem {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.6;
}
.g-ref {
  font-size: 12px;
  color: var(--ex-text-2);
  background: var(--ex-fill);
  border-radius: 6px;
  padding: 10px;
  margin-top: 8px;
  line-height: 1.6;
}
.g-answer h4 {
  font-size: 12px;
  font-weight: 600;
  margin: 0 0 6px;
  color: var(--ex-muted);
}
.g-answer p {
  font-size: 13px;
  color: var(--ex-text);
  line-height: 1.7;
  white-space: pre-wrap;
  background: var(--ex-fill);
  border-radius: 6px;
  padding: 10px;
  margin: 0;
}
.g-score {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.score-input {
  width: 120px;
}
.g-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: auto;
}
</style>

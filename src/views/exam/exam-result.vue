<script setup lang="ts">
// 20261115-chenweihua：考试结果页（提交成功 / 成绩展示 / 答题回顾 / 申诉入口）。
// 依赖：demo/store、demo/sessions、demo/grading、logic/score、ExQuestionView/ExBadge。
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { currentCandidateId, db } from './demo/store';
import { submitAppeal } from './demo/grading';
import { scoreStatusBadge } from './demo/theme';
import { isScoreVisible } from './demo/logic/score';
import ExBadge from './components/ExBadge.vue';
import ExQuestionView from './components/ExQuestionView.vue';

const route = useRoute();
const router = useRouter();
const examId = computed(() => route.params.examId as string);
const exam = computed(() => db.exams.find(e => e.id === examId.value));
const session = computed(() =>
  db.sessions.find(
    s => s.examId === examId.value && s.candidateId === currentCandidateId.value && s.status !== 'ongoing'
  )
);
const score = computed(() =>
  db.scores.find(s => s.examId === examId.value && s.candidateId === currentCandidateId.value)
);
const visible = computed(() => score.value && isScoreVisible(score.value));
const review = ref(false);

const appealVisible = ref(false);
const appealReason = ref('');
function doAppeal(): void {
  if (!score.value) return;
  submitAppeal(score.value.id, appealReason.value);
  appealVisible.value = false;
  appealReason.value = '';
}
function answerOf(qid: string): string[] {
  return session.value?.answers[qid] ?? [];
}
</script>

<template>
  <div class="ex-result">
    <div class="result-card">
      <div class="result-icon" :class="visible && score?.passed ? 'pass' : 'pending'">
        <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2">
          <path v-if="visible && score?.passed" d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3" />
          <path v-else d="M12 8v4M12 16h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" />
        </svg>
      </div>
      <h2>{{ session ? '交卷成功' : '考试结果' }}</h2>
      <p class="result-exam">{{ exam?.name }}</p>

      <div v-if="score?.disqualified" class="score-box dq">
        <span class="score-num">0</span>
        <span class="score-label">违纪取消资格，成绩记 0 分</span>
      </div>
      <div v-else-if="visible && score" class="score-box" :class="score.passed ? 'pass' : 'fail'">
        <span class="score-num">{{ score.totalScore }}</span>
        <span class="score-label">
          {{ score.passed ? '及格' : '不及格' }} · 排名第 {{ score.rank }} · 客观 {{ score.objectiveScore }} / 主观
          {{ score.subjectiveScore }}
        </span>
        <ExBadge :conf="scoreStatusBadge[score.status]" />
      </div>
      <div v-else class="score-box pending">
        <span class="score-label">成绩待公布（含主观题需人工阅卷，公布后可在此查看）</span>
      </div>

      <div class="result-actions">
        <NButton size="small" @click="router.push('/exam/my-exams')">返回我的考试</NButton>
        <NButton v-if="session" size="small" @click="review = !review">{{ review ? '收起回顾' : '答题回顾' }}</NButton>
        <NButton
          v-if="visible && score && !score.disqualified && score.status !== 'appealing'"
          size="small"
          type="warning"
          @click="appealVisible = true"
        >
          成绩申诉
        </NButton>
      </div>
    </div>

    <div v-if="review && session" class="review">
      <div v-for="(q, i) in session.questions" :key="q.id" class="review-q">
        <template v-if="q.type === 'material'">
          <div class="material-stem">{{ q.stem }}</div>
          <ExQuestionView
            v-for="(c, ci) in q.children"
            :key="c.id"
            :question="c"
            :model-value="answerOf(c.id)"
            :index="ci + 1"
            readonly
            show-answer
          />
        </template>
        <ExQuestionView v-else :question="q" :model-value="answerOf(q.id)" :index="i + 1" readonly show-answer />
      </div>
    </div>

    <NModal
      :show="appealVisible"
      preset="card"
      title="成绩申诉"
      class="appeal-modal"
      @update:show="(v: boolean) => (appealVisible = v)"
    >
      <p class="appeal-tip">当前成绩 {{ score?.totalScore }} 分。请说明申诉理由，提交后由阅卷组复核。</p>
      <NInput
        :value="appealReason"
        type="textarea"
        :rows="3"
        placeholder="如：第 3 题简答要点已答出，给分偏低"
        @update:value="(v: any) => (appealReason = v)"
      />
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="appealVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="doAppeal">提交申诉</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.ex-result {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: center;
}
.result-card {
  width: 560px;
  max-width: 100%;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 32px;
  text-align: center;
}
.result-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin: 0 auto 16px;
}
.result-icon.pass {
  background: rgb(var(--success-color) / 0.12);
  color: rgb(var(--success-color));
}
.result-icon.pending {
  background: rgb(var(--warning-color) / 0.12);
  color: rgb(var(--warning-color));
}
.result-card h2 {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 600;
}
.result-exam {
  font-size: 13px;
  color: var(--ex-muted);
  margin: 0 0 20px;
}
.score-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 20px;
  border-radius: 6px;
  background: var(--ex-fill);
  margin-bottom: 20px;
}
.score-num {
  font-size: 32px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.score-box.pass .score-num {
  color: var(--ex-success);
}
.score-box.fail .score-num {
  color: var(--ex-error);
}
.score-box.dq .score-num {
  color: var(--ex-error);
}
.score-label {
  font-size: 13px;
  color: var(--ex-text-2);
}
.result-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}
.review {
  width: 720px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.review-q {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
}
.material-stem {
  font-size: 13px;
  color: var(--ex-text-2);
  background: var(--ex-fill);
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 12px;
  line-height: 1.7;
}
.appeal-modal {
  width: 460px;
}
.appeal-tip {
  font-size: 13px;
  color: var(--ex-text-2);
  margin-bottom: 12px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

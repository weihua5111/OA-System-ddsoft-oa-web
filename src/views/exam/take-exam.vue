<script setup lang="ts">
// 20261115-chenweihua：在线考试答题页（须知确认 → 答题 → 交卷；倒计时/答题卡/标记/自动保存/防作弊）。
// 依赖：demo/store、demo/sessions、demo/exams、logic/anti-cheat、ExQuestionView/ExAnswerCard。
// 约束：答案变更即持久化（断点续考）；切屏/复制粘贴按策略处置；交卷后不可再改；到时自动交卷。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { ExamSession, SessionQuestion, ViolationType } from '@/types/api/exam';
import { currentCandidateId, db, pushToast } from './demo/store';
import { getExam } from './demo/exams';
import { enterExam, getOngoingSession, reportViolation, saveAnswer, submitSession, toggleMark } from './demo/sessions';
import ExQuestionView from './components/ExQuestionView.vue';
import ExAnswerCard from './components/ExAnswerCard.vue';

const route = useRoute();
const router = useRouter();
const examId = computed(() => route.params.examId as string);
const exam = computed(() => getExam(examId.value));
const ec = computed(() =>
  db.examCandidates.find(x => x.examId === examId.value && x.candidateId === currentCandidateId.value)
);
const candidate = computed(() => db.candidates.find(c => c.id === currentCandidateId.value));

const stage = ref<'notice' | 'taking'>('notice');
const session = ref<ExamSession | null>(null);
const current = ref(0);
const remaining = ref(0);
const empNoInput = ref('');
const ticketInput = ref('');
const submitVisible = ref(false);
let timer: number | null = null;

const currentQ = computed<SessionQuestion | null>(() => session.value?.questions[current.value] ?? null);
const unanswered = computed(() => {
  if (!session.value) return [];
  return session.value.questions
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => {
      if (q.type === 'material')
        return !q.children.some(c => (session.value!.answers[c.id] ?? []).some(a => a && a.trim()));
      return !(session.value!.answers[q.id] ?? []).some(a => a && a.trim());
    })
    .map(({ i }) => i + 1);
});
const timeText = computed(() => {
  const s = Math.max(0, remaining.value);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
});
const timeDanger = computed(() => remaining.value < 300);

function refreshRemaining(): void {
  if (session.value) remaining.value = Math.floor((session.value.deadline - Date.now()) / 1000);
}

function startTaking(s: ExamSession): void {
  session.value = s;
  stage.value = 'taking';
  current.value = 0;
  refreshRemaining();
  timer = window.setInterval(() => {
    refreshRemaining();
    if (remaining.value <= 0) doSubmit(true);
  }, 1000);
  window.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('copy', onCopy);
  document.addEventListener('paste', onPaste);
}

function cleanup(): void {
  if (timer !== null) window.clearInterval(timer);
  window.removeEventListener('visibilitychange', onVisibility);
  document.removeEventListener('copy', onCopy);
  document.removeEventListener('paste', onPaste);
}

async function confirmEnter(): Promise<void> {
  if (!candidate.value || !ec.value) return;
  if (empNoInput.value.trim() !== candidate.value.empNo || ticketInput.value.trim() !== ec.value.ticketNo) {
    pushToast('error', '身份核验失败：工号或准考证号不正确');
    return;
  }
  const { session: s, reason } = await enterExam(examId.value, currentCandidateId.value);
  if (reason || !s) {
    pushToast('error', reason ?? '无法进入考试');
    return;
  }
  startTaking(s);
}

// 答案绑定
function getAnswer(qid: string): string[] {
  return session.value?.answers[qid] ?? [];
}
function setAnswer(qid: string, v: string[]): void {
  if (session.value) saveAnswer(session.value.id, qid, v);
}
function onMark(): void {
  if (session.value && currentQ.value) toggleMark(session.value.id, currentQ.value.id);
}

// 防作弊
async function handleViolation(type: ViolationType): Promise<void> {
  if (!session.value || stage.value !== 'taking') return;
  const action = await reportViolation(session.value.id, type);
  if (action === 'warn') {
    pushToast(
      'warning',
      `检测到${type === 'switch_screen' ? '切屏' : '违规操作'}，已记录（${session.value.switchCount}/${exam.value?.antiCheat.switchLimit}）`
    );
  } else if (action === 'force_submit') {
    cleanup();
    router.push(`/exam/result/${examId.value}`);
  }
}
function onVisibility(): void {
  if (document.hidden) handleViolation('switch_screen');
}
function onCopy(e: Event): void {
  if (exam.value?.antiCheat.disableCopy) {
    e.preventDefault();
    handleViolation('copy');
  }
}
function onPaste(e: Event): void {
  if (exam.value?.antiCheat.disableCopy) {
    e.preventDefault();
    handleViolation('paste');
  }
}

async function doSubmit(auto = false): Promise<void> {
  if (!session.value) return;
  await submitSession(session.value.id, auto);
  cleanup();
  submitVisible.value = false;
  router.push(`/exam/result/${examId.value}`);
}
async function trySubmit(): Promise<void> {
  if (unanswered.value.length > 0) submitVisible.value = true;
  else await doSubmit(false);
}

onMounted(() => {
  const existing = getOngoingSession(examId.value, currentCandidateId.value);
  if (existing) startTaking(existing);
});
onBeforeUnmount(cleanup);
watch(
  () => session.value?.warnings.length,
  (n, o) => {
    if (n && o !== undefined && n > o) pushToast('warning', `监考提醒：${session.value!.warnings[n - 1]}`);
  }
);
</script>

<template>
  <div class="ex-take">
    <!-- 考前须知 -->
    <div v-if="stage === 'notice'" class="notice">
      <div class="notice-card">
        <h2>{{ exam?.name }}</h2>
        <p class="notice-desc">{{ exam?.description }}</p>
        <div class="notice-meta">
          <span>
            作答时长
            <strong>{{ exam?.duration }} 分钟</strong>
          </span>
          <span>
            及格分
            <strong>{{ exam?.passScore }}</strong>
          </span>
          <span>
            最大次数
            <strong>{{ exam?.maxAttempts }}</strong>
          </span>
          <span>
            准考证
            <strong>{{ ec?.ticketNo }}</strong>
          </span>
        </div>
        <div class="notice-rules">
          <h4>考试规则</h4>
          <ul>
            <li>
              切屏上限 {{ exam?.antiCheat.switchLimit || '不限' }} 次{{
                exam?.antiCheat.forceSubmit ? '，超限将强制交卷' : ''
              }}。
            </li>
            <li>{{ exam?.antiCheat.disableCopy ? '禁止复制粘贴试题与答案。' : '允许复制粘贴。' }}</li>
            <li>答案实时自动保存，刷新或断线后可续考。</li>
            <li>时间到自动交卷，交卷后不可修改。</li>
          </ul>
        </div>
        <div class="notice-verify">
          <h4>身份核验</h4>
          <NInput
            :value="empNoInput"
            size="small"
            placeholder="请输入工号"
            class="verify-input"
            @update:value="(v: any) => (empNoInput = v)"
          />
          <NInput
            :value="ticketInput"
            size="small"
            placeholder="请输入准考证号"
            class="verify-input"
            @update:value="(v: any) => (ticketInput = v)"
          />
        </div>
        <div class="notice-foot">
          <NButton size="small" @click="router.push('/exam/my-exams')">返回</NButton>
          <NButton size="small" type="primary" @click="confirmEnter">确认进入考试</NButton>
        </div>
      </div>
    </div>

    <!-- 答题 -->
    <div v-else-if="session" class="taking">
      <header class="take-head">
        <div class="take-title">{{ exam?.name }}</div>
        <div class="take-status">
          <span v-if="session.switchCount > 0" class="switch-warn">
            切屏 {{ session.switchCount }}/{{ exam?.antiCheat.switchLimit }}
          </span>
          <span class="timer" :class="{ danger: timeDanger }">{{ timeText }}</span>
          <NButton size="small" type="primary" @click="trySubmit">交卷</NButton>
        </div>
      </header>

      <NAlert v-if="session.warnings.length" type="warning" :bordered="false" class="proctor-warn">
        监考提醒：{{ session.warnings[session.warnings.length - 1] }}
      </NAlert>

      <div class="take-body">
        <aside class="take-side">
          <ExAnswerCard
            :questions="session.questions"
            :answers="session.answers"
            :marked="session.marked"
            :current="current"
            @jump="(i: number) => (current = i)"
          />
        </aside>
        <main class="take-main">
          <div v-if="currentQ" class="q-wrap">
            <!-- 材料题：材料 + 子题独立作答 -->
            <template v-if="currentQ.type === 'material'">
              <div class="material-stem">{{ currentQ.stem }}</div>
              <ExQuestionView
                v-for="(child, ci) in currentQ.children"
                :key="child.id"
                :question="child"
                :model-value="getAnswer(child.id)"
                :index="ci + 1"
                class="material-child"
                @update:model-value="(v: string[]) => setAnswer(child.id, v)"
              />
            </template>
            <ExQuestionView
              v-else
              :question="currentQ"
              :model-value="getAnswer(currentQ.id)"
              :index="current + 1"
              @update:model-value="(v: string[]) => setAnswer(currentQ!.id, v)"
            />
            <div class="q-nav">
              <NButton size="small" :disabled="current === 0" @click="current -= 1">上一题</NButton>
              <NButton
                size="small"
                :type="session.marked.includes(currentQ.id) ? 'warning' : 'default'"
                @click="onMark"
              >
                {{ session.marked.includes(currentQ.id) ? '取消标记' : '标记本题' }}
              </NButton>
              <NButton
                size="small"
                type="primary"
                :disabled="current === session.questions.length - 1"
                @click="current += 1"
              >
                下一题
              </NButton>
            </div>
          </div>
        </main>
      </div>
    </div>

    <NModal
      :show="submitVisible"
      preset="card"
      title="确认交卷"
      class="submit-modal"
      @update:show="(v: boolean) => (submitVisible = v)"
    >
      <p class="submit-tip">
        还有
        <strong>{{ unanswered.length }}</strong>
        题未作答：第 {{ unanswered.join('、') }} 题。
      </p>
      <p class="submit-sub">交卷后不可修改，确定要交卷吗？</p>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="submitVisible = false">继续答题</NButton>
          <NButton size="small" type="primary" @click="doSubmit(false)">确认交卷</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.ex-take {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.notice {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 24px;
}
.notice-card {
  width: 560px;
  max-width: 100%;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 24px;
}
.notice-card h2 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
}
.notice-desc {
  font-size: 13px;
  color: var(--ex-text-2);
  margin: 0 0 16px;
}
.notice-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  color: var(--ex-text-2);
  padding: 12px;
  background: var(--ex-fill);
  border-radius: 6px;
  margin-bottom: 16px;
}
.notice-meta strong {
  color: var(--ex-primary);
}
.notice-rules h4,
.notice-verify h4 {
  font-size: 13px;
  font-weight: 600;
  margin: 0 0 8px;
}
.notice-rules ul {
  margin: 0 0 16px;
  padding-left: 20px;
  font-size: 12px;
  color: var(--ex-text-2);
  line-height: 1.8;
}
.notice-verify {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.verify-input {
  width: 100%;
}
.notice-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.taking {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.take-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  margin-bottom: 12px;
}
.take-title {
  font-size: 14px;
  font-weight: 600;
}
.take-status {
  display: flex;
  align-items: center;
  gap: 12px;
}
.switch-warn {
  font-size: 12px;
  color: var(--ex-warning);
}
.timer {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ex-text);
}
.timer.danger {
  color: var(--ex-error);
}
.proctor-warn {
  margin-bottom: 12px;
  border-radius: 6px;
}
.take-body {
  flex: 1;
  display: flex;
  gap: 12px;
  min-height: 0;
}
.take-side {
  width: 220px;
  flex: 0 0 auto;
  overflow-y: auto;
}
.take-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 20px;
}
.q-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.material-stem {
  font-size: 13px;
  color: var(--ex-text-2);
  background: var(--ex-fill);
  border-radius: 6px;
  padding: 12px;
  line-height: 1.7;
}
.material-child {
  border-left: 2px solid var(--ex-border);
  padding-left: 12px;
}
.q-nav {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--ex-border-soft);
}
.submit-modal {
  width: 440px;
}
.submit-tip {
  font-size: 13px;
  color: var(--ex-text);
}
.submit-tip strong {
  color: var(--ex-error);
}
.submit-sub {
  font-size: 12px;
  color: var(--ex-muted);
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

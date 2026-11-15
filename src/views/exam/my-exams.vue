<script setup lang="ts">
// 20261115-chenweihua：我的考试（考生视角：待参加 / 进行中 / 已完成）。
// 依赖：demo/store、demo/sessions、demo/exams、logic/score、ExPage/ExBadge。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { currentCandidateId, db } from './demo/store';
import { getOngoingSession } from './demo/sessions';
import { examStatusBadge } from './demo/theme';
import { isScoreVisible } from './demo/logic/score';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';

const router = useRouter();
const my = computed(() =>
  db.examCandidates
    .filter(ec => ec.candidateId === currentCandidateId.value)
    .map(ec => ({ ec, exam: db.exams.find(e => e.id === ec.examId)! }))
    .filter(x => x.exam && x.exam.status !== 'draft' && x.exam.status !== 'cancelled')
);
const fmt = (iso: string) => iso.slice(0, 16).replace('T', ' ');

const ongoing = computed(() => my.value.filter(x => getOngoingSession(x.exam.id, currentCandidateId.value)));
const todo = computed(() =>
  my.value.filter(
    x =>
      !getOngoingSession(x.exam.id, currentCandidateId.value) &&
      (x.exam.status === 'published' || x.exam.status === 'ongoing') &&
      x.ec.status === 'pending'
  )
);
const done = computed(() =>
  my.value.filter(x => x.ec.status === 'submitted' || x.ec.status === 'graded' || x.ec.status === 'disqualified')
);

function scoreOf(examId: string) {
  return db.scores.find(s => s.examId === examId && s.candidateId === currentCandidateId.value);
}
function enter(examId: string): void {
  router.push(`/exam/take/${examId}`);
}
</script>

<template>
  <ExPage title="我的考试" desc="考生视角 · 当前身份：张伟（EMP001）">
    <div class="my-section">
      <h3 class="sec-title">进行中（{{ ongoing.length }}）</h3>
      <NEmpty v-if="ongoing.length === 0" description="没有正在进行的考试" size="small" />
      <div v-for="x in ongoing" :key="x.ec.id" class="exam-row">
        <div class="exam-info">
          <strong>{{ x.exam.name }}</strong>
          <span class="exam-sub">
            {{ fmt(x.exam.startTime) }} ~ {{ fmt(x.exam.endTime) }} · {{ x.exam.duration }} 分钟
          </span>
        </div>
        <NButton size="small" type="primary" @click="enter(x.exam.id)">继续答题</NButton>
      </div>
    </div>

    <div class="my-section">
      <h3 class="sec-title">待参加（{{ todo.length }}）</h3>
      <NEmpty v-if="todo.length === 0" description="暂无待参加的考试" size="small" />
      <div v-for="x in todo" :key="x.ec.id" class="exam-row">
        <div class="exam-info">
          <strong>{{ x.exam.name }}</strong>
          <span class="exam-sub">
            {{ fmt(x.exam.startTime) }} 开始 · {{ x.exam.duration }} 分钟 · 准考证 {{ x.ec.ticketNo }}
          </span>
        </div>
        <ExBadge :conf="examStatusBadge[x.exam.status]" />
        <NButton size="small" type="primary" :disabled="x.exam.status !== 'ongoing'" @click="enter(x.exam.id)">
          {{ x.exam.status === 'ongoing' ? '进入考试' : '未开始' }}
        </NButton>
      </div>
    </div>

    <div class="my-section">
      <h3 class="sec-title">已完成（{{ done.length }}）</h3>
      <NEmpty v-if="done.length === 0" description="还没有已完成的考试" size="small" />
      <div v-for="x in done" :key="x.ec.id" class="exam-row">
        <div class="exam-info">
          <strong>{{ x.exam.name }}</strong>
          <span class="exam-sub">
            <template v-if="x.ec.status === 'disqualified'">违纪取消资格</template>
            <template v-else-if="scoreOf(x.exam.id) && isScoreVisible(scoreOf(x.exam.id)!)">
              成绩 {{ scoreOf(x.exam.id)!.totalScore }} 分 · {{ scoreOf(x.exam.id)!.passed ? '及格' : '不及格' }}
            </template>
            <template v-else>成绩待公布</template>
          </span>
        </div>
        <NButton size="small" @click="router.push(`/exam/result/${x.exam.id}`)">查看结果</NButton>
      </div>
    </div>
  </ExPage>
</template>

<style scoped>
.my-section {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
}
.sec-title {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.exam-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.exam-row:last-child {
  border-bottom: 0;
}
.exam-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.exam-info strong {
  font-size: 13px;
  font-weight: 500;
}
.exam-sub {
  font-size: 12px;
  color: var(--ex-faint);
}
</style>

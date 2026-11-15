<script setup lang="ts">
// 20261115-chenweihua：考试工作台（KPI / 参考趋势 / 待办 / 最近动态 / 题型分布）。
// 依赖：demo/store、demo/theme、logic/stats、ExPage/ExKpi/ExChart/ExBadge。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { QUESTION_TYPE_LABEL, type QuestionType } from '@/types/api/exam';
import { db } from './demo/store';
import { C, examStatusBadge } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExKpi from './components/ExKpi.vue';
import ExChart from './components/ExChart.vue';
import ExBadge from './components/ExBadge.vue';

const router = useRouter();

const ongoingExams = computed(() => db.exams.filter(e => e.status === 'ongoing').length);
const pendingGrading = computed(() => db.gradingTasks.filter(t => t.status === 'pending').length);
const unpublished = computed(() => db.scores.filter(s => s.status === 'unpublished' && !s.disqualified).length);
const questionTotal = computed(() => db.questions.length);

// 近 7 场考试参考人数（按交卷会话计）
const trend = computed(() =>
  [...db.exams]
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    .slice(-7)
    .map(e => ({
      label: e.name.slice(0, 6),
      value: db.sessions.filter(s => s.examId === e.id && s.status !== 'ongoing').length
    }))
);

const typeDist = computed(() => {
  const types: QuestionType[] = ['single', 'multiple', 'judge', 'blank', 'essay', 'material'];
  return types.map(t => ({ label: QUESTION_TYPE_LABEL[t], value: db.questions.filter(q => q.type === t).length }));
});

const todos = computed(() => {
  const list: { label: string; count: number; path: string; color: string }[] = [];
  const review = db.questions.filter(q => q.status === 'pending').length;
  if (review) list.push({ label: '题目待审核', count: review, path: '/exam/questions', color: C.amber });
  if (pendingGrading.value)
    list.push({ label: '主观题待阅卷', count: pendingGrading.value, path: '/exam/grading', color: C.blue });
  const appeal = db.scores.filter(
    s => s.appeal && s.appeal.status !== 'upheld' && s.appeal.status !== 'adjusted'
  ).length;
  if (appeal) list.push({ label: '成绩申诉待处理', count: appeal, path: '/exam/scores', color: C.magenta });
  if (unpublished.value)
    list.push({ label: '成绩待公布', count: unpublished.value, path: '/exam/scores', color: C.teal });
  const upcoming = db.exams.filter(e => e.status === 'published').length;
  if (upcoming) list.push({ label: '考试待开始', count: upcoming, path: '/exam/exams', color: C.green });
  return list;
});

const recentLogs = computed(() => db.auditLogs.slice(0, 8));
const fmtTime = (t: number) => {
  const d = new Date(t);
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
</script>

<template>
  <ExPage title="工作台" desc="考试全生命周期概览 · 题库 → 组卷 → 考试 → 阅卷 → 成绩 → 证书">
    <template #actions>
      <NButton size="small" @click="router.push('/exam/my-exams')">考生视角</NButton>
      <NButton size="small" type="primary" @click="router.push('/exam/exams')">新建考试</NButton>
    </template>

    <div class="kpi-grid">
      <ExKpi
        label="进行中考试"
        :value="ongoingExams"
        sub="点击查看考试管理"
        :color="C.green"
        @click="router.push('/exam/exams')"
      >
        <template #icon>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 3l14 9-14 9V3z" />
          </svg>
        </template>
      </ExKpi>
      <ExKpi
        label="待阅卷任务"
        :value="pendingGrading"
        sub="主观题人工批改"
        :color="C.blue"
        @click="router.push('/exam/grading')"
      >
        <template #icon>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
        </template>
      </ExKpi>
      <ExKpi
        label="待公布成绩"
        :value="unpublished"
        sub="阅卷完成后发布"
        :color="C.amber"
        @click="router.push('/exam/scores')"
      >
        <template #icon>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12" />
          </svg>
        </template>
      </ExKpi>
      <ExKpi
        label="题库总量"
        :value="questionTotal"
        sub="六种题型"
        :color="C.magenta"
        @click="router.push('/exam/questions')"
      >
        <template #icon>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z" />
          </svg>
        </template>
      </ExKpi>
    </div>

    <div class="dash-row">
      <div class="panel panel-2">
        <div class="panel-head">
          <h3>近期考试参考人数</h3>
          <span class="panel-more" @click="router.push('/exam/analytics')">统计分析 →</span>
        </div>
        <ExChart type="line" :data="trend" :height="200" unit=" 人" />
      </div>
      <div class="panel panel-1">
        <div class="panel-head"><h3>题型分布</h3></div>
        <ExChart type="donut" :data="typeDist" :height="180" unit=" 题" />
      </div>
    </div>

    <div class="dash-row">
      <div class="panel panel-1">
        <div class="panel-head"><h3>待办事项</h3></div>
        <NEmpty v-if="todos.length === 0" description="暂无待办，一切就绪" />
        <div v-else class="todo-list">
          <button v-for="t in todos" :key="t.label" class="todo-row" @click="router.push(t.path)">
            <span class="todo-dot" :style="{ background: t.color }" />
            <span class="todo-label">{{ t.label }}</span>
            <span class="todo-count" :style="{ color: t.color }">{{ t.count }}</span>
          </button>
        </div>
      </div>
      <div class="panel panel-2">
        <div class="panel-head">
          <h3>最近动态</h3>
          <span class="panel-more" @click="router.push('/exam/logs')">全部日志 →</span>
        </div>
        <div class="tl">
          <div v-for="log in recentLogs" :key="log.id" class="tl-row">
            <span class="tl-dot" />
            <div class="tl-main">
              <span class="tl-text">
                <strong>{{ log.actor }}</strong>
                {{ log.action }}「{{ log.target }}」
              </span>
              <span class="tl-time">{{ fmtTime(log.time) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3>考试一览</h3>
        <span class="panel-more" @click="router.push('/exam/exams')">考试管理 →</span>
      </div>
      <div class="exam-strip">
        <button
          v-for="e in db.exams.slice(0, 5)"
          :key="e.id"
          class="exam-chip"
          @click="router.push(`/exam/exams/${e.id}`)"
        >
          <ExBadge :conf="examStatusBadge[e.status]" />
          <span class="chip-name">{{ e.name }}</span>
        </button>
      </div>
    </div>
  </ExPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.dash-row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
}
.dash-row:last-of-type {
  grid-template-columns: 1fr 2fr;
}
.panel {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.panel-head h3 {
  font-size: 14px;
  font-weight: 600;
  margin: 0;
  color: var(--ex-text);
}
.panel-more {
  font-size: 12px;
  color: var(--ex-primary);
  cursor: pointer;
}
.todo-list {
  display: flex;
  flex-direction: column;
}
.todo-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border: 0;
  border-bottom: 1px solid var(--ex-border-soft);
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease;
}
.todo-row:last-child {
  border-bottom: 0;
}
.todo-row:hover {
  background: var(--ex-fill);
}
.todo-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.todo-label {
  flex: 1;
  font-size: 13px;
  color: var(--ex-text);
}
.todo-count {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.tl-row {
  display: flex;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--ex-border-soft);
}
.tl-row:last-child {
  border-bottom: 0;
}
.tl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ex-primary);
  margin-top: 7px;
  flex: 0 0 auto;
}
.tl-main {
  flex: 1;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}
.tl-text {
  font-size: 12px;
  color: var(--ex-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-time {
  font-size: 11px;
  color: var(--ex-faint);
  flex: 0 0 auto;
}
.exam-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.exam-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.exam-chip:hover {
  border-color: var(--ex-primary);
}
.chip-name {
  font-size: 12px;
  color: var(--ex-text);
}
</style>

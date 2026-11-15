<script setup lang="ts">
// 20261115-chenweihua：统计分析（考试概览 / 分数段分布 / 题目正确率 / 知识点掌握 / 部门对比）。
// 依赖：demo/store、logic/stats、logic/grading、ExPage/ExChart/ExKpi/ExStatRow。
import { computed, ref } from 'vue';
import { db } from './demo/store';
import { deptComparison, examSummary, knowledgeMastery, questionAccuracy, scoreBuckets } from './demo/logic/stats';
import { C } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExChart from './components/ExChart.vue';
import ExKpi from './components/ExKpi.vue';

const examId = ref(db.exams.find(e => e.status === 'ended')?.id ?? db.exams[0]?.id ?? '');
const examOptions = computed(() => db.exams.map(e => ({ label: e.name, value: e.id })));
const exam = computed(() => db.exams.find(e => e.id === examId.value));
const policy = computed(() => ({ multipleStrategy: db.settings.multipleStrategy, blankMatch: db.settings.blankMatch }));

const sessions = computed(() => db.sessions.filter(s => s.examId === examId.value && s.status !== 'ongoing'));
const scores = computed(() => db.scores.filter(s => s.examId === examId.value && !s.disqualified));
const summary = computed(() =>
  examSummary(
    scores.value.map(s => s.totalScore),
    exam.value?.passScore ?? 60
  )
);
const distribution = computed(() =>
  scoreBuckets(
    scores.value.map(s => s.totalScore),
    exam.value?.passScore ? (db.papers.find(p => p.id === exam.value?.paperId)?.totalScore ?? 100) : 100
  )
);

// 题目快照取第一个会话（同卷）；随机卷各会话不同，这里按题型聚合正确率
const accuracy = computed(() => {
  const sample = sessions.value[0]?.questions ?? [];
  return sample
    .filter(q => q.type !== 'essay' && q.type !== 'material')
    .map(q => ({ q, ...questionAccuracy(q, sessions.value, policy.value) }))
    .filter(x => x.answered > 0)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 10);
});
const mastery = computed(() => {
  const sample = sessions.value[0]?.questions ?? [];
  return knowledgeMastery(sample, sessions.value, policy.value).slice(0, 8);
});
const depts = computed(() => deptComparison(scores.value, db.candidates));
const attendRate = computed(() => {
  const total = db.examCandidates.filter(ec => ec.examId === examId.value).length;
  return total === 0 ? 0 : Math.round((sessions.value.length / total) * 100);
});
</script>

<template>
  <ExPage title="统计分析" desc="考试概览 · 分数分布 · 题目正确率 · 知识点掌握 · 部门对比">
    <template #actions>
      <NSelect
        :value="examId"
        size="small"
        :options="examOptions"
        class="exam-select"
        @update:value="(v: any) => (examId = v)"
      />
    </template>

    <NEmpty v-if="sessions.length === 0" description="该考试暂无已交卷数据，无法分析" />
    <template v-else>
      <div class="kpi-grid">
        <ExKpi label="参考率" :value="`${attendRate}%`" :sub="`${sessions.length} 人交卷`" :color="C.blue" />
        <ExKpi label="平均分" :value="summary.avg" :sub="`及格线 ${exam?.passScore}`" :color="C.teal" />
        <ExKpi
          label="及格率"
          :value="`${summary.passRate}%`"
          :sub="`最高 ${summary.max} / 最低 ${summary.min}`"
          :color="C.green"
        />
        <ExKpi label="标准差" :value="summary.stdDev" sub="成绩离散程度" :color="C.amber" />
      </div>

      <div class="ana-row">
        <div class="panel panel-2">
          <div class="panel-head"><h3>分数段分布</h3></div>
          <ExChart
            type="columns"
            :data="distribution.map(b => ({ label: b.label, value: b.count }))"
            :height="220"
            unit=" 人"
          />
        </div>
        <div class="panel panel-1">
          <div class="panel-head"><h3>部门对比（平均分）</h3></div>
          <ExChart type="bars" :data="depts.map(d => ({ label: d.dept, value: d.avg }))" :height="220" unit=" 分" />
        </div>
      </div>

      <div class="ana-row">
        <div class="panel panel-1">
          <div class="panel-head"><h3>最易错题目 Top10（正确率）</h3></div>
          <div class="acc-list">
            <div v-for="a in accuracy" :key="a.q.id" class="acc-row">
              <span class="acc-stem">{{ a.q.stem }}</span>
              <span class="acc-rate" :style="{ color: a.rate < 50 ? C.red : a.rate < 70 ? C.amber : C.green }">
                {{ a.rate }}%
              </span>
            </div>
            <NEmpty v-if="accuracy.length === 0" description="暂无客观题作答数据" size="small" />
          </div>
        </div>
        <div class="panel panel-1">
          <div class="panel-head"><h3>知识点掌握度（得分率）</h3></div>
          <ExChart type="bars" :data="mastery.map(m => ({ label: m.tag, value: m.rate }))" :height="220" unit="%" />
          <NEmpty v-if="mastery.length === 0" description="暂无知识点标签数据" size="small" />
        </div>
      </div>
    </template>
  </ExPage>
</template>

<style scoped>
.exam-select {
  width: 280px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.ana-row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
}
.ana-row:last-of-type {
  grid-template-columns: 1fr 1fr;
}
.panel {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
}
.panel-head {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.panel-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.acc-list {
  display: flex;
  flex-direction: column;
}
.acc-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--ex-border-soft);
}
.acc-stem {
  flex: 1;
  font-size: 12px;
  color: var(--ex-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.acc-rate {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>

<script setup lang="ts">
// 20261115-chenweihua：我的成绩（考生视角：已公布成绩 + 申诉状态 + 跳转结果页）。
// 依赖：demo/store、logic/score、ExPage/ExBadge。
import { computed, h } from 'vue';
import { useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { ScoreRecord } from '@/types/api/exam';
import { currentCandidateId, db } from './demo/store';
import { appealStatusBadge, passLabel, scoreStatusBadge } from './demo/theme';
import { isScoreVisible } from './demo/logic/score';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';

const router = useRouter();
const my = computed(() =>
  db.scores
    .filter(s => s.candidateId === currentCandidateId.value && isScoreVisible(s))
    .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
);
const examName = (id: string) => db.exams.find(e => e.id === id)?.name ?? id;

const columns: DataTableColumns<ScoreRecord> = [
  { title: '考试', key: 'exam', minWidth: 200, ellipsis: { tooltip: true }, render: row => examName(row.examId) },
  { title: '总分', key: 'totalScore', width: 80, render: row => h('strong', row.totalScore) },
  { title: '排名', key: 'rank', width: 70 },
  {
    title: '结果',
    key: 'passed',
    width: 90,
    render: row => passLabel(row.disqualified, row.passed)
  },
  { title: '状态', key: 'status', width: 90, render: row => h(ExBadge, { conf: scoreStatusBadge[row.status] }) },
  {
    title: '申诉',
    key: 'appeal',
    width: 100,
    render: row => (row.appeal ? h(ExBadge, { conf: appealStatusBadge[row.appeal.status] }) : '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row =>
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => router.push(`/exam/result/${row.examId}`) },
        () => '详情'
      )
  }
];
</script>

<template>
  <ExPage title="我的成绩" desc="考生视角 · 仅显示已公布的成绩">
    <NDataTable
      :columns="columns"
      :data="my"
      :row-key="(r: ScoreRecord) => r.id"
      size="small"
      :bordered="false"
      :max-height="560"
    />
    <NEmpty v-if="my.length === 0" description="暂无已公布的成绩" />
  </ExPage>
</template>

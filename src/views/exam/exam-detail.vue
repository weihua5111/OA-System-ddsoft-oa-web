<script setup lang="ts">
// 20261115-chenweihua：考试详情（概览 / 考生名单 / 场次记录 / 成绩，四个页签）。
// 依赖：demo/store、demo/exams、demo/sessions、ExPage/ExBadge。
import { computed, h, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { Candidate, ExamCandidate, ExamSession, ScoreRecord } from '@/types/api/exam';
import { db, pushToast } from './demo/store';
import { assignCandidates, examStats, getExam, publishExam, removeExamCandidate, transitionExam } from './demo/exams';
import {
  SESSION_STATUS_LABEL,
  examCandidateStatusBadge,
  examStatusBadge,
  passLabel,
  scoreStatusBadge
} from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExStatRow from './components/ExStatRow.vue';

const route = useRoute();
const router = useRouter();
const examId = computed(() => route.params.id as string);
const exam = computed(() => getExam(examId.value));
const stats = computed(() => examStats(examId.value));
const paper = computed(() => db.papers.find(p => p.id === exam.value?.paperId));
const tab = ref('overview');

const candName = (id: string) => db.candidates.find(c => c.id === id)?.name ?? id;
const candDept = (id: string) => db.candidates.find(c => c.id === id)?.dept ?? '';
const fmt = (iso: string) => iso.slice(0, 16).replace('T', ' ');
const fmtTs = (t?: number) => (t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '—');

const examCands = computed(() => db.examCandidates.filter(ec => ec.examId === examId.value));
const candColumns: DataTableColumns<ExamCandidate> = [
  { title: '准考证', key: 'ticketNo', width: 120 },
  { title: '姓名', key: 'name', width: 100, render: row => candName(row.candidateId) },
  { title: '部门', key: 'dept', width: 100, render: row => candDept(row.candidateId) },
  { title: '次数', key: 'attempts', width: 64 },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: row => h(ExBadge, { conf: examCandidateStatusBadge[row.status] })
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row =>
      row.status === 'pending'
        ? h(
            NButton,
            {
              size: 'tiny',
              quaternary: true,
              type: 'error',
              onClick: () => removeExamCandidate(examId.value, row.candidateId)
            },
            () => '移出'
          )
        : null
  }
];

const sessions = computed(() => db.sessions.filter(s => s.examId === examId.value));
const sessionColumns: DataTableColumns<ExamSession> = [
  { title: '考生', key: 'candidate', width: 100, render: row => candName(row.candidateId) },
  { title: '开始', key: 'startedAt', width: 160, render: row => fmtTs(row.startedAt) },
  { title: '交卷', key: 'submitTime', width: 160, render: row => fmtTs(row.submitTime) },
  {
    title: '已答',
    key: 'answered',
    width: 80,
    render: row => `${Object.keys(row.answers).length}/${row.questions.length}`
  },
  { title: '切屏', key: 'switchCount', width: 64 },
  { title: '违规', key: 'violations', width: 64, render: row => row.violations.length },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row => SESSION_STATUS_LABEL[row.status] ?? row.status
  }
];

const scores = computed(() => db.scores.filter(s => s.examId === examId.value));
const scoreColumns: DataTableColumns<ScoreRecord> = [
  { title: '排名', key: 'rank', width: 64 },
  { title: '姓名', key: 'name', width: 100, render: row => candName(row.candidateId) },
  { title: '客观', key: 'objectiveScore', width: 72 },
  { title: '主观', key: 'subjectiveScore', width: 72 },
  { title: '总分', key: 'totalScore', width: 72 },
  {
    title: '及格',
    key: 'passed',
    width: 80,
    render: row => passLabel(row.disqualified, row.passed)
  },
  { title: '状态', key: 'status', width: 90, render: row => h(ExBadge, { conf: scoreStatusBadge[row.status] }) }
];

// 添加考生
const addVisible = ref(false);
const addChecked = ref<string[]>([]);
const addOptions = computed(() =>
  db.candidates
    .filter(c => c.status === 'active' && !examCands.value.some(ec => ec.candidateId === c.id))
    .map(c => ({ label: `${c.name}（${c.empNo} · ${c.dept}）`, value: c.id }))
);
const addColumns: DataTableColumns<Candidate> = [
  { type: 'selection' },
  { title: '姓名', key: 'name', width: 100 },
  { title: '工号', key: 'empNo', width: 100 },
  { title: '部门', key: 'dept', width: 120 }
];
const addPool = computed(() => db.candidates.filter(c => addOptions.value.some(o => o.value === c.id)));
function confirmAdd(): void {
  const n = assignCandidates(examId.value, addChecked.value);
  pushToast('success', `已添加 ${n} 名考生`);
  addChecked.value = [];
  addVisible.value = false;
}

const statItems = computed(() => [
  { key: 'total', label: '参考名单', value: stats.value.total },
  { key: 'pending', label: '未参加', value: stats.value.pending },
  { key: 'ongoing', label: '正考中', value: stats.value.ongoing },
  { key: 'submitted', label: '已交卷', value: stats.value.submitted },
  { key: 'disqualified', label: '取消资格', value: stats.value.disqualified }
]);
</script>

<template>
  <ExPage
    v-if="exam"
    :title="exam.name"
    :desc="`${paper?.name ?? '未选试卷'} · ${fmt(exam.startTime)} ~ ${fmt(exam.endTime)}`"
  >
    <template #actions>
      <ExBadge :conf="examStatusBadge[exam.status]" />
      <NButton size="small" @click="router.push('/exam/exams')">返回列表</NButton>
      <NButton v-if="exam.status === 'draft'" size="small" type="primary" @click="publishExam(exam.id)">发布</NButton>
      <NButton v-if="exam.status === 'ongoing'" size="small" type="primary" @click="router.push('/exam/monitor')">
        监考
      </NButton>
      <NButton v-if="exam.status === 'ended'" size="small" @click="transitionExam(exam.id, 'archived')">归档</NButton>
    </template>

    <ExStatRow :items="statItems" />

    <NTabs :value="tab" type="line" @update:value="(v: any) => (tab = v)">
      <NTabPane name="overview" tab="概览">
        <NDescriptions bordered :column="3" size="small" label-placement="left">
          <NDescriptionsItem label="考试类型">{{ exam.kind }}</NDescriptionsItem>
          <NDescriptionsItem label="试卷">{{ paper?.name }}</NDescriptionsItem>
          <NDescriptionsItem label="总分 / 及格">{{ paper?.totalScore }} / {{ exam.passScore }}</NDescriptionsItem>
          <NDescriptionsItem label="作答时长">{{ exam.duration }} 分钟</NDescriptionsItem>
          <NDescriptionsItem label="迟到禁入">{{ exam.lateMinutes }} 分钟</NDescriptionsItem>
          <NDescriptionsItem label="最大次数">{{ exam.maxAttempts }}</NDescriptionsItem>
          <NDescriptionsItem label="切屏上限">{{ exam.antiCheat.switchLimit || '不限' }}</NDescriptionsItem>
          <NDescriptionsItem label="超限强制交卷">{{ exam.antiCheat.forceSubmit ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="禁止复制">{{ exam.antiCheat.disableCopy ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="题目乱序">{{ exam.antiCheat.shuffleQuestions ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="选项乱序">{{ exam.antiCheat.shuffleOptions ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="成绩公布">{{ exam.publishMode === 'auto' ? '自动' : '手动' }}</NDescriptionsItem>
          <NDescriptionsItem label="参考范围">
            {{
              exam.scope.type === 'all' ? '全员' : exam.scope.type === 'dept' ? exam.scope.depts.join('、') : '指定考生'
            }}
          </NDescriptionsItem>
          <NDescriptionsItem label="证书模板">
            {{ db.certTemplates.find(t => t.id === exam!.certTemplateId)?.name ?? '不颁发' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ exam.createdBy }}</NDescriptionsItem>
          <NDescriptionsItem label="考试说明" :span="3">{{ exam.description || '—' }}</NDescriptionsItem>
        </NDescriptions>
      </NTabPane>

      <NTabPane name="candidates" :tab="`考生名单（${examCands.length}）`">
        <div class="tab-toolbar">
          <NButton size="small" type="primary" :disabled="exam.status === 'archived'" @click="addVisible = true">
            添加考生
          </NButton>
        </div>
        <NDataTable
          :columns="candColumns"
          :data="examCands"
          :row-key="(r: ExamCandidate) => r.id"
          size="small"
          :bordered="false"
          :max-height="480"
        />
      </NTabPane>

      <NTabPane name="sessions" :tab="`场次记录（${sessions.length}）`">
        <NDataTable
          :columns="sessionColumns"
          :data="sessions"
          :row-key="(r: ExamSession) => r.id"
          size="small"
          :bordered="false"
          :max-height="480"
        />
      </NTabPane>

      <NTabPane name="scores" :tab="`成绩（${scores.length}）`">
        <div class="tab-toolbar">
          <NButton size="small" @click="router.push('/exam/scores')">成绩管理 →</NButton>
        </div>
        <NDataTable
          :columns="scoreColumns"
          :data="scores"
          :row-key="(r: ScoreRecord) => r.id"
          size="small"
          :bordered="false"
          :max-height="480"
        />
      </NTabPane>
    </NTabs>

    <NModal
      :show="addVisible"
      preset="card"
      title="添加参考考生"
      class="add-modal"
      @update:show="(v: boolean) => (addVisible = v)"
    >
      <NDataTable
        :columns="addColumns"
        :data="addPool"
        :row-key="(r: Candidate) => r.id"
        :checked-row-keys="addChecked"
        size="small"
        :bordered="false"
        :max-height="360"
        @update:checked-row-keys="(keys: string[]) => void (addChecked = keys)"
      />
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="addVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="confirmAdd">添加（{{ addChecked.length }}）</NButton>
        </div>
      </template>
    </NModal>
  </ExPage>
  <NEmpty v-else description="考试不存在" />
</template>

<style scoped>
.tab-toolbar {
  margin-bottom: 12px;
}
.add-modal {
  width: 560px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

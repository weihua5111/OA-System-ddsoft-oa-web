<script setup lang="ts">
// 20261115-chenweihua：考试管理（列表 + 生命周期操作 + 新建向导抽屉）。
// 依赖：demo/store、demo/exams、ExPage/ExBadge/ExExamWizard。
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NDataTable, NPopconfirm } from 'naive-ui';
import type { Exam } from '@/types/api/exam';
import { db } from './demo/store';
import { createMakeUpExam, publishExam, removeExam, saveExam, transitionExam } from './demo/exams';
import { examKindBadge, examStatusBadge } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExExamWizard from './components/ExExamWizard.vue';

const router = useRouter();
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const page = ref(1);
const pageSize = 10;

const statusOptions = Object.keys(examStatusBadge).map(s => ({
  label: examStatusBadge[s as Exam['status']][0],
  value: s
}));
const filtered = computed(() =>
  db.exams.filter(e => {
    if (statusFilter.value && e.status !== statusFilter.value) return false;
    if (keyword.value && !e.name.includes(keyword.value)) return false;
    return true;
  })
);
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const paperName = (id: string) => db.papers.find(p => p.id === id)?.name ?? '未选';
const fmt = (iso: string) => iso.slice(0, 16).replace('T', ' ');

const columns: DataTableColumns<Exam> = [
  {
    title: '考试',
    key: 'name',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', { class: 'e-cell' }, [h('strong', row.name), h('span', { class: 'e-sub' }, paperName(row.paperId))])
  },
  { title: '类型', key: 'kind', width: 90, render: row => h(ExBadge, { conf: examKindBadge[row.kind] }) },
  {
    title: '时间窗',
    key: 'time',
    width: 200,
    render: row => h('span', { class: 'e-time' }, `${fmt(row.startTime)} ~ ${fmt(row.endTime).slice(11)}`)
  },
  { title: '时长', key: 'duration', width: 72, render: row => `${row.duration} 分钟` },
  { title: '状态', key: 'status', width: 90, render: row => h(ExBadge, { conf: examStatusBadge[row.status] }) },
  {
    title: '操作',
    key: 'actions',
    width: 240,
    render: row => {
      const acts = [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => router.push(`/exam/exams/${row.id}`) },
          () => '详情'
        )
      ];
      if (row.status === 'draft') {
        acts.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'success', onClick: () => publishExam(row.id) },
            () => '发布'
          )
        );
        acts.push(h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(row) }, () => '编辑'));
        acts.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeExam(row.id) },
            {
              trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
              default: () => '确认删除该草稿考试？'
            }
          )
        );
      }
      if (row.status === 'published') {
        acts.push(
          h(
            NButton,
            {
              size: 'tiny',
              quaternary: true,
              type: 'warning',
              onClick: () => transitionExam(row.id, 'cancelled', '管理员取消')
            },
            () => '取消'
          )
        );
      }
      if (row.status === 'ongoing') {
        acts.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => router.push('/exam/monitor') },
            () => '监考'
          )
        );
        acts.push(
          h(
            NButton,
            {
              size: 'tiny',
              quaternary: true,
              type: 'warning',
              onClick: () => transitionExam(row.id, 'ended', '强制结束')
            },
            () => '结束'
          )
        );
      }
      if (row.status === 'ended') {
        acts.push(
          h(NButton, { size: 'tiny', quaternary: true, onClick: () => createMakeUpExam(row.id) }, () => '补考')
        );
        acts.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, onClick: () => transitionExam(row.id, 'archived') },
            () => '归档'
          )
        );
      }
      return h('div', { class: 'row-actions' }, acts);
    }
  }
];

const wizardVisible = ref(false);
const editing = ref<Exam | null>(null);
function blankExam(): Exam {
  const now = Date.now();
  return {
    id: '',
    name: '',
    paperId: '',
    kind: 'formal',
    description: '',
    startTime: new Date(now + 86_400_000).toISOString(),
    endTime: new Date(now + 86_400_000 + 7_200_000).toISOString(),
    duration: db.settings.defaultDuration,
    lateMinutes: 15,
    maxAttempts: 1,
    antiCheat: {
      switchLimit: db.settings.defaultSwitchLimit,
      forceSubmit: true,
      disableCopy: true,
      monitorFullscreen: true,
      shuffleQuestions: false,
      shuffleOptions: false
    },
    scope: { type: 'all', depts: [], candidateIds: [] },
    passScore: 60,
    publishMode: 'manual',
    certTemplateId: '',
    status: 'draft',
    createdBy: '管理员',
    createdAt: new Date().toISOString().slice(0, 10)
  };
}
function openCreate(): void {
  editing.value = blankExam();
  wizardVisible.value = true;
}
function openEdit(row: Exam): void {
  editing.value = JSON.parse(JSON.stringify(row));
  wizardVisible.value = true;
}
async function onSave(e: Exam): Promise<void> {
  const saved = await saveExam(e);
  if (saved) wizardVisible.value = false;
}
</script>

<template>
  <ExPage title="考试管理" :desc="`共 ${db.exams.length} 场 · 草稿 → 已发布 → 进行中 → 已结束 → 已归档`">
    <template #actions>
      <NButton size="small" type="primary" @click="openCreate">新建考试</NButton>
    </template>

    <div class="e-toolbar">
      <NInput
        :value="keyword"
        size="small"
        placeholder="搜索考试名称"
        clearable
        class="tb-search"
        @update:value="(v: any) => (keyword = v)"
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
    <NDataTable
      :columns="columns"
      :data="paged"
      :row-key="(r: Exam) => r.id"
      size="small"
      :bordered="false"
      :max-height="560"
      :pagination="{ page, pageSize, itemCount: filtered.length, onUpdatePage: (p: number) => (page = p) }"
    />

    <NDrawer :show="wizardVisible" :width="680" @update:show="(v: boolean) => (wizardVisible = v)">
      <NDrawerContent :title="editing?.id ? '编辑考试' : '新建考试'" closable>
        <ExExamWizard v-if="editing" :exam="editing" @save="onSave" @cancel="wizardVisible = false" />
      </NDrawerContent>
    </NDrawer>
  </ExPage>
</template>

<style scoped>
.e-toolbar {
  display: flex;
  gap: 8px;
}
.tb-search {
  width: 260px;
}
.tb-select {
  width: 130px;
}
.e-cell {
  display: flex;
  flex-direction: column;
}
.e-cell strong {
  font-weight: 500;
  font-size: 13px;
}
.e-sub {
  font-size: 11px;
  color: var(--ex-faint);
}
.e-time {
  font-size: 12px;
  color: var(--ex-text-2);
  font-variant-numeric: tabular-nums;
}
.row-actions {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
}
</style>

<script setup lang="ts">
// 20261115-chenweihua：试卷管理（列表 + 组卷编辑抽屉 + 考生视角预览 + 复制/删除保护）。
// 依赖：demo/store、demo/papers、ExPage/ExBadge/ExPaperEditor/ExQuestionView。
import { computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { Paper, SessionQuestion } from '@/types/api/exam';
import { PAPER_MODE_LABEL } from '@/types/api/exam';
import { db } from './demo/store';
import { duplicatePaper, removePaper, resolvePaperQuestions, savePaper } from './demo/papers';
import { C } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExPaperEditor from './components/ExPaperEditor.vue';
import ExQuestionView from './components/ExQuestionView.vue';

const keyword = ref('');
const modeFilter = ref<string | null>(null);
const page = ref(1);
const pageSize = 10;

const modeOptions = Object.keys(PAPER_MODE_LABEL).map(m => ({ label: PAPER_MODE_LABEL[m as Paper['mode']], value: m }));
const modeColor: Record<string, string> = { fixed: C.blue, random: C.magenta, mixed: C.teal };

const filtered = computed(() =>
  db.papers.filter(p => {
    if (modeFilter.value && p.mode !== modeFilter.value) return false;
    if (keyword.value && !p.name.includes(keyword.value)) return false;
    return true;
  })
);
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const examRef = (id: string) => db.exams.filter(e => e.paperId === id).length;

const columns: DataTableColumns<Paper> = [
  {
    title: '试卷',
    key: 'name',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', { class: 'p-cell' }, [h('strong', row.name), h('span', { class: 'p-sub' }, row.description || '—')])
  },
  {
    title: '模式',
    key: 'mode',
    width: 100,
    render: row => h(ExBadge, { text: PAPER_MODE_LABEL[row.mode], color: modeColor[row.mode] })
  },
  { title: '大题', key: 'sections', width: 64, render: row => row.sections.length },
  { title: '总分', key: 'totalScore', width: 64 },
  { title: '及格', key: 'passScore', width: 64 },
  { title: '被引用', key: 'ref', width: 72, render: row => examRef(row.id) },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openPreview(row) }, () => '预览'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => duplicatePaper(row.id) }, () => '复制'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'error', onClick: () => removePaper(row.id) }, () => '删除')
      ])
  }
];

const editorVisible = ref(false);
const editing = ref<Paper | null>(null);
function blankPaper(): Paper {
  return {
    id: '',
    name: '',
    mode: 'fixed',
    description: '',
    sections: [],
    totalScore: 0,
    passScore: 60,
    shuffleQuestions: false,
    shuffleOptions: false,
    createdBy: '王出题',
    createdAt: new Date().toISOString().slice(0, 10)
  };
}
function openCreate(): void {
  editing.value = blankPaper();
  editorVisible.value = true;
}
function openEdit(row: Paper): void {
  editing.value = JSON.parse(JSON.stringify(row));
  editorVisible.value = true;
}
async function onSave(p: Paper): Promise<void> {
  const saved = await savePaper(p);
  if (saved) editorVisible.value = false;
}

const previewVisible = ref(false);
const previewQuestions = ref<SessionQuestion[]>([]);
const previewName = ref('');
function openPreview(row: Paper): void {
  previewName.value = row.name;
  try {
    previewQuestions.value = resolvePaperQuestions(row, 42);
    previewVisible.value = true;
  } catch (e) {
    previewQuestions.value = [];
    previewVisible.value = true;
    previewName.value = `${row.name}（${(e as Error).message}）`;
  }
}
</script>

<template>
  <ExPage title="试卷管理" :desc="`共 ${db.papers.length} 套 · 固定 / 随机 / 混合三种组卷模式`">
    <template #actions>
      <NButton size="small" type="primary" @click="openCreate">新建试卷</NButton>
    </template>

    <div class="p-toolbar">
      <NInput
        :value="keyword"
        size="small"
        placeholder="搜索试卷名称"
        clearable
        class="tb-search"
        @update:value="(v: any) => (keyword = v)"
      />
      <NSelect
        :value="modeFilter"
        size="small"
        :options="modeOptions"
        placeholder="组卷模式"
        clearable
        class="tb-select"
        @update:value="(v: any) => (modeFilter = v)"
      />
    </div>
    <NDataTable
      :columns="columns"
      :data="paged"
      :row-key="(r: Paper) => r.id"
      size="small"
      :bordered="false"
      :max-height="560"
      :pagination="{ page, pageSize, itemCount: filtered.length, onUpdatePage: (p: number) => (page = p) }"
    />

    <NDrawer :show="editorVisible" :width="680" @update:show="(v: boolean) => (editorVisible = v)">
      <NDrawerContent :title="editing?.id ? '编辑试卷' : '新建试卷'" closable>
        <ExPaperEditor v-if="editing" :paper="editing" @save="onSave" @cancel="editorVisible = false" />
      </NDrawerContent>
    </NDrawer>

    <NDrawer :show="previewVisible" :width="620" @update:show="(v: boolean) => (previewVisible = v)">
      <NDrawerContent :title="`试卷预览 · ${previewName}`" closable>
        <div class="preview-list">
          <ExQuestionView v-for="(q, i) in previewQuestions" :key="q.id" :question="q" :index="i + 1" readonly />
          <NEmpty v-if="previewQuestions.length === 0" description="无法组卷（题库存量不足或试卷为空）" />
        </div>
      </NDrawerContent>
    </NDrawer>
  </ExPage>
</template>

<style scoped>
.p-toolbar {
  display: flex;
  gap: 8px;
}
.tb-search {
  width: 260px;
}
.tb-select {
  width: 140px;
}
.p-cell {
  display: flex;
  flex-direction: column;
}
.p-cell strong {
  font-weight: 500;
  font-size: 13px;
}
.p-sub {
  font-size: 11px;
  color: var(--ex-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-actions {
  display: flex;
  gap: 2px;
}
.preview-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
</style>

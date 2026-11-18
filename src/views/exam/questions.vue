<script setup lang="ts">
// 20261115-chenweihua：题库管理（分类树 + 六题型列表 + 编辑抽屉 + 审核 + 导入导出 + 批量 + 查重）。
// 依赖：demo/store、demo/questions、demo/io、ExPage/ExBadge/ExQuestionEditor/ExQuestionView。
import { computed, h, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NDataTable, type TreeOption } from 'naive-ui';
import type { Question, QuestionCategory, QuestionType } from '@/types/api/exam';
import { QUESTION_TYPE_LABEL } from '@/types/api/exam';
import { db, pushToast } from './demo/store';
import {
  categoryCount,
  removeCategory,
  removeQuestions,
  reviewQuestion,
  saveCategory,
  saveQuestion,
  setQuestionsStatus
} from './demo/questions';
import { exportQuestions, importQuestions } from './demo/io';
import { categoryWithDescendants } from './demo/logic/paper';
import { DIFFICULTY_LABEL, questionStatusBadge, questionTypeBadge } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExQuestionEditor from './components/ExQuestionEditor.vue';
import ExQuestionView from './components/ExQuestionView.vue';

const keyword = ref('');
const typeFilter = ref<QuestionType | null>(null);
const statusFilter = ref<string | null>(null);
const selectedCat = ref<string>('');
const checkedIds = ref<string[]>([]);
const page = ref(1);
const pageSize = 10;

const typeOptions = (Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map(t => ({
  label: QUESTION_TYPE_LABEL[t],
  value: t
}));
const statusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '待审核', value: 'pending' },
  { label: '已审核', value: 'approved' },
  { label: '已停用', value: 'disabled' }
];

// 分类树
interface TreeNode extends TreeOption {
  key: string;
  label: string;
  children?: TreeNode[];
  count: number;
}
const catTree = computed<TreeNode[]>(() => {
  const build = (parentId: string): TreeNode[] =>
    db.categories
      .filter(c => c.parentId === parentId)
      .map(c => ({ key: c.id, label: c.name, count: categoryCount(c.id), children: build(c.id) }));
  return [{ key: '', label: '全部题目', count: db.questions.length, children: build('') }];
});

// 20261115-chenweihua：分类树默认只展开一级（根「全部题目」+ 各顶级分类），二级及以下保持收起。
// 用受控 expanded-keys 而非 default-expanded-keys：后台态分类是异步到达的，default-* 只在挂载时取一次会漏展开。
// 依赖键取顶级 id 拼串，只有顶级集合变化才补入新节点，重命名等操作不会把用户手动折叠的节点重新展开。
const expandedCats = ref<string[]>(['']);
watch(
  () =>
    db.categories
      .filter(c => c.parentId === '')
      .map(c => c.id)
      .join(','),
  () => {
    const roots = db.categories.filter(c => c.parentId === '').map(c => c.id);
    expandedCats.value = [...new Set([...expandedCats.value, '', ...roots])];
  },
  { immediate: true }
);

function catDescendants(id: string): Set<string> {
  return categoryWithDescendants(db.categories, id);
}

const filtered = computed(() => {
  const scope = selectedCat.value ? catDescendants(selectedCat.value) : null;
  return db.questions.filter(q => {
    if (scope && !scope.has(q.categoryId)) return false;
    if (typeFilter.value && q.type !== typeFilter.value) return false;
    if (statusFilter.value && q.status !== statusFilter.value) return false;
    if (keyword.value && !q.stem.includes(keyword.value) && !q.tags.some(t => t.includes(keyword.value))) return false;
    return true;
  });
});
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const catName = (id: string) => db.categories.find(c => c.id === id)?.name ?? '未分类';

const columns: DataTableColumns<Question> = [
  { type: 'selection' },
  {
    title: '题干',
    key: 'stem',
    minWidth: 240,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', { class: 'q-cell' }, [
        h('strong', row.stem),
        h('span', { class: 'q-sub' }, `${catName(row.categoryId)} · ${row.tags.join('/') || '无标签'}`)
      ])
  },
  { title: '题型', key: 'type', width: 80, render: row => h(ExBadge, { conf: questionTypeBadge[row.type] }) },
  {
    title: '难度',
    key: 'difficulty',
    width: 80,
    render: row => `${row.difficulty} ${DIFFICULTY_LABEL[row.difficulty]}`
  },
  { title: '分值', key: 'score', width: 64 },
  { title: '引用', key: 'usageCount', width: 64 },
  { title: '状态', key: 'status', width: 90, render: row => h(ExBadge, { conf: questionStatusBadge[row.status] }) },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openPreview(row) }, () => '预览'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
        row.status === 'pending'
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'success', onClick: () => reviewQuestion(row.id, true) },
              () => '审核'
            )
          : null
      ])
  }
];

// 编辑抽屉
const editorVisible = ref(false);
const editing = ref<Question | null>(null);
function blankQuestion(): Question {
  return {
    id: '',
    type: 'single',
    categoryId: selectedCat.value || 'c1',
    difficulty: 3,
    stem: '',
    options: ['A', 'B', 'C', 'D'].map(k => ({ key: k, text: '' })),
    answer: [],
    referenceAnswer: '',
    analysis: '',
    score: 4,
    tags: [],
    status: 'pending',
    children: [],
    createdBy: '王出题',
    createdAt: new Date().toISOString().slice(0, 10),
    usageCount: 0
  };
}
function openCreate(): void {
  editing.value = blankQuestion();
  editorVisible.value = true;
}
function openEdit(row: Question): void {
  editing.value = JSON.parse(JSON.stringify(row));
  editorVisible.value = true;
}
async function onSave(q: Question): Promise<void> {
  const saved = await saveQuestion(q);
  if (saved) editorVisible.value = false;
}

// 预览
const previewVisible = ref(false);
const previewQ = ref<Question | null>(null);
function openPreview(row: Question): void {
  previewQ.value = row;
  previewVisible.value = true;
}

// 批量
async function batchStatus(status: Question['status']): Promise<void> {
  if (checkedIds.value.length === 0) return;
  await setQuestionsStatus(checkedIds.value, status);
  checkedIds.value = [];
}
async function batchRemove(): Promise<void> {
  if (checkedIds.value.length === 0) return;
  await removeQuestions(checkedIds.value);
  checkedIds.value = [];
}

// 分类管理
const catModal = ref(false);
const catForm = ref<{ id: string; name: string; parentId: string }>({ id: '', name: '', parentId: '' });
function openCatCreate(parentId = ''): void {
  catForm.value = { id: '', name: '', parentId };
  catModal.value = true;
}
function openCatEdit(c: QuestionCategory): void {
  catForm.value = { ...c };
  catModal.value = true;
}
async function saveCat(): Promise<void> {
  if (!catForm.value.name.trim()) {
    pushToast('error', '分类名称必填');
    return;
  }
  await saveCategory(catForm.value);
  catModal.value = false;
}

// 导入
const fileInput = ref<HTMLInputElement | null>(null);
const importResult = ref<{ added: number; skipped: number; failed: { row: number; reason: string }[] } | null>(null);
const importVisible = ref(false);
async function onFile(e: Event): Promise<void> {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const r = await importQuestions(file);
  if (r) {
    importResult.value = r;
    importVisible.value = true;
  }
  (e.target as HTMLInputElement).value = '';
}
</script>

<template>
  <ExPage
    title="题库管理"
    :desc="`共 ${db.questions.length} 题 · 已审核 ${db.questions.filter(q => q.status === 'approved').length} · 待审核 ${db.questions.filter(q => q.status === 'pending').length}`"
  >
    <template #actions>
      <input ref="fileInput" type="file" accept=".xlsx,.csv" hidden @change="onFile" />
      <NButton size="small" @click="fileInput?.click()">导入</NButton>
      <NButton size="small" @click="exportQuestions(filtered)">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建题目</NButton>
    </template>

    <div class="q-layout">
      <aside class="q-cats">
        <div class="cats-head">
          <span>题目分类</span>
          <NButton size="tiny" quaternary type="primary" @click="openCatCreate('')">+ 分类</NButton>
        </div>
        <!-- 20261115-chenweihua：树独立滚动区，分类多时只滚树，头部与底部操作条固定 -->
        <div class="cats-tree">
          <NTree
            :data="catTree"
            :selected-keys="[selectedCat]"
            :expanded-keys="expandedCats"
            block-line
            :render-label="
              ({ option }: { option: TreeOption }) =>
                h('span', { class: 'cat-label' }, [option.label, h('em', (option as unknown as TreeNode).count)])
            "
            @update:expanded-keys="(keys: string[]) => (expandedCats = keys)"
            @update:selected-keys="
              (keys: string[]) => {
                selectedCat = keys[0] ?? '';
                page = 1;
              }
            "
          />
        </div>
        <div v-if="selectedCat" class="cat-ops">
          <NButton size="tiny" quaternary @click="openCatEdit(db.categories.find(c => c.id === selectedCat)!)">
            重命名
          </NButton>
          <NButton size="tiny" quaternary @click="openCatCreate(selectedCat)">+ 子类</NButton>
          <NButton size="tiny" quaternary type="error" @click="removeCategory(selectedCat)">删除</NButton>
        </div>
      </aside>

      <div class="q-main">
        <div class="q-toolbar">
          <NInput
            :value="keyword"
            size="small"
            placeholder="搜索题干 / 知识点"
            clearable
            class="tb-search"
            @update:value="(v: any) => (keyword = v)"
          />
          <NSelect
            :value="typeFilter"
            size="small"
            :options="typeOptions"
            placeholder="题型"
            clearable
            class="tb-select"
            @update:value="(v: any) => (typeFilter = v)"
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
          <div v-if="checkedIds.length" class="tb-batch">
            <span>已选 {{ checkedIds.length }}</span>
            <NButton size="tiny" @click="batchStatus('approved')">启用</NButton>
            <NButton size="tiny" @click="batchStatus('disabled')">停用</NButton>
            <NButton size="tiny" type="error" @click="batchRemove">删除</NButton>
          </div>
        </div>
        <!-- 20261115-chenweihua：flex-height 让表体吃掉剩余高度，表头/分页固定，替代原来的 560px 死高度 -->
        <NDataTable
          :columns="columns"
          :data="paged"
          :row-key="(r: Question) => r.id"
          :checked-row-keys="checkedIds"
          size="small"
          :bordered="false"
          flex-height
          class="q-table"
          :pagination="{ page, pageSize, itemCount: filtered.length, onUpdatePage: (p: number) => (page = p) }"
          @update:checked-row-keys="(keys: string[]) => void (checkedIds = keys)"
        />
      </div>
    </div>

    <NDrawer :show="editorVisible" :width="620" @update:show="(v: boolean) => (editorVisible = v)">
      <NDrawerContent :title="editing?.id ? '编辑题目' : '新建题目'" closable>
        <ExQuestionEditor
          v-if="editing"
          :question="editing"
          :categories="db.categories"
          @save="onSave"
          @cancel="editorVisible = false"
        />
      </NDrawerContent>
    </NDrawer>

    <NDrawer :show="previewVisible" :width="560" @update:show="(v: boolean) => (previewVisible = v)">
      <NDrawerContent title="题目预览（考生视角）" closable>
        <ExQuestionView v-if="previewQ" :question="previewQ" readonly show-answer />
      </NDrawerContent>
    </NDrawer>

    <NModal
      :show="catModal"
      preset="card"
      title="题目分类"
      class="cat-modal"
      @update:show="(v: boolean) => (catModal = v)"
    >
      <NForm label-placement="left" label-width="70" size="small">
        <NFormItem label="名称">
          <NInput :value="catForm.name" placeholder="分类名称" @update:value="(v: any) => (catForm.name = v)" />
        </NFormItem>
        <NFormItem label="上级">
          <NSelect
            :value="catForm.parentId"
            :options="[{ label: '（顶级）', value: '' }, ...db.categories.map(c => ({ label: c.name, value: c.id }))]"
            @update:value="(v: any) => (catForm.parentId = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="catModal = false">取消</NButton>
          <NButton size="small" type="primary" @click="saveCat">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      :show="importVisible"
      preset="card"
      title="导入结果"
      class="cat-modal"
      @update:show="(v: boolean) => (importVisible = v)"
    >
      <div v-if="importResult" class="import-result">
        <p>
          新增
          <strong>{{ importResult.added }}</strong>
          题，重复跳过
          <strong>{{ importResult.skipped }}</strong>
          题，失败
          <strong>{{ importResult.failed.length }}</strong>
          行。
        </p>
        <div v-if="importResult.failed.length" class="import-fails">
          <div v-for="f in importResult.failed" :key="f.row">第 {{ f.row }} 行：{{ f.reason }}</div>
        </div>
        <p class="import-hint">导入题目状态为「待审核」，审核通过后方可组卷。</p>
      </div>
    </NModal>
  </ExPage>
</template>

<style scoped>
/* 20261115-chenweihua：打通高度链路。外壳 .ex-content 已是 flex:1 的定高滚动区，
   这里把 ExPage 根撑满、body 吃掉页头之外的剩余高度，q-layout 才能一直延伸到内容区底部。
   .ex-body 属于 ExPage 内部节点，用 :deep 穿透；只作用于本页，其它考试页布局不受影响。 */
.ex-page {
  height: 100%;
  /* 20261119-chenweihua：页头/内容上下各留 8px，不贴滚动区边缘；
     只作用于本页 ExPage 根节点（子组件根带父 scope），共享 ExPage 组件与其它考试页不动 */
  padding-top: 8px;
  padding-bottom: 8px;
}
.ex-page :deep(.ex-body) {
  flex: 1;
  min-height: 0;
}
.q-layout {
  display: flex;
  gap: 16px;
  /* stretch：左侧分类树与右侧列表等高，不再各自按内容高度收缩 */
  align-items: stretch;
  flex: 1;
  min-height: 0;
}
.q-cats {
  width: 220px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 12px;
}
.cats-head {
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--ex-text);
  margin-bottom: 8px;
}
.cats-tree {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.cat-label em {
  font-style: normal;
  color: var(--ex-faint);
  margin-left: 6px;
  font-size: 11px;
}
.cat-ops {
  flex: 0 0 auto;
  display: flex;
  gap: 4px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--ex-border-soft);
}
.q-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* flex-height 需要外层给出确定高度：表格吃掉工具条之外的剩余空间，
   内部 wrapper/base-table/body 逐层 height:100% 才能让表体出现独立滚动条 */
.q-table {
  flex: 1;
  min-height: 0;
}
.q-table :deep(.n-data-table-wrapper),
.q-table :deep(.n-data-table-base-table),
.q-table :deep(.n-data-table-base-table-body) {
  height: 100%;
}
.q-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.tb-search {
  width: 260px;
}
.tb-select {
  width: 130px;
}
.tb-batch {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  font-size: 12px;
  color: var(--ex-text-2);
}
.q-cell {
  display: flex;
  flex-direction: column;
}
.q-cell strong {
  font-weight: 500;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.q-sub {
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
.cat-modal {
  width: 420px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.import-result p {
  font-size: 13px;
  color: var(--ex-text);
}
.import-fails {
  max-height: 200px;
  overflow-y: auto;
  font-size: 12px;
  color: var(--ex-error);
  margin: 8px 0;
}
.import-hint {
  font-size: 12px;
  color: var(--ex-faint);
}
</style>

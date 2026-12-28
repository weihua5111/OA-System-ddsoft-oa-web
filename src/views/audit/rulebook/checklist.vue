<script setup lang="ts">
// 20261225-chenweihua：FE-W27-04 内控检查表题库。
// 题目 / 领域 / 方法 / 难度 / 重要程度 / 状态；新增 / 编辑 / 启停；领域 / 方法 / 关键词筛选 + 分页；勾选题目批量生成 CSA 问卷。
// 数据出口：rulebookApi.checklist。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NCheckbox, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { rulebookApi } from '../api/rulebook-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C11ExportColumn, applyOverlay, exportRowsCsv, overlayRemove } from '../demo/ext/depth-C11';
import type { CheckMethod, ChecklistItem, CsaQuestionnaire, Level, RulebookDomain } from '../demo/ext/rulebook-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRulebookChecklist' });

const OV_KEY = 'c11-rb-checklist';

const METHOD_MAP: Record<CheckMethod, string> = {
  INQUIRE: '询问',
  OBSERVE: '观察',
  INSPECT: '检查',
  REPERFORM: '重新执行'
};
const METHOD_OPTIONS = Object.entries(METHOD_MAP).map(([value, label]) => ({ label, value }));

const LEVEL_MAP: Record<Level, { label: string; type: 'error' | 'warning' | 'success' }> = {
  HIGH: { label: '高', type: 'error' },
  MEDIUM: { label: '中', type: 'warning' },
  LOW: { label: '低', type: 'success' }
};
const LEVEL_OPTIONS = Object.entries(LEVEL_MAP).map(([value, v]) => ({ label: v.label, value }));

const loading = ref(false);
const err = ref('');
const rows = ref<ChecklistItem[]>([]);
const total = ref(0);
const domains = ref<RulebookDomain[]>([]);
const questionnaires = ref<CsaQuestionnaire[]>([]);
const selected = ref<string[]>([]);

const query = reactive({
  domainId: null as string | null,
  method: null as CheckMethod | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const domainOptions = computed(() => domains.value.map(d => ({ label: `${d.code} ${d.name}`, value: d.id })));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, d, q] = await Promise.all([
      rulebookApi.checklist.page({
        domainId: query.domainId || undefined,
        method: query.method || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      rulebookApi.domain.page({ pageSize: 500 }),
      rulebookApi.checklist.questionnaires()
    ]);
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
    domains.value = d.rows || [];
    questionnaires.value = q;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.domainId = null;
  query.method = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function toggleSelect(id: string): void {
  const idx = selected.value.indexOf(id);
  if (idx >= 0) selected.value.splice(idx, 1);
  else selected.value.push(id);
}

function toggleSelectAll(): void {
  const ids = rows.value.map(r => r.id);
  const allChecked = ids.every(id => selected.value.includes(id));
  if (allChecked) {
    selected.value = selected.value.filter(id => !ids.includes(id));
  } else {
    ids.forEach(id => {
      if (!selected.value.includes(id)) selected.value.push(id);
    });
  }
}

const allChecked = computed(() => rows.value.length > 0 && rows.value.every(r => selected.value.includes(r.id)));

async function toggleStatus(row: ChecklistItem): Promise<void> {
  try {
    await rulebookApi.checklist.toggle(row.id);
    toastOk(row.status === 'ENABLE' ? '已停用' : '已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    domainId: '',
    description: '',
    method: 'INSPECT' as CheckMethod,
    sampleAdvice: '',
    controlRef: '',
    difficulty: 'MEDIUM' as Level,
    importance: 'MEDIUM' as Level
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    domainId: domains.value[0]?.id || '',
    description: '',
    method: 'INSPECT',
    sampleAdvice: '',
    controlRef: '',
    difficulty: 'MEDIUM',
    importance: 'MEDIUM'
  };
  modal.show = true;
}

function openEdit(row: ChecklistItem): void {
  modal.mode = 'edit';
  modal.id = row.id;
  modal.form = {
    domainId: row.domainId,
    description: row.description,
    method: row.method,
    sampleAdvice: row.sampleAdvice,
    controlRef: row.controlRef,
    difficulty: row.difficulty,
    importance: row.importance
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.description.trim()) {
    toastError('请填写检查项描述');
    return;
  }
  modal.saving = true;
  try {
    const cmd = { ...modal.form, description: modal.form.description.trim() };
    if (modal.mode === 'create') {
      await rulebookApi.checklist.create(cmd);
      toastOk('题目已创建');
    } else {
      await rulebookApi.checklist.update(modal.id, cmd);
      toastOk('题目已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 批量生成 CSA 问卷 ----------------

const questionnaireModal = reactive({ show: false, name: '', saving: false });

function openQuestionnaire(): void {
  if (!selected.value.length) {
    toastError('请至少勾选一道题目');
    return;
  }
  questionnaireModal.name = '';
  questionnaireModal.show = true;
}

async function submitQuestionnaire(): Promise<void> {
  if (!questionnaireModal.name.trim()) {
    toastError('请填写问卷名称');
    return;
  }
  questionnaireModal.saving = true;
  try {
    const q = await rulebookApi.checklist.generateQuestionnaire(questionnaireModal.name.trim(), selected.value);
    toastOk(`CSA 问卷 ${q.code} 已生成`);
    questionnaireModal.show = false;
    selected.value = [];
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    questionnaireModal.saving = false;
  }
}

async function removeRow(row: ChecklistItem): Promise<void> {
  overlayRemove(OV_KEY, row.id, { action: '删除检查表题', detail: row.code });
  toastOk('已删除（演示内存态，刷新还原）');
  selected.value = selected.value.filter(id => id !== row.id);
  await load();
}

async function exportCsv(): Promise<void> {
  try {
    const page = await rulebookApi.checklist.page({
      domainId: query.domainId || undefined,
      method: query.method || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<ChecklistItem>[] = [
      { title: '编号', key: 'code' },
      { title: '领域', key: 'domainName' },
      { title: '检查项描述', key: 'description' },
      { title: '方法', format: r => METHOD_MAP[r.method] },
      { title: '抽样建议', key: 'sampleAdvice' },
      { title: '关联控制', key: 'controlRef' },
      { title: '难度', format: r => LEVEL_MAP[r.difficulty].label },
      { title: '重要程度', format: r => LEVEL_MAP[r.importance].label },
      { title: '状态', format: r => (r.status === 'ENABLE' ? '启用' : '停用') }
    ];
    exportRowsCsv({ fileBase: '内控检查表题库', title: '内控检查表题库（当前筛选全量）', columns, rows: data });
    toastOk(`已导出 ${data.length} 道检查题（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);

const columns = [
  {
    title: () =>
      h(NCheckbox, {
        checked: allChecked.value,
        'onUpdate:checked': () => toggleSelectAll()
      }),
    key: 'select',
    width: 44,
    render: (c: ChecklistItem) =>
      h(NCheckbox, {
        checked: selected.value.includes(c.id),
        'onUpdate:checked': () => toggleSelect(c.id)
      })
  },
  { title: '题目编号', key: 'code', width: 100, render: (c: ChecklistItem) => h('span', { class: 'mono' }, c.code) },
  {
    title: '所属领域',
    key: 'domainName',
    width: 120,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.domainName)
  },
  {
    title: '检查项描述',
    key: 'description',
    minWidth: 200,
    render: (c: ChecklistItem) => h('span', { class: 'cell-name' }, c.description)
  },
  { title: '检查方法', key: 'method', width: 100, render: (c: ChecklistItem) => METHOD_MAP[c.method] },
  {
    title: '抽样建议',
    key: 'sampleAdvice',
    minWidth: 160,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.sampleAdvice)
  },
  {
    title: '关联控制',
    key: 'controlRef',
    width: 110,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.controlRef || '—')
  },
  {
    title: '难度',
    key: 'difficulty',
    width: 80,
    render: (c: ChecklistItem) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: LEVEL_MAP[c.difficulty].type },
        () => LEVEL_MAP[c.difficulty].label
      )
  },
  {
    title: '重要程度',
    key: 'importance',
    width: 80,
    render: (c: ChecklistItem) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: LEVEL_MAP[c.importance].type },
        () => LEVEL_MAP[c.importance].label
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (c: ChecklistItem) =>
      h(NTag, { size: 'small', bordered: false, type: c.status === 'ENABLE' ? 'success' : 'default' }, () =>
        c.status === 'ENABLE' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (c: ChecklistItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(c) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleStatus(c) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                c.status === 'ENABLE' ? '停用' : '启用'
              ),
            default: () => `确认${c.status === 'ENABLE' ? '停用' : '启用'}检查项「${c.description || c.code}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(c) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除检查题「${c.code}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="内控检查表题库"
    desc="按领域维护检查项、检查方法、抽样建议、关联控制与难度重要程度；勾选题目可批量生成 CSA 自评估问卷"
  >
    <PageAiAdvice page-key="rulebook/checklist" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domainId"
          size="small"
          placeholder="所属领域"
          clearable
          :options="domainOptions"
          style="width: 220px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.method"
          size="small"
          placeholder="检查方法"
          clearable
          :options="METHOD_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="描述 / 关联控制 / 抽样建议"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :disabled="!selected.length" @click="openQuestionnaire">批量生成 CSA 问卷</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增题目</NButton>
    </template>

    <NSpin :show="loading">
      <PanelCard title="已生成问卷">
        <div v-if="questionnaires.length" class="q-list">
          <div v-for="q in questionnaires" :key="q.id" class="q-item">
            <span class="mono">{{ q.code }}</span>
            <span class="q-name">{{ q.name }}</span>
            <span class="cell-sub">{{ q.questionIds.length }} 道题</span>
            <span class="cell-sub">{{ q.createdAt }}</span>
          </div>
        </div>
        <NEmpty v-else description="尚未生成问卷，勾选题目后点击「批量生成 CSA 问卷」。" size="small" />
      </PanelCard>

      <PanelCard title="检查题目清单">
        <div v-if="err" class="err">加载失败：{{ err }}</div>

        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(c: ChecklistItem) => c.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的检查题目" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 新增 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :style="{ width: '560px' }"
      :title="modal.mode === 'create' ? '新增检查题目' : '编辑检查题目'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>所属领域</label>
          <NSelect v-model:value="modal.form.domainId" size="small" :options="domainOptions" />
        </div>
        <div class="f-row span2">
          <label>
            检查项描述
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row">
          <label>检查方法</label>
          <NSelect v-model:value="modal.form.method" size="small" :options="METHOD_OPTIONS" />
        </div>
        <div class="f-row">
          <label>关联控制</label>
          <NInput v-model:value="modal.form.controlRef" size="small" />
        </div>
        <div class="f-row span2">
          <label>抽样建议</label>
          <NInput v-model:value="modal.form.sampleAdvice" size="small" />
        </div>
        <div class="f-row">
          <label>难度</label>
          <NSelect v-model:value="modal.form.difficulty" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>重要程度</label>
          <NSelect v-model:value="modal.form.importance" size="small" :options="LEVEL_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 生成 CSA 问卷弹窗 -->
    <NModal v-model:show="questionnaireModal.show" preset="card" :style="{ width: '440px' }" title="批量生成 CSA 问卷">
      <div class="f-row span2">
        <label>
          问卷名称
          <i>*</i>
        </label>
        <NInput v-model:value="questionnaireModal.name" size="small" maxlength="60" />
      </div>
      <div class="cell-sub" style="margin-top: 8px">已勾选 {{ selected.length }} 道题目，生成后将纳入本次问卷。</div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="questionnaireModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="questionnaireModal.saving" @click="submitQuestionnaire">
            生成问卷
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.q-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.q-item {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.q-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--pv-text);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.cell-name,
.dt :deep(.cell-name) {
  color: var(--pv-text);
  font-weight: 500;
}
.cell-sub,
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.err {
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

<script setup lang="ts">
// 20261229-chenweihua：费用科目维护（树形科目、新增/编辑/停用、CSV 导入导出）。
// 口径：停用/启用走同一条 saveSubject（subject.enabled），被预算行引用的科目只停用不删除。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAlert, NButton, NDataTable, NEmpty, NInput, NPopconfirm, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ExpenseControlMode, ExpenseSubject, ExpenseSubjectSaveParams } from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import { CONTROL_MODE_LABEL, CONTROL_MODE_TONE, fmtDate } from '../components/labels';
import { type CsvColumn, downloadCsv, fileStamp, parseCsv, readFileAsText } from '../components/csv';
import { errorMessageOf, expenseDataSource } from '../adapter';
import { EXPENSE_ROUTES, buildExpensePageTask } from '../ai-native/semantic';
import SubjectEditModal from './parts/SubjectEditModal.vue';

interface SubjectRow extends ExpenseSubject {
  children?: SubjectRow[];
}

const router = useRouter();
const loading = ref(true);
const error = ref('');
const subjects = ref<ExpenseSubject[]>([]);
const keyword = ref('');
const expandedKeys = ref<string[]>([]);
const showModal = ref(false);
const editing = ref<ExpenseSubject | null>(null);
const defaultParentId = ref<string | null>(null);
const importMessage = ref('');
const importErrors = ref<string[]>([]);

const nameById = computed(() => new Map(subjects.value.map(s => [s.id, s.name])));

const stats = computed(() => ({
  total: subjects.value.length,
  enabled: subjects.value.filter(s => s.enabled).length,
  disabled: subjects.value.filter(s => !s.enabled).length,
  controlled: subjects.value.filter(s => s.controlBudget).length
}));

function matches(row: ExpenseSubject, kw: string): boolean {
  return row.code.toLowerCase().includes(kw) || row.name.toLowerCase().includes(kw);
}

const treeData = computed<SubjectRow[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  const all = subjects.value;
  const keep = new Set<string>();
  if (!kw) {
    all.forEach(s => keep.add(s.id));
  } else {
    const map = new Map(all.map(s => [s.id, s]));
    all
      .filter(s => matches(s, kw))
      .forEach(s => {
        let cur: ExpenseSubject | undefined = s;
        while (cur) {
          keep.add(cur.id);
          cur = cur.parentId ? map.get(cur.parentId) : undefined;
        }
      });
  }
  const nodes = new Map<string, SubjectRow>();
  all.forEach(s => {
    if (keep.has(s.id)) nodes.set(s.id, { ...s });
  });
  const roots: SubjectRow[] = [];
  nodes.forEach(node => {
    if (node.parentId && nodes.has(node.parentId)) {
      const parent = nodes.get(node.parentId) as SubjectRow;
      parent.children ??= [];
      parent.children.push(node);
    } else if (!node.parentId) {
      roots.push(node);
    }
  });
  const sortNodes = (list: SubjectRow[]): void => {
    list.sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code));
    list.forEach(item => item.children && sortNodes(item.children));
  };
  sortNodes(roots);
  return roots;
});

function openCreate(parentId: string | null = null): void {
  editing.value = null;
  defaultParentId.value = parentId;
  showModal.value = true;
}
function openEdit(row: ExpenseSubject): void {
  editing.value = row;
  defaultParentId.value = null;
  showModal.value = true;
}

async function toggleEnabled(row: ExpenseSubject): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.saveSubject({
      id: row.id,
      code: row.code,
      name: row.name,
      parentId: row.parentId,
      enabled: !row.enabled,
      controlBudget: row.controlBudget,
      defaultControlMode: row.defaultControlMode,
      sort: row.sort,
      remark: row.remark ?? ''
    });
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '更新科目状态失败');
  }
}

const columns: DataTableColumns<SubjectRow> = [
  { title: '科目编码', key: 'code', width: 110 },
  { title: '科目名称', key: 'name', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '上级科目',
    key: 'parentId',
    width: 150,
    render: row => (row.parentId ? (nameById.value.get(row.parentId) ?? '—') : '顶级')
  },
  {
    title: '控预算',
    key: 'controlBudget',
    width: 90,
    render: row =>
      h(ExpBadge, { text: row.controlBudget ? '是' : '否', tone: row.controlBudget ? 'primary' : 'default' })
  },
  {
    title: '默认控制方式',
    key: 'defaultControlMode',
    width: 120,
    render: row =>
      h(ExpBadge, { text: CONTROL_MODE_LABEL[row.defaultControlMode], tone: CONTROL_MODE_TONE[row.defaultControlMode] })
  },
  { title: '排序', key: 'sort', width: 70 },
  {
    title: '状态',
    key: 'enabled',
    width: 86,
    render: row => h(ExpBadge, { text: row.enabled ? '启用' : '停用', tone: row.enabled ? 'success' : 'default' })
  },
  { title: '更新时间', key: 'updatedAt', width: 130, render: row => fmtDate(row.updatedAt) },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right',
    render: row =>
      h('div', { class: 'ec-row-actions' }, [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openCreate(row.parentId ? null : row.id) },
          { default: () => '新增子科目' }
        ),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(row) }, { default: () => '编辑' }),
        row.enabled
          ? h(
              NPopconfirm,
              { positiveText: '确认停用', negativeText: '取消', onPositiveClick: () => toggleEnabled(row) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, { default: () => '停用' }),
                default: () => `停用后新费用单不能选择「${row.name}」，历史预算与使用记录不受影响，确认停用？`
              }
            )
          : h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'success', onClick: () => toggleEnabled(row) },
              { default: () => '启用' }
            )
      ])
  }
];

const exportColumns: CsvColumn<ExpenseSubject>[] = [
  { key: 'code', label: '科目编码' },
  { key: 'name', label: '科目名称' },
  {
    label: '上级编码',
    format: row => (row.parentId ? (subjects.value.find(s => s.id === row.parentId)?.code ?? '') : '')
  },
  { label: '是否控预算', format: row => (row.controlBudget ? '是' : '否') },
  { label: '默认控制方式', format: row => CONTROL_MODE_LABEL[row.defaultControlMode] },
  { key: 'sort', label: '排序' },
  { label: '状态', format: row => (row.enabled ? '启用' : '停用') },
  { key: 'remark', label: '备注' }
];

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    subjects.value = await expenseDataSource.listSubjects();
    expandedKeys.value = subjects.value.filter(s => !s.parentId).map(s => s.id);
  } catch (err) {
    error.value = errorMessageOf(err, '加载费用科目失败');
  } finally {
    loading.value = false;
  }
}

function exportCsv(): void {
  downloadCsv(`费用科目-${fileStamp()}.csv`, exportColumns, subjects.value);
}
function downloadTemplate(): void {
  downloadCsv(
    '费用科目导入模板.csv',
    [
      { key: 'code', label: '科目编码' },
      { key: 'name', label: '科目名称' },
      { key: 'parent', label: '上级编码' },
      { key: 'control', label: '是否控预算' },
      { key: 'mode', label: '默认控制方式' },
      { key: 'sort', label: '排序' },
      { key: 'remark', label: '备注' }
    ],
    [
      {
        code: '900',
        name: '示例科目（导入前请改编码或删除本行）',
        parent: '',
        control: '是',
        mode: '柔性控制',
        sort: '99',
        remark: '上级编码留空=顶级科目；控制方式可填：不控制/柔性控制/刚性控制'
      }
    ]
  );
}

function parseMode(raw: string): ExpenseControlMode | null {
  if (raw === '不控制' || raw === 'NONE') return 'NONE';
  if (raw === '柔性控制' || raw === 'SOFT') return 'SOFT';
  if (raw === '刚性控制' || raw === 'RIGID') return 'RIGID';
  return null;
}

type SubjectRowCheck = { ok: true; payload: ExpenseSubjectSaveParams } | { ok: false; message: string };

function buildSubjectPayload(cells: string[], codeToId: Map<string, string>): SubjectRowCheck {
  const [code = '', name = '', parentCode = '', control = '是', modeRaw = '柔性控制', sortRaw = '0', remark = ''] =
    cells;
  if (!code.trim() || !name.trim()) return { ok: false, message: '科目编码与名称必填。' };
  const mode = parseMode(modeRaw.trim());
  if (!mode) return { ok: false, message: `控制方式「${modeRaw}」无法识别，应为 不控制/柔性控制/刚性控制。` };
  const parentId = parentCode.trim() ? (codeToId.get(parentCode.trim()) ?? null) : null;
  if (parentCode.trim() && !parentId) return { ok: false, message: `上级编码「${parentCode}」不存在。` };
  const existing = subjects.value.find(s => s.code === code.trim());
  return {
    ok: true,
    payload: {
      ...(existing ? { id: existing.id } : {}),
      code: code.trim(),
      name: name.trim(),
      parentId,
      enabled: true,
      controlBudget: !['否', 'false', '0', 'no'].includes(control.trim().toLowerCase()),
      defaultControlMode: mode,
      sort: Number(sortRaw) || 0,
      remark: remark.trim()
    }
  };
}

async function importRows(dataRows: string[][], codeToId: Map<string, string>, errors: string[]): Promise<number> {
  let okCount = 0;
  let lineNo = 1;
  // 顺序保存：后面的行可能引用前面刚导入的上级科目，必须逐行等待以维护 codeToId
  await dataRows.reduce<Promise<void>>((chain, cells) => {
    return chain.then(async () => {
      lineNo += 1;
      const checked = buildSubjectPayload(cells, codeToId);
      if (!checked.ok) {
        errors.push(`第 ${lineNo} 行：${checked.message}`);
        return;
      }
      try {
        const saved = await expenseDataSource.saveSubject(checked.payload);
        codeToId.set(saved.code, saved.id);
        okCount += 1;
      } catch (err) {
        errors.push(`第 ${lineNo} 行：${errorMessageOf(err, '保存失败')}`);
      }
    });
  }, Promise.resolve());
  return okCount;
}

const fileInput = ref<HTMLInputElement | null>(null);
function pickFile(): void {
  fileInput.value?.click();
}
async function onFileChange(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  if (!file) return;
  importMessage.value = '';
  importErrors.value = [];
  const errors: string[] = [];
  try {
    const rows = parseCsv(await readFileAsText(file));
    if (!rows.length) {
      importErrors.value = ['CSV 文件为空，未读取到任何数据行。'];
      return;
    }
    const dataRows = rows[0]?.[0] === '科目编码' ? rows.slice(1) : rows;
    const codeToId = new Map(subjects.value.map(s => [s.code, s.id]));
    const okCount = await importRows(dataRows, codeToId, errors);
    importErrors.value = errors;
    importMessage.value = `导入完成：成功 ${okCount} 行，失败 ${errors.length} 行。`;
    await load();
  } catch (err) {
    importErrors.value = [errorMessageOf(err, '读取导入文件失败')];
  }
}

function goAi(): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: {
        task: buildExpensePageTask('解读', EXPENSE_ROUTES.subject),
        from: EXPENSE_ROUTES.subject
      }
    })
    .catch(() => undefined);
}

onMounted(() => {
  load().catch(() => undefined);
});
</script>

<template>
  <ExpPage
    title="费用科目"
    desc="维护树形费用科目：编码、名称、上级、是否控预算、默认控制方式；停用后不可在新费用单中选择，历史数据不受影响。"
  >
    <template #nav>
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        placeholder="搜索科目编码/名称"
        style="width: 220px"
        class="no-print"
      />
    </template>
    <template #actions>
      <NButton size="small" class="no-print" @click="downloadTemplate">下载模板</NButton>
      <NButton size="small" class="no-print" @click="pickFile">导入 CSV</NButton>
      <NButton size="small" class="no-print" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" class="no-print" @click="goAi">AI 本页解读</NButton>
      <NButton size="small" type="primary" class="no-print" @click="openCreate(null)">＋ 新增科目</NButton>
      <input ref="fileInput" type="file" accept=".csv,text/csv" style="display: none" @change="onFileChange" />
    </template>

    <div class="ec-summary-row no-print">
      <span>
        科目总数：
        <b>{{ stats.total }}</b>
      </span>
      <span>
        启用中：
        <b>{{ stats.enabled }}</b>
      </span>
      <span>
        已停用：
        <b>{{ stats.disabled }}</b>
      </span>
      <span>
        控预算科目：
        <b>{{ stats.controlled }}</b>
      </span>
      <span class="ec-muted">说明：科目不提供物理删除，被预算行引用的科目只能停用。</span>
    </div>

    <NAlert
      v-if="importMessage"
      :type="importErrors.length ? 'warning' : 'success'"
      closable
      class="no-print"
      @close="importMessage = ''"
    >
      {{ importMessage }}
      <ul v-if="importErrors.length" class="import-errors">
        <li v-for="msg in importErrors" :key="msg">{{ msg }}</li>
      </ul>
    </NAlert>

    <div v-if="loading" class="ec-panel ec-state no-print"><NSpin size="small" description="正在加载费用科目…" /></div>
    <div v-else-if="error" class="ec-panel ec-state ec-error no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <template v-else>
      <div v-if="!subjects.length" class="ec-panel ec-state">
        <NEmpty description="暂无费用科目，点击右上角「新增科目」开始维护。" />
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="treeData"
        :row-key="(row: SubjectRow) => row.id"
        :expanded-row-keys="expandedKeys"
        :pagination="false"
        :scroll-x="1180"
        size="small"
        :default-expand-all="true"
        @update:expanded-row-keys="(keys: Array<string | number>) => (expandedKeys = keys.map(String))"
      />
      <NEmpty v-if="keyword && !treeData.length" description="没有匹配的科目，可清空搜索关键字。" size="small" />
    </template>

    <SubjectEditModal
      v-model:show="showModal"
      :subject="editing"
      :subjects="subjects"
      :default-parent-id="defaultParentId"
      @saved="load"
    />
  </ExpPage>
</template>

<style scoped>
.ec-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 180px;
}
.ec-error p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.import-errors {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 12px;
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>

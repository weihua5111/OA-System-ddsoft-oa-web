<script setup lang="ts">
// 20261225-chenweihua：FE-W08-07 审计知识库。
// 左侧分类树 + 全文关键词检索 + 密级过滤（公开 / 内部 / 秘密）+ 分页；文档表；详情抽屉（摘要 / 版本历史 / 真实 Markdown 下载）；新增文档弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { resKnowledgeApi } from '../api/res-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  c12Advice,
  chooseImportFile,
  downloadCsv,
  downloadCsvTemplate,
  fileStamp,
  missingImportHeaders,
  parseImportSheet,
  pushTrace,
  readTextFile
} from '../demo/ext/depth-C12';
import type { C12ImportField, C12ImportIssue, C12ImportRecord, DepthTrace } from '../demo/ext/depth-C12';
import type { DocCategory, DocLevel, DocVersion, KnowledgeDoc } from '../demo/ext/res-knowledge';
import { DOC_LEVEL_MAP } from '../demo/ext/res-knowledge';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditKnowledgeList' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const categories = ref<DocCategory[]>([]);
const rows = ref<KnowledgeDoc[]>([]);
const total = ref(0);
const activeCat = ref<string | null>(null);

const query = reactive({ keyword: '', level: null as DocLevel | null, pageNum: 1, pageSize: 8 });

const levelOptions = (['PUBLIC', 'INTERNAL', 'SECRET'] as DocLevel[]).map(l => ({ label: DOC_LEVEL_MAP[l], value: l }));

const levelTagType: Record<DocLevel, 'success' | 'info' | 'error'> = {
  PUBLIC: 'success',
  INTERNAL: 'info',
  SECRET: 'error'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

const flatCatOptions = computed(() => {
  const out: Array<{ label: string; value: string }> = [];
  const walk = (cats: DocCategory[], depth: number): void => {
    cats.forEach(c => {
      out.push({ label: `${'　'.repeat(depth)}${c.name}`, value: c.id });
      walk(c.children, depth + 1);
    });
  };
  walk(categories.value, 0);
  return out;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [cat, page] = await Promise.all([
      resKnowledgeApi.categories() as Promise<DocCategory[]>,
      resKnowledgeApi.docPage({ categoryId: activeCat.value, ...query })
    ]);
    categories.value = cat;
    rows.value = page.rows;
    total.value = page.total;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function selectCat(id: string): void {
  activeCat.value = activeCat.value === id ? null : id;
  search();
}

// ---------------- 详情抽屉 ----------------

// 版本历史在后端契约中可能带 operator，本地在 DocVersion 上补齐可选声明（演示数据缺省时渲染为空，行为不变）
type KnowledgeHistoryRow = DocVersion & { operator?: string };
type KnowledgeDocDetail = Omit<KnowledgeDoc, 'history'> & { history: KnowledgeHistoryRow[] };
const detail = reactive({ show: false, item: null as KnowledgeDocDetail | null });

async function openDetail(doc: KnowledgeDoc): Promise<void> {
  try {
    detail.item = await resKnowledgeApi.docGet(doc.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

/** 真实生成 Markdown 文档并下载（演示态无原始附件，导出元数据 + 摘要 + 版本历史） */
function downloadDoc(doc: KnowledgeDocDetail): void {
  const lines: string[] = [
    `# ${doc.title}`,
    '',
    `- 文档编号：${doc.code}`,
    `- 所属分类：${doc.categoryName}`,
    `- 密级：${DOC_LEVEL_MAP[doc.level]}`,
    `- 当前版本：${doc.version}`,
    `- 作者：${doc.author || '-'}`,
    `- 更新时间：${doc.updatedAt}`,
    `- 浏览次数：${doc.views}`,
    `- 标签：${doc.tags.join('、') || '-'}`,
    '',
    '## 摘要',
    '',
    doc.summary || '（无摘要）',
    '',
    '## 版本历史',
    ''
  ];
  if (doc.history.length) {
    doc.history.forEach(v => {
      lines.push(`### ${v.version}（${v.date}${v.operator ? ` · ${v.operator}` : ''}）`);
      lines.push('', v.note || '（无修订说明）', '');
    });
  } else {
    lines.push('暂无版本历史。', '');
  }
  lines.push('---', '', `由 DDSOFT-OA 审计知识库导出：${new Date().toLocaleString('zh-CN')}`);
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = doc.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) || doc.code;
  a.href = url;
  a.download = `${doc.code}-${safeTitle}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  addTrace('下载文档 Markdown', `${doc.code} · ${doc.title}`);
  toastOk('文档已导出为 Markdown 文件');
}

// ---------------- 新增文档 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { title: '', categoryId: '', level: 'INTERNAL' as DocLevel, author: '', summary: '', tags: '' }
});

function openCreate(): void {
  createModal.id = '';
  createModal.form = {
    title: '',
    categoryId: activeCat.value || flatCatOptions.value[0]?.value || '',
    level: 'INTERNAL',
    author: '审计部',
    summary: '',
    tags: ''
  };
  createModal.show = true;
}

function openEdit(doc: KnowledgeDocDetail): void {
  createModal.id = doc.id;
  createModal.form = {
    title: doc.title,
    categoryId: doc.categoryId,
    level: doc.level,
    author: doc.author,
    summary: doc.summary,
    tags: doc.tags.join('、')
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.title.trim()) {
    toastError('请填写文档标题');
    return;
  }
  if (!f.categoryId) {
    toastError('请选择所属分类');
    return;
  }
  createModal.saving = true;
  try {
    if (createModal.id) {
      await resKnowledgeApi.docUpdate(createModal.id, f);
      addTrace('编辑知识文档', f.title.trim());
      toastOk('文档信息已更新');
    } else {
      await resKnowledgeApi.docCreate(f);
      addTrace('新增知识文档', f.title.trim());
      toastOk('文档已入库（前端演示内存态，刷新复位）');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function removeDoc(doc: KnowledgeDoc): Promise<void> {
  try {
    await resKnowledgeApi.docRemove(doc.id);
    addTrace('删除知识文档', `${doc.code} · ${doc.title}`);
    toastOk('文档已删除');
    if (detail.item?.id === doc.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 批量勾选删除 ----------------

const checkedKeys = ref<string[]>([]);

async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  const results = await Promise.allSettled(ids.map(id => resKnowledgeApi.docRemove(id)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  addTrace('批量删除知识文档', `成功 ${ok}/${ids.length} 条`);
  toastOk(`已删除 ${ok} 份文档（前端演示内存态，刷新复位）`);
  if (detail.item && ids.includes(detail.item.id)) detail.show = false;
  checkedKeys.value = [];
  await load();
}

// ---------------- 批量导入（CSV / JSON） ----------------

const IMPORT_HEADERS = ['标题', '分类', '密级', '作者', '标签', '摘要'];
const LEVEL_BY_LABEL: Record<string, DocLevel> = { 公开: 'PUBLIC', 内部: 'INTERNAL', 秘密: 'SECRET' };
const IMPORT_FIELDS: C12ImportField[] = [
  { label: '标题', required: true, format: '文本，≤120 字', example: '内部审计质量控制办法（2026 版）' },
  { label: '分类', format: '分类名称，需与左侧分类树一致；留空取当前分类', example: '审计制度' },
  { label: '密级', format: '公开 / 内部 / 秘密，留空默认内部', example: '内部' },
  { label: '作者', format: '文本，留空默认“审计部”', example: '审计部' },
  { label: '标签', format: '多个标签用顿号/逗号分隔', example: '质量控制、制度' },
  { label: '摘要', format: '长文本', example: '规范审计项目质量复核与底稿管理。' }
];

interface DocImportCandidate {
  rowNo: number;
  key: string;
  summary: string;
  cmd: { title: string; categoryId: string; level: DocLevel; author: string; summary: string; tags: string };
}

const imp = reactive({
  show: false,
  fileName: '',
  parsing: false,
  importing: false,
  total: 0,
  candidates: [] as DocImportCandidate[],
  issues: [] as C12ImportIssue[]
});
const impSkipCount = computed(() => imp.issues.filter(i => i.kind === 'skip').length);
const impErrorCount = computed(() => imp.issues.filter(i => i.kind === 'error').length);

function flattenCategories(list: DocCategory[]): DocCategory[] {
  const out: DocCategory[] = [];
  const walk = (cats: DocCategory[]): void => {
    cats.forEach(c => {
      out.push(c);
      walk(c.children);
    });
  };
  walk(list);
  return out;
}

function openImport(): void {
  imp.show = true;
  imp.fileName = '';
  imp.total = 0;
  imp.candidates = [];
  imp.issues = [];
}

function downloadTemplate(): void {
  downloadCsvTemplate('审计知识库导入模板.csv', IMPORT_HEADERS, [
    '内部审计质量控制办法（2026 版）',
    '审计制度',
    '内部',
    '审计部',
    '质量控制、制度',
    '规范审计项目质量复核与底稿管理。'
  ]);
  addTrace('下载知识库导入模板');
}

interface DocRowParseContext {
  existingTitles: Set<string>;
  fileTitles: Set<string>;
  catByName: Map<string, string>;
  fallbackCatId: string;
}

interface DocRowParseResult {
  candidate?: DocImportCandidate;
  issue?: C12ImportIssue;
}

function parseDocImportRow(r: C12ImportRecord, ctx: DocRowParseContext): DocRowParseResult {
  const c = r.cells;
  const title = (c['标题'] || '').trim();
  if (!title) return { issue: { rowNo: r.rowNo, kind: 'error', message: '文档标题不能为空' } };
  if (ctx.existingTitles.has(title) || ctx.fileTitles.has(title)) {
    return {
      issue: { rowNo: r.rowNo, kind: 'skip', message: `与现有文档或文件内其他行重名（${title}），已跳过` }
    };
  }
  const catName = (c['分类'] || '').trim();
  let categoryId = ctx.fallbackCatId;
  if (catName) {
    const hit = ctx.catByName.get(catName);
    if (!hit) {
      return {
        issue: {
          rowNo: r.rowNo,
          kind: 'error',
          message: `分类“${catName}”不存在，请先在分类导航中创建或改用准确名称`
        }
      };
    }
    categoryId = hit;
  }
  const levelRaw = (c['密级'] || '').trim();
  let level: DocLevel = 'INTERNAL';
  if (levelRaw) {
    if (levelRaw in DOC_LEVEL_MAP) level = levelRaw as DocLevel;
    else if (LEVEL_BY_LABEL[levelRaw]) level = LEVEL_BY_LABEL[levelRaw];
    else {
      return {
        issue: { rowNo: r.rowNo, kind: 'error', message: `密级“${levelRaw}”无法识别，允许：公开 / 内部 / 秘密` }
      };
    }
  }
  ctx.fileTitles.add(title);
  return {
    candidate: {
      rowNo: r.rowNo,
      key: `TITLE:${title}`,
      summary: `${title} · ${DOC_LEVEL_MAP[level]}`,
      cmd: {
        title,
        categoryId,
        level,
        author: (c['作者'] || '').trim() || '审计部',
        summary: (c['摘要'] || '').trim(),
        tags: (c['标签'] || '').trim()
      }
    }
  };
}

async function pickImportFile(): Promise<void> {
  const file = await chooseImportFile();
  if (!file) return;
  imp.parsing = true;
  try {
    const text = await readTextFile(file);
    const sheet = parseImportSheet(text, file.name);
    imp.fileName = file.name;
    imp.candidates = [];
    imp.issues = [];
    imp.total = sheet.records.length;
    if (sheet.fatal.length) {
      imp.issues = sheet.fatal.map(m => ({ rowNo: 0, kind: 'error' as const, message: m }));
      return;
    }
    const missing = missingImportHeaders(sheet.headers, IMPORT_FIELDS);
    if (missing.length) {
      imp.issues = [{ rowNo: 0, kind: 'error', message: `缺少必需列：${missing.join('、')}（请使用最新模板）` }];
      return;
    }
    const all = await resKnowledgeApi.docPage({
      categoryId: null,
      keyword: '',
      level: null,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const existingTitles = new Set(all.rows.map(d => d.title.trim()));
    const fileTitles = new Set<string>();
    const catByName = new Map(flattenCategories(categories.value).map(c => [c.name.trim(), c.id]));
    const fallbackCatId = activeCat.value || flatCatOptions.value[0]?.value || '';
    const parseCtx: DocRowParseContext = { existingTitles, fileTitles, catByName, fallbackCatId };
    for (const r of sheet.records) {
      const parsed = parseDocImportRow(r, parseCtx);
      if (parsed.issue) imp.issues.push(parsed.issue);
      if (parsed.candidate) imp.candidates.push(parsed.candidate);
    }
  } catch (e) {
    toastError(e);
  } finally {
    imp.parsing = false;
  }
}

async function confirmImport(): Promise<void> {
  if (!imp.candidates.length) return;
  imp.importing = true;
  const candidates = [...imp.candidates];
  const results = await Promise.allSettled(candidates.map(cand => resKnowledgeApi.docCreate(cand.cmd)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  const fails = results.flatMap((r, i) =>
    r.status === 'rejected' ? [`第 ${candidates[i].rowNo} 行：${errText(r.reason)}`] : []
  );
  imp.importing = false;
  addTrace(
    '批量导入知识文档',
    `成功 ${ok} 条，跳过 ${impSkipCount.value}，错误 ${impErrorCount.value}${fails.length ? `，写入失败 ${fails.length}` : ''}`
  );
  if (fails.length) {
    toastError(`导入完成 ${ok} 条，${fails.length} 条写入失败：${fails.slice(0, 3).join('；')}`);
  } else {
    toastOk(`成功导入 ${ok} 份文档（前端演示内存态，刷新复位）`);
    imp.show = false;
  }
  await load();
}

// ---------------- 新版本登记 ----------------

const versionModal = reactive({ show: false, saving: false, item: null as KnowledgeDocDetail | null, note: '' });

function openVersion(doc: KnowledgeDocDetail): void {
  versionModal.item = doc;
  versionModal.note = '';
  versionModal.show = true;
}

async function submitVersion(): Promise<void> {
  if (!versionModal.item) return;
  if (!versionModal.note.trim()) {
    toastError('请填写版本修订说明');
    return;
  }
  versionModal.saving = true;
  try {
    const next = await resKnowledgeApi.docVersionAdd(versionModal.item.id, versionModal.note);
    addTrace('登记文档新版本', `${versionModal.item.code} → ${next}`);
    toastOk(`已登记新版本 ${next}`);
    versionModal.show = false;
    await load();
    await openDetail(versionModal.item);
  } catch (e) {
    toastError(e);
  } finally {
    versionModal.saving = false;
  }
}

// ---------------- 列表导出 / 分类维护 ----------------

async function exportDocs(): Promise<void> {
  try {
    const page = await resKnowledgeApi.docPage({
      categoryId: activeCat.value,
      ...query,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出文档');
      return;
    }
    downloadCsv(
      `审计知识库文档-${fileStamp()}.csv`,
      ['编号', '标题', '分类', '密级', '版本', '作者', '浏览量', '更新时间', '标签', '摘要'],
      page.rows.map(d => [
        d.code,
        d.title,
        d.categoryName,
        DOC_LEVEL_MAP[d.level],
        d.version,
        d.author,
        d.views,
        d.updatedAt,
        d.tags.join('、'),
        d.summary
      ])
    );
    addTrace('导出文档清单 CSV', `${page.rows.length} 份（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 份文档（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

const catModal = reactive({
  show: false,
  saving: false,
  id: '',
  parentId: '',
  name: ''
});

function openCatCreate(parent?: DocCategory): void {
  catModal.id = '';
  catModal.parentId = parent?.id || '';
  catModal.name = '';
  catModal.show = true;
}

function openCatEdit(cat: DocCategory): void {
  catModal.id = cat.id;
  catModal.parentId = '';
  catModal.name = cat.name;
  catModal.show = true;
}

async function submitCat(): Promise<void> {
  if (!catModal.name.trim()) {
    toastError('请填写分类名称');
    return;
  }
  catModal.saving = true;
  try {
    await resKnowledgeApi.categorySave({
      id: catModal.id || undefined,
      parentId: catModal.parentId || undefined,
      name: catModal.name
    });
    addTrace(catModal.id ? '重命名知识分类' : '新增知识分类', catModal.name.trim());
    toastOk(catModal.id ? '分类已更新' : '分类已新增（前端演示内存态，刷新复位）');
    catModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    catModal.saving = false;
  }
}

async function removeCat(cat: DocCategory): Promise<void> {
  try {
    await resKnowledgeApi.categoryRemove(cat.id);
    addTrace('删除知识分类', cat.name);
    toastOk('分类已删除');
    if (activeCat.value === cat.id) activeCat.value = null;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 120, render: (r: KnowledgeDoc) => h('span', { class: 'mono' }, r.code) },
  {
    title: '文档标题',
    key: 'title',
    minWidth: 220,
    render: (r: KnowledgeDoc) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 110,
    render: (r: KnowledgeDoc) => h('span', { class: 'sub-text' }, r.categoryName)
  },
  {
    title: '密级',
    key: 'level',
    width: 90,
    render: (r: KnowledgeDoc) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType[r.level] }, () => DOC_LEVEL_MAP[r.level])
  },
  {
    title: '版本',
    key: 'version',
    width: 80,
    render: (r: KnowledgeDoc) => h('span', { class: 'row-total' }, r.version)
  },
  {
    title: '更新时间',
    key: 'updatedAt',
    width: 150,
    render: (r: KnowledgeDoc) => h('span', { class: 'sub-text' }, r.updatedAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (r: KnowledgeDoc) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r as KnowledgeDocDetail) },
          () => '编辑'
        )
      ];
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeDoc(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除文档「${r.title}」？删除后不可恢复。`
          }
        )
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="审计知识库"
    desc="法规制度、审计方法、案例模板与经验总结的分类检索、密级管控与版本管理（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('knowledge/list')" page-key="knowledge/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 摘要 / 作者 / 标签"
          clearable
          style="width: 260px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="密级"
          clearable
          :options="levelOptions"
          style="width: 130px"
          @update:value="search"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportDocs">导出 CSV</NButton>
      <NButton size="small" @click="openImport">批量导入</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 份文档？仅删除当前演示内存数据，不可恢复。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增文档</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <div class="cols">
      <PanelCard title="分类导航">
        <template #extra>
          <NButton size="tiny" type="primary" @click="openCatCreate()">新增分类</NButton>
        </template>
        <template #default>
          <div class="cat-tree">
            <template v-for="cat in categories" :key="cat.id">
              <div class="cat-item" :class="{ active: activeCat === cat.id }" @click="selectCat(cat.id)">
                <span class="cat-name">{{ cat.name }}</span>
                <span class="cat-ops" @click.stop>
                  <NButton text size="tiny" type="primary" @click="openCatCreate(cat)">加子级</NButton>
                  <NButton text size="tiny" type="primary" @click="openCatEdit(cat)">改名</NButton>
                  <NPopconfirm @positive-click="removeCat(cat)">
                    <template #trigger>
                      <NButton text size="tiny" type="error">删除</NButton>
                    </template>
                    确认删除分类「{{ cat.name }}」？存在子分类或文档时将被阻断。
                  </NPopconfirm>
                </span>
              </div>
              <div
                v-for="child in cat.children"
                :key="child.id"
                class="cat-item cat-child"
                :class="{ active: activeCat === child.id }"
                @click="selectCat(child.id)"
              >
                <span class="cat-name">{{ child.name }}</span>
                <span class="cat-ops" @click.stop>
                  <NButton text size="tiny" type="primary" @click="openCatEdit(child)">改名</NButton>
                  <NPopconfirm @positive-click="removeCat(child)">
                    <template #trigger>
                      <NButton text size="tiny" type="error">删除</NButton>
                    </template>
                    确认删除分类「{{ child.name }}」？存在文档时将被阻断。
                  </NPopconfirm>
                </span>
              </div>
            </template>
            <NEmpty v-if="!categories.length" description="暂无分类" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCatCreate()">新增分类</NButton>
              </template>
            </NEmpty>
          </div>
        </template>
      </PanelCard>

      <PanelCard title="文档列表">
        <template #extra>
          <span class="card-extra">共 {{ total }} 份</span>
          <NButton size="tiny" @click="exportDocs">导出 CSV</NButton>
        </template>
        <template #default>
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: KnowledgeDoc) => r.id"
            :checked-row-keys="checkedKeys"
            @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
          >
            <template #empty>
              <NEmpty description="当前筛选下暂无文档" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openCreate">新增文档</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ total }} 条</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </template>
      </PanelCard>
    </div>

    <PanelCard title="本次会话操作轨迹" class="trace-card">
      <div v-if="!traces.length" class="trace-empty">
        暂无写操作记录；文档与分类维护、版本登记、下载与导出后在此留痕（仅本次会话）。
      </div>
      <ul v-else class="trace-list">
        <li v-for="(t, i) in traces" :key="i">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span v-if="t.note" class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </li>
      </ul>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="levelTagType[detail.item.level]">
              {{ DOC_LEVEL_MAP[detail.item.level] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.categoryName }}</span>
            <span>{{ detail.item.version }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>作者</label>
            {{ detail.item.author }}
          </div>
          <div>
            <label>浏览量</label>
            {{ detail.item.views }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>摘要</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>

        <div class="d-block">
          <label>标签</label>
          <div class="tag-list">
            <NTag v-for="t in detail.item.tags" :key="t" size="small" :bordered="false" type="info">{{ t }}</NTag>
            <NEmpty v-if="!detail.item.tags.length" description="暂无标签" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>版本历史</label>
          <div v-if="detail.item.history.length" class="history">
            <div v-for="v in detail.item.history" :key="v.version" class="history-row">
              <div class="history-head">
                <span class="row-total">{{ v.version }}</span>
                <span class="sub-text">{{ v.date }} · {{ v.operator }}</span>
              </div>
              <div class="history-note">{{ v.note }}</div>
            </div>
          </div>
          <NEmpty v-else description="暂无版本历史" size="small" />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="detail.item && openEdit(detail.item)">编辑</NButton>
            <NButton size="small" type="primary" @click="detail.item && openVersion(detail.item)">登记新版本</NButton>
            <NButton size="small" @click="detail.item && downloadDoc(detail.item)">下载 Markdown</NButton>
            <NPopconfirm v-if="detail.item" @positive-click="removeDoc(detail.item)">
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除文档「{{ detail.item.title }}」？删除后不可恢复。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新版本登记 -->
    <NModal v-model:show="versionModal.show" preset="card" :style="{ width: '480px' }">
      <template #header>登记文档新版本</template>
      <div class="modal-body">
        <div class="sub-text">{{ versionModal.item?.code }} · {{ versionModal.item?.title }}</div>
        <NInput
          v-model:value="versionModal.note"
          type="textarea"
          size="small"
          :rows="3"
          placeholder="本次修订说明（必填），将写入版本历史"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="versionModal.saving" @click="versionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="versionModal.saving" @click="submitVersion">提交版本</NButton>
        </div>
      </template>
    </NModal>

    <!-- 分类新增 / 改名 -->
    <NModal v-model:show="catModal.show" preset="card" :style="{ width: '440px' }">
      <template #header>{{ catModal.id ? '分类改名' : '新增知识分类' }}</template>
      <div class="modal-body">
        <NInput
          v-model:value="catModal.name"
          size="small"
          placeholder="分类名称，如：审计方法 / 行业案例"
          maxlength="30"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="catModal.saving" @click="catModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="catModal.saving" @click="submitCat">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑文档 -->
    <NDrawer v-model:show="createModal.show" :width="560" placement="right">
      <NDrawerContent :title="createModal.id ? '编辑知识库文档' : '新增知识库文档'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              文档标题
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.title" size="small" maxlength="120" />
          </div>
          <div class="f-row">
            <label>所属分类</label>
            <NSelect v-model:value="createModal.form.categoryId" size="small" :options="flatCatOptions" />
          </div>
          <div class="f-row">
            <label>密级</label>
            <NSelect v-model:value="createModal.form.level" size="small" :options="levelOptions" />
          </div>
          <div class="f-row">
            <label>作者</label>
            <NInput v-model:value="createModal.form.author" size="small" />
          </div>
          <div class="f-row">
            <label>标签</label>
            <NInput v-model:value="createModal.form.tags" size="small" placeholder="顿号分隔" />
          </div>
          <div class="f-row span2">
            <label>摘要说明</label>
            <NInput v-model:value="createModal.form.summary" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存入库</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 批量导入 -->
    <NModal v-model:show="imp.show" preset="card" title="批量导入知识文档（CSV / JSON）" style="width: 860px">
      <div class="imp-wrap">
        <div class="imp-bar">
          <NButton size="small" @click="downloadTemplate">下载导入模板（表头 + 示例）</NButton>
          <NButton size="small" type="primary" :loading="imp.parsing" @click="pickImportFile">
            选择 CSV / JSON 文件
          </NButton>
          <span class="imp-file">{{ imp.fileName || '未选择文件' }}</span>
        </div>
        <div class="imp-hint">
          支持 UTF-8 CSV（自动去 BOM、双引号转义）与 JSON 对象数组（或 rows/data/list
          字段）。必填列：标题；分类须与左侧分类树名称一致（留空取当前分类）；密级支持中文或编码；同名文档自动跳过；数据仅写入前端演示内存库，刷新复位，导入后可继续编辑、删除、版本登记与查询。
        </div>
        <div class="imp-fields">
          <div class="imp-sub">字段说明</div>
          <div class="imp-scroll">
            <table class="imp-table">
              <thead>
                <tr>
                  <th>列名</th>
                  <th>必填</th>
                  <th>格式 / 说明</th>
                  <th>示例</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in IMPORT_FIELDS" :key="f.label">
                  <td>{{ f.label }}</td>
                  <td>{{ f.required ? '是' : '否' }}</td>
                  <td>{{ f.format }}</td>
                  <td>{{ f.example }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-if="imp.total" class="imp-stats">
          <NTag size="small" type="info" :bordered="false">解析 {{ imp.total }} 行</NTag>
          <NTag size="small" type="success" :bordered="false">可导入 {{ imp.candidates.length }} 条</NTag>
          <NTag size="small" type="warning" :bordered="false">跳过 {{ impSkipCount }} 条</NTag>
          <NTag size="small" type="error" :bordered="false">错误 {{ impErrorCount }} 条</NTag>
        </div>
        <div v-if="imp.issues.length" class="imp-block">
          <div class="imp-sub">校验问题（{{ imp.issues.length }}）</div>
          <div class="imp-scroll">
            <table class="imp-table">
              <thead>
                <tr>
                  <th style="width: 70px">行号</th>
                  <th style="width: 70px">类型</th>
                  <th>原因</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in imp.issues" :key="`iss-${idx}`">
                  <td>{{ it.rowNo || '-' }}</td>
                  <td>{{ it.kind === 'error' ? '错误' : '跳过' }}</td>
                  <td>{{ it.message }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-if="imp.candidates.length" class="imp-block">
          <div class="imp-sub">预览（前 8 条，共 {{ imp.candidates.length }} 条）</div>
          <div class="imp-scroll">
            <table class="imp-table">
              <thead>
                <tr>
                  <th style="width: 70px">行号</th>
                  <th>文档</th>
                  <th>去重键</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in imp.candidates.slice(0, 8)" :key="c.key">
                  <td>{{ c.rowNo }}</td>
                  <td>{{ c.summary }}</td>
                  <td class="mono">{{ c.key }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="imp.show = false">取消</NButton>
          <NButton
            size="small"
            type="primary"
            :loading="imp.importing"
            :disabled="!imp.candidates.length"
            @click="confirmImport"
          >
            确认导入 {{ imp.candidates.length }} 条
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.cat-tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cat-item {
  padding: 8px 12px;
  border-radius: var(--pv-radius-sm);
  cursor: pointer;
  font-size: 12px;
  color: var(--pv-text-2);
}
.cat-item:hover {
  background: var(--pv-fill);
}
.cat-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}
.cat-child {
  padding-left: 24px;
}
.cat-name {
  font-size: 12px;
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
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.row-total),
.row-total {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.history {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.history-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.history-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.history-note {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.cat-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cat-ops {
  display: none;
  align-items: center;
  gap: 2px;
}
.cat-item:hover .cat-ops {
  display: inline-flex;
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
  margin-right: 8px;
}
.modal-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.trace-card {
  margin-top: 16px;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
.err {
  display: flex;
  align-items: center;
  gap: 12px;
}
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
.imp-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.imp-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.imp-file {
  font-size: 12px;
  color: var(--pv-muted);
  word-break: break-all;
}
.imp-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  padding: 8px 10px;
}
.imp-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.imp-stats {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.imp-scroll {
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.imp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.imp-table th,
.imp-table td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-align: left;
  vertical-align: top;
  color: var(--pv-text-2);
}
.imp-table th {
  position: sticky;
  top: 0;
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-weight: 600;
  white-space: nowrap;
}
.imp-block {
  display: flex;
  flex-direction: column;
}
</style>

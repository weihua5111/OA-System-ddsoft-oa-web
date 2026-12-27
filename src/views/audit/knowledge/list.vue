<script setup lang="ts">
// 20261225-chenweihua：FE-W08-07 审计知识库。
// 左侧分类树 + 全文关键词检索 + 密级过滤（公开 / 内部 / 秘密）+ 分页；文档表；详情抽屉（摘要 / 版本历史 / 真实 Markdown 下载）；新增文档弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { resKnowledgeApi } from '../api/res-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DocCategory, DocLevel, DocVersion, KnowledgeDoc } from '../demo/ext/res-knowledge';
import { DOC_LEVEL_MAP } from '../demo/ext/res-knowledge';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditKnowledgeList' });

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
  toastOk('文档已导出为 Markdown 文件');
}

// ---------------- 新增文档 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { title: '', categoryId: '', level: 'INTERNAL' as DocLevel, author: '', summary: '', tags: '' }
});

function openCreate(): void {
  createModal.form = {
    title: '',
    categoryId: flatCatOptions.value[0]?.value || '',
    level: 'INTERNAL',
    author: '审计部',
    summary: '',
    tags: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.title.trim()) {
    toastError('请填写文档标题');
    return;
  }
  createModal.saving = true;
  try {
    await resKnowledgeApi.docCreate(f);
    toastOk('文档已入库');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

const columns = [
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
    width: 90,
    render: (r: KnowledgeDoc) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="审计知识库" desc="法规制度、审计方法、案例模板与经验总结的分类检索、密级管控与版本管理">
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
      <NButton size="small" type="primary" @click="openCreate">新增文档</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="cols">
      <PanelCard title="分类导航">
        <template #default>
          <div class="cat-tree">
            <template v-for="cat in categories" :key="cat.id">
              <div class="cat-item" :class="{ active: activeCat === cat.id }" @click="selectCat(cat.id)">
                <span class="cat-name">{{ cat.name }}</span>
              </div>
              <div
                v-for="child in cat.children"
                :key="child.id"
                class="cat-item cat-child"
                :class="{ active: activeCat === child.id }"
                @click="selectCat(child.id)"
              >
                <span class="cat-name">{{ child.name }}</span>
              </div>
            </template>
            <div v-if="!categories.length"><NEmpty description="暂无分类" size="small" /></div>
          </div>
        </template>
      </PanelCard>

      <PanelCard title="文档列表" :extra="`共 ${total} 份`">
        <template #default>
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: KnowledgeDoc) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无文档" size="small" />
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
            <NButton size="small" :disabled="!detail.item" @click="detail.item && downloadDoc(detail.item)">
              下载文档（Markdown）
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增文档 -->
    <NDrawer v-model:show="createModal.show" :width="560" placement="right">
      <NDrawerContent title="新增知识库文档" closable>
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>

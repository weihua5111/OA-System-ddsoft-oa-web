<script setup lang="ts">
// 20261225-chenweihua：FE-W24-01 监管资讯。
// 资讯列表（标题/发布机构/领域/发布日期/重要程度，机构与重要程度筛选 + 关键词 + 分页）；
// 详情抽屉（摘要、原文要点、影响分析、关联制度）；标记已读；新增资讯弹窗。数据出口：regCoreApi.news。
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
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { NEWS_IMPORTANCE_MAP, NEWS_IMPORTANCE_OPTIONS, state as regState } from '../demo/ext/reg-core';
import type { NewsImportance, RegNews } from '../demo/ext/reg-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  batchRemoveRows,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRegNews' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

const AGENCY_OPTIONS = [
  { label: '国务院国资委', value: '国务院国资委' },
  { label: '中国证监会', value: '中国证监会' },
  { label: '上交所', value: '上交所' },
  { label: '深交所', value: '深交所' },
  { label: '国家市场监督管理总局', value: '国家市场监督管理总局' },
  { label: '财政部', value: '财政部' },
  { label: '审计署', value: '审计署' },
  { label: '行业主管部门', value: '行业主管部门' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<RegNews[]>([]);
const total = ref(0);

const query = reactive({
  agency: null as string | null,
  importance: null as NewsImportance | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function importanceTagType(level: NewsImportance): 'error' | 'warning' | 'default' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'default';
}

// ---------------- C02 深度：编辑/删除/Word/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '标题', key: 'title' },
  { title: '发布机构', key: 'agency' },
  { title: '领域', key: 'domain' },
  { title: '发布日期', key: 'publishDate' },
  { title: '重要程度', format: (n: RegNews) => NEWS_IMPORTANCE_MAP[n.importance] },
  { title: '阅读状态', format: (n: RegNews) => (n.read ? '已读' : '未读') },
  { title: '摘要', key: 'summary' },
  { title: '影响分析', key: 'impactAnalysis' }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeNews,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<RegNews>({
  entity: 'reg-news',
  label: '监管资讯',
  stateList: regState.news,
  baseName: '监管资讯台账',
  wordTitle: '监管资讯台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    regCoreApi.news.page({
      agency: query.agency,
      importance: query.importance,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: load
});

const checkedKeys = ref<Array<string | number>>([]);
function onCheckChange(keys: Array<string | number>): void {
  checkedKeys.value = keys;
}
function batchRemoveSelected(): void {
  const keys = checkedKeys.value.map(String);
  if (!keys.length) return;
  batchRemoveRows({ list: regState.news, keys, entity: 'reg-news', label: '监管资讯', reload: load });
  checkedKeys.value = [];
}

const editFields: DepthField[] = [
  { key: 'title', label: '资讯标题', required: true, full: true },
  { key: 'agency', label: '发布机构', type: 'select', options: AGENCY_OPTIONS },
  { key: 'domain', label: '业务领域', required: true },
  { key: 'importance', label: '重要程度', type: 'select', options: NEWS_IMPORTANCE_OPTIONS },
  { key: 'publishDate', label: '发布日期', type: 'date' },
  { key: 'summary', label: '摘要', type: 'textarea', required: true, full: true },
  { key: 'impactAnalysis', label: '影响分析', type: 'textarea', required: true, full: true }
];

function saveNewsEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.title = String(form.title || row.title);
  row.agency = String(form.agency || row.agency);
  row.domain = String(form.domain || row.domain);
  row.importance = (form.importance as NewsImportance) || row.importance;
  row.publishDate = String(form.publishDate || row.publishDate);
  row.summary = String(form.summary || '');
  row.impactAnalysis = String(form.impactAnalysis || '');
  addTrace(traceKey('reg-news', row.id), '编辑监管资讯', `更新「${row.title}」`);
  toastOk('资讯已更新（演示内存态）');
  modalShow.value = false;
  load();
}

const columns = [
  { type: 'selection' as const },
  {
    title: '标题',
    key: 'title',
    minWidth: 240,
    render: (r: RegNews) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  { title: '发布机构', key: 'agency', width: 150 },
  { title: '领域', key: 'domain', width: 100 },
  {
    title: '发布日期',
    key: 'publishDate',
    width: 110,
    render: (r: RegNews) => h('span', { class: 'num' }, r.publishDate)
  },
  {
    title: '重要程度',
    key: 'importance',
    width: 90,
    render: (r: RegNews) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: importanceTagType(r.importance) },
        () => NEWS_IMPORTANCE_MAP[r.importance]
      )
  },
  {
    title: '状态',
    key: 'read',
    width: 90,
    render: (r: RegNews) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.read ? 'default' : 'warning' }, () => (r.read ? '已读' : '未读'))
  },
  {
    title: '操作',
    key: 'ops',
    width: 260,
    fixed: 'right' as const,
    render: (r: RegNews) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (!r.read) {
        btns.push(h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => markRead(r) }, () => '已读'));
      }
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeNews(r.id, r.title) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除资讯「${r.title}」？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await regCoreApi.news.page({
      agency: query.agency,
      importance: query.importance,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.agency = null;
  query.importance = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

/** 按当前筛选导出监管资讯台账 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await regCoreApi.news.page({
      agency: query.agency,
      importance: query.importance,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无资讯可导出');
      return;
    }
    const header = ['标题', '发布机构', '领域', '发布日期', '重要程度', '阅读状态', '摘要', '影响分析'];
    const lines = p.rows.map(n =>
      [
        n.title,
        n.agency,
        n.domain,
        n.publishDate,
        NEWS_IMPORTANCE_MAP[n.importance],
        n.read ? '已读' : '未读',
        n.summary,
        n.impactAnalysis
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `监管资讯台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条资讯`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RegNews | null });

async function openDetail(item: RegNews): Promise<void> {
  try {
    detail.item = await regCoreApi.news.detail(item.id);
    detail.show = true;
    if (!detail.item.read) {
      await regCoreApi.news.markRead(item.id);
      await load();
    }
  } catch (e) {
    toastError(e);
  }
}

async function markRead(item: RegNews): Promise<void> {
  try {
    await regCoreApi.news.markRead(item.id);
    addTrace(traceKey('reg-news', item.id), '标记已读', item.title);
    toastOk('已标记为已读');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增资讯 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    title: '',
    agency: '国务院国资委',
    domain: '综合',
    importance: 'MEDIUM' as NewsImportance,
    summary: '',
    impactAnalysis: ''
  }
});

function openCreate(): void {
  modal.form = {
    title: '',
    agency: '国务院国资委',
    domain: '综合',
    importance: 'MEDIUM',
    summary: '',
    impactAnalysis: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写资讯标题');
    return;
  }
  if (!modal.form.domain.trim()) {
    toastError('请填写业务领域');
    return;
  }
  if (!modal.form.summary.trim()) {
    toastError('请填写资讯摘要');
    return;
  }
  if (!modal.form.impactAnalysis.trim()) {
    toastError('请填写影响分析');
    return;
  }
  modal.saving = true;
  try {
    await regCoreApi.news.create(modal.form);
    toastOk('资讯已录入');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}
</script>

<template>
  <AuditPage title="监管资讯" desc="监管机构政策、法规与通报动态归集，标注重要程度并形成对集团业务的影响分析">
    <PageAiAdvice page-key="regtech/news" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.agency"
          size="small"
          placeholder="发布机构"
          clearable
          :options="AGENCY_OPTIONS"
          style="width: 180px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.importance"
          size="small"
          placeholder="重要程度"
          clearable
          :options="NEWS_IMPORTANCE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 领域 / 摘要"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm @positive-click="batchRemoveSelected">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="checkedKeys.length === 0">
            批量删除{{ checkedKeys.length ? `（已选 ${checkedKeys.length} 条）` : '' }}
          </NButton>
        </template>
        仅删除选中的 {{ checkedKeys.length }} 条演示内存数据，刷新页面后恢复种子，确认删除？
      </NPopconfirm>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增资讯</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: RegNews) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckChange"
        >
          <template #empty>
            <NEmpty description="暂无监管资讯，可录入监管动态并跟踪影响分析" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增资讯</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="importanceTagType(detail.item.importance)">
              {{ NEWS_IMPORTANCE_MAP[detail.item.importance] }}
            </NTag>
            <span>{{ detail.item.agency }}</span>
            <span>{{ detail.item.publishDate }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>

        <div class="d-block">
          <label>原文要点</label>
          <ul class="bullet">
            <li v-for="hl in detail.item.highlights" :key="hl">{{ hl }}</li>
          </ul>
        </div>

        <div class="d-block">
          <label>影响分析</label>
          <p>{{ detail.item.impactAnalysis }}</p>
        </div>

        <div class="d-block">
          <label>关联制度</label>
          <div class="chips">
            <NTag v-for="p in detail.item.relatedPolicies" :key="p" size="small" type="info" :bordered="false">
              {{ p }}
            </NTag>
            <span v-if="!detail.item.relatedPolicies.length" class="empty-inline">暂未关联制度</span>
          </div>
        </div>

        <div class="d-actions">
          <NButton v-if="!detail.item.read" size="small" type="success" @click="markRead(detail.item)">
            标记已读
          </NButton>
          <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeNews(detail.item.id, detail.item.title);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除资讯</NButton>
            </template>
            确认删除该资讯？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑监管资讯"
      :fields="editFields"
      :row="editing"
      @save="saveNewsEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="监管资讯操作轨迹" />

    <!-- 新增资讯 -->
    <NModal v-model:show="modal.show" preset="card" title="新增监管资讯" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            资讯标题
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="100" />
        </div>
        <div class="f-row">
          <label>发布机构</label>
          <NSelect v-model:value="modal.form.agency" size="small" :options="AGENCY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>领域</label>
          <NInput v-model:value="modal.form.domain" size="small" />
        </div>
        <div class="f-row">
          <label>重要程度</label>
          <NSelect v-model:value="modal.form.importance" size="small" :options="NEWS_IMPORTANCE_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>摘要</label>
          <NInput v-model:value="modal.form.summary" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>影响分析</label>
          <NInput v-model:value="modal.form.impactAnalysis" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
  display: block;
  max-width: 360px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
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
.bullet {
  margin: 0;
  padding-left: 16px;
  color: var(--pv-text);
  line-height: 1.7;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

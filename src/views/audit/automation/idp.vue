<script setup lang="ts">
// 20261225-chenweihua：FE-W17-05 智能文档处理（IDP）。
// 识别任务列表（文件名 / 类型 / 字段数 / 准确率 / 状态）；类型与状态筛选 + 分页；
// 识别结果详情抽屉（字段名、识别值、置信度）；重新识别内存操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { procAiApi } from '../api/proc-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { IdpDoc, IdpField, IdpStatus } from '../demo/ext/proc-ai';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, uid, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProcIdp' });

const STATUS_MAP: Record<IdpStatus, string> = { DONE: '已识别', PENDING: '待识别', FAILED: '识别失败' };
const STATUS_TAG: Record<IdpStatus, 'success' | 'default' | 'error'> = {
  DONE: 'success',
  PENDING: 'default',
  FAILED: 'error'
};
const DOC_TYPES = ['发票', '合同', '凭证', '报告'];

const loading = ref(false);
const err = ref('');
const docs = ref<IdpDoc[]>([]);

const query = reactive({
  docType: null as string | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return docs.value.filter(d => {
    if (query.docType && d.docType !== query.docType) return false;
    if (query.status && d.status !== query.status) return false;
    if (text && !d.fileName.toLowerCase().includes(text) && !d.ownerOrg.toLowerCase().includes(text)) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const stats = computed(() => {
  const done = docs.value.filter(d => d.status === 'DONE');
  const avg = done.length ? Math.round((done.reduce((s, d) => s + d.accuracy, 0) / done.length) * 10) / 10 : 0;
  return {
    total: docs.value.length,
    done: done.length,
    pending: docs.value.filter(d => d.status === 'PENDING').length,
    failed: docs.value.filter(d => d.status === 'FAILED').length,
    avg
  };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    docs.value = await procAiApi.idp.list({
      docType: query.docType,
      status: query.status,
      keyword: query.keyword.trim()
    });
  } catch (e) {
    err.value = errText(e);
    docs.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, doc: null as IdpDoc | null });

async function recognize(d: IdpDoc): Promise<void> {
  try {
    await procAiApi.idp.recognize(d.id);
    toastOk('已重新识别，结果已更新');
    await load();
    if (detail.show && detail.doc && detail.doc.id === d.id) {
      detail.doc = await procAiApi.idp.get(d.id);
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

async function openDetail(d: IdpDoc): Promise<void> {
  try {
    detail.doc = await procAiApi.idp.get(d.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 任务与识别字段维护（页面演示内存态，刷新复位） ----------------

const { trailMap, log: logTrail } = useDepthTrail();

const docModal = reactive({
  show: false,
  saving: false,
  editId: '',
  model: {
    fileName: '',
    docType: '发票' as IdpDoc['docType'],
    ownerOrg: '',
    status: 'PENDING' as IdpStatus,
    accuracy: 0,
    fieldCount: 0
  }
});
const docFields = [
  { key: 'fileName', label: '文件名', required: true },
  {
    key: 'docType',
    label: '文档类型',
    type: 'select' as const,
    required: true,
    options: DOC_TYPES.map(t => ({ label: t, value: t }))
  },
  { key: 'ownerOrg', label: '所属单位', required: true },
  {
    key: 'status',
    label: '状态',
    type: 'select' as const,
    options: [
      { label: '待识别', value: 'PENDING' },
      { label: '已识别', value: 'DONE' },
      { label: '识别失败', value: 'FAILED' }
    ]
  },
  { key: 'accuracy', label: '准确率(%)', type: 'number' as const, min: 0, max: 100 },
  { key: 'fieldCount', label: '字段数', type: 'number' as const, min: 0 }
];

function openDocCreate(): void {
  docModal.editId = '';
  docModal.model = { fileName: '', docType: '发票', ownerOrg: '', status: 'PENDING', accuracy: 0, fieldCount: 0 };
  docModal.show = true;
}

function openDocEdit(d: IdpDoc): void {
  docModal.editId = d.id;
  docModal.model = {
    fileName: d.fileName,
    docType: d.docType,
    ownerOrg: d.ownerOrg,
    status: d.status,
    accuracy: d.accuracy,
    fieldCount: d.fieldCount
  };
  docModal.show = true;
}

function submitDoc(): void {
  const m = docModal.model;
  if (!m.fileName.trim() || !m.ownerOrg.trim()) {
    toastError('文件名与所属单位必填');
    return;
  }
  if (docModal.editId) {
    const target = docs.value.find(x => x.id === docModal.editId);
    if (target) Object.assign(target, { ...m, fileName: m.fileName.trim() });
    logTrail(docModal.editId, '编辑识别任务', m.fileName);
    toastOk('任务已更新（演示内存态）');
  } else {
    const item: IdpDoc = {
      id: uid('IDP'),
      ...m,
      fileName: m.fileName.trim(),
      processedAt: '',
      fields: []
    };
    docs.value.unshift(item);
    logTrail(item.id, '新增识别任务', item.fileName);
    toastOk('识别任务已新增（演示内存态，刷新复位）');
  }
  docModal.show = false;
}

function removeDoc(d: IdpDoc): void {
  docs.value = docs.value.filter(x => x.id !== d.id);
  logTrail(d.id, '删除识别任务', d.fileName);
  if (detail.doc?.id === d.id) detail.show = false;
  toastOk('任务已删除（演示内存态）');
}

function exportCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出任务');
    return;
  }
  const n = downloadCsv(
    `IDP识别任务-${new Date().toISOString().slice(0, 10)}.csv`,
    ['编号', '文件名', '类型', '字段数', '准确率(%)', '状态', '所属单位', '处理时间'],
    list.map(d => [
      d.id,
      d.fileName,
      d.docType,
      d.fieldCount,
      d.accuracy,
      STATUS_MAP[d.status],
      d.ownerOrg,
      d.processedAt
    ])
  );
  toastOk(`已导出 ${n} 条任务（CSV，基于当前筛选全量）`);
}

// ---------------- 识别字段子表 ----------------

const fieldModal = reactive({
  show: false,
  saving: false,
  index: -1,
  model: { name: '', value: '', confidence: 95 }
});
const fieldFields = [
  { key: 'name', label: '字段名', required: true },
  { key: 'value', label: '识别值', type: 'textarea' as const, required: true },
  { key: 'confidence', label: '置信度(%)', type: 'number' as const, min: 0, max: 100 }
];

function openFieldCreate(): void {
  fieldModal.index = -1;
  fieldModal.model = { name: '', value: '', confidence: 95 };
  fieldModal.show = true;
}

function openFieldEdit(f: IdpField, index: number): void {
  fieldModal.index = index;
  fieldModal.model = { ...f };
  fieldModal.show = true;
}

function syncDocStats(d: IdpDoc): void {
  d.fieldCount = d.fields.length;
  if (d.fields.length) {
    d.accuracy = Math.round((d.fields.reduce((s, f) => s + f.confidence, 0) / d.fields.length) * 10) / 10;
  }
  const row = docs.value.find(x => x.id === d.id);
  if (row) Object.assign(row, { fieldCount: d.fieldCount, accuracy: d.accuracy });
}

function submitField(): void {
  const d = detail.doc;
  if (!d) return;
  const m = fieldModal.model;
  if (!m.name.trim() || !m.value.trim()) {
    toastError('字段名与识别值必填');
    return;
  }
  if (fieldModal.index >= 0) {
    d.fields[fieldModal.index] = { ...m, name: m.name.trim() };
    logTrail(d.id, '编辑识别字段', m.name);
  } else {
    d.fields.push({ ...m, name: m.name.trim() });
    logTrail(d.id, '新增识别字段', m.name);
  }
  syncDocStats(d);
  toastOk('识别字段已保存（演示内存态）');
  fieldModal.show = false;
}

function removeField(index: number): void {
  const d = detail.doc;
  if (!d) return;
  const [removed] = d.fields.splice(index, 1);
  syncDocStats(d);
  logTrail(d.id, '删除识别字段', removed?.name || '');
  toastOk('字段已删除（演示内存态）');
}

const docColumns = [
  {
    title: '文件名',
    key: 'fileName',
    minWidth: 200,
    render: (d: IdpDoc) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', onClick: () => openDetail(d) }, () => d.fileName),
        h('div', { class: 'sub-text' }, d.ownerOrg)
      ])
  },
  { title: '类型', key: 'docType', width: 100 },
  {
    title: '字段数',
    key: 'fieldCount',
    width: 90,
    render: (d: IdpDoc) => h('span', { class: 'num' }, String(d.fieldCount))
  },
  {
    title: '准确率',
    key: 'accuracy',
    width: 170,
    render: (d: IdpDoc) =>
      h('div', { class: 'ratio' }, [
        h('div', { class: 'ratio-track' }, [h('div', { class: 'ratio-fill', style: { width: `${d.accuracy}%` } })]),
        h('span', { class: 'num' }, `${d.accuracy}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (d: IdpDoc) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[d.status] }, () => STATUS_MAP[d.status])
  },
  {
    title: '处理时间',
    key: 'processedAt',
    width: 150,
    render: (d: IdpDoc) => h('span', { class: 'sub-text' }, d.processedAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (d: IdpDoc) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(d) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDocEdit(d) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => recognize(d) },
          {
            trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '重新识别'),
            default: () => `确认对文档「${d.fileName}」重新执行要素识别？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeDoc(d) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除任务「${d.fileName}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="智能文档处理" desc="发票 / 合同 / 凭证 / 报告要素识别：字段抽取准确率与识别状态跟踪">
    <PageAiAdvice page-key="automation/idp" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.docType"
          size="small"
          placeholder="文档类型"
          clearable
          :options="DOC_TYPES.map(t => ({ label: t, value: t }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="
            (
              [
                ['DONE', '已识别'],
                ['PENDING', '待识别'],
                ['FAILED', '识别失败']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="文件名 / 单位"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportCsv">导出任务</NButton>
      <NButton size="small" type="primary" @click="openDocCreate">新增识别任务</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">文档总数</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.done }}</span>
        <span class="kpi-label">已识别</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.pending + stats.failed }}</span>
        <span class="kpi-label">待处理 / 失败</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.avg }}%</span>
        <span class="kpi-label">平均准确率</span>
      </div>
    </div>

    <PanelCard title="识别任务列表" :extra="`共 ${filtered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="docColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(d: IdpDoc) => d.id"
        >
          <template #empty>
            <NEmpty description="暂无识别任务，可点击右上角新增" size="small">
              <NButton size="tiny" type="primary" @click="openDocCreate">新增识别任务</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load)">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load)">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.doc" :title="detail.doc.fileName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.doc.status]">
            {{ STATUS_MAP[detail.doc.status] }}
          </NTag>
          <span>{{ detail.doc.docType }}</span>
          <span>{{ detail.doc.ownerOrg }}</span>
          <span>{{ detail.doc.processedAt }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>识别字段</label>
            {{ detail.doc.fieldCount }}
          </div>
          <div>
            <label>准确率</label>
            {{ detail.doc.accuracy }}%
          </div>
          <div>
            <label>文档编号</label>
            {{ detail.doc.id }}
          </div>
        </div>
        <div class="d-block">
          <div class="field-toolbar">
            <label>识别字段明细（{{ detail.doc.fields.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openFieldCreate">新增字段</NButton>
          </div>
          <div v-if="detail.doc.fields.length" class="field-list">
            <div v-for="(f, i) in detail.doc.fields" :key="`${f.name}-${i}`" class="field-row">
              <div class="field-head">
                <span class="field-name">{{ f.name }}</span>
                <span class="field-ops">
                  <span class="num">{{ f.confidence }}%</span>
                  <NButton text type="primary" size="tiny" @click="openFieldEdit(f, i)">编辑</NButton>
                  <NPopconfirm @positive-click="removeField(i)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除字段「{{ f.name }}」？
                  </NPopconfirm>
                </span>
              </div>
              <div class="field-value">{{ f.value }}</div>
              <div class="conf-track"><div class="conf-fill" :style="{ width: `${f.confidence}%` }" /></div>
            </div>
          </div>
          <NEmpty v-else description="暂无字段，可点击新增或重新识别" size="small">
            <NButton size="tiny" type="primary" @click="openFieldCreate">新增字段</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(detail.doc.id) || []" />
        </div>
        <template #footer>
          <div class="drawer-footer">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openDocEdit(detail.doc)">编辑任务</NButton>
            <NPopconfirm @positive-click="removeDoc(detail.doc)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该任务？仅作用于当前演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="docModal.show"
      :title="docModal.editId ? '编辑识别任务' : '新增识别任务'"
      :fields="docFields"
      :model="docModal.model"
      :saving="docModal.saving"
      @submit="submitDoc"
    />
    <DepthFormDrawer
      v-model:show="fieldModal.show"
      :title="fieldModal.index >= 0 ? '编辑识别字段' : '新增识别字段'"
      :fields="fieldFields"
      :model="fieldModal.model"
      :saving="fieldModal.saving"
      @submit="submitField"
    />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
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
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ratio) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.ratio-track) {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.ratio-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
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
.field-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.field-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.field-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.field-name {
  color: var(--pv-text);
  font-weight: 600;
}
.field-value {
  margin: 4px 0 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.conf-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.conf-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.field-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.field-toolbar label {
  margin: 0;
}
.field-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>

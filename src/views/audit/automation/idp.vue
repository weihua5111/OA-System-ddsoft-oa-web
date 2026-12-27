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
import { procAiApi } from '../api/proc-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { IdpDoc, IdpStatus } from '../demo/ext/proc-ai';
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
    width: 140,
    render: (d: IdpDoc) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(d) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => recognize(d) },
          {
            trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '重新识别'),
            default: () => `确认对文档「${d.fileName}」重新执行要素识别？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="智能文档处理" desc="发票 / 合同 / 凭证 / 报告要素识别：字段抽取准确率与识别状态跟踪">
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
            <NEmpty description="暂无识别任务" size="small" />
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
          <label>识别字段明细</label>
          <div v-if="detail.doc.fields.length" class="field-list">
            <div v-for="f in detail.doc.fields" :key="f.name" class="field-row">
              <div class="field-head">
                <span class="field-name">{{ f.name }}</span>
                <span class="num">{{ f.confidence }}%</span>
              </div>
              <div class="field-value">{{ f.value }}</div>
              <div class="conf-track"><div class="conf-fill" :style="{ width: `${f.confidence}%` }" /></div>
            </div>
          </div>
          <NEmpty v-else description="暂无字段，可点击重新识别" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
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
</style>

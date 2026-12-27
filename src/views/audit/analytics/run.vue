<script setup lang="ts">
// 20261225-chenweihua：FE-W06-06 模型运行与结果。运行记录、运行方式、命中与疑点数；发起运行（选模型+方式+参数，
// 内存追加记录）、结果抽屉（统计 + 命中明细，跳转疑点列表）、状态/模型筛选 + 分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { RUN_MODE_MAP, RUN_MODE_OPTIONS, RUN_STATUS_MAP, RUN_STATUS_OPTIONS } from '../demo/ext/analytics-core';
import type { AuditModel, ModelRun, RunMode, RunStatus } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsRun' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<ModelRun[]>([]);
const total = ref(0);
const models = ref<AuditModel[]>([]);

const query = reactive({
  keyword: '',
  status: null as string | null,
  modelId: null as string | null,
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

const modelOptions = computed(() => models.value.map(m => ({ label: m.name, value: m.id })));

function statusTagType(status: RunStatus): 'success' | 'error' | 'warning' | 'info' | 'default' {
  switch (status) {
    case 'DONE':
      return 'success';
    case 'FAILED':
      return 'error';
    case 'RUNNING':
      return 'info';
    case 'QUEUED':
      return 'warning';
    default:
      return 'default';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, modelList] = await Promise.all([
      analyticsCoreApi.run.page({
        keyword: query.keyword.trim() || undefined,
        status: query.status || undefined,
        modelId: query.modelId || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      analyticsCoreApi.model.list()
    ]);
    rows.value = page.rows;
    total.value = page.total;
    models.value = modelList;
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function resetQuery(): void {
  query.keyword = '';
  query.status = null;
  query.modelId = null;
  search();
}

// ---------------- 发起运行 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { modelId: '', runMode: 'MANUAL' as RunMode, paramSummary: '' }
});

function openRun(): void {
  modal.form = { modelId: models.value[0]?.id || '', runMode: 'MANUAL', paramSummary: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.modelId) {
    toastError('请选择要运行的模型');
    return;
  }
  modal.saving = true;
  try {
    await analyticsCoreApi.run.start({
      modelId: f.modelId,
      runMode: f.runMode,
      paramSummary: f.paramSummary.trim() || '默认参数'
    });
    toastOk('模型运行已发起，结果已写入运行记录');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 结果抽屉 ----------------

const detail = reactive({ show: false, item: null as ModelRun | null });

async function openDetail(item: ModelRun): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.run.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

type HitRow = ModelRun['hits'][number];

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出本次运行命中明细 CSV */
function exportHits(): void {
  const run = detail.item;
  if (!run) return;
  if (!run.hits.length) {
    toastError('本次运行暂无命中明细可导出');
    return;
  }
  const lines = [
    ['运行编号', '命中对象', '涉及金额(万元)', '命中原因'].map(csvCell).join(','),
    ...run.hits.map(hit => [run.code, hit.object, hit.amount, hit.reason].map(csvCell).join(','))
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `模型运行命中明细-${run.code}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${run.hits.length} 条命中明细`);
}

const columns = [
  { title: '运行编号', key: 'code', width: 120, render: (r: ModelRun) => h('span', { class: 'mono' }, r.code) },
  {
    title: '模型',
    key: 'modelName',
    minWidth: 140,
    render: (r: ModelRun) => h('span', { class: 'ellipsis', title: r.modelName }, r.modelName)
  },
  { title: '运行方式', key: 'runMode', width: 90, render: (r: ModelRun) => RUN_MODE_MAP[r.runMode] },
  {
    title: '参数摘要',
    key: 'paramSummary',
    minWidth: 160,
    render: (r: ModelRun) => h('span', { class: 'ellipsis', title: r.paramSummary }, r.paramSummary)
  },
  {
    title: '开始时间',
    key: 'startedAt',
    width: 140,
    render: (r: ModelRun) => h('span', { class: 'num' }, r.startedAt)
  },
  {
    title: '耗时(秒)',
    key: 'durationSec',
    width: 90,
    render: (r: ModelRun) => h('span', { class: 'num' }, r.durationSec || '-')
  },
  {
    title: '命中数',
    key: 'hitCount',
    width: 80,
    render: (r: ModelRun) => h('span', { class: 'num' }, String(r.hitCount))
  },
  {
    title: '疑点数',
    key: 'suspectCount',
    width: 80,
    render: (r: ModelRun) => h('span', { class: 'num' }, String(r.suspectCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ModelRun) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => RUN_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: ModelRun) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '结果')
  }
];

const hitColumns = [
  { title: '命中对象', key: 'object', minWidth: 140 },
  { title: '涉及金额(万元)', key: 'amount', width: 120, render: (r: HitRow) => h('span', { class: 'num' }, r.amount) },
  {
    title: '命中原因',
    key: 'reason',
    minWidth: 180,
    render: (r: HitRow) => h('span', { class: 'ellipsis', title: r.reason }, r.reason)
  }
];
</script>

<template>
  <AuditPage title="模型运行与结果" desc="按模型、项目或对象发起审计模型运算，查看命中统计与命中明细，疑点转入复核台账">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="模型名称 / 参数摘要 / 编号"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.modelId"
          size="small"
          placeholder="模型"
          clearable
          class="f-select"
          :options="modelOptions"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="RUN_STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openRun">发起运行</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="运行记录" extra="运行方式：手动 / 按项目 / 按对象 / 定时">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ModelRun) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的运行记录" size="small" />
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
    </PanelCard>

    <!-- 发起运行 -->
    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent title="发起模型运行" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              选择模型
              <i>*</i>
            </label>
            <NSelect v-model:value="modal.form.modelId" size="small" :options="modelOptions" />
          </div>
          <div class="f-row span2">
            <label>运行方式</label>
            <NSelect v-model:value="modal.form.runMode" size="small" :options="RUN_MODE_OPTIONS" />
          </div>
          <div class="f-row span2">
            <label>参数覆盖摘要</label>
            <NInput
              v-model:value="modal.form.paramSummary"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="如：金额阈值、时间区间、对象范围"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">发起运行</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 结果抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.modelName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ RUN_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ RUN_MODE_MAP[detail.item.runMode] }}</span>
          </div>
        </div>

        <div class="backtest-row">
          <div class="bt-item">
            <span class="bt-label">命中数</span>
            <span class="bt-value">{{ detail.item.hitCount }}</span>
          </div>
          <div class="bt-item">
            <span class="bt-label">疑点数</span>
            <span class="bt-value">{{ detail.item.suspectCount }}</span>
          </div>
          <div class="bt-item">
            <span class="bt-label">耗时(秒)</span>
            <span class="bt-value">{{ detail.item.durationSec || '-' }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>参数摘要</label>
          <p>{{ detail.item.paramSummary }}</p>
        </div>

        <div class="d-block">
          <label>命中明细</label>
          <NDataTable
            class="dt"
            :columns="hitColumns"
            :data="detail.item.hits"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: HitRow) => `${r.object}-${r.reason}`"
          >
            <template #empty>
              <NEmpty description="暂无命中明细" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="link-row">
          <NButton text type="primary" size="tiny" @click="router.push('/audit/analytics/doubt')">
            查看审计疑点列表
          </NButton>
          <NButton text type="primary" size="tiny" :disabled="!detail.item.hits.length" @click="exportHits">
            导出命中明细 CSV
          </NButton>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 230px;
}
.f-select {
  width: 150px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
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
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.backtest-row {
  display: flex;
  gap: 24px;
  margin-bottom: 12px;
}
.bt-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bt-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.bt-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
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
}
.link-row {
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
</style>

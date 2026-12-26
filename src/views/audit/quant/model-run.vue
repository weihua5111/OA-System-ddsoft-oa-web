<script setup lang="ts">
// 20261225-chenweihua：FE-W29-06 审计模型运算中心。模型列表 + 运行记录 + 命中明细抽屉（转疑点）+ 选中模型运行追加记录。
// 数据出口：quantAnalyticsApi.model。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantAnalyticsApi } from '../api/quant-analytics-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AuditModel, ModelHit, ModelIssue, ModelRun } from '../demo/ext/quant-analytics';

defineOptions({ name: 'QuantModelRun' });

const loading = ref(false);
const err = ref('');
const models = ref<AuditModel[]>([]);
const runs = ref<ModelRun[]>([]);
const issues = ref<ModelIssue[]>([]);
const filterModel = ref<string | null>(null);

const detail = reactive({ show: false, run: null as ModelRun | null, hits: [] as ModelHit[] });
const hitsLoading = ref(false);
const runningId = ref('');
const flaggingId = ref('');

const MODEL_STATUS: Record<AuditModel['status'], { label: string; tone: 'green' | 'neutral' }> = {
  ENABLE: { label: '启用', tone: 'green' },
  DISABLE: { label: '停用', tone: 'neutral' }
};
const RUN_STATUS: Record<ModelRun['status'], { label: string; type: 'success' | 'error' | 'info' }> = {
  SUCCESS: { label: '成功', type: 'success' },
  FAILED: { label: '失败', type: 'error' },
  RUNNING: { label: '运行中', type: 'info' }
};
const LEVEL_META: Record<string, { label: string; tone: 'red' | 'yellow' | 'green' }> = {
  HIGH: { label: '高', tone: 'red' },
  MEDIUM: { label: '中', tone: 'yellow' },
  LOW: { label: '低', tone: 'green' }
};

const modelOptions = computed(() => models.value.map(m => ({ label: `${m.code} · ${m.name}`, value: m.code })));
const filteredRuns = computed(() =>
  filterModel.value ? runs.value.filter(r => r.modelId === filterModel.value) : runs.value
);

async function loadModels(): Promise<void> {
  models.value = await quantAnalyticsApi.model.models();
}

async function loadRuns(): Promise<void> {
  runs.value = await quantAnalyticsApi.model.runs();
}

async function loadIssues(): Promise<void> {
  issues.value = await quantAnalyticsApi.model.issues();
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadModels(), loadRuns(), loadIssues()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

function modelName(code: string): string {
  return models.value.find(m => m.code === code)?.name || code;
}

async function runModel(m: AuditModel): Promise<void> {
  runningId.value = m.id;
  try {
    await quantAnalyticsApi.model.run(m.code);
    toastOk(`模型「${m.name}」运行完成，运行记录已追加`);
    await Promise.all([loadModels(), loadRuns()]);
  } catch (e) {
    toastError(e);
  } finally {
    runningId.value = '';
  }
}

async function openDetail(r: ModelRun): Promise<void> {
  detail.run = r;
  detail.hits = [];
  detail.show = true;
  hitsLoading.value = true;
  try {
    detail.hits = await quantAnalyticsApi.model.hits(r.id);
  } catch (e) {
    toastError(e);
  } finally {
    hitsLoading.value = false;
  }
}

async function flagHit(hit: ModelHit): Promise<void> {
  flaggingId.value = hit.id;
  try {
    await quantAnalyticsApi.model.flagToIssue(hit.id);
    toastOk('已转为疑点，进入疑点台账复核');
    await Promise.all([loadIssues(), loadRuns()]);
    detail.hits = detail.hits.map(x => (x.id === hit.id ? { ...x, flaggedIssueId: `ISS-${hit.id}` } : x));
  } catch (e) {
    toastError(e);
  } finally {
    flaggingId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前运行的命中明细 CSV */
function exportHits(): void {
  if (!detail.hits.length) {
    toastError('当前运行暂无命中明细可导出');
    return;
  }
  const lines = [
    ['命中对象', '对象类型', '命中规则', '金额(元)', '得分', '备注', '转疑点'].map(csvCell).join(','),
    ...detail.hits.map(hit =>
      [
        hit.objectName,
        hit.objectType,
        hit.ruleHit,
        hit.amount,
        hit.score,
        hit.note,
        hit.flaggedIssueId ? `已转 ${hit.flaggedIssueId}` : '未转'
      ]
        .map(csvCell)
        .join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `模型命中明细-${detail.run?.id || 'run'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${detail.hits.length} 条命中明细`);
}

function fmtAmount(v: number): string {
  return v.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

const modelColumns = [
  {
    title: '模型名称',
    key: 'name',
    minWidth: 220,
    render: (m: AuditModel) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-main' }, m.name),
        h('div', { class: 'cell-sub' }, `${m.code} · ${m.description}`)
      ])
  },
  { title: '模型类型', key: 'type', width: 120 },
  { title: '版本', key: 'version', width: 90, render: (m: AuditModel) => h('span', { class: 'num' }, m.version) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (m: AuditModel) => h(LightTag, { tone: MODEL_STATUS[m.status].tone, text: MODEL_STATUS[m.status].label })
  },
  {
    title: '命中数',
    key: 'hitCount',
    width: 90,
    render: (m: AuditModel) => h('span', { class: 'num' }, String(m.hitCount))
  },
  {
    title: '最近运行',
    key: 'lastRunAt',
    width: 150,
    render: (m: AuditModel) => h('span', { class: 'num' }, m.lastRunAt || '-')
  },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (m: AuditModel) =>
      m.status === 'ENABLE'
        ? h(
            NPopconfirm,
            { onPositiveClick: () => runModel(m) },
            {
              trigger: () =>
                h(
                  NButton,
                  { text: true, type: 'primary', size: 'tiny', loading: runningId.value === m.id },
                  () => '运行'
                ),
              default: () => `确认立即运行模型「${m.name}」？运行记录将追加到下方记录表。`
            }
          )
        : h('span', { class: 'ops-done' }, '已停用')
  }
];

const runColumns = [
  {
    title: '模型',
    key: 'modelId',
    minWidth: 180,
    render: (r: ModelRun) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-main' }, modelName(r.modelId)),
        h('div', { class: 'cell-sub' }, r.id)
      ])
  },
  { title: '运行时间', key: 'ranAt', width: 150, render: (r: ModelRun) => h('span', { class: 'num' }, r.ranAt) },
  {
    title: '耗时(秒)',
    key: 'durationSec',
    width: 90,
    render: (r: ModelRun) => h('span', { class: 'num' }, String(r.durationSec))
  },
  {
    title: '命中数',
    key: 'hitCount',
    width: 80,
    render: (r: ModelRun) => h('span', { class: 'num' }, String(r.hitCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ModelRun) =>
      h(NTag, { size: 'small', bordered: false, type: RUN_STATUS[r.status].type }, () => RUN_STATUS[r.status].label)
  }
];

function runRowProps(r: ModelRun): Record<string, unknown> {
  return { class: 'row-link', onClick: () => openDetail(r) };
}

const issueColumns = [
  {
    title: '疑点事项',
    key: 'title',
    minWidth: 180,
    render: (i: ModelIssue) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-main' }, i.title),
        h('div', { class: 'cell-sub' }, i.id)
      ])
  },
  {
    title: '来源',
    key: 'sourceType',
    width: 80,
    render: (i: ModelIssue) => (i.sourceType === 'MODEL' ? '模型命中' : '流程挖掘')
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (i: ModelIssue) => h(LightTag, { tone: LEVEL_META[i.level].tone, text: LEVEL_META[i.level].label })
  },
  {
    title: '转入时间',
    key: 'createdAt',
    width: 150,
    render: (i: ModelIssue) => h('span', { class: 'num' }, i.createdAt)
  }
];

const hitColumns = [
  {
    title: '命中对象',
    key: 'objectName',
    minWidth: 180,
    render: (hit: ModelHit) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-main' }, hit.objectName),
        h('div', { class: 'cell-sub' }, `${hit.objectType} · ${hit.ruleHit}`)
      ])
  },
  {
    title: '金额(元)',
    key: 'amount',
    width: 110,
    render: (hit: ModelHit) => h('span', { class: 'num' }, fmtAmount(hit.amount))
  },
  { title: '得分', key: 'score', width: 70, render: (hit: ModelHit) => h('span', { class: 'num' }, String(hit.score)) },
  {
    title: '命中规则',
    key: 'note',
    minWidth: 160,
    render: (hit: ModelHit) => h('div', { class: 'ellipsis', title: hit.note }, hit.note)
  },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (hit: ModelHit) =>
      hit.flaggedIssueId
        ? h('span', { class: 'ops-done' }, '已转疑点')
        : h(
            NPopconfirm,
            { onPositiveClick: () => flagHit(hit) },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    type: 'primary',
                    size: 'tiny',
                    loading: flaggingId.value === hit.id
                  },
                  () => '转疑点'
                ),
              default: () => '确认将该命中条目转为疑点并进入复核台账？'
            }
          )
  }
];
</script>

<template>
  <AuditPage title="审计模型运算中心" desc="审计规则/预测模型的运行管理：模型目录、运行记录、命中明细与转疑点跟踪">
    <template #actions>
      <NSelect
        v-model:value="filterModel"
        size="small"
        class="filter-select"
        placeholder="全部模型"
        clearable
        :options="modelOptions"
      />
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="模型目录" extra="停用模型不可执行运行；命中数为累计命中明细条数">
        <NDataTable
          class="dt"
          :columns="modelColumns"
          :data="models"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditModel) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无审计模型" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <section class="grid-2">
        <PanelCard title="运行记录" extra="按运行时间倒序，点击记录查看命中明细">
          <NDataTable
            class="dt"
            :columns="runColumns"
            :data="filteredRuns"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ModelRun) => r.id"
            :row-props="runRowProps"
          >
            <template #empty>
              <NEmpty description="暂无运行记录" size="small" />
            </template>
          </NDataTable>
        </PanelCard>

        <PanelCard title="转疑点跟踪" extra="由模型命中或流程挖掘偏差转入的疑点事项">
          <NDataTable
            class="dt"
            :columns="issueColumns"
            :data="issues"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ModelIssue) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无转疑点记录" size="small" />
            </template>
          </NDataTable>
        </PanelCard>
      </section>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="680" placement="right">
      <NDrawerContent v-if="detail.run" closable :title="`运行记录 ${detail.run.id}`">
        <div class="d-head">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="RUN_STATUS[detail.run.status].type">
              {{ RUN_STATUS[detail.run.status].label }}
            </NTag>
            <span>模型 {{ modelName(detail.run.modelId) }}</span>
            <span>运行时间 {{ detail.run.ranAt }}</span>
          </div>
          <div class="d-score">
            <b class="d-score-v">{{ detail.run.hitCount }}</b>
            <span class="d-score-k">命中条目</span>
          </div>
        </div>

        <div class="d-kv">
          <div class="d-kv-item">
            <label>运行耗时</label>
            <span>{{ detail.run.durationSec }} 秒</span>
          </div>
          <div class="d-kv-item">
            <label>备注</label>
            <span>{{ detail.run.remark }}</span>
          </div>
        </div>

        <div class="hits-bar">
          <span class="hits-title">命中明细（{{ detail.hits.length }}）</span>
          <NButton size="tiny" ghost type="primary" :disabled="!detail.hits.length" @click="exportHits">
            导出命中 CSV
          </NButton>
        </div>
        <NSpin :show="hitsLoading">
          <NDataTable
            class="dt"
            :columns="hitColumns"
            :data="detail.hits"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ModelHit) => r.id"
          >
            <template #empty>
              <NEmpty :description="hitsLoading ? '命中明细加载中…' : '该运行暂无命中明细'" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.filter-select {
  width: 260px;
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
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.row-link) {
  cursor: pointer;
}
.dt :deep(.n-data-table-tr.row-link:hover .n-data-table-td) {
  background: var(--pv-fill);
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  white-space: nowrap;
}
.dt :deep(.ops-done) {
  font-size: 12px;
  color: var(--pv-muted);
}
.d-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-score {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
.d-score-v {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.d-score-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.d-kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.hits-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.hits-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-kv-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 13px;
  color: var(--pv-text);
}
.d-kv-item label {
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

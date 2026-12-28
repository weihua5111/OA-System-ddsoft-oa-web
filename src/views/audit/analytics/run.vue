<script setup lang="ts">
// 20261225-chenweihua：FE-W06-06 模型运行与结果。运行记录、运行方式、命中与疑点数；发起运行（选模型+方式+参数，
// 内存追加记录）、结果抽屉（统计 + 命中明细，跳转疑点列表）、状态/模型筛选 + 分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete, useC08Traces } from '../demo/ext/depth-C08';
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
    rows.value = c08FilterDeleted('analytics.run', page.rows || []);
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
const { removingId, removeOne } = useC08Delete('analytics.run', load, {
  entityLabel: '运行记录',
  closeDetail: () => {
    detail.show = false;
  }
});
const { traces: detailTraces, refresh: refreshTraces } = useC08Traces('analytics.run');

type HitRow = ModelRun['hits'][number] & { _rk: string };
const hitRows = ref<HitRow[]>([]);
const hitForm = reactive({ show: false, object: '', amount: 0, reason: '' });
let hitSeq = 0;
function nextHitKey(): string {
  hitSeq += 1;
  return `hit-${Date.now()}-${hitSeq}`;
}

function syncHitStats(): void {
  if (detail.item) {
    detail.item.hits = hitRows.value;
    detail.item.hitCount = hitRows.value.length;
  }
}

function openHitForm(): void {
  hitForm.object = '';
  hitForm.amount = 0;
  hitForm.reason = '';
  hitForm.show = true;
}

function addHit(): void {
  if (!hitForm.object.trim()) {
    toastError('请填写命中对象');
    return;
  }
  if (!Number.isFinite(hitForm.amount) || hitForm.amount < 0) {
    toastError('涉及金额需为不小于 0 的数字（万元）');
    return;
  }
  if (!hitForm.reason.trim()) {
    toastError('请填写命中原因');
    return;
  }
  hitRows.value.push({
    object: hitForm.object.trim(),
    amount: hitForm.amount,
    reason: hitForm.reason.trim(),
    _rk: nextHitKey()
  });
  syncHitStats();
  hitForm.show = false;
  toastOk('命中明细已登记（演示内存态，刷新复位）');
}

function removeHit(index: number): void {
  hitRows.value.splice(index, 1);
  syncHitStats();
  toastOk('命中明细已移除（演示内存态）');
}

async function openDetail(item: ModelRun): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.run.detail(item.id);
    hitRows.value = (detail.item.hits || []).map(hit => ({ ...hit, _rk: nextHitKey() }));
    detail.show = true;
    refreshTraces(item.id);
  } catch (e) {
    toastError(e);
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出本次运行命中明细 CSV */
function exportHits(): void {
  const run = detail.item;
  if (!run) return;
  if (!hitRows.value.length) {
    toastError('本次运行暂无命中明细可导出');
    return;
  }
  const lines = [
    ['运行编号', '命中对象', '涉及金额(万元)', '命中原因'].map(csvCell).join(','),
    ...hitRows.value.map(hit => [run.code, hit.object, hit.amount, hit.reason].map(csvCell).join(','))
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
  toastOk(`已导出 ${hitRows.value.length} 条命中明细`);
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
    width: 150,
    fixed: 'right' as const,
    render: (r: ModelRun) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '结果'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.code) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除运行记录「${r.code}」？演示内存态，刷新复位。`
          }
        )
      ])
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
  },
  {
    title: '操作',
    key: 'hitOps',
    width: 70,
    render: (_r: HitRow, index: number) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeHit(index) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '移除'),
          default: () => '确认移除该条命中明细？'
        }
      )
  }
];
// 20261227 L2-A：模型运行记录编辑演示内存态收口（发起运行与命中登记沿用既有逻辑）
const runModeOptions = [
  { label: '手动运行', value: 'MANUAL' },
  { label: '按项目', value: 'BY_PROJECT' },
  { label: '按对象', value: 'BY_OBJECT' },
  { label: '计划调度', value: 'SCHEDULED' }
];
const runStatusOptions = [
  { label: '排队中', value: 'QUEUED' },
  { label: '运行中', value: 'RUNNING' },
  { label: '已完成', value: 'DONE' },
  { label: '失败', value: 'FAILED' }
];
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA
} = useGapAForm<ModelRun>(rows, {
  label: '模型运行记录',
  idPrefix: 'DA-RUN',
  fields: [
    { key: 'modelName', label: '模型名称', required: true, span: true },
    { key: 'runMode', label: '运行方式', type: 'select', options: runModeOptions },
    { key: 'status', label: '状态', type: 'select', options: runStatusOptions },
    { key: 'durationSec', label: '耗时(秒)', type: 'number', min: 0 },
    { key: 'paramSummary', label: '参数摘要', type: 'textarea', span: true }
  ],
  optionLabel: row => `${row.code} ${row.modelName}`,
  toForm: row => ({
    modelName: row.modelName,
    runMode: row.runMode,
    status: row.status,
    durationSec: row.durationSec,
    paramSummary: row.paramSummary
  }),
  toPatch: values => ({
    modelName: String(values.modelName ?? ''),
    runMode: values.runMode as ModelRun['runMode'],
    status: values.status as ModelRun['status'],
    durationSec: Number(values.durationSec) || 0,
    paramSummary: String(values.paramSummary ?? '')
  })
});
</script>

<template>
  <AuditPage title="模型运行与结果" desc="按模型、项目或对象发起审计模型运算，查看命中统计与命中明细，疑点转入复核台账">
    <PageAiAdvice page-key="analytics/run" />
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
            <NEmpty description="暂无符合条件的运行记录，可发起模型运行" size="small">
              <NButton size="small" type="primary" @click="openRun">发起运行</NButton>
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
          <div class="sub-head">
            <label>命中明细（{{ hitRows.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openHitForm">手工登记命中</NButton>
          </div>
          <NDataTable
            class="dt"
            :columns="hitColumns"
            :data="hitRows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: HitRow) => r._rk"
          >
            <template #empty>
              <NEmpty description="暂无命中明细，可手工登记或重新运行模型" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="d-block">
          <div class="sub-head"><span>操作留痕</span></div>
          <div v-if="!detailTraces.length" class="trace-empty">暂无本会话操作留痕</div>
          <div v-for="t in detailTraces" :key="t.at + t.action" class="trace-row">
            <span class="trace-time">{{ t.at }}</span>
            <span class="trace-action">{{ t.action }}</span>
            <span class="trace-note">{{ t.note }}</span>
            <span class="trace-operator">{{ t.operator }}</span>
          </div>
        </div>

        <div class="link-row">
          <NButton text type="primary" size="tiny" @click="router.push('/audit/analytics/doubt')">
            查看审计疑点列表
          </NButton>
          <NButton text type="primary" size="tiny" :disabled="!hitRows.length" @click="exportHits">
            导出命中明细 CSV
          </NButton>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NPopconfirm @positive-click="detail.item && removeOne(detail.item.id, detail.item.code)">
              <template #trigger>
                <NButton size="small" type="error" ghost :disabled="!detail.item">删除记录</NButton>
              </template>
              确认删除该运行记录？演示内存态，刷新复位。
            </NPopconfirm>
            <NButton size="small" type="primary" @click="openRun">再次发起运行</NButton>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 手工登记命中明细 -->
    <NDrawer v-model:show="hitForm.show" :width="440" placement="right">
      <NDrawerContent title="手工登记命中明细" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              命中对象
              <i>*</i>
            </label>
            <NInput v-model:value="hitForm.object" size="small" placeholder="如：某供应商 / 某项目 / 某账户" />
          </div>
          <div class="f-row span2">
            <label>
              涉及金额（万元）
              <i>*</i>
            </label>
            <NInputNumber
              v-model:value="hitForm.amount"
              size="small"
              :min="0"
              :show-button="false"
              class="full-width"
            />
          </div>
          <div class="f-row span2">
            <label>
              命中原因
              <i>*</i>
            </label>
            <NInput
              v-model:value="hitForm.reason"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="说明命中规则与异常事实"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="hitForm.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="addHit">保存明细</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：运行记录编辑（演示内存态，刷新复位） -->
    <GapAToolbar
      label="模型运行记录"
      :options="gapAOptions"
      v-model:selected-id="gapASelectedId"
      :show-create="false"
      :show-delete="false"
      edit-text="编辑运行记录"
      @edit="openGapAEdit"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑模型运行记录"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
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

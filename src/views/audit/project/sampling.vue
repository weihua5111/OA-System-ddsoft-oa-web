<script setup lang="ts">
// 20261225-chenweihua：FE-G1-10 审计抽样。
// 抽样总体、总体规模（笔数 / 金额万元）、抽样方法、样本量、置信水平、重要性水平、可容忍误差、样本结果；
// 生成抽样（内存计算样本量）、登记结果、详情抽屉，与审计程序互链。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBRowOps from '../components/gap/gapB-RowOps.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { SAMPLE_METHOD_MAP, SAMPLE_RESULT_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditProject, SampleMethod, SampleRecord, SampleResult } from '../demo/ext/project-ext';

defineOptions({ name: 'AuditProjectSampling' });

// B 批：行内编辑/删除宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const METHOD_OPTIONS = (Object.keys(SAMPLE_METHOD_MAP) as SampleMethod[]).map(k => ({
  label: SAMPLE_METHOD_MAP[k],
  value: k
}));
const RESULT_OPTIONS = (Object.keys(SAMPLE_RESULT_MAP) as SampleResult[]).map(k => ({
  label: SAMPLE_RESULT_MAP[k],
  value: k
}));

// B 批：抽样记录内存态编辑字段（删除由 GapBCrudHost 承载，刷新复位）
const gapBFields: GapBField[] = [
  { key: 'code', label: '样本编号', required: true },
  { key: 'population', label: '抽样总体', required: true, span: 2 },
  { key: 'programCode', label: '关联程序编号' },
  { key: 'method', label: '抽样方法', type: 'select', options: METHOD_OPTIONS },
  { key: 'popSize', label: '总体规模(笔)', type: 'number', min: 0 },
  { key: 'popAmount', label: '总体金额(万元)', type: 'number', min: 0 },
  { key: 'sampleSize', label: '样本量', type: 'number', min: 1 },
  { key: 'confidence', label: '置信水平(%)', type: 'number', min: 0, max: 100 },
  { key: 'materiality', label: '重要性(万元)', type: 'number', min: 0 },
  { key: 'tolerable', label: '可容忍误差(万元)', type: 'number', min: 0 },
  { key: 'sampler', label: '抽样人' }
];

function resultTagType(r: SampleResult): 'success' | 'warning' | 'error' {
  if (r === 'ALL_OK') return 'success';
  if (r === 'PARTIAL') return 'warning';
  return 'error';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<SampleRecord[]>([]);
const programs = ref<Array<{ code: string; name: string }>>([]);

const stats = computed(() => ({
  total: rows.value.length,
  ok: rows.value.filter(s => s.result === 'ALL_OK').length,
  partial: rows.value.filter(s => s.result === 'PARTIAL').length,
  major: rows.value.filter(s => s.result === 'MAJOR').length
}));

function confidenceBase(confidence: number): number {
  if (confidence >= 99) return 30;
  if (confidence >= 95) return 25;
  return 15;
}

/** 内存样本量估算：总体 ≤25 全查；总体 >25 按置信水平取 10–30，关键事项上浮，且不超过总体。 */
function suggestSample(popSize: number, confidence: number): number {
  const pop = Number(popSize) || 0;
  if (pop <= 0) return 0;
  if (pop <= 25) return pop;
  return Math.min(pop, confidenceBase(confidence));
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.sample.list(pid);
    const pg = await projectApi.program.list(pid);
    programs.value = pg.map(p => ({ code: p.code, name: p.name }));
  } catch (e) {
    err.value = errText(e);
    project.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function go(path: string): void {
  router.push(path);
}

// ---------------- 生成抽样 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    population: '',
    popSize: 0,
    popAmount: 0,
    method: 'RANDOM' as SampleMethod,
    sampleSize: 0,
    confidence: 95,
    materiality: 0,
    tolerable: 0,
    programCode: ''
  }
});

function openCreate(): void {
  createModal.form = {
    population: '',
    popSize: 0,
    popAmount: 0,
    method: 'RANDOM',
    sampleSize: 0,
    confidence: 95,
    materiality: 0,
    tolerable: 0,
    programCode: ''
  };
  createModal.show = true;
}

function onPopSizeChange(): void {
  createModal.form.sampleSize = suggestSample(createModal.form.popSize, createModal.form.confidence);
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.population.trim()) {
    toastError('请填写抽样总体');
    return;
  }
  if (Number(createModal.form.popSize) <= 0) {
    toastError('总体规模必须大于 0');
    return;
  }
  if (
    Number(createModal.form.sampleSize) <= 0 ||
    Number(createModal.form.sampleSize) > Number(createModal.form.popSize)
  ) {
    toastError('样本量必须大于 0 且不超过总体规模');
    return;
  }
  createModal.saving = true;
  try {
    await projectApi.sample.create({ projectId: pid, ...createModal.form });
    toastOk('抽样已生成');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 结果登记 ----------------

const resultModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { result: 'ALL_OK' as SampleResult, note: '' }
});

function openResult(s: SampleRecord): void {
  resultModal.id = s.id;
  resultModal.form = { result: s.result, note: s.note };
  resultModal.show = true;
}

async function submitResult(): Promise<void> {
  if (resultModal.form.result !== 'ALL_OK' && !resultModal.form.note.trim()) {
    toastError('登记部分异常 / 重大异常时必须填写结果说明');
    return;
  }
  resultModal.saving = true;
  try {
    await projectApi.sample.registerResult(resultModal.id, resultModal.form.result, resultModal.form.note);
    toastOk('样本结果已登记');
    resultModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    resultModal.saving = false;
  }
}

const detail = reactive({ show: false, item: null as SampleRecord | null });

function openDetail(s: SampleRecord): void {
  detail.item = s;
  detail.show = true;
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('暂无抽样记录可导出');
    return;
  }
  downloadCsv(
    `审计抽样_${project.value?.code || pid}.csv`,
    [
      '样本编号',
      '抽样总体',
      '关联程序',
      '总体规模(笔)',
      '总体金额(万元)',
      '抽样方法',
      '样本量',
      '置信水平(%)',
      '重要性水平',
      '可容忍误差',
      '结果',
      '抽样人',
      '结果说明'
    ],
    rows.value.map(s => [
      s.code,
      s.population,
      s.programCode,
      s.popSize,
      s.popAmount,
      SAMPLE_METHOD_MAP[s.method],
      s.sampleSize,
      s.confidence,
      s.materiality,
      s.tolerable,
      SAMPLE_RESULT_MAP[s.result],
      s.sampler,
      s.note || ''
    ])
  );
  toastOk(`已导出 ${rows.value.length} 条抽样记录（CSV）`);
}

const sampleColumns = [
  { title: '样本编号', key: 'code', width: 120, render: (s: SampleRecord) => h('span', { class: 'mono' }, s.code) },
  {
    title: '抽样总体',
    key: 'population',
    minWidth: 200,
    render: (s: SampleRecord) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(s) }, () => s.population),
        h('div', { class: 'sub-text', title: s.programCode }, `关联程序 ${s.programCode || '—'}`)
      ])
  },
  {
    title: '总体规模',
    key: 'popSize',
    width: 130,
    render: (s: SampleRecord) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'num' }, `${s.popSize} 笔`),
        h('div', { class: 'sub-text' }, `${s.popAmount} 万元`)
      ])
  },
  { title: '抽样方法', key: 'method', width: 110, render: (s: SampleRecord) => SAMPLE_METHOD_MAP[s.method] },
  {
    title: '样本量',
    key: 'sampleSize',
    width: 90,
    align: 'right' as const,
    render: (s: SampleRecord) => h('span', { class: 'num' }, String(s.sampleSize))
  },
  {
    title: '置信水平',
    key: 'confidence',
    width: 90,
    align: 'right' as const,
    render: (s: SampleRecord) => h('span', { class: 'num' }, `${s.confidence}%`)
  },
  {
    title: '重要性水平',
    key: 'materiality',
    width: 110,
    align: 'right' as const,
    render: (s: SampleRecord) => h('span', { class: 'num' }, String(s.materiality))
  },
  {
    title: '可容忍误差',
    key: 'tolerable',
    width: 100,
    align: 'right' as const,
    render: (s: SampleRecord) => h('span', { class: 'num' }, String(s.tolerable))
  },
  {
    title: '结果',
    key: 'result',
    width: 100,
    render: (s: SampleRecord) =>
      h(NTag, { size: 'small', bordered: false, type: resultTagType(s.result) }, () => SAMPLE_RESULT_MAP[s.result])
  },
  { title: '抽样人', key: 'sampler', width: 90 },
  {
    title: '操作',
    key: 'ops',
    width: 286,
    render: (s: SampleRecord) =>
      h('div', { class: 'ops gapb-ops-cell' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(s) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openResult(s) }, () => '登记结果'),
        h(GapBRowOps, {
          row: s,
          editText: '编辑',
          deleteText: '删除',
          confirmTitle: `确认删除抽样记录「${s.code}」？删除仅作用于当前页面内存态，刷新后复位。`,
          onEdit: (x: SampleRecord) => gapBHost.value?.openEdit(x),
          onDelete: (x: SampleRecord) => gapBHost.value?.remove(x)
        })
      ])
  }
];
</script>

<template>
  <AuditPage title="审计抽样" desc="围绕审计程序确定抽样总体、抽样方法、样本量与置信水平，登记样本结果并与审计程序互链">
    <AiAdvice :advice="c04Advice('project/sampling')" page-key="project/sampling" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">生成抽样</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>
      <NEmpty v-else-if="!project && !loading" description="未找到对应项目" size="small">
        <NButton size="small" type="primary" @click="go('/audit/project/list')">返回项目列表</NButton>
      </NEmpty>

      <template v-else-if="project">
        <div class="stats">
          <div class="stat-card">
            <span class="stat-num">{{ stats.total }}</span>
            <span class="stat-label">抽样批次</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.ok }}</span>
            <span class="stat-label">全部合格</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.partial }}</span>
            <span class="stat-label">部分异常</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.major }}</span>
            <span class="stat-label">重大异常</span>
          </div>
        </div>

        <div class="card">
          <NDataTable
            class="dt"
            :columns="sampleColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: SampleRecord) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无抽样记录" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>

    <!-- 生成抽样 -->
    <NModal v-model:show="createModal.show" preset="card" title="生成审计抽样" style="width: 600px">
      <div class="form">
        <div class="f-row span2">
          <label>
            抽样总体
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.population" size="small" placeholder="如：大额资金支付凭证" />
        </div>
        <div class="f-row">
          <label>总体规模（笔）</label>
          <NInputNumber
            v-model:value="createModal.form.popSize"
            size="small"
            :min="1"
            style="width: 100%"
            @update:value="onPopSizeChange"
          />
        </div>
        <div class="f-row">
          <label>总体金额（万元）</label>
          <NInputNumber v-model:value="createModal.form.popAmount" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>抽样方法</label>
          <NSelect v-model:value="createModal.form.method" size="small" :options="METHOD_OPTIONS" />
        </div>
        <div class="f-row">
          <label>置信水平</label>
          <NSelect
            v-model:value="createModal.form.confidence"
            size="small"
            :options="[
              { label: '90%', value: 90 },
              { label: '95%', value: 95 },
              { label: '99%', value: 99 }
            ]"
          />
        </div>
        <div class="f-row">
          <label>样本量</label>
          <NInputNumber
            v-model:value="createModal.form.sampleSize"
            size="small"
            :min="1"
            :max="createModal.form.popSize || undefined"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>重要性水平（万元）</label>
          <NInputNumber v-model:value="createModal.form.materiality" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>可容忍误差（万元）</label>
          <NInputNumber v-model:value="createModal.form.tolerable" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>关联审计程序</label>
          <NSelect
            v-model:value="createModal.form.programCode"
            size="small"
            clearable
            :options="programs.map(p => ({ label: `${p.code} ${p.name}`, value: p.code }))"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">生成抽样</NButton>
        </div>
      </template>
    </NModal>

    <!-- 结果登记 -->
    <NModal v-model:show="resultModal.show" preset="card" title="登记样本结果" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>样本结果</label>
          <NSelect v-model:value="resultModal.form.result" size="small" :options="RESULT_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>结果说明</label>
          <NInput v-model:value="resultModal.form.note" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="resultModal.show = false">取消</NButton>
          <GapBConfirmButton
            size="small"
            type="primary"
            text="保存结果"
            title="确认提交样本结果？提交后结果将写入当前抽样记录（演示内存态，刷新后复位）。"
            @confirm="submitResult"
          />
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.population }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="resultTagType(detail.item.result)">
              {{ SAMPLE_RESULT_MAP[detail.item.result] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ SAMPLE_METHOD_MAP[detail.item.method] }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>总体规模</label>
            {{ detail.item.popSize }} 笔 / {{ detail.item.popAmount }} 万元
          </div>
          <div>
            <label>样本量</label>
            {{ detail.item.sampleSize }}
          </div>
          <div>
            <label>置信水平</label>
            {{ detail.item.confidence }}%
          </div>
          <div>
            <label>重要性水平</label>
            {{ detail.item.materiality }} 万元
          </div>
          <div>
            <label>可容忍误差</label>
            {{ detail.item.tolerable }} 万元
          </div>
          <div>
            <label>抽样人 / 日期</label>
            {{ detail.item.sampler }} · {{ detail.item.sampleDate }}
          </div>
        </div>
        <div class="d-block">
          <label>关联审计程序</label>
          <p>
            <button class="link" @click="go(`/audit/project/${pid}/programs`)">
              {{ detail.item.programCode || '未关联' }}
            </button>
          </p>
        </div>
        <div class="d-block">
          <label>结果说明</label>
          <p>{{ detail.item.note || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- B 批：编辑 / 删除抽样记录（内存态） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      :fields="gapBFields"
      id-prefix="SMP"
      title="抽样记录"
      edit-title="编辑抽样记录（演示）"
    />
  </AuditPage>
</template>

<style scoped>
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>

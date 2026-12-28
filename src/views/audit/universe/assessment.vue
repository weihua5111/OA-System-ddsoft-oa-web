<script setup lang="ts">
// 20261225-chenweihua：FE-W02-02 对象风险评估。
// 权重配置（5 维度，实时校验合计 100%）、批量评分表（1–5 分可编辑）、按风险分排序与 A/B/C/D 等级、
// 人工调整（必填理由，弹窗留痕）、定稿、Top N 推送年度计划建议池。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSpin, NTag, NText } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OBJ_CATEGORY_MAP } from '../demo/ext/planning-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AssessRow, AssessWeight, ObjGrade } from '../demo/ext/planning-ext';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { gapAId, useGapAForm } from '../components/gap/gapA-kit';

defineOptions({ name: 'AuditUniverseAssessment' });

const GRADE_MAP: Record<ObjGrade, string> = { A: '低风险', B: '中低风险', C: '中高风险', D: '高风险' };

function gradeTagType(g: ObjGrade): 'success' | 'info' | 'warning' | 'error' {
  if (g === 'D') return 'error';
  if (g === 'C') return 'warning';
  if (g === 'B') return 'info';
  return 'success';
}

const loading = ref(false);
const err = ref('');
const weights = ref<AssessWeight[]>([]);
const rows = ref<AssessRow[]>([]);
const finalized = ref(false);

const weightSum = computed(() => weights.value.reduce((a, w) => a + (Number(w.weight) || 0), 0));
const weightsValid = computed(() => weightSum.value === 100);

const sortedRows = computed(() => [...rows.value].sort((a, b) => b.score - a.score));
const topN = computed(() => sortedRows.value.filter(r => r.pushed).length);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [w, r] = await Promise.all([planningApi.assess.weights(), planningApi.assess.rows()]);
    weights.value = w;
    rows.value = r;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function saveWeights(): Promise<void> {
  try {
    await planningApi.assess.saveWeights(weights.value);
    toastOk('权重已保存');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function onFactor(row: AssessRow, index: number, value: number): Promise<void> {
  try {
    await planningApi.assess.setFactor(row.objectId, index, value);
    row.factors[index] = Math.min(5, Math.max(1, Number(value) || 1));
    // 演示态重算后回读分数
    const fresh = await planningApi.assess.rows();
    rows.value = fresh;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 人工调整 ----------------

const adjustModal = reactive({ show: false, objectId: '', objectName: '', reason: '' });

function openAdjust(row: AssessRow): void {
  adjustModal.objectId = row.objectId;
  adjustModal.objectName = row.objectName;
  adjustModal.reason = '';
  adjustModal.show = true;
}

async function submitAdjust(): Promise<void> {
  if (!adjustModal.reason.trim()) {
    toastError('人工调整必须填写理由');
    return;
  }
  try {
    await planningApi.assess.applyAdjust(adjustModal.objectId, adjustModal.reason);
    toastOk('人工调整已留痕');
    adjustModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function pushOne(row: AssessRow): Promise<void> {
  try {
    const res = await planningApi.assess.pushPool(row.objectId);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function pushTopN(n: number): Promise<void> {
  if (!weightsValid.value) {
    toastError('权重合计未达 100%，不能批量推送');
    return;
  }
  const targets = sortedRows.value.filter(r => !r.pushed).slice(0, n);
  if (!targets.length) {
    toastOk('建议池已无待推送对象');
    return;
  }
  try {
    await Promise.all(targets.map(t => planningApi.assess.pushPool(t.objectId)));
    toastOk(`已按风险分前 ${targets.length} 名推送至建议池`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function finalize(): Promise<void> {
  if (!weightsValid.value) {
    toastError('权重合计未达 100%，不能定稿');
    return;
  }
  try {
    await planningApi.assess.finalize();
    finalized.value = true;
    toastOk('评估已定稿，结果可用于年度计划编排');
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!sortedRows.value.length) {
    toastError('暂无评估结果可导出');
    return;
  }
  downloadCsv(
    '审计对象风险评估.csv',
    [
      '审计对象',
      '责任人',
      '类别',
      ...weights.value.map(w => w.label),
      '风险分',
      '等级',
      '是否已入建议池',
      '人工调整理由'
    ],
    sortedRows.value.map(r => [
      r.objectName,
      r.ownerName,
      OBJ_CATEGORY_MAP[r.category],
      ...r.factors,
      r.score,
      GRADE_MAP[r.grade],
      r.pushed ? '是' : '否',
      r.adjustedReason || ''
    ])
  );
  toastOk(`已导出 ${sortedRows.value.length} 条评估结果（CSV）`);
}

const columns = computed(() => [
  {
    title: '审计对象',
    key: 'objectName',
    minWidth: 180,
    render: (row: AssessRow) =>
      h('div', [
        h('div', { class: 'obj-name' }, row.objectName),
        h('div', { class: 'sub-text' }, `${row.ownerName}${row.required ? ' · 必审' : ''}`)
      ])
  },
  { title: '类别', key: 'category', width: 90, render: (row: AssessRow) => OBJ_CATEGORY_MAP[row.category] },
  ...weights.value.map((w, i) => ({
    title: w.label,
    key: `factor-${w.key}`,
    width: 86,
    align: 'center' as const,
    render: (row: AssessRow) =>
      h('div', { class: 'num-cell' }, [
        h(NInputNumber, {
          value: row.factors[i],
          size: 'tiny',
          min: 1,
          max: 5,
          precision: 0,
          class: 'factor-input',
          'onUpdate:value': (v: number | null) => onFactor(row, i, Number(v) || 1)
        })
      ])
  })),
  {
    title: '风险分',
    key: 'score',
    width: 90,
    render: (row: AssessRow) => h('span', { class: 'score-num' }, row.score)
  },
  {
    title: '等级',
    key: 'grade',
    width: 100,
    render: (row: AssessRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: gradeTagType(row.grade) }, () => GRADE_MAP[row.grade])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (row: AssessRow) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAdjust(row) }, () => '人工调整'),
        h(
          NPopconfirm,
          { onPositiveClick: () => pushOne(row) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'primary', size: 'tiny', disabled: row.pushed }, () =>
                row.pushed ? '已入池' : '推送建议池'
              ),
            default: () => `确认将审计对象「${row.objectName}」推送至年度计划建议池？`
          }
        )
      ])
  }
]);
// 20261227 L2-A：评估对象台账新增/编辑/删除演示内存态（评分、调整、定稿与推送流程不变，刷新复位）
const gapCategoryOptions = (Object.keys(OBJ_CATEGORY_MAP) as AssessRow['category'][]).map(k => ({
  label: OBJ_CATEGORY_MAP[k],
  value: k
}));
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  editingId: gapAEditingId,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openCreate: openGapACreate,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<AssessRow>(rows, {
  label: '评估对象',
  idPrefix: 'UNIV-ASSESS',
  fields: [
    { key: 'objectName', label: '对象名称', required: true, span: true },
    { key: 'ownerName', label: '责任部门/人' },
    { key: 'category', label: '对象类别', type: 'select', options: gapCategoryOptions },
    {
      key: 'required',
      label: '是否必审',
      type: 'select',
      options: [
        { label: '必审', value: 'true' },
        { label: '非必审', value: 'false' }
      ]
    }
  ],
  optionLabel: row => row.objectName,
  toForm: row => ({
    objectName: row.objectName,
    ownerName: row.ownerName,
    category: row.category,
    required: row.required ? 'true' : 'false'
  }),
  build: values =>
    ({
      objectId: gapAId('UNIV-ASSESS'),
      factors: [],
      score: 0,
      grade: 'C' as ObjGrade,
      adjusted: false,
      adjustedReason: '',
      pushed: false,
      objectName: String(values.objectName ?? ''),
      category: (values.category as AssessRow['category']) || 'UNIT',
      ownerName: String(values.ownerName ?? ''),
      required: values.required === 'true'
    }) as AssessRow,
  toPatch: values => ({
    objectName: String(values.objectName ?? ''),
    ownerName: String(values.ownerName ?? ''),
    category: (values.category as AssessRow['category']) || 'UNIT',
    required: values.required === 'true'
  })
});
</script>

<template>
  <AuditPage
    title="对象风险评估"
    desc="按维度权重对审计对象打分，形成风险分与 A/B/C/D 等级；定稿后高风险对象进入年度计划建议池"
  >
    <AiAdvice :advice="c04Advice('universe/assessment')" page-key="universe/assessment" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="pushTopN(5)">
        <template #trigger>
          <NButton size="small" :disabled="!weightsValid">推送 Top5 至建议池</NButton>
        </template>
        确认按当前风险分将前 5 名未入池对象批量推送至年度计划建议池？
      </NPopconfirm>
      <NPopconfirm @positive-click="finalize">
        <template #trigger>
          <NButton size="small" type="primary" :disabled="!weightsValid || finalized">
            {{ finalized ? '已定稿' : '定稿评估结果' }}
          </NButton>
        </template>
        确认定稿本次对象风险评估？定稿后结果将用于年度审计计划编排，如需调整须走人工调整留痕。
      </NPopconfirm>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <PanelCard title="评估维度权重" :extra="`当前合计 ${weightSum}%`">
        <div class="weight-grid">
          <div v-for="w in weights" :key="w.key" class="weight-row">
            <span class="weight-label">{{ w.label }}</span>
            <NInputNumber
              v-model:value="w.weight"
              size="small"
              :min="0"
              :max="100"
              :precision="0"
              class="weight-input"
            />
            <span class="weight-unit">%</span>
          </div>
          <NEmpty v-if="!weights.length" description="暂无评估维度权重" size="small" />
        </div>
        <div class="weight-foot">
          <NText :type="weightsValid ? 'success' : 'error'">
            {{
              weightsValid ? '权重合计 100%，可评分与定稿' : `权重合计 ${weightSum}%，须等于 100% 后方可定稿 / 批量推送`
            }}
          </NText>
          <NButton size="small" :disabled="!weightsValid" @click="saveWeights">保存权重</NButton>
        </div>
      </PanelCard>

      <PanelCard title="批量评分表" :extra="`已入建议池 ${topN} 项 · 按风险分降序`">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="sortedRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1080"
          :row-key="(row: AssessRow) => row.objectId"
        >
          <template #empty>
            <NEmpty description="暂无评估对象" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <NModal v-model:show="adjustModal.show" preset="card" title="人工调整风险评级" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>调整对象</label>
          <span class="ro">{{ adjustModal.objectName }}</span>
        </div>
        <div class="f-row span2">
          <label>
            调整理由
            <i>*</i>
          </label>
          <NInput
            v-model:value="adjustModal.reason"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明人工上调 / 下调风险评级的依据，必填留痕"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="adjustModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitAdjust">确认调整</NButton>
        </div>
      </template>
    </NModal>
    <!-- 20261227 L2-A：评估对象维护（演示内存态，刷新复位；定稿/推送确认保持原逻辑） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="评估对象"
      :options="gapAOptions"
      create-text="新增评估对象"
      edit-text="编辑对象"
      delete-text="删除对象"
      confirm-text="确认删除选中的评估对象？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有评分、调整与定稿记录。"
      @create="openGapACreate"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      :title="gapAEditingId ? '编辑评估对象' : '新增评估对象'"
      :fields="gapAFields"
      :model="gapAModel"
      :submit-text="gapAEditingId ? '保存修改' : '新增对象'"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.weight-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px 16px;
}
.weight-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.weight-label {
  flex: 1 1 auto;
  min-width: 0;
}
.weight-input {
  width: 96px;
}
.weight-unit {
  color: var(--pv-muted);
}
.weight-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.num-cell,
.dt :deep(.num-cell) {
  text-align: center;
}
.factor-input,
.dt :deep(.factor-input) {
  width: 72px;
}
.score-num,
.dt :deep(.score-num) {
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.obj-name,
.dt :deep(.obj-name) {
  color: var(--pv-text);
}
.sub-text,
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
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
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.ro {
  color: var(--pv-text);
  font-weight: 500;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

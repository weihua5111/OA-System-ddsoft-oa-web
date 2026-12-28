<script setup lang="ts">
// 20261225-chenweihua：FE-W21-04 内部质量评估：项目列表（年度/等级筛选分页）+ 维度得分条 + 详情抽屉 + 发起评估 / 录入结果。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { qmsCoreApi } from '../api/qms-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import { IAQ_GRADE_MAP, IAQ_GRADE_OPTIONS, IAQ_STATUS_MAP } from '../demo/ext/qms-core';
import type { IaqDimension, QmsIaqAssessment } from '../demo/ext/qms-core';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditQmsIaq' });

const DIMENSIONS: Array<{ key: keyof IaqDimension; label: string }> = [
  { key: 'scheme', label: '方案设计' },
  { key: 'workpaper', label: '底稿规范' },
  { key: 'report', label: '报告质量' },
  { key: 'tracking', label: '整改跟踪' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<QmsIaqAssessment[]>([]);
const total = ref(0);
const selected = ref<QmsIaqAssessment | null>(null);
const detail = ref<QmsIaqAssessment | null>(null);

const query = reactive({
  keyword: '',
  year: null as number | null,
  grade: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => `共 ${total.value} 条`);
const yearOptions = [
  { label: '2026 年度', value: 2026 },
  { label: '2025 年度', value: 2025 }
];

function gradeType(g: QmsIaqAssessment['grade']): 'success' | 'default' | 'warning' {
  if (g === 'A') return 'success';
  if (g === 'C') return 'warning';
  return 'default';
}
function statusType(s: QmsIaqAssessment['status']): 'success' | 'warning' | 'default' {
  if (s === 'DONE') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  return 'default';
}

function dimList(item: QmsIaqAssessment): Array<{ label: string; value: number }> {
  return DIMENSIONS.map(d => ({ label: d.label, value: item.dimensions[d.key] }));
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (row: QmsIaqAssessment) => h('span', { class: 'mono' }, row.code) },
  { title: '项目名称', key: 'projectName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '被评估部门',
    key: 'dept',
    width: 130,
    render: (row: QmsIaqAssessment) => h('span', { class: 'nowrap' }, row.dept)
  },
  {
    title: '评估人',
    key: 'evaluator',
    width: 100,
    render: (row: QmsIaqAssessment) => h('span', { class: 'nowrap' }, row.evaluator)
  },
  {
    title: '得分',
    key: 'score',
    width: 70,
    render: (row: QmsIaqAssessment) => h('span', { class: 'num' }, row.score || '-')
  },
  {
    title: '等级',
    key: 'grade',
    width: 80,
    render: (row: QmsIaqAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: gradeType(row.grade) }, () => IAQ_GRADE_MAP[row.grade])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row: QmsIaqAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusType(row.status) }, () => IAQ_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (row: QmsIaqAssessment) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情')
      ];
      if (row.status !== 'DONE') {
        ops.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openResult(row) }, () => '录入结果')
        );
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qmsCoreApi.iaq.list({ ...query });
    rows.value = page.rows;
    total.value = page.total;
    if (!selected.value && rows.value.length) await openRow(rows.value[0]);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

async function openRow(row: QmsIaqAssessment): Promise<void> {
  try {
    selected.value = await qmsCoreApi.iaq.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

async function openDetail(row: QmsIaqAssessment): Promise<void> {
  try {
    detail.value = await qmsCoreApi.iaq.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

const detailShow = computed({
  get: () => Boolean(detail.value),
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

// ---------------- 发起评估 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { projectName: '', dept: '', evaluator: '', year: 2026 }
});

function openCreate(): void {
  createModal.form = { projectName: '', dept: '', evaluator: '', year: 2026 };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.projectName.trim()) {
    toastError('请填写项目名称');
    return;
  }
  if (!createModal.form.dept.trim()) {
    toastError('请填写被评估部门');
    return;
  }
  if (!createModal.form.evaluator.trim()) {
    toastError('请填写评估人');
    return;
  }
  createModal.saving = true;
  try {
    await qmsCoreApi.iaq.create(createModal.form);
    toastOk('评估任务已发起');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 录入评估结果 ----------------

const resultModal = reactive({
  show: false,
  id: '',
  form: { scheme: 0, workpaper: 0, report: 0, tracking: 0, conclusion: '' }
});

function openResult(row: QmsIaqAssessment): void {
  resultModal.id = row.id;
  resultModal.form = { ...row.dimensions, conclusion: row.conclusion };
  resultModal.show = true;
}

async function submitResult(): Promise<void> {
  const d = resultModal.form;
  const avg = (d.scheme + d.workpaper + d.report + d.tracking) / 4;
  if (avg <= 0) {
    toastError('请录入各维度得分');
    return;
  }
  try {
    await qmsCoreApi.iaq.complete(
      resultModal.id,
      { scheme: d.scheme, workpaper: d.workpaper, report: d.report, tracking: d.tracking },
      d.conclusion
    );
    toastOk('评估结果已提交');
    resultModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  keyword: '关键词',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  createTime: '创建时间',
  ownerName: '负责人',
  owner: '责任部门',
  ownerDept: '归口部门',
  desc: '说明',
  description: '描述',
  level: '等级',
  type: '类型',
  result: '结果',
  action: '动作',
  remark: '备注',
  opinion: '意见',
  conclusion: '结论',
  score: '得分',
  total: '综合得分',
  year: '年度',
  category: '分类',
  dimension: '维度',
  domainName: '所属领域',
  method: '方法',
  frequency: '频率',
  dueDate: '截止日期',
  finishedAt: '完成时间',
  operator: '操作人',
  reason: '原因',
  measure: '整改措施',
  deadline: '整改期限',
  progress: '进度',
  grade: '评级',
  version: '版本',
  publisher: '发布人',
  publishedAt: '发布时间',
  deptName: '部门',
  projectName: '项目名称',
  auditPeriod: '审计期间',
  scope: '范围',
  objective: '目标',
  content: '内容',
  detail: '详情',
  sampleSize: '样本量',
  findingCount: '发现数',
  riskLevel: '风险等级',
  closeOpinion: '闭环意见',
  summary: '总结',
  note: '备注说明',
  value: '数值',
  unit: '单位',
  target: '目标值',
  actual: '实际值',
  trend: '趋势',
  classify: '密级',
  contacts: '联系方式',
  amount: '金额'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const data = await qmsCoreApi.iaq.list({ ...query, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '内部质量评估',
      title: '内部质量评估记录',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);

// 20261227 L2-A：评估记录编辑/删除演示内存态收口（发起评估与录入结果流程不变）
const iaqStatusOptions = (Object.keys(IAQ_STATUS_MAP) as QmsIaqAssessment['status'][]).map(k => ({
  label: IAQ_STATUS_MAP[k],
  value: k
}));
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<QmsIaqAssessment>(rows, {
  label: '内部质量评估',
  idPrefix: 'QMS-IAQ',
  fields: [
    { key: 'projectName', label: '项目名称', required: true, span: true },
    { key: 'dept', label: '被评估部门', required: true },
    { key: 'evaluator', label: '评估人' },
    { key: 'year', label: '年度', type: 'number', min: 2000, max: 2100 },
    { key: 'grade', label: '评级', type: 'select', options: IAQ_GRADE_OPTIONS },
    { key: 'status', label: '状态', type: 'select', options: iaqStatusOptions }
  ],
  optionLabel: row => `${row.code} ${row.projectName}`,
  toForm: row => ({
    projectName: row.projectName,
    dept: row.dept,
    evaluator: row.evaluator,
    year: row.year,
    grade: row.grade,
    status: row.status
  }),
  toPatch: values => ({
    projectName: String(values.projectName ?? ''),
    dept: String(values.dept ?? ''),
    evaluator: String(values.evaluator ?? ''),
    year: Number(values.year) || undefined,
    grade: values.grade as QmsIaqAssessment['grade'],
    status: values.status as QmsIaqAssessment['status']
  })
});
</script>

<template>
  <AuditPage title="内部质量评估" desc="对已完成审计项目按方案、底稿、报告、整改跟踪四个维度开展内部质量评估">
    <PageAiAdvice page-key="quality/iaq" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 部门 / 评估人"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          class="filter-select"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.grade"
          size="small"
          placeholder="等级"
          clearable
          :options="IAQ_GRADE_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起评估</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="评估项目" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QmsIaqAssessment) => r.id"
          :row-props="
            (row: QmsIaqAssessment) => ({
              class: selected?.id === row.id ? 'row-active' : '',
              onClick: () => openRow(row)
            })
          "
        >
          <template #empty>
            <NEmpty description="暂无评估项目" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <PanelCard title="维度得分" :extra="selected ? `${selected.projectName}` : '未选择项目'">
        <div v-if="selected" class="dim-list">
          <div v-for="dim in dimList(selected)" :key="dim.label" class="dim-row">
            <span class="dim-label">{{ dim.label }}</span>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${dim.value}%` }"></div>
            </div>
            <span class="dim-num">{{ dim.value }}</span>
          </div>
        </div>
        <NEmpty v-else description="暂无维度得分" size="small" />
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.projectName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="gradeType(detail.grade)">{{ IAQ_GRADE_MAP[detail.grade] }}</NTag>
          <NTag size="small" :bordered="false" :type="statusType(detail.status)">
            {{ IAQ_STATUS_MAP[detail.status] }}
          </NTag>
          <span class="mono">{{ detail.code }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>被评估部门</label>
            {{ detail.dept }}
          </div>
          <div>
            <label>评估人</label>
            {{ detail.evaluator }}
          </div>
          <div>
            <label>评估日期</label>
            {{ detail.assessedAt }}
          </div>
        </div>
        <div class="dim-list">
          <div v-for="dim in dimList(detail)" :key="dim.label" class="dim-row">
            <span class="dim-label">{{ dim.label }}</span>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${dim.value}%` }"></div>
            </div>
            <span class="dim-num">{{ dim.value }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>评估结论</label>
          <p>{{ detail.conclusion }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起评估 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '560px' }" title="发起内部质量评估">
      <div class="form-grid">
        <div class="f-row span2">
          <label>项目名称</label>
          <NInput v-model:value="createModal.form.projectName" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>被评估部门</label>
          <NInput v-model:value="createModal.form.dept" size="small" maxlength="30" />
        </div>
        <div class="f-row">
          <label>评估人</label>
          <NInput v-model:value="createModal.form.evaluator" size="small" maxlength="30" />
        </div>
        <div class="f-row">
          <label>年度</label>
          <NSelect v-model:value="createModal.form.year" size="small" :options="yearOptions" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">发起评估</NButton>
        </div>
      </template>
    </NModal>

    <!-- 录入结果 -->
    <NModal v-model:show="resultModal.show" preset="card" :style="{ width: '560px' }" title="录入评估结果">
      <div class="form-grid">
        <div v-for="dim in DIMENSIONS" :key="dim.key" class="f-row">
          <label>{{ dim.label }}</label>
          <NInput
            :value="inputText(resultModal.form[dim.key])"
            :type="numberInputType"
            size="small"
            :min="0"
            :max="100"
            @update:value="(v: string) => setInputValue(resultModal.form, dim.key, v)"
          />
        </div>
        <div class="f-row span2">
          <label>评估结论</label>
          <NInput v-model:value="resultModal.form.conclusion" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="resultModal.show = false">取消</NButton>
          <NPopconfirm @positive-click="submitResult">
            <template #trigger>
              <NButton size="small" type="primary">提交结果</NButton>
            </template>
            确认提交本次评估结果？提交后评估状态将更新为已完成并进入质量复核。
          </NPopconfirm>
        </div>
      </template>
    </NModal>

    <!-- 20261227 L2-A：评估记录编辑/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="内部质量评估"
      :options="gapAOptions"
      :show-create="false"
      edit-text="编辑评估记录"
      delete-text="删除评估记录"
      confirm-text="确认删除选中的内部质量评估记录？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据。"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑内部质量评估"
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
}
.filter-input {
  width: 220px;
}
.filter-select {
  width: 130px;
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
.dt :deep(.n-data-table-tr.row-active .n-data-table-td) {
  background: var(--pv-primary-soft);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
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
.dim-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dim-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 12px;
}
.dim-label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dim-num {
  font-size: 12px;
  color: var(--pv-text);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

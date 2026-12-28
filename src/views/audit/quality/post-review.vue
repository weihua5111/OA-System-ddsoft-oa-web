<script setup lang="ts">
// 20261225-chenweihua：FE-W21-06 项目后评审：已结项目列表（年度/结论筛选分页）+ 四维 SVG 雷达 + 详情抽屉 + 发起后评审 / 录入评审结果。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { qmsReviewApi } from '../api/qms-review-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import { POST_REVIEW_CONCLUSION_MAP, POST_REVIEW_CONCLUSION_OPTIONS } from '../demo/ext/qms-review';
import type { PostReviewDimension, QmsPostReview } from '../demo/ext/qms-review';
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

defineOptions({ name: 'AuditQmsPostReview' });

const DIMS: Array<{ key: keyof PostReviewDimension; label: string }> = [
  { key: 'planning', label: '规划立项' },
  { key: 'execution', label: '现场实施' },
  { key: 'deliverable', label: '成果交付' },
  { key: 'value', label: '成果价值' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<QmsPostReview[]>([]);
const total = ref(0);
const selected = ref<QmsPostReview | null>(null);
const detail = ref<QmsPostReview | null>(null);

const query = reactive({
  keyword: '',
  year: null as number | null,
  conclusion: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => `共 ${total.value} 条`);
const yearOptions = [
  { label: '2026 年度', value: 2026 },
  { label: '2025 年度', value: 2025 }
];

function conclusionType(c: QmsPostReview['conclusion']): 'success' | 'default' | 'warning' {
  if (c === 'EXCELLENT') return 'success';
  if (c === 'IMPROVE') return 'warning';
  return 'default';
}

function dimValues(item: QmsPostReview): Array<{ label: string; value: number }> {
  return DIMS.map(d => ({ label: d.label, value: item.dimensions[d.key] }));
}

const columns = [
  {
    title: '项目编号',
    key: 'projectCode',
    width: 130,
    render: (row: QmsPostReview) => h('span', { class: 'mono' }, row.projectCode)
  },
  { title: '项目名称', key: 'projectName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '结项日期',
    key: 'closeDate',
    width: 110,
    render: (row: QmsPostReview) => h('span', { class: 'nowrap' }, row.closeDate)
  },
  {
    title: '评审人',
    key: 'reviewer',
    width: 100,
    render: (row: QmsPostReview) => h('span', { class: 'nowrap' }, row.reviewer)
  },
  {
    title: '得分',
    key: 'score',
    width: 70,
    render: (row: QmsPostReview) => h('span', { class: 'num' }, row.score || '-')
  },
  {
    title: '评审结论',
    key: 'conclusion',
    width: 100,
    render: (row: QmsPostReview) =>
      row.conclusion
        ? h(
            NTag,
            { size: 'tiny', bordered: false, type: conclusionType(row.conclusion) },
            () => POST_REVIEW_CONCLUSION_MAP[row.conclusion as keyof typeof POST_REVIEW_CONCLUSION_MAP]
          )
        : h(NTag, { size: 'tiny', bordered: false }, () => '待评审')
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (row: QmsPostReview) => {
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

const radar = computed(() => {
  const dims = selected.value ? dimValues(selected.value) : [];
  const cx = 100;
  const cy = 100;
  const r = 72;
  const n = Math.max(3, dims.length);
  const angle = (i: number) => (-90 + (i * 360) / n) * (Math.PI / 180);
  const point = (i: number, value: number) => {
    const norm = Math.min(1, Math.max(0, value / 100));
    return { x: cx + r * norm * Math.cos(angle(i)), y: cy + r * norm * Math.sin(angle(i)) };
  };
  const rings = [0.25, 0.5, 0.75, 1].map(f =>
    Array.from({ length: n }, (_, i) => ({ x: cx + r * f * Math.cos(angle(i)), y: cy + r * f * Math.sin(angle(i)) }))
  );
  const dataPoints = dims.map((d, i) => point(i, d.value));
  const axisLabels = dims.map((d, i) => ({
    label: d.label,
    x: cx + (r + 20) * Math.cos(angle(i)),
    y: cy + (r + 20) * Math.sin(angle(i))
  }));
  return { rings, dataPoints, axisLabels };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qmsReviewApi.postReview.list({ ...query });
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

async function openRow(row: QmsPostReview): Promise<void> {
  try {
    selected.value = await qmsReviewApi.postReview.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

async function openDetail(row: QmsPostReview): Promise<void> {
  try {
    detail.value = await qmsReviewApi.postReview.get(row.id);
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

// ---------------- 发起后评审 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { projectCode: '', projectName: '', closeDate: dayjs().format('YYYY-MM-DD'), reviewer: '' }
});

function openCreate(): void {
  createModal.form = { projectCode: '', projectName: '', closeDate: dayjs().format('YYYY-MM-DD'), reviewer: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.projectCode.trim()) {
    toastError('请填写项目编号');
    return;
  }
  if (!createModal.form.projectName.trim()) {
    toastError('请填写项目名称');
    return;
  }
  if (!createModal.form.reviewer.trim()) {
    toastError('请填写评审人');
    return;
  }
  if (!createModal.form.closeDate || !/^\d{4}-\d{2}-\d{2}$/.test(createModal.form.closeDate)) {
    toastError('请选择正确的结项日期');
    return;
  }
  createModal.saving = true;
  try {
    await qmsReviewApi.postReview.create(createModal.form);
    toastOk('后评审任务已发起');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 录入评审结果 ----------------

const resultModal = reactive({
  show: false,
  id: '',
  form: {
    planning: 0,
    execution: 0,
    deliverable: 0,
    value: 0,
    conclusion: 'QUALIFIED' as 'EXCELLENT' | 'QUALIFIED' | 'IMPROVE',
    conclusionText: ''
  }
});

function openResult(row: QmsPostReview): void {
  resultModal.id = row.id;
  resultModal.form = {
    ...row.dimensions,
    conclusion: row.conclusion || 'QUALIFIED',
    conclusionText: row.conclusionText
  };
  resultModal.show = true;
}

async function submitResult(): Promise<void> {
  const d = resultModal.form;
  const avg = (d.planning + d.execution + d.deliverable + d.value) / 4;
  if (avg <= 0) {
    toastError('请录入各维度得分');
    return;
  }
  try {
    await qmsReviewApi.postReview.complete({
      id: resultModal.id,
      dims: { planning: d.planning, execution: d.execution, deliverable: d.deliverable, value: d.value },
      conclusion: d.conclusion,
      conclusionText: d.conclusionText
    });
    toastOk('评审结果已提交');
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
    const data = await qmsReviewApi.postReview.list({ ...query, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '项目后评审',
      title: '项目后评审记录',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);

// 20261227 L2-A：后评审记录编辑/删除演示内存态收口（发起与结果提交流程不变）
const postReviewStatusOptions = [
  { label: '待评审', value: 'PENDING' },
  { label: '已完成', value: 'DONE' }
];
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<QmsPostReview>(rows, {
  label: '项目后评审',
  idPrefix: 'QMS-PR',
  fields: [
    { key: 'projectName', label: '项目名称', required: true, span: true },
    { key: 'projectCode', label: '项目编号' },
    { key: 'reviewer', label: '评审人' },
    { key: 'closeDate', label: '结项日期', type: 'date' },
    { key: 'conclusion', label: '评审结论', type: 'select', options: POST_REVIEW_CONCLUSION_OPTIONS },
    { key: 'status', label: '状态', type: 'select', options: postReviewStatusOptions }
  ],
  optionLabel: row => `${row.projectCode} ${row.projectName}`,
  toForm: row => ({
    projectName: row.projectName,
    projectCode: row.projectCode,
    reviewer: row.reviewer,
    closeDate: row.closeDate,
    conclusion: row.conclusion,
    status: row.status
  }),
  toPatch: values => ({
    projectName: String(values.projectName ?? ''),
    projectCode: String(values.projectCode ?? ''),
    reviewer: String(values.reviewer ?? ''),
    closeDate: String(values.closeDate ?? ''),
    conclusion: (values.conclusion as QmsPostReview['conclusion']) || '',
    status: values.status as QmsPostReview['status']
  })
});
</script>

<template>
  <AuditPage title="项目后评审" desc="对已结项目按规划立项、现场实施、成果交付、成果价值四个维度开展后评审与经验沉淀">
    <PageAiAdvice page-key="quality/post-review" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目编号 / 名称 / 评审人"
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
          v-model:value="query.conclusion"
          size="small"
          placeholder="评审结论"
          clearable
          :options="POST_REVIEW_CONCLUSION_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起后评审</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="已结项目" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QmsPostReview) => r.id"
          :row-props="
            (row: QmsPostReview) => ({
              class: selected?.id === row.id ? 'row-active' : '',
              onClick: () => openRow(row)
            })
          "
        >
          <template #empty>
            <NEmpty description="暂无后评审项目" size="small" />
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

      <PanelCard title="评审维度雷达" :extra="selected ? selected.projectName : '未选择项目'">
        <div v-if="selected" class="radar-layout">
          <svg viewBox="-22 -22 244 244" class="radar">
            <polygon
              v-for="(ring, ri) in radar.rings"
              :key="ri"
              :points="ring.map(p => `${p.x},${p.y}`).join(' ')"
              class="radar-ring"
            />
            <line
              v-for="(lab, i) in radar.axisLabels"
              :key="`a${i}`"
              :x1="100"
              :y1="100"
              :x2="lab.x"
              :y2="lab.y"
              class="radar-axis"
            />
            <polygon :points="radar.dataPoints.map(p => `${p.x},${p.y}`).join(' ')" class="radar-data" />
            <circle v-for="(p, i) in radar.dataPoints" :key="`d${i}`" :cx="p.x" :cy="p.y" r="3" class="radar-dot" />
            <text
              v-for="lab in radar.axisLabels"
              :key="lab.label"
              :x="lab.x"
              :y="lab.y"
              class="radar-label"
              text-anchor="middle"
              dominant-baseline="middle"
            >
              {{ lab.label }}
            </text>
          </svg>
          <div class="dim-list">
            <div v-for="dim in dimValues(selected)" :key="dim.label" class="dim-row">
              <span class="dim-label">{{ dim.label }}</span>
              <div class="bar-track"><div class="bar-fill" :style="{ width: `${dim.value}%` }"></div></div>
              <span class="dim-num">{{ dim.value }}</span>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无维度雷达" size="small" />
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.projectName" closable>
        <div class="d-meta">
          <NTag v-if="detail.conclusion" size="small" :bordered="false" :type="conclusionType(detail.conclusion)">
            {{ POST_REVIEW_CONCLUSION_MAP[detail.conclusion] }}
          </NTag>
          <span class="mono">{{ detail.projectCode }}</span>
          <span>得分 {{ detail.score || '-' }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>结项日期</label>
            {{ detail.closeDate }}
          </div>
          <div>
            <label>评审人</label>
            {{ detail.reviewer }}
          </div>
          <div>
            <label>评审日期</label>
            {{ detail.reviewDate || '待评审' }}
          </div>
        </div>
        <div class="dim-list">
          <div v-for="dim in dimValues(detail)" :key="dim.label" class="dim-row">
            <span class="dim-label">{{ dim.label }}</span>
            <div class="bar-track"><div class="bar-fill" :style="{ width: `${dim.value}%` }"></div></div>
            <span class="dim-num">{{ dim.value }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>评审意见</label>
          <p>{{ detail.conclusionText }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起后评审 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '560px' }" title="发起项目后评审">
      <div class="form-grid">
        <div class="f-row">
          <label>项目编号</label>
          <NInput v-model:value="createModal.form.projectCode" size="small" placeholder="PRJ-2026-01" />
        </div>
        <div class="f-row">
          <label>项目名称</label>
          <NInput v-model:value="createModal.form.projectName" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>结项日期</label>
          <NDatePicker
            v-model:formatted-value="createModal.form.closeDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            class="date-picker-full"
          />
        </div>
        <div class="f-row">
          <label>评审人</label>
          <NInput v-model:value="createModal.form.reviewer" size="small" maxlength="30" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">发起评审</NButton>
        </div>
      </template>
    </NModal>

    <!-- 录入评审结果 -->
    <NModal v-model:show="resultModal.show" preset="card" :style="{ width: '560px' }" title="录入后评审结果">
      <div class="form-grid">
        <div v-for="dim in DIMS" :key="dim.key" class="f-row">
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
        <div class="f-row">
          <label>评审结论</label>
          <NSelect v-model:value="resultModal.form.conclusion" size="small" :options="POST_REVIEW_CONCLUSION_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>评审意见</label>
          <NInput
            v-model:value="resultModal.form.conclusionText"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="200"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="resultModal.show = false">取消</NButton>
          <NPopconfirm @positive-click="submitResult">
            <template #trigger>
              <NButton size="small" type="primary">提交结果</NButton>
            </template>
            确认提交本次后评审结果？提交后评审结论将归档并进入经验沉淀库。
          </NPopconfirm>
        </div>
      </template>
    </NModal>

    <!-- 20261227 L2-A：后评审记录编辑/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="项目后评审"
      :options="gapAOptions"
      :show-create="false"
      edit-text="编辑评审记录"
      delete-text="删除评审记录"
      confirm-text="确认删除选中的项目后评审记录？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据。"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑项目后评审"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.date-picker-full {
  width: 100%;
}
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
.radar-layout {
  display: grid;
  grid-template-columns: minmax(0, 320px) minmax(0, 1fr);
  gap: 16px;
  align-items: center;
}
@media (max-width: 1280px) {
  .radar-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.radar {
  width: 100%;
  max-width: 320px;
  height: auto;
}
.radar-ring {
  fill: none;
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-axis {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-data {
  fill: var(--pv-primary-soft);
  fill-opacity: 0.6;
  stroke: var(--pv-primary);
  stroke-width: 1.5;
}
.radar-dot {
  fill: var(--pv-primary);
}
.radar-label {
  font-size: 11px;
  fill: var(--pv-text-2);
}
.dim-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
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

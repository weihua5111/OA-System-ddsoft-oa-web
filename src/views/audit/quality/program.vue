<script setup lang="ts">
// 20261225-chenweihua：FE-W10-01 质量体系与检查计划。
// 质量目标 / 程序文件 / 检查计划 / 检查底稿 / 检查发现五分区，关键词 + 状态筛选，详情抽屉，发起检查与登记发现弹窗。
// 数据出口：qaCoreApi.program。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { qaCoreApi } from '../api/qa-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import {
  DOC_STATUS_MAP,
  FINDING_LEVEL_MAP,
  FINDING_STATUS_MAP,
  PLAN_STATUS_MAP,
  WP_STATUS_MAP
} from '../demo/ext/qa-core';
import type {
  DocStatus,
  FindingLevel,
  FindingStatus,
  InspectionPlan,
  PlanStatus,
  ProcedureDoc,
  QualityFinding,
  QualityObjective,
  Workpaper
} from '../demo/ext/qa-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { type GapAField, useGapACrud } from '../components/gap/gapA-kit';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQualityProgram' });

type TabKey = 'OBJECTIVES' | 'DOCS' | 'PLANS' | 'WORKPAPERS' | 'FINDINGS';

const loading = ref(false);
const err = ref('');
const activeTab = ref<TabKey>('OBJECTIVES');
const keyword = ref('');
const status = ref<string | null>(null);

const objectives = ref<QualityObjective[]>([]);
const docs = ref<ProcedureDoc[]>([]);
const plans = ref<InspectionPlan[]>([]);
const workpapers = ref<Workpaper[]>([]);
const findings = ref<QualityFinding[]>([]);
const findingTotal = ref(0);
const findingPage = ref(1);
const pageSize = 8;

const detail = reactive({ show: false, title: '', rows: [] as Array<{ label: string; value: string }> });

const planModal = reactive({
  show: false,
  saving: false,
  form: { title: '', scope: '', owner: '', plannedAt: dayjs().format('YYYY-MM-DD') }
});
const findingModal = reactive({
  show: false,
  saving: false,
  form: { title: '', source: '', level: 'GENERAL' as FindingLevel, owner: '' }
});

function openPlanCreate(): void {
  planModal.form = { title: '', scope: '', owner: '', plannedAt: dayjs().format('YYYY-MM-DD') };
  planModal.show = true;
}

function openFindingCreate(): void {
  findingModal.form = { title: '', source: '', level: 'GENERAL' as FindingLevel, owner: '' };
  findingModal.show = true;
}

const findingStatusOptions = (Object.keys(FINDING_STATUS_MAP) as FindingStatus[]).map(k => ({
  label: FINDING_STATUS_MAP[k],
  value: k
}));

const filteredDocs = computed(() => {
  const text = kw(keyword.value);
  return docs.value
    .filter(d => !status.value || d.status === status.value)
    .filter(d => match(text, d.title, d.code, d.owner));
});
const filteredPlans = computed(() => {
  const text = kw(keyword.value);
  return plans.value
    .filter(p => !status.value || p.status === status.value)
    .filter(p => match(text, p.title, p.code, p.owner));
});
const filteredWps = computed(() => {
  const text = kw(keyword.value);
  return workpapers.value.filter(w => match(text, w.title, w.code, w.author));
});

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function match(text: string, ...vals: Array<string | null | undefined>): boolean {
  if (!text) return true;
  return vals.some(v => kw(v).includes(text));
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [ob, dc, pl, wp, fd] = await Promise.all([
      qaCoreApi.program.objectives(),
      qaCoreApi.program.docs({ status: (status.value as DocStatus) || null, keyword: keyword.value }),
      qaCoreApi.program.plans({ status: (status.value as PlanStatus) || null, keyword: keyword.value }),
      qaCoreApi.program.workpapers({ keyword: keyword.value }),
      qaCoreApi.program.findings({ keyword: keyword.value, pageNum: findingPage.value, pageSize })
    ]);
    objectives.value = ob;
    docs.value = dc;
    plans.value = pl;
    workpapers.value = wp;
    findings.value = fd.rows;
    findingTotal.value = fd.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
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
    const data = await qaCoreApi.program.findings({ keyword: keyword.value, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '质量体系-审计发现',
      title: '审计发现清单',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);

function search(): void {
  findingPage.value = 1;
  load();
}

function openObjective(o: QualityObjective): void {
  detail.show = true;
  detail.title = o.title;
  detail.rows = [
    { label: '编号', value: o.code },
    { label: '年度', value: String(o.year) },
    { label: '责任部门', value: o.owner },
    { label: '目标口径', value: o.target },
    { label: '完成进度', value: `${o.progress}%` }
  ];
}

function openDoc(d: ProcedureDoc): void {
  detail.show = true;
  detail.title = d.title;
  detail.rows = [
    { label: '编号', value: d.code },
    { label: '责任部门', value: d.owner },
    { label: '版本', value: d.version },
    { label: '状态', value: DOC_STATUS_MAP[d.status] },
    { label: '更新日期', value: d.updatedAt }
  ];
}

function openPlan(p: InspectionPlan): void {
  detail.show = true;
  detail.title = p.title;
  detail.rows = [
    { label: '编号', value: p.code },
    { label: '检查范围', value: p.scope },
    { label: '责任人', value: p.owner },
    { label: '计划日期', value: p.plannedAt },
    { label: '状态', value: PLAN_STATUS_MAP[p.status] }
  ];
}

function openWp(w: Workpaper): void {
  detail.show = true;
  detail.title = w.title;
  detail.rows = [
    { label: '编号', value: w.code },
    { label: '所属计划', value: w.planId },
    { label: '作者', value: w.author },
    { label: '更新日期', value: w.updatedAt },
    { label: '状态', value: WP_STATUS_MAP[w.status] }
  ];
}

function openFinding(f: QualityFinding): void {
  detail.show = true;
  detail.title = f.title;
  detail.rows = [
    { label: '编号', value: f.code },
    { label: '来源', value: f.source },
    { label: '等级', value: FINDING_LEVEL_MAP[f.level] },
    { label: '责任部门', value: f.owner },
    { label: '日期', value: f.date },
    { label: '状态', value: FINDING_STATUS_MAP[f.status] }
  ];
}

async function submitPlan(): Promise<void> {
  if (!planModal.form.title.trim()) {
    toastError('检查计划标题不能为空');
    return;
  }
  if (!planModal.form.plannedAt || !/^\d{4}-\d{2}-\d{2}$/.test(planModal.form.plannedAt)) {
    toastError('请选择正确的计划日期');
    return;
  }
  planModal.saving = true;
  try {
    await qaCoreApi.program.planCreate(planModal.form);
    toastOk('检查计划已发起');
    planModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    planModal.saving = false;
  }
}

async function submitFinding(): Promise<void> {
  if (!findingModal.form.title.trim()) {
    toastError('发现事项标题不能为空');
    return;
  }
  findingModal.saving = true;
  try {
    await qaCoreApi.program.findingRegister(findingModal.form);
    toastOk('质量发现已登记');
    findingModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    findingModal.saving = false;
  }
}

function levelType(l: FindingLevel): 'error' | 'warning' | 'default' {
  if (l === 'MAJOR') return 'error';
  if (l === 'IMPORTANT') return 'warning';
  return 'default';
}

function docStatusType(s: DocStatus): 'success' | 'default' | 'warning' {
  if (s === 'EFFECTIVE') return 'success';
  if (s === 'RETIRED') return 'default';
  return 'warning';
}

function planStatusType(s: PlanStatus): 'success' | 'warning' | 'default' {
  if (s === 'DONE') return 'success';
  if (s === 'RUNNING') return 'warning';
  return 'default';
}

function wpStatusType(s: Workpaper['status']): 'success' | 'default' | 'warning' {
  if (s === 'REVIEWED') return 'success';
  if (s === 'ARCHIVED') return 'default';
  return 'warning';
}

function findingStatusType(s: FindingStatus): 'success' | 'error' | 'warning' {
  if (s === 'CLOSED') return 'success';
  if (s === 'OPEN') return 'error';
  return 'warning';
}

const objectiveColumns = [
  { title: '编号', key: 'code', width: 110, render: (o: QualityObjective) => h('span', { class: 'mono' }, o.code) },
  {
    title: '目标事项',
    key: 'title',
    minWidth: 180,
    render: (o: QualityObjective) => h('span', { class: 'cell-main' }, o.title)
  },
  { title: '责任部门', key: 'owner', width: 120 },
  { title: '目标口径', key: 'target', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '完成进度',
    key: 'progress',
    width: 150,
    render: (o: QualityObjective) =>
      h('div', { class: 'prog-row' }, [
        h('div', { class: 'hbar-track' }, [h('div', { class: 'hbar-fill', style: { width: `${o.progress}%` } })]),
        h('span', { class: 'prog-val' }, `${o.progress}%`)
      ])
  }
];

const docColumns = [
  { title: '编号', key: 'code', width: 110, render: (d: ProcedureDoc) => h('span', { class: 'mono' }, d.code) },
  {
    title: '文件名称',
    key: 'title',
    minWidth: 180,
    render: (d: ProcedureDoc) => h('span', { class: 'cell-main' }, d.title)
  },
  { title: '责任部门', key: 'owner', width: 120 },
  { title: '版本', key: 'version', width: 80, render: (d: ProcedureDoc) => h('span', { class: 'num' }, d.version) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (d: ProcedureDoc) =>
      h(NTag, { size: 'tiny', bordered: false, type: docStatusType(d.status) }, () => DOC_STATUS_MAP[d.status])
  },
  {
    title: '更新日期',
    key: 'updatedAt',
    width: 110,
    render: (d: ProcedureDoc) => h('span', { class: 'num' }, d.updatedAt)
  }
];

const planColumns = [
  { title: '编号', key: 'code', width: 110, render: (p: InspectionPlan) => h('span', { class: 'mono' }, p.code) },
  {
    title: '计划标题',
    key: 'title',
    minWidth: 180,
    render: (p: InspectionPlan) => h('span', { class: 'cell-main' }, p.title)
  },
  { title: '检查范围', key: 'scope', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '责任人', key: 'owner', width: 110 },
  {
    title: '计划日期',
    key: 'plannedAt',
    width: 110,
    render: (p: InspectionPlan) => h('span', { class: 'num' }, p.plannedAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: InspectionPlan) =>
      h(NTag, { size: 'tiny', bordered: false, type: planStatusType(p.status) }, () => PLAN_STATUS_MAP[p.status])
  }
];

const wpColumns = [
  { title: '编号', key: 'code', width: 110, render: (w: Workpaper) => h('span', { class: 'mono' }, w.code) },
  {
    title: '底稿标题',
    key: 'title',
    minWidth: 180,
    render: (w: Workpaper) => h('span', { class: 'cell-main' }, w.title)
  },
  { title: '所属计划', key: 'planId', width: 130, render: (w: Workpaper) => h('span', { class: 'mono' }, w.planId) },
  { title: '作者', key: 'author', width: 100 },
  {
    title: '更新日期',
    key: 'updatedAt',
    width: 110,
    render: (w: Workpaper) => h('span', { class: 'num' }, w.updatedAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (w: Workpaper) =>
      h(NTag, { size: 'tiny', bordered: false, type: wpStatusType(w.status) }, () => WP_STATUS_MAP[w.status])
  }
];

const findingColumns = [
  { title: '编号', key: 'code', width: 110, render: (f: QualityFinding) => h('span', { class: 'mono' }, f.code) },
  {
    title: '发现事项',
    key: 'title',
    minWidth: 180,
    render: (f: QualityFinding) => h('span', { class: 'cell-main' }, f.title)
  },
  { title: '来源', key: 'source', width: 130 },
  {
    title: '等级',
    key: 'level',
    width: 90,
    render: (f: QualityFinding) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelType(f.level) }, () => FINDING_LEVEL_MAP[f.level])
  },
  { title: '责任部门', key: 'owner', width: 130 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (f: QualityFinding) =>
      h(NTag, { size: 'tiny', bordered: false, type: findingStatusType(f.status) }, () => FINDING_STATUS_MAP[f.status])
  },
  { title: '日期', key: 'date', width: 110, render: (f: QualityFinding) => h('span', { class: 'num' }, f.date) }
];

// 20261227 L2-A：检查计划编辑/删除演示内存态收口（新增沿用既有「发起检查」抽屉，不改既有 API 与种子）
const planCrud = useGapACrud<InspectionPlan>(plans, { label: '检查计划', idPrefix: 'QP-PLAN' });
const gapAPlanSelectedId = ref<string | number | null>(null);
const gapAPlanEditShow = ref(false);
const gapAPlanEditingId = ref<string | number | null>(null);
const gapAPlanForm = reactive<Record<string, any>>({ title: '', scope: '', owner: '', plannedAt: '' });
const gapAPlanFields: GapAField[] = [
  { key: 'title', label: '计划标题', required: true, span: true, placeholder: '请输入检查计划标题' },
  { key: 'scope', label: '检查范围', type: 'textarea', span: true },
  { key: 'owner', label: '责任人' },
  { key: 'plannedAt', label: '计划日期', type: 'date', required: true }
];
const gapAPlanOptions = computed(() => plans.value.map(p => ({ label: `${p.code} ${p.title}`, value: p.id })));

function openGapAPlanEdit(): void {
  const target = plans.value.find(p => String(p.id) === String(gapAPlanSelectedId.value));
  if (!target) {
    toastError('请先在下拉框选择要编辑的检查计划');
    return;
  }
  gapAPlanEditingId.value = target.id;
  gapAPlanForm.title = target.title;
  gapAPlanForm.scope = target.scope;
  gapAPlanForm.owner = target.owner;
  gapAPlanForm.plannedAt = target.plannedAt;
  gapAPlanEditShow.value = true;
}

function submitGapAPlanEdit(values: Record<string, any>): void {
  if (gapAPlanEditingId.value === null) return;
  planCrud.update(gapAPlanEditingId.value, {
    title: String(values.title ?? ''),
    scope: String(values.scope ?? ''),
    owner: String(values.owner ?? ''),
    plannedAt: String(values.plannedAt ?? '')
  });
  gapAPlanEditShow.value = false;
}

function removeGapAPlan(): void {
  if (gapAPlanSelectedId.value === null) return;
  planCrud.remove(gapAPlanSelectedId.value);
  gapAPlanSelectedId.value = null;
}
</script>

<template>
  <AuditPage title="质量体系与检查计划" desc="审计质量目标、程序文件、检查计划、检查底稿与质量发现的全过程管理">
    <PageAiAdvice page-key="quality/program" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="keyword"
          size="small"
          clearable
          placeholder="关键词 / 编号 / 部门"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="status"
          size="small"
          clearable
          placeholder="状态"
          :options="findingStatusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="openPlanCreate">发起检查</NButton>
      <NButton size="small" type="primary" @click="openFindingCreate">登记发现</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line">
        <NTabPane name="OBJECTIVES" tab="质量目标" />
        <NTabPane name="DOCS" tab="程序文件" />
        <NTabPane name="PLANS" tab="检查计划" />
        <NTabPane name="WORKPAPERS" tab="检查底稿" />
        <NTabPane name="FINDINGS" tab="检查发现" />
      </NTabs>

      <section class="panel">
        <!-- 质量目标 -->
        <NDataTable
          v-if="activeTab === 'OBJECTIVES'"
          class="dt"
          :columns="objectiveColumns"
          :data="objectives"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QualityObjective) => r.id"
          :row-props="(row: QualityObjective) => ({ onClick: () => openObjective(row) })"
        >
          <template #empty>
            <NEmpty description="暂无质量目标" size="small" />
          </template>
        </NDataTable>

        <!-- 程序文件 -->
        <NDataTable
          v-else-if="activeTab === 'DOCS'"
          class="dt"
          :columns="docColumns"
          :data="filteredDocs"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ProcedureDoc) => r.id"
          :row-props="(row: ProcedureDoc) => ({ onClick: () => openDoc(row) })"
        >
          <template #empty>
            <NEmpty description="暂无匹配的程序文件" size="small" />
          </template>
        </NDataTable>

        <!-- 检查计划 -->
        <NDataTable
          v-else-if="activeTab === 'PLANS'"
          class="dt"
          :columns="planColumns"
          :data="filteredPlans"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: InspectionPlan) => r.id"
          :row-props="(row: InspectionPlan) => ({ onClick: () => openPlan(row) })"
        >
          <template #empty>
            <NEmpty description="暂无匹配的检查计划" size="small" />
          </template>
        </NDataTable>

        <!-- 检查底稿 -->
        <NDataTable
          v-else-if="activeTab === 'WORKPAPERS'"
          class="dt"
          :columns="wpColumns"
          :data="filteredWps"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Workpaper) => r.id"
          :row-props="(row: Workpaper) => ({ onClick: () => openWp(row) })"
        >
          <template #empty>
            <NEmpty description="暂无匹配的检查底稿" size="small" />
          </template>
        </NDataTable>

        <!-- 检查发现 -->
        <NDataTable
          v-else
          class="dt"
          :columns="findingColumns"
          :data="findings"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QualityFinding) => r.id"
          :row-props="(row: QualityFinding) => ({ onClick: () => openFinding(row) })"
        >
          <template #empty>
            <NEmpty description="暂无匹配的质量发现" size="small" />
          </template>
        </NDataTable>
        <div v-if="activeTab === 'FINDINGS'" class="pager">
          <span class="pager-text">共 {{ findingTotal }} 条</span>
          <NButton size="tiny" :disabled="findingPage <= 1" @click="((findingPage -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ findingPage }} / {{ Math.max(1, Math.ceil(findingTotal / pageSize)) }}</span>
          <NButton
            size="tiny"
            :disabled="findingPage >= Math.ceil(findingTotal / pageSize)"
            @click="((findingPage += 1), load())"
          >
            下一页
          </NButton>
        </div>
      </section>
    </NSpin>

    <!-- 发起检查 -->
    <NDrawer v-model:show="planModal.show" :width="560" placement="right">
      <NDrawerContent title="发起检查计划" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              计划标题
              <i>*</i>
            </label>
            <NInput v-model:value="planModal.form.title" size="small" maxlength="80" />
          </div>
          <div class="f-row span2">
            <label>检查范围</label>
            <NInput v-model:value="planModal.form.scope" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row">
            <label>责任人</label>
            <NInput v-model:value="planModal.form.owner" size="small" />
          </div>
          <div class="f-row">
            <label>计划日期</label>
            <NDatePicker
              v-model:formatted-value="planModal.form.plannedAt"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              class="date-picker-full"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="planModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="planModal.saving" @click="submitPlan">保存计划</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记发现 -->
    <NDrawer v-model:show="findingModal.show" :width="560" placement="right">
      <NDrawerContent title="登记质量发现" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              事项标题
              <i>*</i>
            </label>
            <NInput v-model:value="findingModal.form.title" size="small" maxlength="80" />
          </div>
          <div class="f-row">
            <label>来源</label>
            <NInput v-model:value="findingModal.form.source" size="small" />
          </div>
          <div class="f-row">
            <label>等级</label>
            <NSelect
              v-model:value="findingModal.form.level"
              size="small"
              :options="
                (Object.keys(FINDING_LEVEL_MAP) as FindingLevel[]).map(k => ({ label: FINDING_LEVEL_MAP[k], value: k }))
              "
            />
          </div>
          <div class="f-row span2">
            <label>责任部门</label>
            <NInput v-model:value="findingModal.form.owner" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="findingModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="findingModal.saving" @click="submitFinding">登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="520" placement="right">
      <NDrawerContent :title="detail.title" closable>
        <div class="d-grid">
          <div v-for="r in detail.rows" :key="r.label" class="d-item">
            <label>{{ r.label }}</label>
            <span>{{ r.value }}</span>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 20261227 L2-A：检查计划编辑/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapAPlanSelectedId"
      label="检查计划"
      :options="gapAPlanOptions"
      :show-create="false"
      edit-text="编辑计划"
      delete-text="删除计划"
      confirm-text="确认删除选中的检查计划？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据。"
      @edit="openGapAPlanEdit"
      @delete="removeGapAPlan"
    />
    <GapAFormModal
      v-model:show="gapAPlanEditShow"
      title="编辑检查计划"
      :fields="gapAPlanFields"
      :model="gapAPlanForm"
      submit-text="保存修改"
      @submit="submitGapAPlanEdit"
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
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.dt :deep(.n-data-table-tr) {
  cursor: pointer;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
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
.dt :deep(.prog-row) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
}
.dt :deep(.prog-val) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.dt :deep(.hbar-track) {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.dt :deep(.hbar-fill) {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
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
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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
.d-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.d-item {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 12px;
  font-size: 12px;
}
.d-item label {
  color: var(--pv-muted);
}
.d-item span {
  color: var(--pv-text);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>

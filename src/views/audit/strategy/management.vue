<script setup lang="ts">
// 20261225-chenweihua：W19-03 管理审计。
// 管理审计项目列表（对象单位 / 审计范围 / 阶段 / 状态），状态 / 阶段 + 关键词筛选与分页；
// 管理缺陷与建议清单（按项目 / 优先级 / 状态筛选）、项目详情抽屉、新建项目与登记缺陷弹窗、缺陷闭环操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { c10StratCoreApi, stratCoreApi } from '../api/strat-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportTableCsv, fileStamp } from '../demo/ext/depth-C10';
import {
  DEFECT_PRIORITY_MAP,
  DEFECT_PRIORITY_OPTIONS,
  DEFECT_STATUS_MAP,
  type DefectPriority,
  type DefectStatus,
  MGMT_PHASE_MAP,
  MGMT_PHASE_OPTIONS,
  MGMT_STATUS_MAP,
  MGMT_STATUS_OPTIONS,
  type MgmtDefect,
  type MgmtPhase,
  type MgmtProject,
  type MgmtStatus
} from '../demo/ext/strat-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyManagement' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function yearLaterStr(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function dateToStr(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseDate(s?: string): number | null {
  if (!s) return null;
  const t = new Date(`${s}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}
function nowText(): string {
  const d = new Date();
  return `${todayStr()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态处理轨迹（模块级响应式，路由切换后仍保留本次会话留痕）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(id: string, seed: TrailEntry[]): TrailEntry[] {
  if (!trailMap[id]) trailMap[id] = seed;
  return trailMap[id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  const list = trailMap[id];
  list.unshift({ at: nowText(), action, operator: '审计专员（演示）', note });
}

const loading = ref(false);
const err = ref('');
const projects = ref<MgmtProject[]>([]);
const projectTotal = ref(0);
const defects = ref<MgmtDefect[]>([]);
const defectTotal = ref(0);

const query = reactive({
  status: null as MgmtStatus | null,
  phase: null as MgmtPhase | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const defectQuery = reactive({
  projectId: null as string | null,
  priority: null as DefectPriority | null,
  status: null as DefectStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const projectPageCount = computed(() => Math.max(1, Math.ceil(projectTotal.value / query.pageSize)));
const defectPageCount = computed(() => Math.max(1, Math.ceil(defectTotal.value / defectQuery.pageSize)));
const projectRange = computed(() => {
  if (!projectTotal.value) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(projectTotal.value, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${projectTotal.value} 条`;
});
const defectRange = computed(() => {
  if (!defectTotal.value) return '共 0 条';
  const s = (defectQuery.pageNum - 1) * defectQuery.pageSize + 1;
  const e = Math.min(defectTotal.value, defectQuery.pageNum * defectQuery.pageSize);
  return `第 ${s}-${e} 条 / 共 ${defectTotal.value} 条`;
});

const projectOptions = computed(() => projects.value.map(p => ({ label: p.name, value: p.id })));

function phaseTagType(p: MgmtPhase): 'info' | 'success' | 'warning' | 'default' {
  if (p === 'FIELD') return 'info';
  if (p === 'REPORT') return 'warning';
  if (p === 'CLOSED') return 'default';
  return 'info';
}

function statusTagType(s: MgmtStatus): 'success' | 'info' | 'warning' | 'default' {
  if (s === 'COMPLETED') return 'success';
  if (s === 'ONGOING') return 'info';
  if (s === 'PAUSED') return 'warning';
  return 'default';
}

function priorityTagType(p: DefectPriority): 'error' | 'warning' | 'success' {
  if (p === 'HIGH') return 'error';
  if (p === 'MEDIUM') return 'warning';
  return 'success';
}

function defectStatusTagType(s: DefectStatus): 'warning' | 'info' | 'success' {
  if (s === 'OPEN') return 'warning';
  if (s === 'RECTIFYING') return 'info';
  return 'success';
}

async function loadProjects(): Promise<void> {
  const page = await stratCoreApi.mgmt.projectPage({
    status: query.status || undefined,
    phase: query.phase || undefined,
    keyword: query.keyword.trim() || undefined,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  projects.value = page.rows || [];
  projectTotal.value = page.total || 0;
}

async function loadDefects(): Promise<void> {
  const page = await stratCoreApi.mgmt.defectPage({
    projectId: defectQuery.projectId || undefined,
    priority: defectQuery.priority || undefined,
    status: defectQuery.status || undefined,
    keyword: defectQuery.keyword.trim() || undefined,
    pageNum: defectQuery.pageNum,
    pageSize: defectQuery.pageSize
  });
  defects.value = page.rows || [];
  defectTotal.value = page.total || 0;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadProjects(), loadDefects()]);
    if (!projects.value.length && projectTotal.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await loadProjects();
    }
  } catch (e) {
    err.value = errText(e);
    projects.value = [];
    defects.value = [];
    projectTotal.value = 0;
    defectTotal.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function searchProjects(): void {
  query.pageNum = 1;
  loadProjects();
}

function resetProjects(): void {
  query.status = null;
  query.phase = null;
  query.keyword = '';
  query.pageNum = 1;
  loadProjects();
}

function searchDefects(): void {
  defectQuery.pageNum = 1;
  loadDefects();
}

function resetDefects(): void {
  defectQuery.projectId = null;
  defectQuery.priority = null;
  defectQuery.status = null;
  defectQuery.keyword = '';
  defectQuery.pageNum = 1;
  loadDefects();
}

// ---------------- 项目详情抽屉 ----------------

const detail = reactive({ show: false, project: null as MgmtProject | null, defectList: [] as MgmtDefect[] });
const defectDetail = reactive({ show: false, item: null as MgmtDefect | null });

async function openDetail(p: MgmtProject): Promise<void> {
  detail.project = p;
  const page = await stratCoreApi.mgmt.defectPage({ projectId: p.id, pageNum: 1, pageSize: 50 });
  detail.defectList = page.rows || [];
  detail.show = true;
}

async function advanceDefect(d: MgmtDefect): Promise<void> {
  const next: DefectStatus = d.status === 'OPEN' ? 'RECTIFYING' : 'CLOSED';
  try {
    await stratCoreApi.mgmt.defectStatus(d.id, next);
    pushTrail(
      d.id,
      next === 'CLOSED' ? '缺陷闭环' : '转入整改中',
      `状态流转：${DEFECT_STATUS_MAP[d.status]} → ${DEFECT_STATUS_MAP[next]}`
    );
    toastOk(next === 'CLOSED' ? '缺陷已闭环，轨迹已记录' : '已转入整改中，轨迹已记录');
    await Promise.all([loadDefects(), loadProjects()]);
    if (detail.project) await openDetail(detail.project);
    if (defectDetail.item && defectDetail.item.id === d.id) {
      defectDetail.item = { ...defectDetail.item, status: next };
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建项目弹窗 ----------------

const projectModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    name: '',
    targetUnit: '',
    scope: '',
    ownerName: '',
    startAt: todayStr(),
    endAt: yearLaterStr(),
    phase: 'PLAN' as MgmtPhase,
    status: 'OPEN' as MgmtStatus,
    conclusion: ''
  }
});

function emptyProjectForm() {
  return {
    name: '',
    targetUnit: '',
    scope: '',
    ownerName: '',
    startAt: todayStr(),
    endAt: yearLaterStr(),
    phase: 'PLAN' as MgmtPhase,
    status: 'OPEN' as MgmtStatus,
    conclusion: ''
  };
}

function openProjectCreate(): void {
  projectModal.editingId = '';
  projectModal.form = emptyProjectForm();
  projectModal.show = true;
}

function openProjectEdit(p: MgmtProject): void {
  projectModal.editingId = p.id;
  projectModal.form = {
    name: p.name,
    targetUnit: p.targetUnit,
    scope: p.scope,
    ownerName: p.ownerName,
    startAt: p.startAt,
    endAt: p.endAt,
    phase: p.phase,
    status: p.status,
    conclusion: p.conclusion
  };
  projectModal.show = true;
}

async function submitProject(): Promise<void> {
  const f = projectModal.form;
  if (!f.name.trim()) {
    toastError('请填写项目名称');
    return;
  }
  if (!f.targetUnit.trim()) {
    toastError('请填写对象单位');
    return;
  }
  if (!f.startAt) {
    toastError('请选择启动日期');
    return;
  }
  if (!f.endAt) {
    toastError('请选择计划完成日期');
    return;
  }
  if (f.endAt < f.startAt) {
    toastError('计划完成日期不能早于启动日期');
    return;
  }
  projectModal.saving = true;
  try {
    if (projectModal.editingId) {
      await c10StratCoreApi.mgmt.projectUpdate(projectModal.editingId, f);
      toastOk('审计项目已更新');
    } else {
      await stratCoreApi.mgmt.projectCreate(f);
      toastOk('管理审计项目已创建');
    }
    projectModal.show = false;
    await loadProjects();
    if (detail.project && detail.project.id === projectModal.editingId) await openDetail(detail.project);
  } catch (e) {
    toastError(e);
  } finally {
    projectModal.saving = false;
  }
}

async function removeProject(p: MgmtProject): Promise<void> {
  try {
    await c10StratCoreApi.mgmt.projectRemove(p.id);
    toastOk(`项目 ${p.code} 及其关联缺陷已删除`);
    if (detail.project?.id === p.id) detail.show = false;
    await Promise.all([loadProjects(), loadDefects()]);
  } catch (e) {
    toastError(e);
  }
}

async function exportProjects(): Promise<void> {
  try {
    const page = await stratCoreApi.mgmt.projectPage({
      status: query.status || undefined,
      phase: query.phase || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `管理审计项目-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '项目名称', key: 'name' },
        { title: '对象单位', key: 'targetUnit' },
        { title: '审计范围', key: 'scope' },
        { title: '阶段', render: (r: MgmtProject) => MGMT_PHASE_MAP[r.phase] },
        { title: '状态', render: (r: MgmtProject) => MGMT_STATUS_MAP[r.status] },
        { title: '负责人', key: 'ownerName' },
        { title: '开始', key: 'startAt' },
        { title: '结束', key: 'endAt' },
        { title: '审计结论', key: 'conclusion' }
      ],
      page.rows
    );
    toastOk(`已导出 ${page.rows.length} 个审计项目（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

// ---------------- 登记缺陷弹窗 ----------------

const defectModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    projectId: '',
    title: '',
    unit: '',
    rootCause: '',
    suggestion: '',
    priority: 'MEDIUM' as DefectPriority,
    status: 'OPEN' as DefectStatus
  }
});

function emptyDefectForm() {
  return {
    projectId: projects.value[0]?.id || '',
    title: '',
    unit: '',
    rootCause: '',
    suggestion: '',
    priority: 'MEDIUM' as DefectPriority,
    status: 'OPEN' as DefectStatus
  };
}

function openDefectCreate(): void {
  defectModal.editingId = '';
  defectModal.form = emptyDefectForm();
  defectModal.show = true;
}

function openDefectEdit(d: MgmtDefect): void {
  defectModal.editingId = d.id;
  defectModal.form = {
    projectId: d.projectId,
    title: d.title,
    unit: d.unit,
    rootCause: d.rootCause,
    suggestion: d.suggestion,
    priority: d.priority,
    status: d.status
  };
  defectModal.show = true;
}

async function submitDefect(): Promise<void> {
  const f = defectModal.form;
  if (!f.projectId) {
    toastError('请选择关联审计项目');
    return;
  }
  if (!f.title.trim()) {
    toastError('请填写缺陷事项');
    return;
  }
  defectModal.saving = true;
  try {
    if (defectModal.editingId) {
      await c10StratCoreApi.mgmt.defectUpdate(defectModal.editingId, f);
      toastOk('缺陷已更新');
    } else {
      await stratCoreApi.mgmt.defectCreate({
        projectId: f.projectId,
        title: f.title,
        rootCause: f.rootCause,
        suggestion: f.suggestion,
        priority: f.priority
      });
      toastOk('管理缺陷已登记');
    }
    defectModal.show = false;
    await loadDefects();
    if (defectDetail.item && defectDetail.item.id === defectModal.editingId) {
      const fresh = defects.value.find(x => x.id === defectModal.editingId);
      if (fresh) defectDetail.item = fresh;
    }
    if (detail.project) await openDetail(detail.project);
  } catch (e) {
    toastError(e);
  } finally {
    defectModal.saving = false;
  }
}

async function removeDefect(d: MgmtDefect): Promise<void> {
  try {
    await c10StratCoreApi.mgmt.defectRemove(d.id);
    toastOk(`缺陷 ${d.code} 已删除`);
    if (defectDetail.item?.id === d.id) defectDetail.show = false;
    await Promise.all([loadDefects(), loadProjects()]);
    if (detail.project) await openDetail(detail.project);
  } catch (e) {
    toastError(e);
  }
}

async function exportDefects(): Promise<void> {
  try {
    const page = await stratCoreApi.mgmt.defectPage({
      projectId: defectQuery.projectId || undefined,
      priority: defectQuery.priority || undefined,
      status: defectQuery.status || undefined,
      keyword: defectQuery.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `管理缺陷清单-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '缺陷事项', key: 'title' },
        { title: '关联项目', key: 'projectName' },
        { title: '单位', key: 'unit' },
        { title: '根因', key: 'rootCause' },
        { title: '建议', key: 'suggestion' },
        { title: '优先级', render: (r: MgmtDefect) => DEFECT_PRIORITY_MAP[r.priority] },
        { title: '状态', render: (r: MgmtDefect) => DEFECT_STATUS_MAP[r.status] },
        { title: '发现日期', key: 'foundAt' }
      ],
      page.rows
    );
    toastOk(`已导出 ${page.rows.length} 条缺陷（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

// ---------------- 缺陷详情抽屉 ----------------

function openDefectDetail(d: MgmtDefect): void {
  ensureTrail(d.id, [
    { at: d.foundAt, action: '缺陷登记', operator: d.unit || '审计组' },
    ...(d.status !== 'OPEN'
      ? [
          {
            at: d.foundAt,
            action: d.status === 'CLOSED' ? '缺陷闭环（演示初始状态）' : '转入整改中（演示初始状态）',
            operator: '审计组'
          }
        ]
      : [])
  ]);
  defectDetail.item = d;
  defectDetail.show = true;
}

const projectColumns = [
  { title: '项目编号', key: 'code', width: 108, render: (p: MgmtProject) => h('span', { class: 'mono' }, p.code) },
  {
    title: '项目名称',
    key: 'name',
    minWidth: 200,
    render: (p: MgmtProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(p) }, () => p.name),
        h('div', { class: 'sub-text' }, `${p.ownerName} · ${p.startAt} 至 ${p.endAt}`)
      ])
  },
  { title: '对象单位', key: 'targetUnit', width: 150 },
  {
    title: '审计范围',
    key: 'scope',
    minWidth: 160,
    render: (p: MgmtProject) => h('span', { class: 'ellipsis', title: p.scope }, p.scope)
  },
  {
    title: '阶段',
    key: 'phase',
    width: 100,
    render: (p: MgmtProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: phaseTagType(p.phase) }, () => MGMT_PHASE_MAP[p.phase])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: MgmtProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(p.status) }, () => MGMT_STATUS_MAP[p.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (p: MgmtProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(p) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openProjectEdit(p) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeProject(p) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除项目 ${p.code} 及其关联缺陷？仅作用于演示内存态。`
          }
        )
      ])
  }
];

const defectColumns = [
  { title: '缺陷编号', key: 'code', width: 108, render: (d: MgmtDefect) => h('span', { class: 'mono' }, d.code) },
  {
    title: '缺陷事项',
    key: 'title',
    minWidth: 160,
    render: (d: MgmtDefect) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDefectDetail(d) }, () => d.title)
  },
  {
    title: '关联项目',
    key: 'projectName',
    width: 150,
    render: (d: MgmtDefect) => h('span', { class: 'ellipsis', title: d.projectName }, d.projectName)
  },
  {
    title: '根因分析',
    key: 'rootCause',
    minWidth: 160,
    render: (d: MgmtDefect) => h('span', { class: 'ellipsis', title: d.rootCause }, d.rootCause)
  },
  {
    title: '优先级',
    key: 'priority',
    width: 88,
    render: (d: MgmtDefect) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: priorityTagType(d.priority) },
        () => DEFECT_PRIORITY_MAP[d.priority]
      )
  },
  {
    title: '整改状态',
    key: 'status',
    width: 100,
    render: (d: MgmtDefect) =>
      h(NTag, { size: 'tiny', bordered: false, type: defectStatusTagType(d.status) }, () => DEFECT_STATUS_MAP[d.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (d: MgmtDefect) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDefectDetail(d) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDefectEdit(d) }, () => '编辑'),
        d.status === 'CLOSED'
          ? null
          : h(
              NPopconfirm,
              { onPositiveClick: () => advanceDefect(d) },
              {
                trigger: () =>
                  h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                    d.status === 'OPEN' ? '推进整改' : '闭环'
                  ),
                default: () =>
                  `确认将缺陷「${d.code}」${d.status === 'OPEN' ? '推进至整改中' : '闭环'}？操作将记录处理轨迹。`
              }
            ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeDefect(d) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除缺陷 ${d.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="管理审计" desc="管理审计项目履职、内控与流程缺陷跟踪；缺陷建议按项目闭环管理">
    <PageAiAdvice page-key="strategy/management" />
    <template #actions>
      <!-- 20261227-chenweihua：两张表各自的筛选条件移回各自卡片头部，避免页头出现两组相似的搜索区造成“重复搜索”误解 -->
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportProjects">导出项目 CSV</NButton>
      <NButton size="small" @click="exportDefects">导出缺陷 CSV</NButton>
      <NButton size="small" type="primary" @click="openProjectCreate">新建项目</NButton>
      <NButton size="small" @click="openDefectCreate">登记缺陷</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">管理审计项目</div>
        <!-- 20261227-chenweihua：项目台账筛选区 -->
        <AuditFilterBar>
          <NSelect
            v-model:value="query.status"
            size="small"
            placeholder="项目状态"
            clearable
            :options="MGMT_STATUS_OPTIONS"
            class="w-110"
            @update:value="searchProjects"
          />
          <NSelect
            v-model:value="query.phase"
            size="small"
            placeholder="阶段"
            clearable
            :options="MGMT_PHASE_OPTIONS"
            class="w-110"
            @update:value="searchProjects"
          />
          <NInput
            v-model:value="query.keyword"
            size="small"
            placeholder="项目 / 单位 / 范围 / 责任人"
            clearable
            class="w-220"
            @keyup.enter="searchProjects"
          />
          <NButton size="small" type="primary" @click="searchProjects">查询</NButton>
          <NButton size="small" @click="resetProjects">重置</NButton>
        </AuditFilterBar>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="projectColumns"
          :data="projects"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MgmtProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无管理审计项目，可新建审计项目" size="small">
              <NButton size="small" type="primary" @click="openProjectCreate">新建项目</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">{{ projectRange }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadProjects())">
          上一页
        </NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ projectPageCount }}</span>
        <NButton
          size="tiny"
          :disabled="query.pageNum >= projectPageCount"
          @click="((query.pageNum += 1), loadProjects())"
        >
          下一页
        </NButton>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">管理缺陷与建议清单</div>
        <!-- 20261227-chenweihua：缺陷台账筛选区 -->
        <AuditFilterBar>
          <NSelect
            v-model:value="defectQuery.projectId"
            size="small"
            placeholder="审计项目"
            clearable
            :options="projectOptions"
            class="w-220"
            @update:value="searchDefects"
          />
          <NSelect
            v-model:value="defectQuery.priority"
            size="small"
            placeholder="优先级"
            clearable
            :options="DEFECT_PRIORITY_OPTIONS"
            class="w-100"
            @update:value="searchDefects"
          />
          <NSelect
            v-model:value="defectQuery.status"
            size="small"
            placeholder="整改状态"
            clearable
            :options="Object.entries(DEFECT_STATUS_MAP).map(([value, label]) => ({ label, value }))"
            class="w-110"
            @update:value="searchDefects"
          />
          <NInput
            v-model:value="defectQuery.keyword"
            size="small"
            placeholder="缺陷 / 根因 / 建议"
            clearable
            class="w-200"
            @keyup.enter="searchDefects"
          />
          <NButton size="small" type="primary" @click="searchDefects">查询</NButton>
          <NButton size="small" @click="resetDefects">重置</NButton>
        </AuditFilterBar>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="defectColumns"
          :data="defects"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MgmtDefect) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无管理缺陷记录，可登记缺陷与整改建议" size="small">
              <NButton size="small" type="primary" @click="openDefectCreate">登记缺陷</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">{{ defectRange }}</span>
        <NButton size="tiny" :disabled="defectQuery.pageNum <= 1" @click="((defectQuery.pageNum -= 1), loadDefects())">
          上一页
        </NButton>
        <span class="pager-cur">{{ defectQuery.pageNum }} / {{ defectPageCount }}</span>
        <NButton
          size="tiny"
          :disabled="defectQuery.pageNum >= defectPageCount"
          @click="((defectQuery.pageNum += 1), loadDefects())"
        >
          下一页
        </NButton>
      </div>
    </div>

    <!-- 项目详情 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.project" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.project.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="phaseTagType(detail.project.phase)">
              {{ MGMT_PHASE_MAP[detail.project.phase] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.project.status)">
              {{ MGMT_STATUS_MAP[detail.project.status] }}
            </NTag>
            <span class="mono">{{ detail.project.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>对象单位</label>
            {{ detail.project.targetUnit }}
          </div>
          <div>
            <label>项目负责人</label>
            {{ detail.project.ownerName }}
          </div>
          <div>
            <label>实施周期</label>
            {{ detail.project.startAt }} 至 {{ detail.project.endAt }}
          </div>
        </div>
        <div class="d-block">
          <label>审计范围</label>
          <p>{{ detail.project.scope || '-' }}</p>
        </div>
        <div class="d-block">
          <label>审计结论</label>
          <p>{{ detail.project.conclusion || '-' }}</p>
        </div>
        <div class="d-block">
          <label>关联缺陷建议（{{ detail.defectList.length }}）</label>
          <div v-if="detail.defectList.length" class="defect-list">
            <div v-for="d in detail.defectList" :key="d.id" class="defect-row">
              <NTag size="tiny" :bordered="false" :type="priorityTagType(d.priority)">
                {{ DEFECT_PRIORITY_MAP[d.priority] }}
              </NTag>
              <button class="link" @click="openDefectDetail(d)">{{ d.title }}</button>
              <NTag size="tiny" :bordered="false" :type="defectStatusTagType(d.status)">
                {{ DEFECT_STATUS_MAP[d.status] }}
              </NTag>
            </div>
          </div>
          <div v-else>
            <NEmpty description="暂无关联缺陷，可登记" size="small">
              <NButton size="small" type="primary" @click="openDefectCreate">登记缺陷</NButton>
            </NEmpty>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openProjectEdit(detail.project!)">编辑项目</NButton>
            <NButton size="small" type="warning" @click="openDefectCreate">登记缺陷</NButton>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeProject(detail.project!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除项目</NButton>
              </template>
              确认删除该项目及其关联缺陷？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 缺陷详情 -->
    <NDrawer v-model:show="defectDetail.show" :width="560" placement="right">
      <NDrawerContent v-if="defectDetail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ defectDetail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="priorityTagType(defectDetail.item.priority)">
              {{ DEFECT_PRIORITY_MAP[defectDetail.item.priority] }}优先级
            </NTag>
            <NTag size="small" :bordered="false" :type="defectStatusTagType(defectDetail.item.status)">
              {{ DEFECT_STATUS_MAP[defectDetail.item.status] }}
            </NTag>
            <span class="mono">{{ defectDetail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>关联项目</label>
            {{ defectDetail.item.projectName }}
          </div>
          <div>
            <label>对象单位</label>
            {{ defectDetail.item.unit }}
          </div>
          <div>
            <label>发现日期</label>
            {{ defectDetail.item.foundAt }}
          </div>
        </div>
        <div class="d-block">
          <label>根因分析</label>
          <p>{{ defectDetail.item.rootCause || '-' }}</p>
        </div>
        <div class="d-block">
          <label>整改建议</label>
          <p>{{ defectDetail.item.suggestion || '-' }}</p>
        </div>
        <div class="d-block">
          <label>处理轨迹（{{ trailMap[defectDetail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[defectDetail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[defectDetail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </div>
        <div class="m-foot">
          <NButton size="small" type="primary" @click="openDefectEdit(defectDetail.item!)">编辑</NButton>
          <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeDefect(defectDetail.item!)">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除</NButton>
            </template>
            确认删除该缺陷？仅作用于演示内存态。
          </NPopconfirm>
          <NPopconfirm v-if="defectDetail.item.status !== 'CLOSED'" @positive-click="advanceDefect(defectDetail.item)">
            <template #trigger>
              <NButton size="small" type="warning">
                {{ defectDetail.item.status === 'OPEN' ? '推进整改' : '闭环缺陷' }}
              </NButton>
            </template>
            确认推进该缺陷状态？操作将记录处理轨迹。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑项目 -->
    <NDrawer v-model:show="projectModal.show" :width="600" placement="right">
      <NDrawerContent :title="projectModal.editingId ? '编辑管理审计项目' : '新建管理审计项目'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              项目名称
              <i>*</i>
            </label>
            <NInput v-model:value="projectModal.form.name" size="small" maxlength="120" />
          </div>
          <div class="f-row">
            <label>
              对象单位
              <i>*</i>
            </label>
            <NInput v-model:value="projectModal.form.targetUnit" size="small" placeholder="如：新能源事业部" />
          </div>
          <div class="f-row">
            <label>项目负责人</label>
            <NInput v-model:value="projectModal.form.ownerName" size="small" placeholder="部门-姓名" />
          </div>
          <div class="f-row">
            <label>启动日期</label>
            <NDatePicker
              :value="parseDate(projectModal.form.startAt)"
              type="date"
              size="small"
              clearable
              class="w-full"
              placeholder="选择启动日期"
              @update:value="(v: number | null) => (projectModal.form.startAt = v ? dateToStr(v) : '')"
            />
          </div>
          <div class="f-row">
            <label>计划完成</label>
            <NDatePicker
              :value="parseDate(projectModal.form.endAt)"
              type="date"
              size="small"
              clearable
              class="w-full"
              placeholder="选择计划完成日期"
              @update:value="(v: number | null) => (projectModal.form.endAt = v ? dateToStr(v) : '')"
            />
          </div>
          <div class="f-row span2">
            <label>审计范围</label>
            <NInput v-model:value="projectModal.form.scope" type="textarea" size="small" :rows="3" />
          </div>
          <template v-if="projectModal.editingId">
            <div class="f-row">
              <label>审计阶段</label>
              <NSelect v-model:value="projectModal.form.phase" size="small" :options="MGMT_PHASE_OPTIONS" />
            </div>
            <div class="f-row">
              <label>项目状态</label>
              <NSelect v-model:value="projectModal.form.status" size="small" :options="MGMT_STATUS_OPTIONS" />
            </div>
            <div class="f-row span2">
              <label>审计结论</label>
              <NInput v-model:value="projectModal.form.conclusion" type="textarea" size="small" :rows="3" />
            </div>
          </template>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="projectModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="projectModal.saving" @click="submitProject">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记 / 编辑缺陷 -->
    <NDrawer v-model:show="defectModal.show" :width="600" placement="right">
      <NDrawerContent :title="defectModal.editingId ? '编辑管理缺陷' : '登记管理缺陷'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              关联项目
              <i>*</i>
            </label>
            <NSelect v-model:value="defectModal.form.projectId" size="small" :options="projectOptions" />
          </div>
          <div class="f-row span2">
            <label>
              缺陷事项
              <i>*</i>
            </label>
            <NInput v-model:value="defectModal.form.title" size="small" maxlength="120" />
          </div>
          <div class="f-row">
            <label>优先级</label>
            <NSelect v-model:value="defectModal.form.priority" size="small" :options="DEFECT_PRIORITY_OPTIONS" />
          </div>
          <div v-if="defectModal.editingId" class="f-row">
            <label>整改状态</label>
            <NSelect
              v-model:value="defectModal.form.status"
              size="small"
              :options="Object.entries(DEFECT_STATUS_MAP).map(([value, label]) => ({ label, value }))"
            />
          </div>
          <div v-if="defectModal.editingId" class="f-row span2">
            <label>对象单位</label>
            <NInput v-model:value="defectModal.form.unit" size="small" />
          </div>
          <div class="f-row span2">
            <label>根因分析</label>
            <NInput v-model:value="defectModal.form.rootCause" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>整改建议</label>
            <NInput v-model:value="defectModal.form.suggestion" type="textarea" size="small" :rows="2" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="defectModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="defectModal.saving" @click="submitDefect">登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <SpecialMethodPanel type-key="strategy/management" />
  </AuditPage>
</template>

<style scoped>
.w-full {
  width: 100%;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261227-chenweihua：筛选区放入卡片头部后右侧对齐、间距收紧，窄屏自动折行 */
.card-head .filters {
  flex: 1 1 auto;
  justify-content: flex-end;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.w-100 {
  width: 100px;
}
.w-110 {
  width: 110px;
}
.w-200 {
  width: 200px;
}
.w-220 {
  width: 220px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 220px;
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
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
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
  white-space: pre-wrap;
}
.defect-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.defect-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

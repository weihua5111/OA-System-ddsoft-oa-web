<script setup lang="ts">
// 20261227：专项审计 2.0 共享深度工作台（23 个新专题页薄壳复用）。
// 7 个页签：项目台账 / 风险画像 / 审计程序 / 评价指标 / 问题清单 / 依据与模型 / 报告与底稿。
// 数据仅经 special-catalog（静态方法链）与 specialExpansionApi（演示内存库）访问；写操作均为前端内存态。
import { computed, defineOptions, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../../components/AuditPage.vue';
import PageAiAdvice from '../../components/PageAiAdvice.vue';
import { SPECIAL_CATEGORY_MAP, getSpecialType } from '../../demo/ext/special-catalog';
import { METRIC_LABELS, createEmptyTypeMetrics } from '../../demo/ext/special-metrics';
import { specialExpansionApi } from '../../api/special-expansion-api';
import { errText, toastError, toastOk } from '../../feedback';
import AuditFilterBar from '../../components/AuditFilterBar.vue';
import {
  C10TraceList,
  type CsvColumn,
  createTraceMap,
  downloadWord,
  escapeHtml,
  exportTableCsv,
  fileStamp,
  requireFields
} from '../../demo/ext/depth-C10';
import {
  type RiskLevelLite,
  SPECIAL_FINDING_NEXT,
  SPECIAL_FINDING_STATUS_MAP,
  SPECIAL_FINDING_STATUS_OPTIONS,
  SPECIAL_PRIORITY_MAP,
  SPECIAL_PROGRAM_STATUS_MAP,
  SPECIAL_PROGRAM_STATUS_OPTIONS,
  SPECIAL_PROJECT_NEXT,
  SPECIAL_PROJECT_STATUS_MAP,
  SPECIAL_PROJECT_STATUS_OPTIONS,
  SPECIAL_RISK_LEVEL_MAP,
  type SpecialFinding,
  type SpecialFindingStatus,
  type SpecialIndicatorDef,
  type SpecialProgramState,
  type SpecialProgramStatus,
  type SpecialProject,
  type SpecialProjectStatus,
  type SpecialTrendDir,
  type SpecialTypeDef,
  specialOverallScore,
  specialScoreGrade
} from '../../demo/ext/special-expansion-types';

const props = defineProps<{ typeKey: string }>();

defineOptions({ name: 'SpecialDeepWorkbench' });

type TypeStats = Awaited<ReturnType<typeof specialExpansionApi.typeStats>>;

const def = computed<SpecialTypeDef | undefined>(() => getSpecialType(props.typeKey));

const loading = ref(false);
const loadError = ref('');
const stats = ref<TypeStats | null>(null);
const projects = ref<SpecialProject[]>([]);
const findings = ref<SpecialFinding[]>([]);
const programStates = ref<Record<string, SpecialProgramState>>({});
const indicators = ref<SpecialIndicatorDef[]>([]);
const activeTab = ref('projects');

const trails = createTraceMap();

// ---------------- 枚举选项与展示辅助 ----------------

const riskOptions = (Object.keys(SPECIAL_RISK_LEVEL_MAP) as RiskLevelLite[]).map(k => ({
  label: SPECIAL_RISK_LEVEL_MAP[k],
  value: k
}));

function riskTagType(level: RiskLevelLite): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function projectStatusType(status: SpecialProjectStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (status === 'CLOSED') return 'success';
  if (status === 'ONGOING') return 'info';
  if (status === 'REPORTING' || status === 'RECTIFYING') return 'warning';
  if (status === 'SUSPENDED') return 'error';
  return 'default';
}

function findingStatusType(status: SpecialFindingStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (status === 'CLOSED') return 'success';
  if (status === 'RECTIFYING') return 'warning';
  return 'error';
}

function programStatusType(status: SpecialProgramStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (status === 'DONE') return 'success';
  if (status === 'EXCEPTION') return 'error';
  if (status === 'IN_PROGRESS') return 'info';
  return 'default';
}

function gradeType(grade: string): 'error' | 'warning' | 'info' | 'success' {
  if (grade === 'A') return 'success';
  if (grade === 'B') return 'info';
  if (grade === 'C') return 'warning';
  return 'error';
}

function fmtWan(n: number): string {
  return (Number(n) || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function trendMeta(trend: SpecialTrendDir): { text: string; cls: string } {
  if (trend === 'UP') return { text: '↑ 上升', cls: 'trend-up' };
  if (trend === 'DOWN') return { text: '↓ 下降', cls: 'trend-down' };
  return { text: '→ 持平', cls: 'trend-flat' };
}

// ---------------- 数据加载 ----------------

const detail = reactive({ show: false, project: null as SpecialProject | null });

async function loadAll(): Promise<void> {
  if (!def.value) return;
  loading.value = true;
  loadError.value = '';
  try {
    const key = props.typeKey;
    const [s, ps, fs, pst, inds] = await Promise.all([
      specialExpansionApi.typeStats(key),
      specialExpansionApi.projects.list(key),
      specialExpansionApi.findings.list(key),
      specialExpansionApi.programs.states(key),
      specialExpansionApi.indicators.list(key)
    ]);
    stats.value = s;
    projects.value = ps;
    findings.value = fs;
    programStates.value = pst;
    indicators.value = inds;
    if (detail.project) {
      const latest = projects.value.find(p => p.id === detail.project?.id);
      if (latest) detail.project = latest;
      else detail.show = false;
    }
  } catch (e) {
    loadError.value = errText(e);
    stats.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

// ---------------- KPI 与风险画像派生 ----------------

const kpis = computed(() => {
  const s = stats.value ?? createEmptyTypeMetrics();
  const score = s.overallScore || specialOverallScore(indicators.value);
  const programTotal = s.programsTotal || def.value?.programs.length || 0;
  return {
    total: s.projectsTotal || s.projects,
    active: s.projectsActive || s.active,
    ongoing: s.projectsOngoing,
    reporting: s.projectsReporting,
    rectifying: s.projectsRectifying,
    closed: s.projectsClosed || s.closed,
    openFindings: s.findingsOpen || s.openFindings,
    findingTotal: s.findingsTotal || s.findings,
    findingsClosed: s.findingsClosed,
    projectAmount: s.projectAmountWan || s.amountWan,
    findingAmount: s.findingAmountWan,
    programRate: s.programRate,
    programDone: s.programsDone,
    programTotal,
    score,
    grade: specialScoreGrade(score)
  };
});

const riskSummary = computed(() => {
  const risks = def.value?.risks ?? [];
  return {
    high: risks.filter(r => r.level === 'HIGH').length,
    alert: risks.filter(r => r.alert).length,
    hits: risks.reduce((sum, r) => sum + (Number(r.hits) || 0), 0),
    amount: Math.round(risks.reduce((sum, r) => sum + (Number(r.amountWan) || 0), 0) * 100) / 100
  };
});

const severityBars = computed(() => {
  const counts: Record<RiskLevelLite, number> = { HIGH: 0, MID: 0, LOW: 0 };
  findings.value.forEach(f => {
    counts[f.severity] += 1;
  });
  const total = Math.max(1, findings.value.length);
  return (['HIGH', 'MID', 'LOW'] as RiskLevelLite[]).map(k => ({
    key: k,
    label: SPECIAL_RISK_LEVEL_MAP[k],
    count: counts[k],
    pct: Math.round((counts[k] / total) * 100)
  }));
});

const ownerRank = computed(() => {
  const map = new Map<string, number>();
  findings.value.forEach(f => map.set(f.owner, (map.get(f.owner) || 0) + 1));
  const arr = Array.from(map.entries())
    .map(([owner, count]) => ({ owner, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const max = Math.max(1, ...arr.map(a => a.count));
  return arr.map(a => ({ ...a, pct: Math.round((a.count / max) * 100) }));
});

// ---------------- 页签 1：项目台账 ----------------

const projectQuery = reactive({
  status: null as SpecialProjectStatus | null,
  keyword: ''
});

const filteredProjects = computed(() => {
  const text = projectQuery.keyword.trim().toLowerCase();
  return projects.value.filter(p => {
    if (projectQuery.status && p.status !== projectQuery.status) return false;
    if (text && ![p.code, p.name, p.org, p.leader].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const projectModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    name: '',
    org: '',
    leader: '',
    period: '',
    riskLevel: 'MID' as RiskLevelLite,
    planEnd: null as string | null,
    teamSize: 1,
    scope: '',
    progress: 0,
    rectRate: 0
  }
});

function resetProjectForm(): void {
  projectModal.form = {
    name: '',
    org: '',
    leader: '',
    period: '',
    riskLevel: 'MID',
    planEnd: null,
    teamSize: 1,
    scope: '',
    progress: 0,
    rectRate: 0
  };
}

function openCreateProject(): void {
  projectModal.editingId = '';
  resetProjectForm();
  projectModal.show = true;
}

function openEditProject(p: SpecialProject): void {
  projectModal.editingId = p.id;
  projectModal.form = {
    name: p.name,
    org: p.org,
    leader: p.leader,
    period: p.period,
    riskLevel: p.riskLevel,
    planEnd: p.planEnd,
    teamSize: p.teamSize,
    scope: p.scope,
    progress: p.progress,
    rectRate: p.rectRate
  };
  projectModal.show = true;
}

async function submitProject(): Promise<void> {
  const f = projectModal.form;
  const msg = requireFields([
    { label: '项目名称', value: f.name },
    { label: '被审计单位', value: f.org },
    { label: '审计组长', value: f.leader },
    { label: '审计期间', value: f.period },
    { label: '计划完成日期', value: f.planEnd }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (!(Number(f.teamSize) >= 1)) {
    toastError('审计组人数至少为 1 人');
    return;
  }
  if (projectModal.editingId) {
    if (Number(f.progress) < 0 || Number(f.progress) > 100 || Number(f.rectRate) < 0 || Number(f.rectRate) > 100) {
      toastError('进度与整改率须在 0–100 之间');
      return;
    }
  }
  projectModal.saving = true;
  try {
    const key = props.typeKey;
    if (projectModal.editingId) {
      await specialExpansionApi.projects.update(key, projectModal.editingId, {
        name: f.name.trim(),
        org: f.org.trim(),
        leader: f.leader.trim(),
        period: f.period.trim(),
        riskLevel: f.riskLevel,
        planEnd: f.planEnd || '',
        teamSize: Number(f.teamSize),
        scope: f.scope.trim(),
        progress: Number(f.progress),
        rectRate: Number(f.rectRate)
      });
      trails.push(projectModal.editingId, '编辑专项项目', { note: f.name.trim() });
      toastOk('专项项目已更新');
    } else {
      const created = await specialExpansionApi.projects.create(key, {
        name: f.name.trim(),
        org: f.org.trim(),
        leader: f.leader.trim(),
        period: f.period.trim(),
        riskLevel: f.riskLevel,
        planEnd: f.planEnd || '',
        teamSize: Number(f.teamSize),
        scope: f.scope.trim()
      });
      trails.ensure(created.id, [{ time: '', operator: '当前用户', action: '新增专项项目', note: created.name }]);
      toastOk('专项项目已创建（演示内存态，刷新复位）');
    }
    projectModal.show = false;
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  } finally {
    projectModal.saving = false;
  }
}

async function removeProject(p: SpecialProject): Promise<void> {
  try {
    await specialExpansionApi.projects.remove(props.typeKey, p.id);
    trails.push(p.id, '删除专项项目', { note: p.code });
    toastOk(`项目 ${p.code} 已删除（演示内存态）`);
    if (detail.project?.id === p.id) detail.show = false;
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  }
}

async function transitionProject(p: SpecialProject, next: SpecialProjectStatus): Promise<void> {
  try {
    await specialExpansionApi.projects.transition(props.typeKey, p.id, next);
    trails.push(p.id, '项目状态流转', {
      note: `${SPECIAL_PROJECT_STATUS_MAP[p.status]} → ${SPECIAL_PROJECT_STATUS_MAP[next]}`
    });
    toastOk(`项目 ${p.code} 已流转为「${SPECIAL_PROJECT_STATUS_MAP[next]}」`);
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  }
}

function openDetail(p: SpecialProject): void {
  detail.project = p;
  detail.show = true;
}

const drawerFindings = computed(() =>
  detail.project ? findings.value.filter(f => f.projectId === detail.project?.id) : []
);

const drawerTrails = computed(() => (detail.project ? trails.map[detail.project.id] || [] : []));

const projectColumns: DataTableColumns<SpecialProject> = [
  { title: '编号', key: 'code', width: 118, render: r => h('span', { class: 'mono' }, r.code) },
  {
    title: '项目名称',
    key: 'name',
    minWidth: 180,
    render: r =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.scope || '—')
      ])
  },
  { title: '被审计单位', key: 'org', width: 150, ellipsis: { tooltip: true } },
  { title: '组长', key: 'leader', width: 84 },
  { title: '审计期间', key: 'period', width: 118, render: r => h('span', { class: 'nowrap' }, r.period) },
  {
    title: '状态',
    key: 'status',
    width: 92,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: projectStatusType(r.status) },
        () => SPECIAL_PROJECT_STATUS_MAP[r.status]
      )
  },
  {
    title: '进度',
    key: 'progress',
    width: 116,
    render: r =>
      h('div', { class: 'prog-cell' }, [
        h('div', { class: 'prog-bar' }, [h('i', { style: { width: `${r.progress}%` } })]),
        h('span', { class: 'num' }, `${r.progress}%`)
      ])
  },
  {
    title: '风险',
    key: 'riskLevel',
    width: 70,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: riskTagType(r.riskLevel) },
        () => SPECIAL_RISK_LEVEL_MAP[r.riskLevel]
      )
  },
  { title: '发现', key: 'findings', width: 56, align: 'center' },
  {
    title: '项目金额(万)',
    key: 'amountWan',
    width: 104,
    align: 'right',
    render: r => h('span', { class: 'num' }, fmtWan(r.amountWan))
  },
  { title: '整改率', key: 'rectRate', width: 76, align: 'right', render: r => `${r.rectRate}%` },
  { title: '计划完成', key: 'planEnd', width: 102, render: r => h('span', { class: 'nowrap' }, r.planEnd) },
  {
    title: '操作',
    key: 'ops',
    width: 288,
    fixed: 'right',
    render: r =>
      h('div', { class: 'ops-wrap' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '查看'),
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEditProject(r) }, () => '编辑')
          : null,
        ...SPECIAL_PROJECT_NEXT[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => transitionProject(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => a.label),
              default: () => `确认将项目 ${r.code} 流转为「${SPECIAL_PROJECT_STATUS_MAP[a.value]}」？`
            }
          )
        ),
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeProject(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除项目 ${r.code}？仅作用于演示内存态。`
              }
            )
          : h('span', { class: 'muted tiny' }, '已归档只读')
      ])
  }
];

function exportProjectsCsv(): void {
  if (!filteredProjects.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  const columns: Array<CsvColumn<SpecialProject>> = [
    { title: '项目编号', key: 'code' },
    { title: '项目名称', key: 'name' },
    { title: '被审计单位', key: 'org' },
    { title: '审计组长', key: 'leader' },
    { title: '审计期间', key: 'period' },
    { title: '状态', render: r => SPECIAL_PROJECT_STATUS_MAP[r.status] },
    { title: '进度(%)', key: 'progress' },
    { title: '风险等级', render: r => SPECIAL_RISK_LEVEL_MAP[r.riskLevel] },
    { title: '发现问题数', key: 'findings' },
    { title: '项目涉及金额(万元,项目台账)', key: 'amountWan' },
    { title: '整改率(%)', key: 'rectRate' },
    { title: '计划完成日', key: 'planEnd' },
    { title: '审计组人数', key: 'teamSize' },
    { title: '审计范围', key: 'scope' }
  ];
  exportTableCsv(`${def.value?.name ?? '专项审计'}-项目台账-${fileStamp()}.csv`, columns, filteredProjects.value);
  toastOk(`已按当前筛选导出 ${filteredProjects.value.length} 个项目（CSV）`);
}

// ---------------- 页签 3：审计程序 ----------------

type ProgramRow = SpecialTypeDef['programs'][number] & { state: SpecialProgramState };

const programFilter = ref<SpecialProgramStatus | null>(null);

const programRows = computed<ProgramRow[]>(() =>
  (def.value?.programs ?? []).map(p => ({
    ...p,
    state: programStates.value[p.code] || {
      status: 'NOT_STARTED' as SpecialProgramStatus,
      executor: '',
      conclusion: '',
      evidenceCount: 0
    }
  }))
);

const filteredPrograms = computed(() =>
  programFilter.value ? programRows.value.filter(p => p.state.status === programFilter.value) : programRows.value
);

// 程序执行数 / 执行率统一使用 metrics（kpis.programDone / kpis.programRate），不再本地重复 reduce。

const programModal = reactive({
  show: false,
  saving: false,
  code: '',
  form: {
    status: 'NOT_STARTED' as SpecialProgramStatus,
    executor: '',
    evidenceCount: 0,
    conclusion: ''
  }
});

function openProgramEdit(row: ProgramRow): void {
  programModal.code = row.code;
  programModal.form = {
    status: row.state.status,
    executor: row.state.executor,
    evidenceCount: row.state.evidenceCount,
    conclusion: row.state.conclusion
  };
  programModal.show = true;
}

async function submitProgram(): Promise<void> {
  const f = programModal.form;
  if ((f.status === 'DONE' || f.status === 'EXCEPTION') && !f.conclusion.trim()) {
    toastError('程序标记完成或存在例外时，必须填写执行结论');
    return;
  }
  if ((f.status === 'DONE' || f.status === 'EXCEPTION') && Number(f.evidenceCount) < 1) {
    toastError('程序标记完成前至少需归档 1 份审计证据');
    return;
  }
  programModal.saving = true;
  try {
    await specialExpansionApi.programs.update(props.typeKey, programModal.code, {
      status: f.status,
      executor: f.executor.trim(),
      evidenceCount: Number(f.evidenceCount) || 0,
      conclusion: f.conclusion.trim()
    });
    trails.push(programModal.code, '更新审计程序执行', {
      note: `${SPECIAL_PROGRAM_STATUS_MAP[f.status]}；证据 ${Number(f.evidenceCount) || 0} 份`
    });
    toastOk('审计程序执行记录已保存');
    programModal.show = false;
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  } finally {
    programModal.saving = false;
  }
}

const programColumns: DataTableColumns<ProgramRow> = [
  { title: '代码', key: 'code', width: 104, render: r => h('span', { class: 'mono' }, r.code) },
  { title: '程序名称', key: 'name', minWidth: 170 },
  { title: '应对风险', key: 'risk', width: 170, ellipsis: { tooltip: true } },
  { title: '执行方法', key: 'method', width: 200, ellipsis: { tooltip: true } },
  { title: '数据来源', key: 'dataSource', width: 150, ellipsis: { tooltip: true } },
  { title: '抽样口径', key: 'sample', width: 170, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: programStatusType(r.state.status) },
        () => SPECIAL_PROGRAM_STATUS_MAP[r.state.status]
      )
  },
  { title: '执行人', key: 'executor', width: 84, render: r => r.state.executor || '—' },
  { title: '证据数', key: 'evidenceCount', width: 64, align: 'center', render: r => r.state.evidenceCount },
  {
    title: '执行结论',
    key: 'conclusion',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: r => r.state.conclusion || '—'
  },
  {
    title: '操作',
    key: 'ops',
    width: 72,
    fixed: 'right',
    render: r =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openProgramEdit(r) }, () => '更新')
  }
];

// ---------------- 页签 4：评价指标 ----------------

const weightSum = computed(() => indicators.value.reduce((sum, i) => sum + (Number(i.weight) || 0), 0));

const indicatorModal = reactive({
  show: false,
  saving: false,
  code: '',
  form: { actual: '', score: 0 }
});

function openIndicatorEdit(row: SpecialIndicatorDef): void {
  indicatorModal.code = row.code;
  indicatorModal.form = { actual: row.actual, score: row.score };
  indicatorModal.show = true;
}

async function submitIndicator(): Promise<void> {
  const score = Number(indicatorModal.form.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    toastError('指标得分须在 0–100 之间');
    return;
  }
  indicatorModal.saving = true;
  try {
    await specialExpansionApi.indicators.update(props.typeKey, indicatorModal.code, {
      actual: indicatorModal.form.actual.trim(),
      score
    });
    trails.push(indicatorModal.code, '更新评价指标得分', { note: `得分 ${score} 分` });
    toastOk('指标评价已保存，等级由数据层重算');
    indicatorModal.show = false;
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  } finally {
    indicatorModal.saving = false;
  }
}

const indicatorColumns: DataTableColumns<SpecialIndicatorDef> = [
  { title: '代码', key: 'code', width: 100, render: r => h('span', { class: 'mono' }, r.code) },
  { title: '指标', key: 'name', minWidth: 160 },
  { title: '口径 / 公式', key: 'formula', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '目标值', key: 'target', width: 120 },
  { title: '本期实际', key: 'actual', width: 120 },
  { title: '单位', key: 'unit', width: 70, align: 'center' },
  { title: '权重%', key: 'weight', width: 70, align: 'right' },
  { title: '得分', key: 'score', width: 70, align: 'right', render: r => h('span', { class: 'num strong' }, r.score) },
  {
    title: '等级',
    key: 'level',
    width: 64,
    align: 'center',
    render: r => h(NTag, { size: 'small', bordered: false, type: gradeType(r.level) }, () => r.level)
  },
  {
    title: '趋势',
    key: 'trend',
    width: 90,
    render: r => h('span', { class: trendMeta(r.trend).cls }, trendMeta(r.trend).text)
  },
  {
    title: '操作',
    key: 'ops',
    width: 72,
    fixed: 'right',
    render: r =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openIndicatorEdit(r) }, () => '更新')
  }
];

// ---------------- 页签 5：问题清单 ----------------

const findingQuery = reactive({
  status: null as SpecialFindingStatus | null,
  severity: null as RiskLevelLite | null,
  keyword: ''
});

const filteredFindings = computed(() => {
  const text = findingQuery.keyword.trim().toLowerCase();
  return findings.value.filter(f => {
    if (findingQuery.status && f.status !== findingQuery.status) return false;
    if (findingQuery.severity && f.severity !== findingQuery.severity) return false;
    if (text && ![f.code, f.title, f.owner, f.projectName, f.basis].some(v => v.toLowerCase().includes(text)))
      return false;
    return true;
  });
});

const projectOptions = computed(() => projects.value.map(p => ({ label: `${p.code} ${p.name}`, value: p.id })));

const findingModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    projectId: null as string | null,
    title: '',
    basis: '',
    amountWan: 0,
    severity: 'MID' as RiskLevelLite,
    owner: '',
    dueDate: null as string | null
  }
});

function openCreateFinding(): void {
  findingModal.editingId = '';
  findingModal.form = {
    projectId: projects.value[0]?.id ?? null,
    title: '',
    basis: '',
    amountWan: 0,
    severity: 'MID',
    owner: '',
    dueDate: null
  };
  findingModal.show = true;
}

function openEditFinding(f: SpecialFinding): void {
  findingModal.editingId = f.id;
  findingModal.form = {
    projectId: f.projectId,
    title: f.title,
    basis: f.basis,
    amountWan: f.amountWan,
    severity: f.severity,
    owner: f.owner,
    dueDate: f.dueDate
  };
  findingModal.show = true;
}

async function submitFinding(): Promise<void> {
  const f = findingModal.form;
  const msg = requireFields([
    { label: '所属项目', value: f.projectId },
    { label: '问题描述', value: f.title },
    { label: '定性依据', value: f.basis },
    { label: '责任单位', value: f.owner },
    { label: '整改期限', value: f.dueDate }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (!Number.isFinite(Number(f.amountWan)) || Number(f.amountWan) < 0) {
    toastError('问题金额不能为负数');
    return;
  }
  findingModal.saving = true;
  try {
    if (findingModal.editingId) {
      await specialExpansionApi.findings.update(props.typeKey, findingModal.editingId, {
        title: f.title.trim(),
        basis: f.basis.trim(),
        amountWan: Number(f.amountWan),
        severity: f.severity,
        owner: f.owner.trim(),
        dueDate: f.dueDate || ''
      });
      trails.push(findingModal.editingId, '编辑审计问题', { note: f.title.trim() });
      toastOk('问题记录已更新');
    } else {
      const created = await specialExpansionApi.findings.create(props.typeKey, {
        projectId: f.projectId as string,
        title: f.title.trim(),
        basis: f.basis.trim(),
        amountWan: Number(f.amountWan),
        severity: f.severity,
        owner: f.owner.trim(),
        dueDate: f.dueDate || ''
      });
      trails.ensure(created.id, [{ time: '', operator: '当前用户', action: '登记审计问题', note: created.title }]);
      toastOk('问题已登记（演示内存态，刷新复位）');
    }
    findingModal.show = false;
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  } finally {
    findingModal.saving = false;
  }
}

async function transitionFinding(f: SpecialFinding, next: SpecialFindingStatus): Promise<void> {
  try {
    await specialExpansionApi.findings.transition(props.typeKey, f.id, next);
    trails.push(f.id, '问题整改流转', {
      note: `${SPECIAL_FINDING_STATUS_MAP[f.status]} → ${SPECIAL_FINDING_STATUS_MAP[next]}`
    });
    toastOk(`问题 ${f.code} 已流转为「${SPECIAL_FINDING_STATUS_MAP[next]}」`);
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  }
}

async function removeFinding(f: SpecialFinding): Promise<void> {
  try {
    await specialExpansionApi.findings.remove(props.typeKey, f.id);
    trails.push(f.id, '删除审计问题', { note: f.code });
    toastOk(`问题 ${f.code} 已删除（演示内存态）`);
    await loadAll();
  } catch (e) {
    toastError(errText(e));
  }
}

const findingColumns: DataTableColumns<SpecialFinding> = [
  { title: '编号', key: 'code', width: 112, render: r => h('span', { class: 'mono' }, r.code) },
  { title: '所属项目', key: 'projectName', width: 160, ellipsis: { tooltip: true } },
  {
    title: '问题描述 / 定性依据',
    key: 'title',
    minWidth: 240,
    render: r =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.title),
        h('div', { class: 'sub-text' }, r.basis)
      ])
  },
  {
    title: '问题金额(万)',
    key: 'amountWan',
    width: 100,
    align: 'right',
    render: r => h('span', { class: 'num' }, fmtWan(r.amountWan))
  },
  {
    title: '严重程度',
    key: 'severity',
    width: 84,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: riskTagType(r.severity) },
        () => SPECIAL_RISK_LEVEL_MAP[r.severity]
      )
  },
  { title: '责任单位', key: 'owner', width: 140, ellipsis: { tooltip: true } },
  { title: '整改期限', key: 'dueDate', width: 102, render: r => h('span', { class: 'nowrap' }, r.dueDate) },
  {
    title: '整改状态',
    key: 'status',
    width: 92,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: findingStatusType(r.status) },
        () => SPECIAL_FINDING_STATUS_MAP[r.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 236,
    fixed: 'right',
    render: r =>
      h('div', { class: 'ops-wrap' }, [
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEditFinding(r) }, () => '编辑')
          : null,
        ...SPECIAL_FINDING_NEXT[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => transitionFinding(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => a.label),
              default: () => `确认将问题 ${r.code} 流转为「${SPECIAL_FINDING_STATUS_MAP[a.value]}」？`
            }
          )
        ),
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeFinding(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除问题 ${r.code}？仅作用于演示内存态。`
              }
            )
          : h('span', { class: 'muted tiny' }, '已闭环只读')
      ])
  }
];

function exportFindingsCsv(): void {
  if (!filteredFindings.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  const columns: Array<CsvColumn<SpecialFinding>> = [
    { title: '问题编号', key: 'code' },
    { title: '所属项目', key: 'projectName' },
    { title: '问题描述', key: 'title' },
    { title: '定性依据', key: 'basis' },
    { title: '问题金额(万元,问题台账)', key: 'amountWan' },
    { title: '严重程度', render: r => SPECIAL_RISK_LEVEL_MAP[r.severity] },
    { title: '责任单位', key: 'owner' },
    { title: '整改期限', key: 'dueDate' },
    { title: '整改状态', render: r => SPECIAL_FINDING_STATUS_MAP[r.status] }
  ];
  exportTableCsv(`${def.value?.name ?? '专项审计'}-问题清单-${fileStamp()}.csv`, columns, filteredFindings.value);
  toastOk(`已按当前筛选导出 ${filteredFindings.value.length} 条问题（CSV）`);
}

// ---------------- 页签 7：报告与底稿 ----------------

const reportElements = [
  { key: 'background', label: '审计背景' },
  { key: 'objectives', label: '审计目标与范围' },
  { key: 'basis', label: '审计依据' },
  { key: 'implementation', label: '审计实施情况' },
  { key: 'findings', label: '发现问题' },
  { key: 'conclusion', label: '评价结论' },
  { key: 'rectification', label: '整改要求与建议' }
];

const reportChecks = reactive<Record<string, boolean>>(Object.fromEntries(reportElements.map(e => [e.key, true])));

const recentTrails = computed(() =>
  Object.values(trails.map)
    .flat()
    .sort((a, b) => (b.at || '').localeCompare(a.at || ''))
    .slice(0, 30)
);

function exportPapersCsv(): void {
  const templates = def.value?.templates ?? [];
  if (!templates.length) {
    toastError('暂无底稿模板可导出');
    return;
  }
  const columns: Array<CsvColumn<(typeof templates)[number]>> = [
    { title: '底稿模板名称', key: 'name' },
    { title: '所属阶段', key: 'phase' },
    { title: '是否必做', render: r => (r.required ? '必做' : '选做') }
  ];
  exportTableCsv(`${def.value?.name ?? '专项审计'}-底稿清单-${fileStamp()}.csv`, columns, templates);
  toastOk(`已导出 ${templates.length} 项底稿模板（CSV）`);
}

function buildReportConclusion(): string {
  const highOpen = findings.value.filter(f => f.severity === 'HIGH' && f.status !== 'CLOSED').length;
  const topOwners =
    ownerRank.value
      .slice(0, 3)
      .map(o => `${o.owner}（${o.count} 项）`)
      .join('、') || '暂无';
  const highRisks =
    (def.value?.risks ?? [])
      .filter(r => r.level === 'HIGH')
      .slice(0, 3)
      .map(r => r.area)
      .join('、') || '暂无';
  return (
    `<p>本次专项审计综合评价得分 <b>${kpis.value.score}</b> 分，等级 <b>${kpis.value.grade}</b>；` +
    `在办项目（在审+报告+整改中）${kpis.value.active} 个，其中现场在审 ${kpis.value.ongoing} 个；` +
    `问题总数 ${kpis.value.findingTotal} 条，未闭环 ${kpis.value.openFindings} 项（其中高严重度 ${highOpen} 项）、已闭环 ${kpis.value.findingsClosed} 项；` +
    `项目涉及金额合计 ${fmtWan(kpis.value.projectAmount)} 万元（项目台账口径），问题金额合计 ${fmtWan(kpis.value.findingAmount)} 万元（问题台账口径）；` +
    `审计程序执行率 ${kpis.value.programRate}%（${kpis.value.programDone}/${kpis.value.programTotal}）。</p>` +
    `<p>重点关注风险领域：${escapeHtml(highRisks)}；问题集中责任单位：${escapeHtml(topOwners)}。</p>` +
    '<p>审计建议：一是压实整改责任，对未闭环问题建立台账销号机制，限期整改并复核验收；' +
    '二是对高风险领域追加审计程序、完善预警阈值与异常信号监测；' +
    '三是将审计发现纳入内控缺陷整改与绩效考核，推动制度、流程与系统控制固化；' +
    '四是对已归档项目适时开展整改回头看，防止同类问题反弹。</p>'
  );
}

function exportReportWord(): void {
  const d = def.value;
  if (!d) return;
  const categoryName = SPECIAL_CATEGORY_MAP[d.category]?.name || d.category;
  const projectRows = projects.value
    .map(
      p =>
        `<tr><td>${escapeHtml(p.code)}</td><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.org)}</td>` +
        `<td>${escapeHtml(p.leader)}</td><td>${escapeHtml(p.period)}</td>` +
        `<td>${SPECIAL_PROJECT_STATUS_MAP[p.status]}</td><td>${p.progress}%</td>` +
        `<td>${fmtWan(p.amountWan)}</td><td>${p.rectRate}%</td></tr>`
    )
    .join('');
  const findingRows = findings.value
    .map(
      f =>
        `<tr><td>${escapeHtml(f.code)}</td><td>${escapeHtml(f.projectName)}</td><td>${escapeHtml(f.title)}</td>` +
        `<td>${escapeHtml(f.basis)}</td><td>${fmtWan(f.amountWan)}</td>` +
        `<td>${SPECIAL_RISK_LEVEL_MAP[f.severity]}</td><td>${escapeHtml(f.owner)}</td>` +
        `<td>${escapeHtml(f.dueDate)}</td><td>${SPECIAL_FINDING_STATUS_MAP[f.status]}</td></tr>`
    )
    .join('');
  const indicatorRows = indicators.value
    .map(
      i =>
        `<tr><td>${escapeHtml(i.code)}</td><td>${escapeHtml(i.name)}</td><td>${escapeHtml(i.target)}</td>` +
        `<td>${escapeHtml(i.actual)}${escapeHtml(i.unit)}</td><td>${i.weight}%</td>` +
        `<td>${i.score}</td><td>${i.level}</td></tr>`
    )
    .join('');
  const objectives = d.objectives.map(o => `<li>${escapeHtml(o)}</li>`).join('');
  const body =
    `<p class="meta">专项编号：${escapeHtml(d.code)}&nbsp;&nbsp;专项分类：${escapeHtml(categoryName)}&nbsp;&nbsp;导出日期：${fileStamp()
      .slice(0, 8)
      .replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}</p>` +
    `<h2>一、专项说明</h2><p>${escapeHtml(d.summary)}</p>` +
    `<h2>二、审计目标</h2><ul>${objectives}</ul>` +
    `<h2>三、审计范围</h2><p>${escapeHtml(d.scope)}</p>` +
    `<h2>四、项目台账摘要（${projects.value.length} 个，项目涉及金额口径）</h2>` +
    `<table><thead><tr><th>编号</th><th>名称</th><th>被审计单位</th><th>组长</th><th>期间</th><th>状态</th><th>进度</th><th>项目金额(万)</th><th>整改率</th></tr></thead>` +
    `<tbody>${projectRows || '<tr><td colspan="9">暂无项目台账</td></tr>'}</tbody></table>` +
    `<h2>五、发现问题清单（${findings.value.length} 项，未闭环 ${kpis.value.openFindings} 项；问题金额口径）</h2>` +
    `<table><thead><tr><th>编号</th><th>所属项目</th><th>问题描述</th><th>定性依据</th><th>问题金额(万)</th><th>严重度</th><th>责任单位</th><th>期限</th><th>状态</th></tr></thead>` +
    `<tbody>${findingRows || '<tr><td colspan="9">暂无问题记录</td></tr>'}</tbody></table>` +
    `<h2>六、评价指标得分（综合 ${kpis.value.score} 分 / 等级 ${kpis.value.grade}，权重合计 ${weightSum.value}%）</h2>` +
    `<table><thead><tr><th>代码</th><th>指标</th><th>目标值</th><th>本期实际</th><th>权重</th><th>得分</th><th>等级</th></tr></thead>` +
    `<tbody>${indicatorRows || '<tr><td colspan="7">暂无指标数据</td></tr>'}</tbody></table>` +
    `<h2>七、审计结论与建议</h2>${buildReportConclusion()}`;
  downloadWord(`${d.name}-审计报告-${fileStamp()}.doc`, `${d.name}审计报告`, body);
  toastOk('审计报告 Word 已开始下载');
}

// typeKey 切换：关闭弹层/抽屉、重置筛选并重新加载（须在各响应式状态声明之后注册）
watch(
  () => props.typeKey,
  () => {
    detail.show = false;
    detail.project = null;
    projectModal.show = false;
    findingModal.show = false;
    programModal.show = false;
    indicatorModal.show = false;
    projectQuery.status = null;
    projectQuery.keyword = '';
    findingQuery.status = null;
    findingQuery.severity = null;
    findingQuery.keyword = '';
    programFilter.value = null;
    activeTab.value = 'projects';
    loadAll();
  }
);
</script>

<template>
  <AuditPage v-if="def" :title="def.name" :desc="def.tagline">
    <PageAiAdvice :page-key="typeKey" />
    <template #actions>
      <NButton size="small" type="primary" @click="openCreateProject">新建专项项目</NButton>
      <NButton size="small" @click="exportProjectsCsv">导出项目台账 CSV</NButton>
      <NButton size="small" @click="exportReportWord">生成审计报告 .doc</NButton>
    </template>

    <div v-if="loadError" class="err-bar">
      <span>数据加载失败：{{ loadError }}</span>
      <NButton size="tiny" type="primary" @click="loadAll">重试</NButton>
    </div>

    <NSpin :show="loading">
      <!-- KPI 条（20261227 L4：全部字段来自 special-metrics，在办/现场在审、两套金额严格区分） -->
      <div class="kpi-row">
        <div class="kpi-cell" :title="METRIC_LABELS.projectsTotal">
          <span class="kpi-num">{{ kpis.total }}</span>
          <span class="kpi-label">专项项目数</span>
          <span class="kpi-sub">含待启动 / 在办 / 暂停 / 归档</span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.projectsActive">
          <span class="kpi-num kpi-num-warn">{{ kpis.active }}</span>
          <span class="kpi-label">在办项目（在审+报告+整改中）</span>
          <span class="kpi-sub">
            现场在审 {{ kpis.ongoing }} · 报告 {{ kpis.reporting }} · 整改 {{ kpis.rectifying }}
          </span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.projectsOngoing">
          <span class="kpi-num">{{ kpis.ongoing }}</span>
          <span class="kpi-label">现场在审（仅 ONGOING）</span>
          <span class="kpi-sub">不含报告审理与整改跟踪</span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.findingsTotal">
          <span class="kpi-num kpi-num-danger">{{ kpis.findingTotal }}</span>
          <span class="kpi-label">问题总数（未闭环 {{ kpis.openFindings }}）</span>
          <span class="kpi-sub">已闭环 {{ kpis.findingsClosed }} · 未闭环含待整改 / 整改中</span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.projectAmountWan">
          <span class="kpi-num">{{ fmtWan(kpis.projectAmount) }}</span>
          <span class="kpi-label">项目涉及金额（万元）</span>
          <span class="kpi-sub">项目台账：项目 amountWan 合计</span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.findingAmountWan">
          <span class="kpi-num kpi-num-famount">{{ fmtWan(kpis.findingAmount) }}</span>
          <span class="kpi-label">问题金额（万元）</span>
          <span class="kpi-sub">问题台账：问题 amountWan 合计</span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.programRate">
          <span class="kpi-num">{{ kpis.programRate }}%</span>
          <span class="kpi-label">程序执行率（{{ kpis.programDone }}/{{ kpis.programTotal }}）</span>
          <span class="kpi-sub">已完成 / 例外程序占比</span>
        </div>
        <div class="kpi-cell" :title="METRIC_LABELS.avgScore">
          <span class="kpi-num score-num">
            {{ kpis.score }}
            <NTag size="small" :bordered="false" :type="gradeType(kpis.grade)">{{ kpis.grade }}</NTag>
          </span>
          <span class="kpi-label">综合评分（加权）</span>
          <span class="kpi-sub">46 类指标权重归一得分</span>
        </div>
      </div>

      <!-- 专项概览 -->
      <section class="card overview-card">
        <div class="ov-head">
          <div class="ov-title-wrap">
            <h2 class="card-title">
              {{ def.name }}
              <span class="mono ov-code">{{ def.code }}</span>
            </h2>
            <p class="ov-summary">{{ def.summary }}</p>
          </div>
          <NTag size="small" :bordered="false" type="info">{{ SPECIAL_PRIORITY_MAP[def.priority] }}</NTag>
        </div>
        <div class="ov-grid">
          <div class="ov-block">
            <label>审计目标</label>
            <ul class="dot-list">
              <li v-for="(o, i) in def.objectives" :key="i">{{ o }}</li>
            </ul>
          </div>
          <div class="ov-block">
            <label>审计范围</label>
            <p>{{ def.scope }}</p>
          </div>
        </div>
      </section>

      <!-- 七个页签 -->
      <section class="card tabs-card">
        <NTabs v-model:value="activeTab" type="line" display-directive="show">
          <!-- 1 项目台账 -->
          <NTabPane name="projects" :tab="`项目台账（${projects.length}）`">
            <div class="tab-toolbar">
              <AuditFilterBar>
                <NSelect
                  v-model:value="projectQuery.status"
                  size="small"
                  clearable
                  placeholder="项目状态"
                  :options="SPECIAL_PROJECT_STATUS_OPTIONS"
                  style="width: 132px"
                />
                <NInput
                  v-model:value="projectQuery.keyword"
                  size="small"
                  clearable
                  placeholder="编号 / 名称 / 单位 / 组长"
                  style="width: 240px"
                />
              </AuditFilterBar>
              <div class="toolbar-actions">
                <NButton size="small" @click="exportProjectsCsv">导出 CSV</NButton>
                <NButton size="small" type="primary" @click="openCreateProject">新建专项项目</NButton>
              </div>
            </div>
            <NDataTable
              class="dt"
              :columns="projectColumns"
              :data="filteredProjects"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1780"
              :row-key="(r: SpecialProject) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无符合条件的专项项目" size="small">
                  <NButton size="small" type="primary" @click="openCreateProject">新建专项项目</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </NTabPane>

          <!-- 2 风险画像 -->
          <NTabPane name="risk" tab="风险画像">
            <div class="mini-kpi-row">
              <div class="mini-kpi">
                <span class="mini-num risk-high">{{ riskSummary.high }}</span>
                <span class="mini-label">高风险点</span>
              </div>
              <div class="mini-kpi">
                <span class="mini-num risk-alert">{{ riskSummary.alert }}</span>
                <span class="mini-label">触发预警</span>
              </div>
              <div class="mini-kpi">
                <span class="mini-num">{{ riskSummary.hits }}</span>
                <span class="mini-label">命中笔数合计</span>
              </div>
              <div class="mini-kpi">
                <span class="mini-num">{{ fmtWan(riskSummary.amount) }}</span>
                <span class="mini-label">风险点涉及金额（万元，风险模型口径）</span>
              </div>
            </div>

            <div class="bar-grid">
              <div class="bar-card">
                <h3 class="sub-title">问题严重程度分布</h3>
                <div v-for="b in severityBars" :key="b.key" class="bar-row">
                  <span class="bar-label">{{ b.label }}</span>
                  <div class="bar-track">
                    <i :class="`bar-fill bar-${b.key.toLowerCase()}`" :style="{ width: `${b.pct}%` }" />
                  </div>
                  <span class="bar-value">{{ b.count }}（{{ b.pct }}%）</span>
                </div>
                <p v-if="!findings.length" class="muted tiny">暂无问题数据</p>
              </div>
              <div class="bar-card">
                <h3 class="sub-title">按责任单位问题排名 Top8</h3>
                <div v-for="o in ownerRank" :key="o.owner" class="bar-row">
                  <span class="bar-label bar-owner" :title="o.owner">{{ o.owner }}</span>
                  <div class="bar-track">
                    <i class="bar-fill bar-owner-fill" :style="{ width: `${o.pct}%` }" />
                  </div>
                  <span class="bar-value">{{ o.count }} 项</span>
                </div>
                <p v-if="!ownerRank.length" class="muted tiny">暂无责任单位数据</p>
              </div>
            </div>

            <h3 class="sub-title">重点风险清单（{{ def.risks.length }}）</h3>
            <div class="table-wrap">
              <table class="pv-table">
                <thead>
                  <tr>
                    <th style="width: 130px">风险领域</th>
                    <th>风险描述</th>
                    <th style="width: 70px">等级</th>
                    <th>异常信号</th>
                    <th style="width: 110px">对应程序</th>
                    <th style="width: 90px">预警状态</th>
                    <th style="width: 80px">命中笔数</th>
                    <th style="width: 110px">风险点金额(万)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in def.risks" :key="i">
                    <td>{{ r.area }}</td>
                    <td class="cell-main">{{ r.risk }}</td>
                    <td>
                      <NTag size="small" :bordered="false" :type="riskTagType(r.level)">
                        {{ SPECIAL_RISK_LEVEL_MAP[r.level] }}
                      </NTag>
                    </td>
                    <td class="muted">{{ r.signal }}</td>
                    <td>
                      <span class="mono">{{ r.programCode }}</span>
                    </td>
                    <td>
                      <NTag size="small" :bordered="false" :type="r.alert ? 'error' : 'success'">
                        {{ r.alert ? '已触发预警' : '未触发' }}
                      </NTag>
                    </td>
                    <td class="num">{{ r.hits }}</td>
                    <td class="num">{{ fmtWan(r.amountWan) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </NTabPane>

          <!-- 3 审计程序 -->
          <NTabPane name="programs" :tab="`审计程序（${def.programs.length}）`">
            <div class="tab-toolbar">
              <AuditFilterBar>
                <NSelect
                  v-model:value="programFilter"
                  size="small"
                  clearable
                  placeholder="执行状态"
                  :options="SPECIAL_PROGRAM_STATUS_OPTIONS"
                  style="width: 140px"
                />
                <span class="prog-summary">
                  已完成 / 例外 {{ kpis.programDone }} / {{ kpis.programTotal }} 项，执行率
                  <b class="num">{{ kpis.programRate }}%</b>
                </span>
                <div class="prog-track">
                  <i :style="{ width: `${kpis.programRate}%` }" />
                </div>
              </AuditFilterBar>
            </div>
            <NDataTable
              class="dt"
              :columns="programColumns"
              :data="filteredPrograms"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1720"
              :row-key="(r: ProgramRow) => r.code"
            />
          </NTabPane>

          <!-- 4 评价指标 -->
          <NTabPane name="indicators" :tab="`评价指标（${indicators.length}）`">
            <div class="score-banner">
              <div class="score-main">
                <span class="score-big">{{ kpis.score }}</span>
                <NTag size="small" :bordered="false" :type="gradeType(kpis.grade)">综合等级 {{ kpis.grade }}</NTag>
              </div>
              <div class="score-meta">
                <p>
                  加权综合得分（按权重归一）：
                  <b>{{ kpis.score }}</b>
                  分
                </p>
                <p>
                  指标权重合计：
                  <b class="num">{{ weightSum }}%</b>
                  （权重合计不为 100 时按权重和归一计算）
                </p>
                <p class="muted">得分与等级由数据层在更新后重算，趋势用于反映本期相对目标的方向。</p>
              </div>
            </div>
            <NDataTable
              class="dt"
              :columns="indicatorColumns"
              :data="indicators"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1360"
              :row-key="(r: SpecialIndicatorDef) => r.code"
            />
          </NTabPane>

          <!-- 5 问题清单 -->
          <NTabPane name="findings" :tab="`问题清单（${findings.length}）`">
            <div class="tab-toolbar">
              <AuditFilterBar>
                <NSelect
                  v-model:value="findingQuery.status"
                  size="small"
                  clearable
                  placeholder="整改状态"
                  :options="SPECIAL_FINDING_STATUS_OPTIONS"
                  style="width: 130px"
                />
                <NSelect
                  v-model:value="findingQuery.severity"
                  size="small"
                  clearable
                  placeholder="严重程度"
                  :options="riskOptions"
                  style="width: 120px"
                />
                <NInput
                  v-model:value="findingQuery.keyword"
                  size="small"
                  clearable
                  placeholder="编号 / 描述 / 单位 / 项目"
                  style="width: 240px"
                />
              </AuditFilterBar>
              <div class="toolbar-actions">
                <NButton size="small" @click="exportFindingsCsv">导出 CSV</NButton>
                <NButton size="small" type="primary" @click="openCreateFinding">登记问题</NButton>
              </div>
            </div>
            <NDataTable
              class="dt"
              :columns="findingColumns"
              :data="filteredFindings"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1720"
              :row-key="(r: SpecialFinding) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无符合条件的问题记录" size="small">
                  <NButton size="small" type="primary" @click="openCreateFinding">登记问题</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </NTabPane>

          <!-- 6 依据与模型 -->
          <NTabPane name="basis" tab="依据与模型">
            <h3 class="sub-title">审计依据（{{ def.basis.length }}）</h3>
            <div class="table-wrap">
              <table class="pv-table">
                <thead>
                  <tr>
                    <th style="width: 220px">名称</th>
                    <th style="width: 240px">条款</th>
                    <th>适用场景</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(b, i) in def.basis" :key="i">
                    <td class="cell-main">{{ b.name }}</td>
                    <td class="mono">{{ b.clause }}</td>
                    <td class="muted">{{ b.usage }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 class="sub-title">常见问题定性库（{{ def.questions.length }}）</h3>
            <div class="table-wrap">
              <table class="pv-table">
                <thead>
                  <tr>
                    <th style="width: 150px">问题类型</th>
                    <th>常见表现</th>
                    <th style="width: 220px">定性依据</th>
                    <th style="width: 220px">处理口径</th>
                    <th style="width: 80px">严重度</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(q, i) in def.questions" :key="i">
                    <td class="cell-main">{{ q.type }}</td>
                    <td>{{ q.symptom }}</td>
                    <td class="muted">{{ q.basis }}</td>
                    <td class="muted">{{ q.handling }}</td>
                    <td>
                      <NTag size="small" :bordered="false" :type="riskTagType(q.severity)">
                        {{ SPECIAL_RISK_LEVEL_MAP[q.severity] }}
                      </NTag>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 class="sub-title">数据审计模型（{{ def.models.length }}）</h3>
            <div class="table-wrap">
              <table class="pv-table">
                <thead>
                  <tr>
                    <th style="width: 180px">模型名称</th>
                    <th>规则逻辑</th>
                    <th style="width: 180px">数据源</th>
                    <th style="width: 90px">命中数</th>
                    <th style="width: 120px">模型涉及金额(万)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(m, i) in def.models" :key="i">
                    <td class="cell-main">{{ m.name }}</td>
                    <td>{{ m.logic }}</td>
                    <td class="muted">{{ m.source }}</td>
                    <td class="num">{{ m.hits }}</td>
                    <td class="num">{{ fmtWan(m.amountWan) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </NTabPane>

          <!-- 7 报告与底稿 -->
          <NTabPane name="report" tab="报告与底稿">
            <div class="report-head">
              <h3 class="sub-title no-margin">报告要素清单</h3>
              <div class="toolbar-actions">
                <NButton size="small" @click="exportPapersCsv">导出底稿清单 CSV</NButton>
                <NButton size="small" type="primary" @click="exportReportWord">生成审计报告 .doc</NButton>
              </div>
            </div>
            <div class="check-grid">
              <NCheckbox v-for="e in reportElements" :key="e.key" v-model:checked="reportChecks[e.key]" size="small">
                {{ e.label }}
              </NCheckbox>
            </div>

            <h3 class="sub-title">底稿模板（{{ def.templates.length }}）</h3>
            <div class="table-wrap">
              <table class="pv-table">
                <thead>
                  <tr>
                    <th>模板名称</th>
                    <th style="width: 160px">所属阶段</th>
                    <th style="width: 100px">是否必做</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(t, i) in def.templates" :key="i">
                    <td class="cell-main">{{ t.name }}</td>
                    <td>{{ t.phase }}</td>
                    <td>
                      <NTag size="small" :bordered="false" :type="t.required ? 'error' : 'default'">
                        {{ t.required ? '必做' : '选做' }}
                      </NTag>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 class="sub-title">操作轨迹（最近 {{ recentTrails.length }} 条，演示内存态）</h3>
            <C10TraceList :items="recentTrails" />
          </NTabPane>
        </NTabs>
      </section>
    </NSpin>

    <!-- 项目详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.project" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.project.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="projectStatusType(detail.project.status)">
              {{ SPECIAL_PROJECT_STATUS_MAP[detail.project.status] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="riskTagType(detail.project.riskLevel)">
              {{ SPECIAL_RISK_LEVEL_MAP[detail.project.riskLevel] }}风险
            </NTag>
            <span class="mono">{{ detail.project.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>被审计单位</label>
            {{ detail.project.org }}
          </div>
          <div>
            <label>审计组长</label>
            {{ detail.project.leader }}
          </div>
          <div>
            <label>审计期间</label>
            {{ detail.project.period }}
          </div>
          <div>
            <label>计划完成日</label>
            {{ detail.project.planEnd }}
          </div>
          <div>
            <label>审计组人数</label>
            {{ detail.project.teamSize }} 人
          </div>
          <div>
            <label>项目涉及金额（万元，项目台账）</label>
            <span class="num">{{ fmtWan(detail.project.amountWan) }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>审计进度</label>
          <div class="prog-cell wide">
            <div class="prog-bar"><i :style="{ width: `${detail.project.progress}%` }" /></div>
            <span class="num">{{ detail.project.progress }}%</span>
          </div>
        </div>
        <div class="d-block">
          <label>整改率</label>
          <div class="prog-cell wide">
            <div class="prog-bar"><i class="bar-ok" :style="{ width: `${detail.project.rectRate}%` }" /></div>
            <span class="num">{{ detail.project.rectRate }}%</span>
          </div>
        </div>
        <div class="d-block">
          <label>审计范围</label>
          <p>{{ detail.project.scope || '—' }}</p>
        </div>

        <div class="d-block">
          <label>状态流转</label>
          <div v-if="SPECIAL_PROJECT_NEXT[detail.project.status].length" class="ops-wrap">
            <NPopconfirm
              v-for="a in SPECIAL_PROJECT_NEXT[detail.project.status]"
              :key="a.value"
              @positive-click="transitionProject(detail.project!, a.value)"
            >
              <template #trigger>
                <NButton size="small" type="warning" ghost>{{ a.label }}</NButton>
              </template>
              确认将项目 {{ detail.project.code }} 流转为「{{ SPECIAL_PROJECT_STATUS_MAP[a.value] }}」？
            </NPopconfirm>
          </div>
          <span v-else class="muted">项目已归档，状态只读。</span>
        </div>

        <div class="d-block">
          <label>关联问题（{{ drawerFindings.length }}）</label>
          <div v-if="drawerFindings.length" class="drawer-finding-list">
            <div v-for="f in drawerFindings" :key="f.id" class="drawer-finding">
              <div class="df-top">
                <span class="mono">{{ f.code }}</span>
                <NTag size="small" :bordered="false" :type="findingStatusType(f.status)">
                  {{ SPECIAL_FINDING_STATUS_MAP[f.status] }}
                </NTag>
                <NTag size="small" :bordered="false" :type="riskTagType(f.severity)">
                  {{ SPECIAL_RISK_LEVEL_MAP[f.severity] }}
                </NTag>
                <span class="num df-amount" title="问题金额（万元，问题台账口径）">{{ fmtWan(f.amountWan) }} 万</span>
              </div>
              <p>{{ f.title }}</p>
              <div class="sub-text">{{ f.owner }} · 期限 {{ f.dueDate }}</div>
            </div>
          </div>
          <p v-else class="muted">该项目暂无关联问题记录。</p>
        </div>

        <div class="d-block">
          <label>操作轨迹</label>
          <C10TraceList :items="drawerTrails" />
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.project.status !== 'CLOSED'"
              size="small"
              type="primary"
              @click="openEditProject(detail.project!)"
            >
              编辑
            </NButton>
            <NPopconfirm
              v-if="detail.project.status !== 'CLOSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeProject(detail.project!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该项目？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 项目新建 / 编辑弹窗 -->
    <NModal
      v-model:show="projectModal.show"
      preset="card"
      :title="projectModal.editingId ? '编辑专项项目' : '新建专项项目'"
      style="width: 720px; max-width: 94vw"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="projectModal.form.name" size="small" placeholder="如：2026 年度财务收支审计" />
        </div>
        <div class="f-row">
          <label>
            被审计单位
            <i>*</i>
          </label>
          <NInput v-model:value="projectModal.form.org" size="small" />
        </div>
        <div class="f-row">
          <label>
            审计组长
            <i>*</i>
          </label>
          <NInput v-model:value="projectModal.form.leader" size="small" />
        </div>
        <div class="f-row">
          <label>
            审计期间
            <i>*</i>
          </label>
          <NInput v-model:value="projectModal.form.period" size="small" placeholder="如：2025-01 至 2025-12" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="projectModal.form.riskLevel" size="small" :options="riskOptions" />
        </div>
        <div class="f-row">
          <label>
            计划完成日
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="projectModal.form.planEnd"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>审计组人数</label>
          <NInputNumber v-model:value="projectModal.form.teamSize" size="small" :min="1" style="width: 100%" />
        </div>
        <template v-if="projectModal.editingId">
          <div class="f-row">
            <label>审计进度(%)</label>
            <NInputNumber
              v-model:value="projectModal.form.progress"
              size="small"
              :min="0"
              :max="100"
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>整改率(%)</label>
            <NInputNumber
              v-model:value="projectModal.form.rectRate"
              size="small"
              :min="0"
              :max="100"
              style="width: 100%"
            />
          </div>
        </template>
        <div class="f-row span2">
          <label>审计范围</label>
          <NInput v-model:value="projectModal.form.scope" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="projectModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="projectModal.saving" @click="submitProject">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 问题登记 / 编辑弹窗 -->
    <NModal
      v-model:show="findingModal.show"
      preset="card"
      :title="findingModal.editingId ? '编辑审计问题' : '登记审计问题'"
      style="width: 720px; max-width: 94vw"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            所属项目
            <i>*</i>
          </label>
          <NSelect
            v-model:value="findingModal.form.projectId"
            size="small"
            :options="projectOptions"
            :disabled="!!findingModal.editingId"
            placeholder="请选择专项项目"
          />
        </div>
        <div class="f-row span2">
          <label>
            问题描述
            <i>*</i>
          </label>
          <NInput v-model:value="findingModal.form.title" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>
            定性依据
            <i>*</i>
          </label>
          <NInput v-model:value="findingModal.form.basis" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>问题金额(万，问题台账)</label>
          <NInputNumber v-model:value="findingModal.form.amountWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>严重程度</label>
          <NSelect v-model:value="findingModal.form.severity" size="small" :options="riskOptions" />
        </div>
        <div class="f-row">
          <label>
            责任单位
            <i>*</i>
          </label>
          <NInput v-model:value="findingModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>
            整改期限
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="findingModal.form.dueDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="findingModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="findingModal.saving" @click="submitFinding">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 程序执行更新弹窗 -->
    <NModal
      v-model:show="programModal.show"
      preset="card"
      title="更新审计程序执行"
      style="width: 560px; max-width: 94vw"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>执行状态</label>
          <NSelect v-model:value="programModal.form.status" size="small" :options="SPECIAL_PROGRAM_STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>执行人</label>
          <NInput v-model:value="programModal.form.executor" size="small" />
        </div>
        <div class="f-row">
          <label>证据数</label>
          <NInputNumber v-model:value="programModal.form.evidenceCount" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>执行结论</label>
          <NInput
            v-model:value="programModal.form.conclusion"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="完成 / 存在例外时必填"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="programModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="programModal.saving" @click="submitProgram">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 指标更新弹窗 -->
    <NModal v-model:show="indicatorModal.show" preset="card" title="更新评价指标" style="width: 520px; max-width: 94vw">
      <div class="form-grid">
        <div class="f-row span2">
          <label>本期实际值</label>
          <NInput v-model:value="indicatorModal.form.actual" size="small" />
        </div>
        <div class="f-row span2">
          <label>得分（0–100）</label>
          <NInputNumber
            v-model:value="indicatorModal.form.score"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="indicatorModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="indicatorModal.saving" @click="submitIndicator">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>

  <!-- 目录缺失友好空态 -->
  <AuditPage v-else title="专项审计专题" :desc="typeKey">
    <div class="card empty-card">
      <NEmpty :description="`未找到专项类型「${typeKey}」，请从专项审计中心进入对应专题页`" size="large" />
    </div>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(196px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.score-num {
  color: var(--pv-primary);
}
.kpi-label {
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
}
.kpi-sub {
  font-size: 11px;
  line-height: 1.5;
  color: var(--pv-muted);
  opacity: 0.85;
}
.kpi-num-warn {
  color: #f59e0b;
}
.kpi-num-danger {
  color: var(--pv-error);
}
.kpi-num-famount {
  color: var(--pv-warning);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 14px 16px 16px;
  min-width: 0;
}
.overview-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ov-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.ov-title-wrap {
  min-width: 0;
}
.card-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.ov-code {
  font-size: 11px;
  font-weight: 400;
  color: var(--pv-muted);
}
.ov-summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.ov-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 16px;
}
.ov-block label,
.d-block label,
.d-grid label {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.ov-block p {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text);
}
.dot-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text);
}
.tabs-card {
  padding-top: 4px;
}
.tab-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.err-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.empty-card {
  padding: 48px 16px;
  display: flex;
  justify-content: center;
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
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.strong) {
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.muted) {
  color: var(--pv-muted);
}
.dt :deep(.tiny) {
  font-size: 11px;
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
.dt :deep(.ops-wrap) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.prog-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 92px;
}
.prog-cell.wide {
  min-width: 220px;
}
.prog-bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--pv-fill);
  overflow: hidden;
  min-width: 56px;
}
.prog-bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--pv-primary);
  transition: width 0.2s ease;
}
.prog-bar i.bar-ok {
  background: var(--pv-success);
}
.prog-summary {
  font-size: 12px;
  color: var(--pv-text-2);
}
.prog-track {
  width: 160px;
  height: 6px;
  border-radius: 3px;
  background: var(--pv-fill);
  overflow: hidden;
}
.prog-track i {
  display: block;
  height: 100%;
  background: var(--pv-primary);
}
.mini-kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.mini-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.mini-num {
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.mini-num.risk-high {
  color: var(--pv-error);
}
.mini-num.risk-alert {
  color: var(--pv-warning);
}
.mini-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.bar-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.bar-card {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 14px;
  min-width: 0;
}
.sub-title {
  margin: 16px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.sub-title.no-margin {
  margin: 0;
}
.bar-card .sub-title {
  margin-top: 0;
}
.bar-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 76px;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 12px;
}
.bar-label {
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar-owner {
  grid-column: auto;
}
.bar-track {
  height: 10px;
  border-radius: 5px;
  background: var(--pv-fill);
  overflow: hidden;
}
.bar-fill {
  display: block;
  height: 100%;
  border-radius: 5px;
  background: var(--pv-primary);
  transition: width 0.25s ease;
}
.bar-high {
  background: var(--pv-error);
}
.bar-mid {
  background: var(--pv-warning);
}
.bar-low {
  background: var(--pv-success);
}
.bar-owner-fill {
  background: linear-gradient(90deg, var(--pv-primary), color-mix(in srgb, var(--pv-primary) 55%, var(--pv-surface)));
}
.bar-value {
  text-align: right;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.pv-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  min-width: 720px;
}
.pv-table th {
  padding: 9px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
  border-bottom: 1px solid var(--pv-border-soft);
}
.pv-table td {
  padding: 9px 10px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: top;
  line-height: 1.6;
}
.pv-table tbody tr:last-child td {
  border-bottom: 0;
}
.pv-table .cell-main {
  color: var(--pv-text);
  font-weight: 500;
}
.pv-table .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.pv-table .num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pv-table .muted {
  color: var(--pv-muted);
}
.score-banner {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
  padding: 16px 20px;
  margin-bottom: 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.score-main {
  display: flex;
  align-items: center;
  gap: 12px;
}
.score-big {
  font-size: 34px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.score-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.score-meta p {
  margin: 0;
}
.trend-up {
  color: var(--pv-success);
  font-size: 12px;
  white-space: nowrap;
}
.trend-down {
  color: var(--pv-error);
  font-size: 12px;
  white-space: nowrap;
}
.trend-flat {
  color: var(--pv-muted);
  font-size: 12px;
  white-space: nowrap;
}
.report-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.check-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px 16px;
  padding: 12px 14px;
  margin-bottom: 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.d-block {
  margin-bottom: 14px;
  font-size: 12px;
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.65;
  white-space: pre-wrap;
}
.drawer-finding-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.drawer-finding {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.df-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.df-amount {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-text-2);
}
.drawer-finding p {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.6;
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
  margin-left: 2px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.muted {
  color: var(--pv-muted);
}
.tiny {
  font-size: 11px;
}
@media (max-width: 1280px) {
  .ov-grid,
  .bar-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

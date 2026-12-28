<script setup lang="ts">
// 20261227-chenweihua：专项审计 2.0 中心页（Hub）。
// 11 大类 46 类专项全景：KPI 总览、类型卡片筛选、完整方法链抽屉、年度专项计划总台账、
// 分类/趋势/严重度/整改成果分析（纯 CSS 图表）、六步作业法、立项向导、操作轨迹与真实 CSV 导出。
// 数据出口：specialExpansionApi（演示内存库，刷新复位）；仅本文件，不改动契约/目录/Store/API/路由。
import { type HTMLAttributes, computed, defineOptions, h, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  type DataTableColumns,
  NButton,
  NDataTable,
  NDatePicker,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { specialExpansionApi } from '../api/special-expansion-api';
import { errText, toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import { SPECIAL_CATEGORIES, SPECIAL_CATEGORY_MAP, SPECIAL_TYPES, getSpecialType } from '../demo/ext/special-catalog';
import {
  type RiskLevelLite,
  SPECIAL_FINDING_STATUS_MAP,
  SPECIAL_PRIORITY_MAP,
  SPECIAL_PROJECT_STATUS_MAP,
  SPECIAL_PROJECT_STATUS_OPTIONS,
  SPECIAL_RISK_LEVEL_MAP,
  type SpecialFindingStatus,
  type SpecialPriority,
  type SpecialProjectCmd,
  type SpecialProjectStatus,
  specialScoreGrade
} from '../demo/ext/special-expansion-types';
import type {
  SpecialCategoryStat,
  SpecialFindingRow,
  SpecialOverview,
  SpecialProjectRow,
  SpecialTrendRow,
  SpecialTypeStats
} from '../demo/ext/special-expansion-store';
import { METRIC_LABELS, createEmptyOverview, metricsTypeStats } from '../demo/ext/special-metrics';

defineOptions({ name: 'AuditSpecialCenter' });

const router = useRouter();
const pageTrail = createPageTrail();

// ---------------- 数据加载 ----------------

const loading = ref(false);
const loadError = ref('');
const overview = ref<SpecialOverview | null>(null);
const categoryStats = ref<SpecialCategoryStat[]>([]);
const projects = ref<SpecialProjectRow[]>([]);
const allFindings = ref<SpecialFindingRow[]>([]);
const trendRows = ref<SpecialTrendRow[]>([]);
const severityStats = ref<Record<RiskLevelLite, number>>({ HIGH: 0, MID: 0, LOW: 0 });
const findingStatusStats = ref<Record<SpecialFindingStatus, number>>({ OPEN: 0, RECTIFYING: 0, CLOSED: 0 });
const typeStatsMap = ref<Record<string, SpecialTypeStats>>({});

/** 类型卡统计统一走 metrics；加载完成前用 metrics 实时兜底，避免页面自行 reduce */
function statOf(key: string): SpecialTypeStats {
  return typeStatsMap.value[key] || metricsTypeStats(key);
}

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    const [ov, cats, projs, fnds, trend, sev, fst, statsList] = await Promise.all([
      specialExpansionApi.overview(),
      specialExpansionApi.categoryStats(),
      specialExpansionApi.allProjects(),
      specialExpansionApi.allFindings(),
      specialExpansionApi.aggregateTrend(),
      specialExpansionApi.severityStats(),
      specialExpansionApi.findingStatusStats(),
      Promise.all(SPECIAL_TYPES.map(t => specialExpansionApi.typeStats(t.key)))
    ]);
    overview.value = ov;
    categoryStats.value = cats;
    projects.value = projs;
    allFindings.value = fnds;
    trendRows.value = trend;
    severityStats.value = sev;
    findingStatusStats.value = fst;
    const map: Record<string, SpecialTypeStats> = {};
    SPECIAL_TYPES.forEach((t, i) => {
      const s = statsList[i];
      if (s) map[t.key] = s;
    });
    typeStatsMap.value = map;
  } catch (e) {
    loadError.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 通用展示辅助 ----------------

function fmtWan(v: number | null | undefined): string {
  return Number(v || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function categoryName(key: string): string {
  return SPECIAL_CATEGORY_MAP[key]?.name || key;
}

// 分类色收敛为既有语义与中性 Token，避免高饱和多色 KPI 造成视觉噪声
const CATEGORY_COLORS: Record<string, string> = {
  accountability: 'var(--pv-primary)',
  finance: 'var(--pv-text-2)',
  engineering: 'var(--pv-warning)',
  treasury: 'var(--pv-primary)',
  investment: 'var(--pv-text-2)',
  strategy: 'var(--pv-primary)',
  global: 'var(--pv-muted)',
  digital: 'var(--pv-primary)',
  integrity: 'var(--pv-error)',
  sustainability: 'var(--pv-success)',
  assurance: 'var(--pv-muted)'
};

function catColor(key: string): string {
  return CATEGORY_COLORS[key] || 'var(--pv-primary)';
}

function scoreText(key: string): string {
  const s = typeStatsMap.value[key];
  return s && s.overallScore ? String(s.overallScore) : '—';
}

function gradeText(key: string): string {
  const s = typeStatsMap.value[key];
  return s && s.overallScore ? specialScoreGrade(s.overallScore) : '';
}

function priorityTagType(p: SpecialPriority): 'error' | 'info' | 'success' {
  if (p === 'CORE') return 'error';
  if (p === 'EMERGING') return 'success';
  return 'info';
}

function riskTagType(level: RiskLevelLite): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function projectStatusTagType(status: SpecialProjectStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (status === 'CLOSED') return 'success';
  if (status === 'ONGOING') return 'info';
  if (status === 'REPORTING' || status === 'RECTIFYING') return 'warning';
  if (status === 'SUSPENDED') return 'error';
  return 'default';
}

function goTopic(typeKey: string): void {
  router.push(`/audit/${typeKey}`);
}

// ---------------- KPI ----------------

interface KpiCard {
  label: string;
  value: string;
  sub: string;
  tip: string;
  accent: string;
}

const kpiCards = computed<KpiCard[]>(() => {
  const ov = overview.value ?? createEmptyOverview();
  const closedRate = ov.projectsTotal ? Math.round((ov.projectsClosed / ov.projectsTotal) * 100) : 0;
  const categoryCount = ov.categories || SPECIAL_CATEGORIES.length;
  return [
    {
      label: '专项类型',
      value: String(ov.types),
      sub: `覆盖 ${categoryCount} 大类`,
      tip: METRIC_LABELS.types,
      accent: 'var(--pv-primary)'
    },
    {
      label: '专项项目总数',
      value: String(ov.projectsTotal),
      sub: `在办 ${ov.projectsActive} · 高风险 ${ov.highRiskProjects}`,
      tip: METRIC_LABELS.projectsTotal,
      accent: 'var(--pv-primary)'
    },
    {
      label: '在办项目（在审+报告+整改中）',
      value: String(ov.projectsActive),
      sub: `现场在审 ${ov.projectsOngoing} · 报告 ${ov.projectsReporting} · 整改 ${ov.projectsRectifying}`,
      tip: METRIC_LABELS.projectsActive,
      accent: 'var(--pv-primary)'
    },
    {
      label: '现场在审（仅 ONGOING）',
      value: String(ov.projectsOngoing),
      sub: `报告审理 ${ov.projectsReporting} · 整改跟踪 ${ov.projectsRectifying}`,
      tip: METRIC_LABELS.projectsOngoing,
      accent: 'var(--pv-primary)'
    },
    {
      label: '已归档项目',
      value: String(ov.projectsClosed),
      sub: `归档率 ${closedRate}%（已归档 / 项目总数）`,
      tip: METRIC_LABELS.projectsClosed,
      accent: 'var(--pv-primary)'
    },
    {
      label: '问题总数',
      value: String(ov.findingsTotal),
      sub: `未闭环 ${ov.findingsOpen} · 已闭环 ${ov.findingsClosed}`,
      tip: METRIC_LABELS.findingsTotal,
      accent: 'var(--pv-error)'
    },
    {
      label: '项目涉及金额（万元）',
      value: fmtWan(ov.projectAmountWan),
      sub: '项目台账：项目 amountWan 合计',
      tip: METRIC_LABELS.projectAmountWan,
      accent: 'var(--pv-primary)'
    },
    {
      label: '问题金额（万元）',
      value: fmtWan(ov.findingAmountWan),
      sub: '问题台账：问题 amountWan 合计',
      tip: METRIC_LABELS.findingAmountWan,
      accent: 'var(--pv-primary)'
    },
    {
      label: '项目整改率均值',
      value: `${ov.rectRate}%`,
      sub: '各项目 rectRate 算术平均（非问题闭环率）',
      tip: METRIC_LABELS.rectRate,
      accent: 'var(--pv-primary)'
    },
    {
      label: '平均综合评分',
      value: String(ov.avgScore),
      sub: `等级 ${specialScoreGrade(ov.avgScore)} · 46 类加权得分均值`,
      tip: METRIC_LABELS.avgScore,
      accent: 'var(--pv-primary)'
    }
  ];
});

// ---------------- 类型全景筛选 ----------------

const activeCategory = ref<string>('ALL');
const priorityFilter = ref<SpecialPriority | null>(null);
const keyword = ref('');

const priorityOptions = (Object.keys(SPECIAL_PRIORITY_MAP) as SpecialPriority[]).map(k => ({
  label: SPECIAL_PRIORITY_MAP[k],
  value: k
}));

const categoryChips = computed(() => {
  const counts = new Map<string, number>();
  for (const t of SPECIAL_TYPES) counts.set(t.category, (counts.get(t.category) || 0) + 1);
  return [
    { key: 'ALL', name: '全部', count: SPECIAL_TYPES.length },
    ...SPECIAL_CATEGORIES.map(c => ({ key: c.key, name: c.name, count: counts.get(c.key) || 0 }))
  ];
});

const filteredTypes = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return SPECIAL_TYPES.filter(t => {
    if (activeCategory.value !== 'ALL' && t.category !== activeCategory.value) return false;
    if (priorityFilter.value && t.priority !== priorityFilter.value) return false;
    if (
      kw &&
      ![t.name, t.code, t.tagline].some(v =>
        String(v || '')
          .toLowerCase()
          .includes(kw)
      )
    )
      return false;
    return true;
  });
});

// ---------------- 方法卡抽屉 ----------------

const drawer = reactive({ show: false, typeKey: '' });
const currentType = computed(() => getSpecialType(drawer.typeKey) || null);

function openMethod(typeKey: string): void {
  drawer.typeKey = typeKey;
  drawer.show = true;
}

function trendMax(typeKey: string, field: 'projects' | 'findings' | 'amountWan'): number {
  const def = getSpecialType(typeKey);
  if (!def || !def.trend.length) return 1;
  return Math.max(1, ...def.trend.map(p => Number(p[field]) || 0));
}

function miniBarHeight(v: number, max: number): string {
  return `${Math.max(4, Math.round((Number(v || 0) / Math.max(1, max)) * 100))}%`;
}

function trendDirText(dir: string): string {
  if (dir === 'UP') return '上升';
  if (dir === 'DOWN') return '下降';
  return '持平';
}

// ---------------- 年度专项计划总台账 ----------------

const projectQuery = reactive({
  category: null as string | null,
  status: null as SpecialProjectStatus | null,
  keyword: '',
  page: 1,
  pageSize: 10
});

const categorySelectOptions = SPECIAL_CATEGORIES.map(c => ({ label: c.name, value: c.key }));

const filteredProjects = computed(() => {
  const kw = projectQuery.keyword.trim().toLowerCase();
  return projects.value.filter(p => {
    if (projectQuery.category && p.category !== projectQuery.category) return false;
    if (projectQuery.status && p.status !== projectQuery.status) return false;
    if (
      kw &&
      ![p.code, p.name, p.org, p.leader, p.typeName].some(v =>
        String(v || '')
          .toLowerCase()
          .includes(kw)
      )
    ) {
      return false;
    }
    return true;
  });
});

const projectPageCount = computed(() => Math.max(1, Math.ceil(filteredProjects.value.length / projectQuery.pageSize)));

const pagedProjects = computed(() => {
  const start = (projectQuery.page - 1) * projectQuery.pageSize;
  return filteredProjects.value.slice(start, start + projectQuery.pageSize);
});

watch(
  () => [projectQuery.category, projectQuery.status, projectQuery.keyword],
  () => {
    projectQuery.page = 1;
  }
);

function projectRowProps(row: SpecialProjectRow): HTMLAttributes {
  return {
    style: 'cursor: pointer',
    onClick: () => goTopic(row.typeKey)
  };
}

const projectColumns: DataTableColumns<SpecialProjectRow> = [
  {
    title: '项目编号',
    key: 'code',
    width: 132,
    fixed: 'left',
    render: r => h('span', { class: 'mono' }, r.code)
  },
  { title: '专项类型', key: 'typeName', width: 130, render: r => h('span', { class: 'cell-strong' }, r.typeName) },
  { title: '项目名称', key: 'name', minWidth: 200, render: r => h('span', { class: 'cell-strong' }, r.name) },
  { title: '被审计单位', key: 'org', width: 180 },
  { title: '审计组长', key: 'leader', width: 90 },
  { title: '审计期间', key: 'period', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: projectStatusTagType(r.status) },
        () => SPECIAL_PROJECT_STATUS_MAP[r.status]
      )
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render: r =>
      h('div', { class: 'prog-cell' }, [
        h('div', { class: 'prog-track' }, [h('div', { class: 'prog-fill', style: { width: `${r.progress}%` } })]),
        h('span', { class: 'prog-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '风险',
    key: 'riskLevel',
    width: 76,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: riskTagType(r.riskLevel) },
        () => SPECIAL_RISK_LEVEL_MAP[r.riskLevel]
      )
  },
  { title: '发现数', key: 'findings', width: 70, align: 'right' },
  {
    title: '项目金额(万元)',
    key: 'amountWan',
    width: 120,
    align: 'right',
    render: r => h('span', { class: 'num' }, fmtWan(r.amountWan))
  },
  { title: '计划完成日', key: 'planEnd', width: 110 },
  { title: '整改率', key: 'rectRate', width: 80, align: 'right', render: r => `${r.rectRate}%` },
  {
    title: '操作',
    key: 'ops',
    width: 72,
    fixed: 'right',
    render: r =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          size: 'tiny',
          onClick: (e: MouseEvent) => {
            e.stopPropagation();
            goTopic(r.typeKey);
          }
        },
        () => '查看'
      )
  }
];

function resetProjectFilter(): void {
  projectQuery.category = null;
  projectQuery.status = null;
  projectQuery.keyword = '';
  projectQuery.page = 1;
}

// ---------------- 成果分析 ----------------

const categoryRows = computed(() =>
  SPECIAL_CATEGORIES.map(c => {
    const stat = categoryStats.value.find(s => s.key === c.key);
    return {
      key: c.key,
      name: SPECIAL_CATEGORY_MAP[c.key]?.name || c.name,
      projects: stat?.projectsTotal ?? stat?.projects ?? 0,
      findings: stat?.findingsTotal ?? stat?.findings ?? 0,
      projectAmountWan: stat?.projectAmountWan ?? stat?.amountWan ?? 0,
      findingAmountWan: stat?.findingAmountWan ?? 0,
      avgScore: stat?.avgScore ?? 0
    };
  })
);

const catMaxFindings = computed(() => Math.max(1, ...categoryRows.value.map(r => r.findings)));
const catMaxProjectAmount = computed(() => Math.max(1, ...categoryRows.value.map(r => r.projectAmountWan)));
const catMaxFindingAmount = computed(() => Math.max(1, ...categoryRows.value.map(r => r.findingAmountWan)));

const trendMaxProjects = computed(() => Math.max(1, ...trendRows.value.map(t => t.projects)));
const trendMaxFindings = computed(() => Math.max(1, ...trendRows.value.map(t => t.findings)));
const trendMaxAmount = computed(() => Math.max(1, ...trendRows.value.map(t => t.amountWan)));

const SEVERITY_COLOR: Record<RiskLevelLite, string> = {
  HIGH: 'var(--pv-error)',
  MID: 'var(--pv-warning)',
  LOW: 'var(--pv-success)'
};

const FINDING_STATUS_COLOR: Record<SpecialFindingStatus, string> = {
  OPEN: 'var(--pv-error)',
  RECTIFYING: 'var(--pv-warning)',
  CLOSED: 'var(--pv-success)'
};

const severityRows = computed(() =>
  (['HIGH', 'MID', 'LOW'] as RiskLevelLite[]).map(k => ({
    key: k,
    label: SPECIAL_RISK_LEVEL_MAP[k],
    value: severityStats.value[k] || 0,
    color: SEVERITY_COLOR[k]
  }))
);

const findingStatusRows = computed(() =>
  (['OPEN', 'RECTIFYING', 'CLOSED'] as SpecialFindingStatus[]).map(k => ({
    key: k,
    label: SPECIAL_FINDING_STATUS_MAP[k],
    value: findingStatusStats.value[k] || 0,
    color: FINDING_STATUS_COLOR[k]
  }))
);

const severityTotal = computed(() => severityRows.value.reduce((s, r) => s + r.value, 0));
const findingStatusTotal = computed(() => findingStatusRows.value.reduce((s, r) => s + r.value, 0));

function percentOf(v: number, total: number): number {
  return total > 0 ? Math.round((v / total) * 100) : 0;
}

// ---------------- 六步作业法 ----------------

const METHOD_STEPS = [
  { title: '立项与计划', desc: '围绕年度审计计划与风险评估结果立项，明确审计目标、范围、组长、组员与资源安排。' },
  { title: '方案与风险评估', desc: '编制审计实施方案，识别重点风险与异常信号，配置审计程序、抽样口径与数据模型。' },
  { title: '现场程序与取证', desc: '按程序表执行检查、函证、监盘、访谈与数据分析，审计证据与底稿同步归档。' },
  { title: '问题定性与沟通', desc: '依据法规制度与内部制度定性，核实问题金额与责任，与被审计单位交换意见。' },
  { title: '报告审理', desc: '执行分级复核与审理，出具审计报告及整改清单，重大问题按程序向上报告。' },
  { title: '整改跟踪与归档', desc: '跟踪整改闭环、追责问责与成果运用，验收后项目归档，疑点反哺风险库与模型。' }
];

// ---------------- 立项向导 ----------------

const modalStyle = { width: '760px', maxWidth: '94vw' };

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    typeKey: '',
    name: '',
    org: '',
    leader: '',
    period: '',
    riskLevel: 'MID' as RiskLevelLite,
    planEnd: null as string | null,
    teamSize: 3 as number | null,
    scope: ''
  }
});

const typeSelectOptions = SPECIAL_TYPES.map(t => ({
  label: `【${categoryName(t.category)}】${t.name}`,
  value: t.key
}));

const riskLevelOptions = (Object.keys(SPECIAL_RISK_LEVEL_MAP) as RiskLevelLite[]).map(k => ({
  label: SPECIAL_RISK_LEVEL_MAP[k],
  value: k
}));

function openCreate(presetKey?: string): void {
  const fallbackKey =
    presetKey ||
    (activeCategory.value !== 'ALL' ? SPECIAL_TYPES.find(t => t.category === activeCategory.value)?.key : '') ||
    SPECIAL_TYPES[0]?.key ||
    '';
  createModal.form = {
    typeKey: fallbackKey,
    name: '',
    org: '',
    leader: '',
    period: '',
    riskLevel: 'MID',
    planEnd: null,
    teamSize: 3,
    scope: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  const msg = requireFields([
    { label: '专项类型', value: f.typeKey },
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
  createModal.saving = true;
  try {
    const cmd: SpecialProjectCmd = {
      name: f.name.trim(),
      org: f.org.trim(),
      leader: f.leader.trim(),
      period: f.period.trim(),
      riskLevel: f.riskLevel,
      planEnd: f.planEnd || '',
      teamSize: Math.round(Number(f.teamSize) || 1),
      scope: f.scope.trim()
    };
    const created = await specialExpansionApi.projects.create(f.typeKey, cmd);
    const typeName = getSpecialType(f.typeKey)?.name || f.typeKey;
    pageTrail.push('中心页立项', `${created.code} ${created.name}（${typeName} / ${created.org}）`);
    toastOk(`项目 ${created.code} 已立项（演示内存态，刷新复位）`);
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- CSV 导出（真实 Blob） ----------------

function exportCatalogCsv(): void {
  if (!SPECIAL_TYPES.length) {
    toastError('专项类型目录尚未装配，暂无可导出数据');
    return;
  }
  const rows = SPECIAL_TYPES.map(t => {
    const s = statOf(t.key);
    return {
      code: t.code,
      name: t.name,
      category: categoryName(t.category),
      priority: SPECIAL_PRIORITY_MAP[t.priority],
      projects: s.projectsTotal,
      active: s.projectsActive,
      ongoing: s.projectsOngoing,
      findings: s.findingsTotal,
      openFindings: s.findingsOpen,
      projectAmountWan: s.projectAmountWan,
      findingAmountWan: s.findingAmountWan,
      score: s.overallScore
    };
  });
  exportTableCsv(
    `专项审计类型目录-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '专项名称', key: 'name' },
      { title: '分类', key: 'category' },
      { title: '优先级', key: 'priority' },
      { title: '项目数', key: 'projects' },
      { title: '在办项目(在审+报告+整改)', key: 'active' },
      { title: '现场在审(仅ONGOING)', key: 'ongoing' },
      { title: '问题数', key: 'findings' },
      { title: '未闭环问题', key: 'openFindings' },
      { title: '项目涉及金额(万元,项目台账)', key: 'projectAmountWan' },
      { title: '问题金额(万元,问题台账)', key: 'findingAmountWan' },
      { title: '综合评分', key: 'score' }
    ],
    rows
  );
  toastOk(`已导出 ${rows.length} 类专项目录（CSV）`);
}

function exportProjectsCsv(): void {
  if (!filteredProjects.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `专项审计项目总台账-${fileStamp()}.csv`,
    [
      { title: '项目编号', key: 'code' },
      { title: '专项类型', key: 'typeName' },
      { title: '项目名称', key: 'name' },
      { title: '被审计单位', key: 'org' },
      { title: '审计组长', key: 'leader' },
      { title: '审计期间', key: 'period' },
      { title: '状态', render: (r: SpecialProjectRow) => SPECIAL_PROJECT_STATUS_MAP[r.status] },
      { title: '进度%', key: 'progress' },
      { title: '风险等级', render: (r: SpecialProjectRow) => SPECIAL_RISK_LEVEL_MAP[r.riskLevel] },
      { title: '发现数', key: 'findings' },
      { title: '项目金额(万元)', key: 'amountWan' },
      { title: '计划完成日', key: 'planEnd' },
      { title: '整改率%', key: 'rectRate' }
    ],
    filteredProjects.value
  );
  toastOk(`已按当前筛选导出 ${filteredProjects.value.length} 个项目（CSV）`);
}
</script>

<template>
  <AuditPage title="专项审计中心" desc="11 大类 46 类专项审计全景：类型库、方法链、年度专项计划与成果分析">
    <PageAiAdvice page-key="special/center" />

    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCatalogCsv">导出类型目录</NButton>
      <NButton size="small" type="primary" @click="openCreate()">立项</NButton>
    </template>

    <div v-if="loadError" class="err-banner">
      <span>数据加载失败：{{ loadError }}</span>
      <NButton size="tiny" type="primary" ghost @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div class="center-stack">
        <!-- KPI -->
        <section class="kpi-grid">
          <div v-for="k in kpiCards" :key="k.label" class="kpi-cell" :title="k.tip || k.label">
            <span class="kpi-bar" :style="{ background: k.accent }"></span>
            <span class="kpi-num">{{ k.value }}</span>
            <span class="kpi-label">{{ k.label }}</span>
            <span class="kpi-sub">{{ k.sub }}</span>
          </div>
        </section>
        <!-- 专项类型全景 -->
        <section class="panel">
          <div class="panel-head">
            <div class="panel-titles">
              <h2>专项类型全景</h2>
              <p>11 大类 46 类专项，每类具备目标、范围、依据、风险、程序、指标、定性、模型与底稿完整方法链</p>
            </div>
            <div class="head-tools">
              <NSelect
                v-model:value="priorityFilter"
                size="small"
                clearable
                placeholder="优先级"
                :options="priorityOptions"
                class="w-140"
              />
              <NInput v-model:value="keyword" size="small" clearable placeholder="名称 / 编号 / 定位" class="w-240" />
            </div>
          </div>

          <div class="chip-row">
            <button
              v-for="c in categoryChips"
              :key="c.key"
              type="button"
              class="chip"
              :class="{ active: activeCategory === c.key }"
              @click="activeCategory = c.key"
            >
              <span v-if="c.key !== 'ALL'" class="chip-dot" :style="{ background: catColor(c.key) }"></span>
              {{ c.name }}
              <span class="chip-count">{{ c.count }}</span>
            </button>
          </div>

          <div v-if="filteredTypes.length" class="type-grid">
            <article v-for="t in filteredTypes" :key="t.key" class="type-card" :class="`cat-${t.category}`">
              <div class="tc-top">
                <div class="tc-title">
                  <span class="tc-name">{{ t.name }}</span>
                  <span class="tc-code mono">{{ t.code }}</span>
                </div>
                <NTag size="small" :bordered="false" :type="priorityTagType(t.priority)">
                  {{ SPECIAL_PRIORITY_MAP[t.priority] }}
                </NTag>
              </div>
              <p class="tc-tagline">{{ t.tagline }}</p>
              <div class="tc-cat">
                <i class="cat-dot" :style="{ background: catColor(t.category) }"></i>
                {{ categoryName(t.category) }}
                <span class="tc-sep">·</span>
                {{ t.objectives.length }} 项目标 / {{ t.programs.length }} 项程序
              </div>
              <div class="tc-stats">
                <div class="ts">
                  <b>{{ statOf(t.key).projects }}</b>
                  <span>项目</span>
                </div>
                <div class="ts" :title="METRIC_LABELS.projectsActive">
                  <b>{{ statOf(t.key).projectsActive }}</b>
                  <span>在办</span>
                </div>
                <div class="ts">
                  <b>{{ statOf(t.key).findings }}</b>
                  <span>问题</span>
                </div>
                <div class="ts">
                  <b>{{ scoreText(t.key) }}</b>
                  <span>评分{{ gradeText(t.key) ? ` · ${gradeText(t.key)}` : '' }}</span>
                </div>
              </div>
              <div class="tc-actions">
                <NButton size="small" @click="openMethod(t.key)">方法卡</NButton>
                <NButton size="small" type="primary" ghost @click="goTopic(t.key)">进入专题</NButton>
              </div>
            </article>
          </div>
          <NEmpty v-else description="没有符合筛选条件的专项类型" size="small" class="grid-empty" />
        </section>

        <!-- 年度专项计划总台账 -->
        <section class="panel">
          <div class="panel-head">
            <div class="panel-titles">
              <h2>年度专项计划总台账</h2>
              <p>汇总 46 类专项在办项目，点击行或「查看」进入对应专题工作台</p>
            </div>
            <div class="head-tools">
              <NSelect
                v-model:value="projectQuery.category"
                size="small"
                clearable
                placeholder="分类"
                :options="categorySelectOptions"
                class="w-140"
              />
              <NSelect
                v-model:value="projectQuery.status"
                size="small"
                clearable
                placeholder="状态"
                :options="SPECIAL_PROJECT_STATUS_OPTIONS"
                class="w-130"
              />
              <NInput
                v-model:value="projectQuery.keyword"
                size="small"
                clearable
                placeholder="编号 / 名称 / 单位 / 组长"
                class="w-240"
              />
              <NButton size="small" @click="resetProjectFilter">重置</NButton>
              <NButton size="small" @click="exportProjectsCsv">导出 CSV</NButton>
              <NButton size="small" type="primary" @click="openCreate()">立项</NButton>
            </div>
          </div>

          <NDataTable
            class="dt"
            :columns="projectColumns"
            :data="pagedProjects"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="1560"
            :row-key="(r: SpecialProjectRow) => r.id"
            :row-props="projectRowProps"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的专项项目，可点击右上角「立项」创建" size="small" />
            </template>
          </NDataTable>

          <div class="pager">
            <span class="pager-text">共 {{ filteredProjects.length }} 条 · 每页 {{ projectQuery.pageSize }} 条</span>
            <NButton size="tiny" :disabled="projectQuery.page <= 1" @click="projectQuery.page -= 1">上一页</NButton>
            <span class="pager-cur">{{ projectQuery.page }} / {{ projectPageCount }}</span>
            <NButton size="tiny" :disabled="projectQuery.page >= projectPageCount" @click="projectQuery.page += 1">
              下一页
            </NButton>
          </div>
        </section>

        <!-- 成果分析 -->
        <section class="panel">
          <div class="panel-head">
            <div class="panel-titles">
              <h2>成果分析</h2>
              <p>分类对比、年度趋势、问题严重度与整改状态分布（纯 CSS 图表，数据来自演示内存库汇总）</p>
            </div>
          </div>

          <h3 class="block-title">一、11 大类对比：问题数 / 项目涉及金额 / 问题金额 / 平均评分</h3>
          <div class="cat-compare">
            <div v-for="c in categoryRows" :key="c.key" class="cat-row">
              <div class="cat-name">
                <i class="cat-dot" :style="{ background: catColor(c.key) }"></i>
                <span>{{ c.name }}</span>
              </div>
              <div class="cat-metrics">
                <div class="cm" :title="METRIC_LABELS.findingsTotal">
                  <span class="cm-label">问题</span>
                  <div class="bar-track">
                    <div
                      class="bar-fill fill-find"
                      :style="{ width: `${Math.round((c.findings / catMaxFindings) * 100)}%` }"
                    ></div>
                  </div>
                  <span class="cm-val">{{ c.findings }}</span>
                </div>
                <div class="cm" :title="METRIC_LABELS.projectAmountWan">
                  <span class="cm-label">项目金额</span>
                  <div class="bar-track">
                    <div
                      class="bar-fill fill-amount"
                      :style="{ width: `${Math.round((c.projectAmountWan / catMaxProjectAmount) * 100)}%` }"
                    ></div>
                  </div>
                  <span class="cm-val">{{ fmtWan(c.projectAmountWan) }}</span>
                </div>
                <div class="cm" :title="METRIC_LABELS.findingAmountWan">
                  <span class="cm-label">问题金额</span>
                  <div class="bar-track">
                    <div
                      class="bar-fill fill-famount"
                      :style="{ width: `${Math.round((c.findingAmountWan / catMaxFindingAmount) * 100)}%` }"
                    ></div>
                  </div>
                  <span class="cm-val">{{ fmtWan(c.findingAmountWan) }}</span>
                </div>
                <div class="cm" :title="METRIC_LABELS.avgScore">
                  <span class="cm-label">评分</span>
                  <div class="bar-track">
                    <div class="bar-fill fill-score" :style="{ width: `${c.avgScore}%` }"></div>
                  </div>
                  <span class="cm-val">{{ c.avgScore || '—' }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="chart-legend">
            <span>
              <i class="lg-dot fill-find"></i>
              问题数（条，按最大值归一）
            </span>
            <span>
              <i class="lg-dot fill-amount"></i>
              项目涉及金额（万元，项目台账口径，按最大值归一）
            </span>
            <span>
              <i class="lg-dot fill-famount"></i>
              问题金额（万元，问题台账口径，按最大值归一）
            </span>
            <span>
              <i class="lg-dot fill-score"></i>
              平均综合评分（0–100）
            </span>
          </div>

          <div class="analysis-grid">
            <div class="sub-panel">
              <h3 class="block-title">二、年度专项趋势（项目数 / 问题数 / 趋势金额，目录种子口径）</h3>
              <div v-if="trendRows.length" class="trend-chart">
                <div v-for="t in trendRows" :key="t.year" class="trend-col">
                  <div class="trend-bars">
                    <div class="tb tb-projects" :style="{ height: miniBarHeight(t.projects, trendMaxProjects) }">
                      <span class="tb-val">{{ t.projects }}</span>
                    </div>
                    <div class="tb tb-findings" :style="{ height: miniBarHeight(t.findings, trendMaxFindings) }">
                      <span class="tb-val">{{ t.findings }}</span>
                    </div>
                    <div class="tb tb-amount" :style="{ height: miniBarHeight(t.amountWan, trendMaxAmount) }">
                      <span class="tb-val">{{ fmtWan(t.amountWan) }}</span>
                    </div>
                  </div>
                  <span class="trend-year">{{ t.year }}</span>
                </div>
              </div>
              <NEmpty v-else description="暂无年度趋势数据" size="small" />
              <div class="chart-legend">
                <span>
                  <i class="lg-dot tb-projects"></i>
                  项目数
                </span>
                <span>
                  <i class="lg-dot tb-findings"></i>
                  问题数
                </span>
                <span>
                  <i class="lg-dot tb-amount"></i>
                  趋势金额（万元，目录年度趋势种子，独立归一；非台账合计）
                </span>
              </div>
            </div>

            <div class="sub-panel">
              <h3 class="block-title">三、问题严重度分布</h3>
              <div class="dist-stack">
                <div
                  v-for="r in severityRows"
                  :key="r.key"
                  class="dist-seg"
                  :style="{ width: `${percentOf(r.value, severityTotal)}%`, background: r.color }"
                  :title="`${r.label} ${r.value} 项`"
                ></div>
              </div>
              <div v-for="r in severityRows" :key="`sev-${r.key}`" class="dist-row">
                <span class="dist-label">
                  <i class="cat-dot" :style="{ background: r.color }"></i>
                  {{ r.label }}风险
                </span>
                <span class="dist-val">{{ r.value }} 项 · {{ percentOf(r.value, severityTotal) }}%</span>
              </div>

              <h3 class="block-title mt">四、整改状态分布</h3>
              <div class="dist-stack">
                <div
                  v-for="r in findingStatusRows"
                  :key="r.key"
                  class="dist-seg"
                  :style="{ width: `${percentOf(r.value, findingStatusTotal)}%`, background: r.color }"
                  :title="`${r.label} ${r.value} 项`"
                ></div>
              </div>
              <div v-for="r in findingStatusRows" :key="`fs-${r.key}`" class="dist-row">
                <span class="dist-label">
                  <i class="cat-dot" :style="{ background: r.color }"></i>
                  {{ r.label }}
                </span>
                <span class="dist-val">{{ r.value }} 项 · {{ percentOf(r.value, findingStatusTotal) }}%</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 六步作业法 -->
        <section class="panel">
          <div class="panel-head">
            <div class="panel-titles">
              <h2>专项审计六步作业法</h2>
              <p>从立项计划到整改归档的闭环作业流程，与专题工作台状态机和留痕体系对应</p>
            </div>
          </div>
          <div class="step-grid">
            <div v-for="(s, i) in METHOD_STEPS" :key="s.title" class="step-card">
              <span class="step-no">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="step-title">{{ s.title }}</span>
              <p class="step-desc">{{ s.desc }}</p>
            </div>
          </div>
        </section>

        <!-- 操作轨迹 -->
        <section class="panel">
          <div class="panel-head">
            <div class="panel-titles">
              <h2>中心页操作轨迹</h2>
              <p>立项等写操作实时留痕（时间 / 操作人 / 动作 / 说明），仅保存在当前页面内存</p>
            </div>
          </div>
          <C10TraceList :items="pageTrail.items" />
        </section>
      </div>
    </NSpin>

    <!-- 方法卡抽屉（footer 必须位于 NDrawerContent 内部） -->
    <NDrawer v-model:show="drawer.show" :width="920" placement="right">
      <NDrawerContent v-if="currentType" closable>
        <div class="md-head">
          <div class="md-title-row">
            <span class="md-title">{{ currentType.name }}</span>
            <span class="mono md-code">{{ currentType.code }}</span>
            <NTag size="small" :bordered="false" :type="priorityTagType(currentType.priority)">
              {{ SPECIAL_PRIORITY_MAP[currentType.priority] }}
            </NTag>
            <NTag
              size="small"
              :bordered="false"
              :style="{ color: catColor(currentType.category), borderColor: catColor(currentType.category) }"
            >
              {{ categoryName(currentType.category) }}
            </NTag>
          </div>
          <p class="md-tagline">{{ currentType.tagline }}</p>
          <p class="md-summary">{{ currentType.summary }}</p>
        </div>

        <div class="md-section">
          <h3 class="md-h">审计目标</h3>
          <ul class="dot-list">
            <li v-for="(o, i) in currentType.objectives" :key="`obj-${i}`">{{ o }}</li>
          </ul>
        </div>

        <div class="md-section">
          <h3 class="md-h">审计范围与对象</h3>
          <p class="md-text">{{ currentType.scope }}</p>
        </div>

        <div class="md-section">
          <h3 class="md-h">审计依据（{{ currentType.basis.length }}）</h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th class="col-w-200">法规 / 制度名称</th>
                  <th class="col-w-180">条款</th>
                  <th>适用场景</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(b, i) in currentType.basis" :key="`basis-${i}`">
                  <td>{{ b.name }}</td>
                  <td class="mono">{{ b.clause }}</td>
                  <td>{{ b.usage }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">重点风险（{{ currentType.risks.length }}）</h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th>领域</th>
                  <th>风险描述</th>
                  <th class="col-w-64">等级</th>
                  <th>异常信号</th>
                  <th class="col-w-90">程序代码</th>
                  <th class="col-w-70">预警</th>
                  <th class="col-w-70">命中</th>
                  <th class="col-w-100">金额(万元)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in currentType.risks" :key="`risk-${i}`">
                  <td>{{ r.area }}</td>
                  <td>{{ r.risk }}</td>
                  <td>
                    <NTag size="small" :bordered="false" :type="riskTagType(r.level)">
                      {{ SPECIAL_RISK_LEVEL_MAP[r.level] }}
                    </NTag>
                  </td>
                  <td>{{ r.signal }}</td>
                  <td class="mono">{{ r.programCode }}</td>
                  <td>
                    <NTag v-if="r.alert" size="small" :bordered="false" type="error">触发</NTag>
                    <span v-else class="muted">—</span>
                  </td>
                  <td class="num">{{ r.hits }}</td>
                  <td class="num">{{ fmtWan(r.amountWan) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">必做审计程序（{{ currentType.programs.length }}）</h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th class="col-w-90">代码</th>
                  <th class="col-w-150">程序名称</th>
                  <th>执行方法</th>
                  <th class="col-w-150">数据来源</th>
                  <th class="col-w-150">抽样口径</th>
                  <th class="col-w-140">应对风险</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(p, i) in currentType.programs" :key="`prog-${i}`">
                  <td class="mono">{{ p.code }}</td>
                  <td class="cell-strong">{{ p.name }}</td>
                  <td>{{ p.method }}</td>
                  <td>{{ p.dataSource }}</td>
                  <td>{{ p.sample }}</td>
                  <td>{{ p.risk }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">
            评价指标（权重合计 100，综合得分 {{ scoreText(currentType.key) }} 分 /
            {{ gradeText(currentType.key) || '—' }} 级）
          </h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th class="col-w-90">代码</th>
                  <th class="col-w-150">指标名称</th>
                  <th>计算公式</th>
                  <th class="col-w-120">目标值</th>
                  <th class="col-w-110">实际值</th>
                  <th class="col-w-60">单位</th>
                  <th class="col-w-60">权重</th>
                  <th class="col-w-70">得分</th>
                  <th class="col-w-56">等级</th>
                  <th class="col-w-70">趋势</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(ind, i) in currentType.indicators" :key="`ind-${i}`">
                  <td class="mono">{{ ind.code }}</td>
                  <td class="cell-strong">{{ ind.name }}</td>
                  <td>{{ ind.formula }}</td>
                  <td>{{ ind.target }}</td>
                  <td>{{ ind.actual }}</td>
                  <td>{{ ind.unit }}</td>
                  <td class="num">{{ ind.weight }}</td>
                  <td class="num">{{ ind.score }}</td>
                  <td>
                    <NTag
                      size="small"
                      :bordered="false"
                      :type="
                        ind.level === 'A'
                          ? 'success'
                          : ind.level === 'B'
                            ? 'info'
                            : ind.level === 'C'
                              ? 'warning'
                              : 'error'
                      "
                    >
                      {{ ind.level }}
                    </NTag>
                  </td>
                  <td>{{ trendDirText(ind.trend) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">常见问题定性库（{{ currentType.questions.length }}）</h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th class="col-w-130">问题类型</th>
                  <th>常见表现</th>
                  <th class="col-w-200">定性依据</th>
                  <th class="col-w-180">处理口径</th>
                  <th class="col-w-64">严重度</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(q, i) in currentType.questions" :key="`q-${i}`">
                  <td class="cell-strong">{{ q.type }}</td>
                  <td>{{ q.symptom }}</td>
                  <td>{{ q.basis }}</td>
                  <td>{{ q.handling }}</td>
                  <td>
                    <NTag size="small" :bordered="false" :type="riskTagType(q.severity)">
                      {{ SPECIAL_RISK_LEVEL_MAP[q.severity] }}
                    </NTag>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">数据审计模型（{{ currentType.models.length }}）</h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th class="col-w-170">模型名称</th>
                  <th>规则逻辑</th>
                  <th class="col-w-150">数据来源</th>
                  <th class="col-w-70">命中</th>
                  <th class="col-w-100">金额(万元)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(m, i) in currentType.models" :key="`m-${i}`">
                  <td class="cell-strong">{{ m.name }}</td>
                  <td>{{ m.logic }}</td>
                  <td>{{ m.source }}</td>
                  <td class="num">{{ m.hits }}</td>
                  <td class="num">{{ fmtWan(m.amountWan) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">底稿模板（{{ currentType.templates.length }}）</h3>
          <div class="table-scroll">
            <table class="m-table">
              <thead>
                <tr>
                  <th>底稿模板名称</th>
                  <th class="col-w-140">审计阶段</th>
                  <th class="col-w-90">是否必做</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(tpl, i) in currentType.templates" :key="`tpl-${i}`">
                  <td>{{ tpl.name }}</td>
                  <td>{{ tpl.phase }}</td>
                  <td>
                    <NTag size="small" :bordered="false" :type="tpl.required ? 'error' : 'default'">
                      {{ tpl.required ? '必做' : '可选' }}
                    </NTag>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-section">
          <h3 class="md-h">年度趋势小条（{{ currentType.trend.length }} 年）</h3>
          <div v-if="currentType.trend.length" class="mini-trend">
            <div v-for="tp in currentType.trend" :key="`mt-${tp.year}`" class="mt-col">
              <div class="mt-bars">
                <div
                  class="mt-bar tb-projects"
                  :style="{ height: miniBarHeight(tp.projects, trendMax(currentType.key, 'projects')) }"
                  :title="`项目 ${tp.projects}`"
                ></div>
                <div
                  class="mt-bar tb-findings"
                  :style="{ height: miniBarHeight(tp.findings, trendMax(currentType.key, 'findings')) }"
                  :title="`问题 ${tp.findings}`"
                ></div>
                <div
                  class="mt-bar tb-amount"
                  :style="{ height: miniBarHeight(tp.amountWan, trendMax(currentType.key, 'amountWan')) }"
                  :title="`金额 ${fmtWan(tp.amountWan)} 万元`"
                ></div>
              </div>
              <span class="mt-year">{{ tp.year }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无年度趋势" size="small" />
          <div class="chart-legend">
            <span>
              <i class="lg-dot tb-projects"></i>
              项目数
            </span>
            <span>
              <i class="lg-dot tb-findings"></i>
              问题数
            </span>
            <span>
              <i class="lg-dot tb-amount"></i>
              金额（万元）
            </span>
          </div>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="drawer.show = false">关闭</NButton>
            <NButton size="small" type="primary" ghost @click="goTopic(currentType.key)">进入专题页</NButton>
            <NButton size="small" type="primary" @click="openCreate(currentType.key)">在该类型下立项</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 立项向导 -->
    <NModal v-model:show="createModal.show" preset="card" title="专项审计立项" :style="modalStyle">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            专项类型
            <i>*</i>
          </label>
          <NSelect
            v-model:value="createModal.form.typeKey"
            size="small"
            filterable
            placeholder="选择 11 大类 46 类专项"
            :options="typeSelectOptions"
          />
        </div>
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" placeholder="如：2026 年度财务收支专项审计" />
        </div>
        <div class="f-row">
          <label>
            被审计单位
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.org" size="small" />
        </div>
        <div class="f-row">
          <label>
            审计组长
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.leader" size="small" />
        </div>
        <div class="f-row">
          <label>
            审计期间
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.period" size="small" placeholder="如：2025-01 至 2025-12" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="createModal.form.riskLevel" size="small" :options="riskLevelOptions" />
        </div>
        <div class="f-row">
          <label>
            计划完成日
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="createModal.form.planEnd"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            class="w-full"
          />
        </div>
        <div class="f-row">
          <label>组员人数</label>
          <NInputNumber v-model:value="createModal.form.teamSize" size="small" :min="1" :max="99" class="w-full" />
        </div>
        <div class="f-row span2">
          <label>审计范围</label>
          <NInput
            v-model:value="createModal.form.scope"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="审计对象、期间、业务板块与重点事项范围"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">确认立项</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.center-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

/* KPI */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.kpi-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px 12px 18px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
  overflow: hidden;
}
.kpi-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.kpi-sub {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 面板 */
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 14px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.panel-titles h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-titles p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.head-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.w-140 {
  width: 140px;
}
.w-130 {
  width: 130px;
}
.w-240 {
  width: 240px;
}
.w-full {
  width: 100%;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.cell-strong {
  color: var(--pv-text);
  font-weight: 500;
}

/* 分类 chips */
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  font-size: 12px;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  border: 1px solid transparent;
  border-radius: var(--pv-radius);
  cursor: pointer;
  transition: all 0.15s ease;
}
.chip:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
}
.chip.active {
  color: var(--pv-surface);
  background: var(--pv-primary);
  border-color: var(--pv-primary);
}
.chip-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.chip-count {
  font-size: 11px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}

/* 类型卡片网格 */
.type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.type-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 14px 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-left: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
  transition:
    box-shadow 0.15s ease,
    border-color 0.15s ease;
}
.type-card:hover {
  border-color: var(--pv-primary);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
}
.tc-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.tc-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tc-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.tc-code {
  font-size: 11px;
}
.tc-tagline {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 34px;
}
.tc-cat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--pv-muted);
  min-width: 0;
  flex-wrap: wrap;
}
.cat-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.tc-sep {
  opacity: 0.5;
}
.tc-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 8px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
}
.ts {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}
.ts b {
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.ts span {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.tc-actions {
  display: flex;
  gap: 8px;
  margin-top: auto;
}
.grid-empty {
  padding: 24px 0;
}

/* 台账表格 */
.dt :deep(.n-data-table-td) {
  padding: 9px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr) {
  cursor: pointer;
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
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.prog-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.prog-track {
  flex: 1 1 auto;
  height: 6px;
  min-width: 48px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
.prog-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: var(--pv-radius);
}
.prog-num {
  flex: 0 0 38px;
  text-align: right;
  font-size: 11px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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

/* 成果分析 */
.block-title {
  margin: 14px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.block-title:first-child {
  margin-top: 0;
}
.block-title.mt {
  margin-top: 18px;
}
.cat-compare {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cat-row {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}
.cat-name {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--pv-text);
  white-space: nowrap;
  overflow: hidden;
}
.cat-name span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.cat-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.cm {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 72px;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.cm-label {
  font-size: 11px;
  color: var(--pv-muted);
}
.cm-val {
  font-size: 11px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar-track {
  height: 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius);
  min-width: 2px;
  transition: width 0.3s ease;
}
.fill-find {
  background: var(--pv-error);
}
.fill-amount {
  background: var(--pv-warning);
}
.fill-famount {
  background: var(--pv-primary);
}
.fill-score {
  background: var(--pv-success);
}
.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 10px;
  font-size: 11px;
  color: var(--pv-muted);
}
.chart-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lg-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}
.analysis-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 14px;
  margin-top: 16px;
}
.sub-panel {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 14px;
  background: var(--pv-fill);
  min-width: 0;
}
.trend-chart {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  height: 190px;
  padding: 8px 4px 0;
  overflow-x: auto;
}
.trend-col {
  flex: 1 1 0;
  min-width: 56px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  height: 100%;
  justify-content: flex-end;
}
.trend-bars {
  display: flex;
  align-items: flex-end;
  gap: 5px;
  height: 150px;
}
.tb {
  position: relative;
  width: 16px;
  min-height: 3px;
  border-radius: 3px 3px 0 0;
}
.tb-projects {
  background: var(--pv-primary);
}
.tb-findings {
  background: var(--pv-error);
}
.tb-amount {
  background: var(--pv-warning);
}
.tb-val {
  position: absolute;
  top: -15px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.trend-year {
  font-size: 11px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.dist-stack {
  display: flex;
  height: 12px;
  border-radius: var(--pv-radius);
  overflow: hidden;
  background: var(--pv-fill);
  margin-bottom: 10px;
}
.dist-seg {
  height: 100%;
  min-width: 2px;
  transition: width 0.3s ease;
}
.dist-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 0;
  font-size: 12px;
}
.dist-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--pv-text-2);
}
.dist-val {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}

/* 六步作业法 */
.step-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}
.step-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.step-no {
  font-size: 18px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.step-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.step-desc {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  color: var(--pv-muted);
}

/* 错误条 */
.err-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  background: var(--pv-surface);
}

/* 方法卡抽屉 */
.md-head {
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.md-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.md-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--pv-text);
}
.md-code {
  font-size: 11px;
}
.md-tagline {
  margin: 8px 0 4px;
  font-size: 12px;
  color: var(--pv-primary);
}
.md-summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.md-section {
  margin-bottom: 18px;
}
.md-h {
  margin: 0 0 8px;
  padding-left: 8px;
  border-left: 1px solid var(--pv-border-soft);
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.2;
}
.md-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.dot-list {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--pv-text-2);
}
.table-scroll {
  overflow-x: auto;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.m-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  min-width: 560px;
}
.m-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  font-size: 11px;
  color: var(--pv-muted);
  background: var(--pv-fill);
  border-bottom: 1px solid var(--pv-border-soft);
  white-space: nowrap;
}
.m-table td {
  padding: 8px 10px;
  vertical-align: top;
  line-height: 1.6;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
}
.m-table tbody tr:last-child td {
  border-bottom: 0;
}
.col-w-56 {
  width: 56px;
}
.col-w-60 {
  width: 60px;
}
.col-w-64 {
  width: 64px;
}
.col-w-70 {
  width: 70px;
}
.col-w-90 {
  width: 90px;
}
.col-w-100 {
  width: 100px;
}
.col-w-110 {
  width: 110px;
}
.col-w-120 {
  width: 120px;
}
.col-w-130 {
  width: 130px;
}
.col-w-140 {
  width: 140px;
}
.col-w-150 {
  width: 150px;
}
.col-w-170 {
  width: 170px;
}
.col-w-180 {
  width: 180px;
}
.col-w-200 {
  width: 200px;
}
.mini-trend {
  display: flex;
  align-items: flex-end;
  gap: 18px;
  height: 150px;
  padding: 8px 4px 0;
  overflow-x: auto;
}
.mt-col {
  flex: 1 1 0;
  min-width: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  height: 100%;
  justify-content: flex-end;
}
.mt-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 110px;
}
.mt-bar {
  width: 14px;
  min-height: 3px;
  border-radius: 3px 3px 0 0;
}
.mt-year {
  font-size: 11px;
  color: var(--pv-text-2);
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}

/* 立项表单 */
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
  min-width: 0;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
  white-space: nowrap;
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

/* 响应式：窄屏降列，保证 1680 视口无横向溢出 */
@media (max-width: 1400px) {
  .kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .step-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 1180px) {
  .type-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .analysis-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .cat-row {
    grid-template-columns: 110px minmax(0, 1fr);
  }
  .cat-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .type-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .step-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .cat-metrics {
    grid-template-columns: minmax(0, 1fr);
  }
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

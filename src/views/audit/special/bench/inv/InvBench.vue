<script setup lang="ts">
// 20261227：AUDIT-TOP-TIER 3.0 L1「投资后评价」差异化标杆主组件。
// 自包含演示数据（invb- 前缀）+ 确定性财务计算 + 本地 AI 规则；只做前端内存态与真实 Blob 导出。
// 挂载位置：special/inv.vue 的 <PageAiAdvice page-key="special/inv" /> 之后（既有页仅最小插入）。
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NTag } from 'naive-ui';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import AuditGlyph from '../../../components/AuditGlyph.vue';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import { downloadWord, escapeHtml, exportTableCsv, fileStamp, nowText } from '../../../demo/ext/depth-C10';
import { toastError, toastOk } from '../../../feedback';
import {
  INV_ASSUMPTIONS,
  INV_CHECKLIST,
  INV_DUTIES,
  INV_EVIDENCE,
  INV_IMPAIRMENT_HITS,
  INV_IMPAIRMENT_RULES,
  INV_MILESTONES,
  INV_PROJECTS,
  INV_RISK_MAP,
  INV_VERDICT_MAP,
  type InvCheckState,
  type InvProject,
  type InvRiskLevel,
  dutyWeightedScore,
  judgeAssumption,
  milestoneStatus,
  projectMetrics
} from './inv-bench-data';
import { buildInvAiSnapshot } from './inv-ai';
import InvAssumptionCompare from './parts/InvAssumptionCompare.vue';
import InvBenefitCalc from './parts/InvBenefitCalc.vue';
import InvMilestoneGantt from './parts/InvMilestoneGantt.vue';
import InvDutyReview from './parts/InvDutyReview.vue';
import InvImpairmentModel from './parts/InvImpairmentModel.vue';
import InvProgramChecklist from './parts/InvProgramChecklist.vue';
import InvAiCard from './parts/InvAiCard.vue';
import './inv-bench.css';

defineOptions({ name: 'AuditSpecialInvBench' });

// W6：传统标杆页 → AI 原生工作台入口（非侵入式跳转，不改动本页既有功能与演示数据）
const router = useRouter();
const WORKSPACE_PROMPT = '分析投资项目后评价结果，生成投资后评价审计要点';

function openInWorkspace(): void {
  router.push({ path: '/audit/workspace', query: { prompt: WORKSPACE_PROMPT } });
}

const catalog = computed(() => getSpecialType('special/inv'));

// ---------------- 筛选（CSV / Word 均按筛选全量导出） ----------------

const keyword = ref('');
const riskFilter = ref<string>('ALL');
const projectFilter = ref<string>('ALL');

const riskOptions = [
  { label: '全部风险等级', value: 'ALL' },
  { label: INV_RISK_MAP.HIGH, value: 'HIGH' },
  { label: INV_RISK_MAP.MID, value: 'MID' },
  { label: INV_RISK_MAP.LOW, value: 'LOW' }
];
const projectOptions = [
  { label: '全部项目（明细区默认展示第一个）', value: 'ALL' },
  ...INV_PROJECTS.map(p => ({ label: `${p.code} · ${p.name}`, value: p.id }))
];

const filteredProjects = computed<InvProject[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  return INV_PROJECTS.filter(p => {
    if (riskFilter.value !== 'ALL' && p.riskLevel !== (riskFilter.value as InvRiskLevel)) return false;
    if (projectFilter.value !== 'ALL' && p.id !== projectFilter.value) return false;
    if (kw && ![p.name, p.code, p.org, p.leader].some(v => v.toLowerCase().includes(kw))) return false;
    return true;
  });
});

const projectIds = computed(() => new Set(filteredProjects.value.map(p => p.id)));
const currentProject = computed<InvProject | null>(
  () => filteredProjects.value.find(p => p.id === projectFilter.value) ?? filteredProjects.value[0] ?? null
);

const fAssumptions = computed(() => INV_ASSUMPTIONS.filter(a => projectIds.value.has(a.projectId)));
const fMilestones = computed(() => INV_MILESTONES.filter(m => projectIds.value.has(m.projectId)));
const fDuties = computed(() => INV_DUTIES.filter(d => projectIds.value.has(d.projectId)));
const fHits = computed(() => INV_IMPAIRMENT_HITS.filter(h => projectIds.value.has(h.projectId)));
const fChecklist = computed(() => INV_CHECKLIST.filter(c => !c.projectId || projectIds.value.has(c.projectId)));

const currentAssumptions = computed(() =>
  currentProject.value ? fAssumptions.value.filter(a => a.projectId === currentProject.value?.id) : []
);
const currentMilestones = computed(() =>
  currentProject.value ? fMilestones.value.filter(m => m.projectId === currentProject.value?.id) : []
);
const currentDuties = computed(() =>
  currentProject.value ? fDuties.value.filter(d => d.projectId === currentProject.value?.id) : []
);

function resetFilter(): void {
  keyword.value = '';
  riskFilter.value = 'ALL';
  projectFilter.value = 'ALL';
}

// ---------------- KPI（金额双口径分列） ----------------

const kpi = computed(() => {
  const ps = filteredProjects.value;
  const invest = ps.reduce((s, p) => s + p.investWan, 0);
  const problem = ps.reduce((s, p) => s + p.problemAmountWan, 0);
  const irrVals = ps.map(p => projectMetrics(p).actualIrr).filter((v): v is number => v !== null);
  const avgIrr = irrVals.length ? irrVals.reduce((a, b) => a + b, 0) / irrVals.length : null;
  const overdue = fMilestones.value.filter(m => milestoneStatus(m).state === 'OVERDUE').length;
  const highHits = fHits.value.filter(h => h.level === 'HIGH').length;
  return { count: ps.length, invest, problem, avgIrr, overdue, highHits };
});

function fmtWan(v: number): string {
  return Math.round(v).toLocaleString('zh-CN');
}
function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(digits)}%`;
}

// ---------------- checklist 内存态 ----------------

function initialCheckState(): Record<string, InvCheckState> {
  const map: Record<string, InvCheckState> = {};
  for (const c of INV_CHECKLIST) {
    map[c.id] = { checked: false, executor: '', conclusion: '', at: '' };
  }
  const seeds: Record<string, Partial<InvCheckState>> = {
    'invb-chk-01': {
      checked: true,
      executor: '陈建国（审计组）',
      conclusion: '决策链条基本完整；P1 二期先行启动土建存在时间倒签迹象，已列入 WT-2026-101。',
      at: '2026-12-18 10:20'
    },
    'invb-chk-02': {
      checked: true,
      executor: '李慧敏（审计组）',
      conclusion: '4 个项目可研-实绩对比完成，P3 IRR 偏差最大（9.81%→3.20%）。',
      at: '2026-12-19 15:40'
    },
    'invb-chk-09': {
      checked: true,
      executor: '赵晓岚（审计组）',
      conclusion: 'P4 未委派董事、连续三年未分红，已触发 IMP-01/02/04 预警。',
      at: '2026-12-20 09:05'
    }
  };
  for (const [id, patch] of Object.entries(seeds)) {
    if (map[id]) Object.assign(map[id], patch);
  }
  return map;
}

const checkState = reactive<Record<string, InvCheckState>>(initialCheckState());

function updateCheck(id: string, patch: Partial<InvCheckState>): void {
  const cur = checkState[id];
  if (!cur) return;
  Object.assign(cur, patch);
  if (patch.checked === true && !cur.at) cur.at = nowText();
}

function resetCheck(): void {
  Object.assign(checkState, initialCheckState());
  toastOk('已恢复初始演示记录（内存态）');
}

// ---------------- 本地 AI 快照 ----------------

const aiSnapshot = computed(() =>
  buildInvAiSnapshot({
    projects: filteredProjects.value,
    assumptions: fAssumptions.value,
    milestones: fMilestones.value,
    duties: fDuties.value,
    hits: fHits.value,
    checklist: fChecklist.value,
    checkState,
    evidence: INV_EVIDENCE
  })
);

// ---------------- 锚点导航 ----------------

const navItems = [
  { id: 'ib-assume', label: '① 假设对比' },
  { id: 'ib-benefit', label: '② 效益测算' },
  { id: 'ib-milestone', label: '③ 里程碑甘特' },
  { id: 'ib-duty', label: '④ 履职评价' },
  { id: 'ib-impair', label: '⑤ 减值预警' },
  { id: 'ib-checklist', label: '⑥ 程序清单' },
  { id: 'ib-ai', label: '⑦ AI 研判' }
];
function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------------- 真实导出：CSV（BOM，按筛选全量） ----------------

interface AssumpCsvRow {
  项目编号: string;
  项目名称: string;
  假设指标: string;
  单位: string;
  可研值: number;
  实际值: number;
  偏差率Pct: string;
  判定: string;
  备注: string;
}

function exportAssumptionCsv(): void {
  if (!fAssumptions.value.length) {
    toastError('当前筛选结果为空，无法导出');
    return;
  }
  const rows: AssumpCsvRow[] = fAssumptions.value.map(a => {
    const p = INV_PROJECTS.find(x => x.id === a.projectId);
    const j = judgeAssumption(a);
    return {
      项目编号: p?.code ?? '',
      项目名称: p?.name ?? '',
      假设指标: a.name,
      单位: a.unit,
      可研值: a.plan,
      实际值: a.actual,
      偏差率Pct: j.devPct === null ? '' : j.devPct.toFixed(1),
      判定: INV_VERDICT_MAP[j.verdict].label,
      备注: a.note
    };
  });
  exportTableCsv(
    `投资后评价-可研实绩假设对比-${fileStamp()}.csv`,
    [
      { title: '项目编号', key: '项目编号' },
      { title: '项目名称', key: '项目名称' },
      { title: '假设指标', key: '假设指标' },
      { title: '单位', key: '单位' },
      { title: '可研值', key: '可研值' },
      { title: '实际值', key: '实际值' },
      { title: '偏差率(%)', key: '偏差率Pct' },
      { title: '判定', key: '判定' },
      { title: '备注', key: '备注' }
    ],
    rows
  );
  toastOk(`已按当前筛选导出 ${rows.length} 条假设对比（CSV，含 BOM）`);
}

interface BenefitCsvRow {
  项目编号: string;
  项目名称: string;
  项目涉及金额万元: number;
  实际总投资万元: number;
  问题金额万元: number;
  基准收益率Pct: number;
  可研IRR_Pct: string;
  实际IRR_Pct: string;
  IRR偏差百分点: string;
  可研NPV万元: string;
  实际NPV万元: string;
  可研静态回收期年: string;
  实际静态回收期年: string;
  可研动态回收期年: string;
  实际动态回收期年: string;
}

function exportBenefitCsv(): void {
  if (!filteredProjects.value.length) {
    toastError('当前筛选结果为空，无法导出');
    return;
  }
  const rows: BenefitCsvRow[] = filteredProjects.value.map(p => {
    const m = projectMetrics(p);
    return {
      项目编号: p.code,
      项目名称: p.name,
      项目涉及金额万元: p.investWan,
      实际总投资万元: p.actualInvestWan,
      问题金额万元: p.problemAmountWan,
      基准收益率Pct: p.baseRate,
      可研IRR_Pct: m.planIrr === null ? '' : m.planIrr.toFixed(2),
      实际IRR_Pct: m.actualIrr === null ? '' : m.actualIrr.toFixed(2),
      IRR偏差百分点: m.planIrr === null || m.actualIrr === null ? '' : (m.actualIrr - m.planIrr).toFixed(2),
      可研NPV万元: m.planNpv.toFixed(0),
      实际NPV万元: m.actualNpv.toFixed(0),
      可研静态回收期年: m.planPbStatic === null ? '' : m.planPbStatic.toFixed(2),
      实际静态回收期年: m.actualPbStatic === null ? '' : m.actualPbStatic.toFixed(2),
      可研动态回收期年: m.planPbDynamic === null ? '' : m.planPbDynamic.toFixed(2),
      实际动态回收期年: m.actualPbDynamic === null ? '' : m.actualPbDynamic.toFixed(2)
    };
  });
  exportTableCsv(
    `投资后评价-效益测算-${fileStamp()}.csv`,
    [
      { title: '项目编号', key: '项目编号' },
      { title: '项目名称', key: '项目名称' },
      { title: '项目涉及金额(万元)', key: '项目涉及金额万元' },
      { title: '实际总投资(万元)', key: '实际总投资万元' },
      { title: '问题金额(万元)', key: '问题金额万元' },
      { title: '基准收益率(%)', key: '基准收益率Pct' },
      { title: '可研IRR(%)', key: '可研IRR_Pct' },
      { title: '实际IRR(%)', key: '实际IRR_Pct' },
      { title: 'IRR偏差(pct)', key: 'IRR偏差百分点' },
      { title: '可研NPV(万元)', key: '可研NPV万元' },
      { title: '实际NPV(万元)', key: '实际NPV万元' },
      { title: '可研静态回收期(年)', key: '可研静态回收期年' },
      { title: '实际静态回收期(年)', key: '实际静态回收期年' },
      { title: '可研动态回收期(年)', key: '可研动态回收期年' },
      { title: '实际动态回收期(年)', key: '实际动态回收期年' }
    ],
    rows
  );
  toastOk(`已按当前筛选导出 ${rows.length} 个项目效益测算（CSV，含 BOM）`);
}

// ---------------- 真实导出：Word 报告草稿 ----------------

function htmlTable(headers: string[], rows: Array<Array<string | number>>): string {
  const head = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function buildReportHtml(): string {
  const ps = filteredProjects.value;
  const assumptions = fAssumptions.value;
  const milestones = fMilestones.value;
  const duties = fDuties.value;
  const hits = fHits.value;
  const checklist = fChecklist.value;
  const ai = aiSnapshot.value;
  const basis = catalog.value?.basis ?? [];
  const programs = catalog.value?.programs ?? [];
  const indicators = catalog.value?.indicators ?? [];

  const assumeRows = assumptions.map(a => {
    const p = INV_PROJECTS.find(x => x.id === a.projectId);
    const j = judgeAssumption(a);
    return [
      p?.code ?? '',
      a.name,
      `${a.plan}${a.unit}`,
      `${a.actual}${a.unit}`,
      j.devPct === null ? '—' : `${j.devPct > 0 ? '+' : ''}${j.devPct.toFixed(1)}%`,
      INV_VERDICT_MAP[j.verdict].label
    ];
  });

  const benefitRows = ps.map(p => {
    const m = projectMetrics(p);
    return [
      p.code,
      p.name,
      fmtWan(p.investWan),
      fmtWan(p.problemAmountWan),
      fmtPct(m.planIrr, 2),
      fmtPct(m.actualIrr, 2),
      m.actualNpv.toFixed(0),
      m.actualPbStatic === null ? '未收回' : m.actualPbStatic.toFixed(2),
      m.actualPbDynamic === null ? '未收回' : m.actualPbDynamic.toFixed(2)
    ];
  });

  const milestoneRows = milestones.map(m => {
    const st = milestoneStatus(m);
    return [
      INV_PROJECTS.find(p => p.id === m.projectId)?.code ?? '',
      m.name,
      m.planDate,
      m.actualDate ?? '未完成',
      st.label,
      m.owner,
      m.note
    ];
  });

  const dutyRows = ps.map(p => {
    const items = duties.filter(d => d.projectId === p.id);
    return [p.code, p.name, dutyWeightedScore(items).toFixed(1), items.length];
  });

  const hitRows = hits.map(h => [
    INV_PROJECTS.find(p => p.id === h.projectId)?.code ?? '',
    h.ruleCode,
    h.ruleName,
    INV_RISK_MAP[h.level],
    fmtWan(h.exposureWan),
    h.issueWan ? fmtWan(h.issueWan) : '—',
    h.title,
    h.evidence,
    h.suggestion
  ]);

  const checkRows = checklist.map(c => {
    const st = checkState[c.id];
    return [c.code, c.title, st?.checked ? '已执行' : '未执行', st?.executor ?? '', st?.at ?? '', st?.conclusion ?? ''];
  });

  const basisHtml = basis.length
    ? `<ul>${basis.map(b => `<li><b>${escapeHtml(b.name)}</b>（${escapeHtml(b.clause)}）：${escapeHtml(b.usage)}</li>`).join('')}</ul>`
    : '<p>未读取到专项目录依据，请检查 special-catalog 注册。</p>';
  const programHtml = programs.length
    ? htmlTable(
        ['编码', '程序名称', '方法', '数据来源'],
        programs.map(p => [p.code, p.name, p.method, p.dataSource])
      )
    : '';
  const indicatorHtml = indicators.length
    ? htmlTable(
        ['编码', '指标', '公式', '目标', '实际', '权重', '得分'],
        indicators.map(i => [i.code, i.name, i.formula, i.target, i.actual, i.weight, i.score])
      )
    : '';
  const outlineHtml = ai.outline
    .map(
      sec =>
        `<h3>${escapeHtml(sec.heading)}</h3><ul>${sec.points.map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}</ul>`
    )
    .join('');

  return `
    <p class="meta">报告口径：AUDIT-TOP-TIER 3.0 L1 投资后评价标杆演示数据（invb- 前缀），前端内存态、刷新复位；金额单位万元，「项目涉及金额」为投资/账面口径，「问题金额」为审计发现口径，二者不混用。</p>
    <h2>一、评价概况与依据</h2>
    <p>专项：${escapeHtml(catalog.value?.name ?? '投资后评价')}（${escapeHtml(catalog.value?.code ?? '')}）；${escapeHtml(catalog.value?.summary ?? '')}</p>
    <p>本次报告覆盖筛选范围内 ${ps.length} 个项目：${ps.map(p => escapeHtml(p.code)).join('、') || '无'}；项目涉及金额合计 ${fmtWan(kpi.value.invest)} 万元，问题金额合计 ${fmtWan(kpi.value.problem)} 万元。</p>
    ${basisHtml}
    <h2>二、可研假设与实绩对比</h2>
    ${htmlTable(['项目', '假设指标', '可研值', '实际值', '偏差率', '判定'], assumeRows)}
    <h2>三、效益测算（IRR/NPV/回收期）</h2>
    ${htmlTable(['编号', '项目', '项目涉及金额', '问题金额', '可研IRR', '实际IRR', '实际NPV', '静态回收(年)', '动态回收(年)'], benefitRows)}
    <h2>四、投后里程碑执行情况</h2>
    ${htmlTable(['项目', '里程碑', '计划', '实际', '状态', '责任人', '说明'], milestoneRows)}
    <h2>五、投后履职评价</h2>
    ${htmlTable(['编号', '项目', '加权得分', '评价项数'], dutyRows)}
    <h2>六、商誉与减值预警命中明细</h2>
    ${htmlTable(['项目', '规则', '规则名称', '级别', '项目涉及金额', '问题/减值金额', '命中事项', '证据', '建议程序'], hitRows)}
    <h2>七、专属审计程序执行记录</h2>
    ${htmlTable(['编码', '程序', '状态', '执行人', '执行时间', '结论/底稿索引'], checkRows)}
    <h2>八、AI 研判结论与报告提纲草稿</h2>
    <p>${escapeHtml(ai.conclusion)}</p>
    ${outlineHtml}
    <p class="meta">声明：本报告由前端演示数据与确定性规则生成，AI 只提供建议、不修改业务事实；正式报告以审计证据、复核与审批为准。导出时间：${nowText()}。</p>
    ${programHtml ? `<h2>附：专项目录审计程序（${programs.length} 项）</h2>${programHtml}` : ''}
    ${indicatorHtml ? `<h2>附：专项目录评价指标（${indicators.length} 项）</h2>${indicatorHtml}` : ''}
  `;
}

function exportReportWord(): void {
  if (!filteredProjects.value.length) {
    toastError('当前筛选结果为空，无法导出报告');
    return;
  }
  downloadWord(`投资后评价报告草稿-${fileStamp()}.doc`, '投资后评价报告（草稿·演示态）', buildReportHtml());
  toastOk('已导出 Word 报告草稿（真实 Blob 下载）');
}
</script>

<template>
  <div class="ib-wrap">
    <div class="ib-banner">
      <AuditGlyph name="warn" :size="15" />
      <div>
        <b>标杆演示模块（AUDIT-TOP-TIER 3.0 · L1 投资后评价）：</b>
        全部数据为前端演示内存态（新增 ID 使用
        <b>invb-</b>
        前缀，不改动既有台账与种子 ID），勾选/执行人/结论仅保存在当前页面，
        <b>刷新后复位</b>
        ；CSV 与 Word 均为真实 Blob 下载。AI 研判由本地确定性规则生成，
        <b>只给建议、不修改业务事实</b>
        。 金额严格区分「项目涉及金额（投资/账面口径）」与「问题金额（审计发现口径）」。
      </div>
    </div>

    <div class="ib-toolbar">
      <!-- 20261227-chenweihua：筛选条件统一可折叠，导出按钮保持在右侧可见 -->
      <AuditFilterBar>
        <span class="ib-field">
          项目
          <NSelect v-model:value="projectFilter" size="small" :options="projectOptions" class="ib-w-280" />
        </span>
        <span class="ib-field">
          风险
          <NSelect v-model:value="riskFilter" size="small" :options="riskOptions" class="ib-w-130" />
        </span>
        <NInput
          v-model:value="keyword"
          size="small"
          clearable
          placeholder="项目名 / 编号 / 单位 / 负责人"
          class="ib-w-230"
          @keyup.enter="resetFilter"
        />
        <NButton size="small" @click="resetFilter">重置筛选</NButton>
      </AuditFilterBar>
      <span class="ib-spacer" />
      <NButton size="small" @click="exportAssumptionCsv">导出假设对比 CSV</NButton>
      <NButton size="small" @click="exportBenefitCsv">导出效益测算 CSV</NButton>
      <NButton size="small" type="primary" @click="exportReportWord">导出 Word 报告草稿</NButton>
      <NButton
        size="small"
        type="primary"
        class="bench-ai-entry"
        data-testid="bench-open-workspace"
        @click="openInWorkspace"
      >
        在智能工作台分析
      </NButton>
    </div>

    <nav class="ib-nav">
      <button v-for="n in navItems" :key="n.id" type="button" @click="scrollTo(n.id)">{{ n.label }}</button>
    </nav>

    <div class="ib-kpi-row">
      <div class="ib-kpi">
        <span class="ib-kpi-num">{{ kpi.count }}</span>
        <span class="ib-kpi-label">筛选范围内评价项目</span>
        <span class="ib-kpi-sub">含评价中 / 报告 / 整改 / 归档</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num">{{ fmtWan(kpi.invest) }}</span>
        <span class="ib-kpi-label">项目涉及金额（万元）</span>
        <span class="ib-kpi-sub">投资 / 账面口径合计</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num ib-danger">{{ fmtWan(kpi.problem) }}</span>
        <span class="ib-kpi-label">问题金额（万元）</span>
        <span class="ib-kpi-sub">审计发现口径，不与前者混用</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num" :class="kpi.highHits ? 'ib-danger' : ''">{{ kpi.highHits }}</span>
        <span class="ib-kpi-label">高风险预警命中（条）</span>
        <span class="ib-kpi-sub">全部预警 {{ fHits.length }} 条</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num" :class="kpi.overdue ? 'ib-danger' : ''">{{ kpi.overdue }}</span>
        <span class="ib-kpi-label">逾期未完成里程碑（项）</span>
        <span class="ib-kpi-sub">
          另有滞后完成 {{ fMilestones.filter(m => milestoneStatus(m).state === 'DONE_LATE').length }} 项
        </span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num" :class="kpi.avgIrr !== null && kpi.avgIrr < 8 ? 'ib-danger' : ''">
          {{ fmtPct(kpi.avgIrr, 2) }}
        </span>
        <span class="ib-kpi-label">平均实际 IRR</span>
        <span class="ib-kpi-sub">按项目等权，基准 7.5%–8.0%</span>
      </div>
    </div>

    <section class="ib-card">
      <div class="ib-card-hd">
        <div>
          <h3 class="ib-card-title">
            专项目录口径：{{ catalog?.name ?? '投资后评价' }}
            <NTag size="small" :bordered="false" type="info" class="ib-ml-6">
              {{ catalog?.code ?? 'ZX-INV-01' }}
            </NTag>
          </h3>
          <div class="ib-card-sub">{{ catalog?.tagline }}｜{{ catalog?.summary }}</div>
        </div>
      </div>
      <details>
        <summary class="ib-details-summary">
          查看本类审计依据（{{ catalog?.basis.length ?? 0 }}）、程序（{{ catalog?.programs.length ?? 0 }}）与指标（{{
            catalog?.indicators.length ?? 0
          }}），与全平台 special-catalog 口径一致
        </summary>
        <div class="ib-catalog-body">
          <div>
            <h4 class="ib-card-title ib-h4-6">审计依据</h4>
            <ul class="ib-outline ib-basis-list">
              <li v-for="b in catalog?.basis ?? []" :key="b.name" class="ib-basis-li">
                <b>{{ b.name }}</b>
                （{{ b.clause }}）：{{ b.usage }}
              </li>
            </ul>
          </div>
          <div class="ib-table-scroll">
            <table class="ib-table">
              <thead>
                <tr>
                  <th>编码</th>
                  <th>程序名称</th>
                  <th>方法</th>
                  <th>数据来源</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in catalog?.programs ?? []" :key="p.code">
                  <td class="ib-strong">{{ p.code }}</td>
                  <td class="ib-nowrap">{{ p.name }}</td>
                  <td>{{ p.method }}</td>
                  <td class="ib-muted">{{ p.dataSource }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="ib-table-scroll">
            <table class="ib-table">
              <thead>
                <tr>
                  <th>编码</th>
                  <th>指标</th>
                  <th>公式</th>
                  <th>目标</th>
                  <th>实际</th>
                  <th class="ib-num">权重</th>
                  <th class="ib-num">得分</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in catalog?.indicators ?? []" :key="i.code">
                  <td class="ib-strong">{{ i.code }}</td>
                  <td>{{ i.name }}</td>
                  <td class="ib-muted">{{ i.formula }}</td>
                  <td>{{ i.target }}</td>
                  <td>{{ i.actual }}</td>
                  <td class="ib-num">{{ i.weight }}</td>
                  <td class="ib-num">{{ i.score }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </section>

    <InvAssumptionCompare :items="currentAssumptions" />

    <InvBenefitCalc v-if="currentProject" :project="currentProject" />

    <InvMilestoneGantt :items="currentMilestones" />

    <InvDutyReview v-if="currentProject" :project="currentProject" :items="currentDuties" />

    <InvImpairmentModel :hits="fHits" :rules="INV_IMPAIRMENT_RULES" :projects="filteredProjects" />

    <InvProgramChecklist :items="fChecklist" :state="checkState" :update="updateCheck" :reset="resetCheck" />

    <InvAiCard :snapshot="aiSnapshot" :evidence="INV_EVIDENCE" />
  </div>
</template>

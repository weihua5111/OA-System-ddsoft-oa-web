/**
 * 20261227-chenweihua：L3 专项审计确定性规则。
 *
 * 数据只读引用（不修改 special-expansion-store.ts，该文件由口径统一子智能体维护）：
 * - special-catalog.ts：SPECIAL_TYPES / getSpecialType（依据、风险点、程序、指标、模板等静态定义）；
 * - special-expansion-store.ts：spOverview / spCategoryStats / spSeverityStats /
 *   spFindingStatusStats / spTypeStats / spListProjects / spListFindings / spGetProgramStates。
 *
 * 覆盖：special/center 专项中心、5 个标杆专项（工程/经责/IT/境外/投资后评价）深化规则，
 * 以及全部 46 类专项的通用实时计算规则。任何异常返回 null，由引擎降级通用画像。
 */
import { getSpecialType } from '../../demo/ext/special-catalog';
import {
  spAggregateTrend,
  spCategoryStats,
  spFindingStatusStats,
  spGetProgramStates,
  spListFindings,
  spListProjects,
  spOverview,
  spSeverityStats,
  spTypeStats
} from '../../demo/ext/special-expansion-store';
import { getAuditNavMeta, resolveAdvisorProfile } from '../../demo/ext/ai-advisor-rules';
import { buildResult, snapshotSources } from './builder';
import type { EvidenceStatus, ProductivityContext, ProductivityResult, ProductivityRisk } from './types';
import { fmtInt, fmtWan, normalizePageKey, overdueDays, safeCall } from './util';

type SpecialTypeDef = NonNullable<ReturnType<typeof getSpecialType>>;
type SpecialStats = ReturnType<typeof spTypeStats>;
type SpecialProjectList = ReturnType<typeof spListProjects>;
type SpecialFindingList = ReturnType<typeof spListFindings>;
type ProgramStateMap = ReturnType<typeof spGetProgramStates>;
type ProgramDef = SpecialTypeDef['programs'][number];

interface ProgramEntry {
  def: ProgramDef;
  state?: ProgramStateMap[string];
}

interface BenchmarkHint {
  label: string;
  riskRe: RegExp;
  programRe: RegExp;
  points: string[];
}

/** 5 个标杆专项的差异化关注口径（关键词命中 catalog 风险点/程序/指标，不依赖 L1 工作台目录） */
const BENCHMARK_HINTS: Record<string, BenchmarkHint> = {
  'special/eng': {
    label: '工程审计 · 造价穿透',
    riskRe: /变更|签证|结算|概算|预算|合同|造价|招标|分包/,
    programRe: /造价|变更|签证|结算|概算|合同|招标|工程量/,
    points: [
      '按「概算—合同—变更—结算」四算对比，定位量价偏差与超概算事项。',
      '穿透变更签证：先签后干、重复签证、超比例签证与大额签证逐笔核查。',
      '结算审核关注送审—审定—核减率排行与争议事项，委外协审质量留痕评价。'
    ]
  },
  'special/econ-resp': {
    label: '经济责任审计 · 责任认定',
    riskRe: /三重一大|决策|责任|廉洁|关联交易|履职|任期|授权/,
    programRe: /三重一大|决策|责任|廉洁|关联|任期|评价|述职/,
    points: [
      '将责任事项与权力清单、「三重一大」决策台账逐项映射，核查决策程序合规性。',
      '结合经营业绩评分卡与任期指标，区分直接责任、主管责任与领导责任。',
      '关注廉洁从业、信访线索与关联交易，问题责任认定须有证据链支撑。'
    ]
  },
  'special/it': {
    label: 'IT 审计 · ITGC 与权限',
    riskRe: /访问|权限|账号|特权|离职|变更|开发|运维|备份|日志|灾备|接口|系统/,
    programRe: /访问|权限|变更|程序开发|运维|备份|日志|灾备|接口|ITGC/,
    points: [
      '按访问管理、变更管理、程序开发、运维与备份四域评价 ITGC 控制矩阵。',
      '账号权限快照比对：离职未停权、越权、特权账号共用、岗位互斥冲突。',
      '核查关键系统分级（等保/关键信息基础设施）、接口日志、灾备演练与缺陷闭环。'
    ]
  },
  'special/overseas': {
    label: '境外审计 · 跨境合规',
    riskRe: /境外|跨境|汇率|外汇|税|制裁|合规|派遣|资金|资产|当地法|FCPA|UKBA/,
    programRe: /境外|跨境|合规|汇率|税|制裁|派遣|资金|资产|当地/,
    points: [
      '境外机构/项目分布与风险画像，覆盖跨境资金、资产安全与人员派遣合规。',
      '跨境合规筛查：FCPA/UKBA/当地法、制裁清单、转让定价、常设机构与预提税。',
      '测算汇率与汇兑损益、税务敞口，核查资金跨境审批与境外资产管控。'
    ]
  },
  'special/inv': {
    label: '投资后评价 · 效益偏差',
    riskRe: /IRR|NPV|回收期|可研|收益|达产|减值|商誉|投资|里程碑|退出/,
    programRe: /投资|后评价|可研|效益|IRR|NPV|回收|达产|里程碑|减值|退出/,
    points: [
      '对比可研假设与实际实绩：IRR/NPV/回收期偏差、敏感性与盈亏平衡分析。',
      '核查交割—投产—达产—退出里程碑执行、投后履职与商誉/资产减值迹象。',
      '后评价结论反馈投资决策与责任追究，形成投资闭环管理。'
    ]
  }
};

function severityToLevel(severity: string): ProductivityRisk['level'] {
  if (severity === 'HIGH') return 'HIGH';
  if (severity === 'MID') return 'MID';
  return 'LOW';
}

function programEvidenceStatus(state?: ProgramStateMap[string]): EvidenceStatus {
  if (state?.status === 'DONE' && (state.evidenceCount || 0) > 0) return 'READY';
  if (state?.status === 'EXCEPTION' || state?.status === 'IN_PROGRESS') return 'PARTIAL';
  return 'MISSING';
}

// ---------------- 专项中心 ----------------

function pushHighSeverityRisk(
  risks: ProductivityRisk[],
  severity: { HIGH?: number; MID?: number; LOW?: number } | null
): void {
  const high = severity?.HIGH || 0;
  if (high <= 0) return;
  risks.push({
    level: 'HIGH',
    title: `高严重度问题 ${high} 项`,
    evidence: `按问题严重度统计：高 ${high}、中 ${severity?.MID || 0}、低 ${severity?.LOW || 0}。`,
    suggestion: '高严重度问题优先复核定性依据与金额，纳入审计报告与整改跟踪。'
  });
}

function buildCenterRisks(
  overview: ReturnType<typeof spOverview>,
  severity: { HIGH?: number; MID?: number; LOW?: number } | null,
  statusStats: { OPEN?: number; RECTIFYING?: number; CLOSED?: number } | null
): ProductivityRisk[] {
  const risks: ProductivityRisk[] = [];
  if (overview.highRiskProjects > 0) {
    risks.push({
      level: 'HIGH',
      title: `${overview.highRiskProjects} 个高风险专项项目`,
      evidence: 'spOverview.highRiskProjects 实时统计（riskLevel=HIGH 的项目）。',
      suggestion: '逐项目核查高风险成因、审计程序与整改安排，必要时升级为重点督办。'
    });
  }
  if (overview.openFindings > 0) {
    risks.push({
      level: overview.openFindings >= 30 ? 'HIGH' : 'MID',
      title: `${overview.openFindings} 项专项问题未闭环`,
      evidence: `问题总数 ${overview.findings}，未闭环（status≠CLOSED）${overview.openFindings}；状态分布：待整改 ${statusStats?.OPEN || 0}、整改中 ${statusStats?.RECTIFYING || 0}、已闭环 ${statusStats?.CLOSED || 0}。`,
      suggestion: '按专项与责任单位分解整改台账，逾期问题纳入督办中心并跟踪销号证据。'
    });
  }
  if (overview.programRate < 60) {
    risks.push({
      level: 'MID',
      title: `审计程序完成率 ${overview.programRate}%，现场作业进度偏慢`,
      evidence: `程序已完成 ${overview.programsDone}/${overview.programsTotal}（含例外完成）。`,
      suggestion: '按专项排期推进未开始/执行中程序，例外程序必须追加取证并记录结论。'
    });
  }
  pushHighSeverityRisk(risks, severity);
  if (!risks.length) {
    risks.push({
      level: 'LOW',
      title: '专项审计整体运行平稳',
      evidence: `项目 ${overview.projects}、未闭环问题 ${overview.openFindings}、程序完成率 ${overview.programRate}%。`,
      suggestion: '保持按类排产与口径统一，持续更新项目/问题/程序状态。'
    });
  }
  return risks;
}

function buildCenter(ctx: ProductivityContext): ProductivityResult | null {
  const overview = safeCall(() => spOverview(), null);
  if (!overview) return null;
  const categories = safeCall(() => spCategoryStats(), [] as ReturnType<typeof spCategoryStats>);
  const severity = safeCall(() => spSeverityStats(), null);
  const statusStats = safeCall(() => spFindingStatusStats(), null);
  const trend = safeCall(() => spAggregateTrend(), [] as ReturnType<typeof spAggregateTrend>);
  const sources = ['special-expansion-store.ts · spOverview/spCategoryStats 等聚合只读查询', ...snapshotSources(ctx)];
  const topCategory = [...categories].sort((a, b) => b.projects - a.projects || b.amountWan - a.amountWan)[0];
  const topAmountCategory = [...categories].sort((a, b) => b.amountWan - a.amountWan)[0];

  const interpretation = [
    `专项审计中心覆盖 ${fmtInt(overview.types)} 类专项、${fmtInt(overview.categories)} 个分类；累计项目 ${fmtInt(overview.projects)} 个（在办 ${fmtInt(overview.active)}、已闭环 ${fmtInt(overview.closed)}），高风险项目 ${fmtInt(overview.highRiskProjects)} 个。`,
    `问题台账共 ${fmtInt(overview.findings)} 项，未闭环 ${fmtInt(overview.openFindings)} 项；项目口径涉及金额 ${fmtWan(overview.amountWan)} 万元，项目平均整改率 ${fmtInt(overview.rectRate)}%。`,
    `审计程序 ${fmtInt(overview.programsDone)}/${fmtInt(overview.programsTotal)} 已完成（完成率 ${fmtInt(overview.programRate)}%），专项评价平均分 ${overview.avgScore} 分。`,
    topCategory
      ? `项目数量最多分类：${topCategory.name}（${topCategory.projects} 个项目、${topCategory.findings} 项问题、${fmtWan(topCategory.amountWan)} 万元）；金额最高分类：${topAmountCategory?.name || '-'}（${fmtWan(topAmountCategory?.amountWan || 0)} 万元）。`
      : '暂无分类统计。',
    trend.length
      ? `年度趋势（近 ${trend.length} 期）：${trend.map(t => `${t.year} 年项目 ${t.projects}/问题 ${t.findings}/金额 ${fmtWan(t.amountWan)} 万元`).join('；')}。`
      : ''
  ].filter(Boolean);

  const risks = buildCenterRisks(overview, severity, statusStats);

  return buildResult({
    ctx,
    profile: resolveAdvisorProfile('special/center', getAuditNavMeta('special/center')),
    dataReady: true,
    dataSources: sources,
    interpretation,
    risks,
    evidenceChecklist: [
      {
        item: '46 类专项目录与方法链（依据/风险/程序/指标/模板）',
        status: 'READY',
        source: 'special-catalog.ts SPECIAL_TYPES'
      },
      { item: '专项项目台账（状态/风险/金额/整改率）', status: 'READY', source: 'spOverview/spAllProjects' },
      { item: '专项问题台账（严重度/状态/金额/期限）', status: 'READY', source: 'spAllFindings/spFindingStatusStats' },
      { item: '审计程序执行与证据数量', status: 'PARTIAL', source: 'spGetProgramStates（按类型）' },
      { item: '分类聚合与年度趋势', status: 'READY', source: 'spCategoryStats/spAggregateTrend' },
      { item: '专项底稿与报告草稿', status: 'PARTIAL', source: 'special templates + workpaper 模块' }
    ],
    draftOutline: {
      title: '专项审计中心总览报告（草稿提纲 · 本地规则生成）',
      sections: [
        {
          heading: '一、专项审计总体开展情况',
          points: [
            `覆盖 ${overview.types} 类专项、${overview.categories} 个分类；项目 ${overview.projects} 个（在办 ${overview.active}），问题 ${overview.findings} 项（未闭环 ${overview.openFindings}）。`,
            `项目口径金额 ${fmtWan(overview.amountWan)} 万元，平均整改率 ${overview.rectRate}%，程序完成率 ${overview.programRate}%，平均分 ${overview.avgScore}。`
          ]
        },
        {
          heading: '二、分类与趋势分析',
          points: categories
            .slice(0, 6)
            .map(
              c =>
                `${c.name}：${c.projects} 个项目 / ${c.findings} 项问题 / ${fmtWan(c.amountWan)} 万元 / 高风险 ${c.highRisk}`
            )
        },
        { heading: '三、重点风险与高严重度问题', points: risks.slice(0, 4).map(r => `${r.title}：${r.evidence}`) },
        {
          heading: '四、整改跟踪与下一步安排',
          points: ['未闭环问题责任分解与期限', '高风险项目专项复核', '程序例外与底稿质量检查']
        }
      ]
    },
    remediationAdvice: [
      overview.highRiskProjects
        ? `对 ${overview.highRiskProjects} 个高风险项目建立专项跟踪清单。`
        : '保持高风险项目动态识别。',
      overview.openFindings
        ? `将 ${overview.openFindings} 项未闭环问题纳入整改看板统一跟踪，杜绝跨模块口径分叉。`
        : '问题均已闭环，注意回头看。',
      `程序完成率 ${overview.programRate}%，优先推进例外与未开始程序并补齐证据。`,
      '专项数字统一以 special-metrics 口径源为准，报告、看板与导出不得使用两套统计。'
    ],
    ruleTrace: [
      'special:center ← spOverview/spCategoryStats',
      `types=${overview.types}`,
      `projects=${overview.projects}`,
      `openFindings=${overview.openFindings}`
    ]
  });
}

// ---------------- 单个专项（46 类通用 + 5 标杆深化） ----------------

interface SpecialRiskInput {
  def: SpecialTypeDef;
  stats: SpecialStats;
  projects: SpecialProjectList;
  findings: SpecialFindingList;
  highProjects: SpecialProjectList;
  openFindings: SpecialFindingList;
  overdueFindings: SpecialFindingList;
  highFindings: SpecialFindingList;
  bigOpen?: SpecialFindingList[number];
  exceptionPrograms: ProgramEntry[];
  lowRectProjects: SpecialProjectList;
  hint?: BenchmarkHint;
}

function buildSpecialRisks(m: SpecialRiskInput): ProductivityRisk[] {
  const risks: ProductivityRisk[] = [];
  if (m.highProjects.length) {
    risks.push({
      level: 'HIGH',
      title: `${m.highProjects.length} 个高风险项目`,
      evidence: m.highProjects
        .slice(0, 3)
        .map(
          p =>
            `「${p.name}」(${p.code}) ${p.status}，整改率 ${p.rectRate}%，金额 ${fmtWan(p.amountWan)} 万元，组长 ${p.leader}`
        )
        .join('；'),
      suggestion: '逐项核查审计方案与程序执行，高风险在办项目优先安排现场与复核资源。'
    });
  }
  if (m.overdueFindings.length) {
    risks.push({
      level: 'HIGH',
      title: `${m.overdueFindings.length} 项问题超过整改期限`,
      evidence: m.overdueFindings
        .slice(0, 3)
        .map(f => `「${f.title}」期限 ${f.dueDate}，已超期 ${overdueDays(f.dueDate)} 天，责任单位 ${f.owner}`)
        .join('；'),
      suggestion: '联动整改看板与督办中心发函督办，逾期项纳入问责建议评估。'
    });
  }
  if (m.bigOpen && m.bigOpen.amountWan >= 1000) {
    risks.push({
      level: severityToLevel(m.bigOpen.severity) === 'LOW' ? 'MID' : severityToLevel(m.bigOpen.severity),
      title: `大额未闭环问题「${m.bigOpen.title}」${fmtWan(m.bigOpen.amountWan)} 万元`,
      evidence: `问题编号 ${m.bigOpen.code}，严重度 ${m.bigOpen.severity}，状态 ${m.bigOpen.status}，责任单位 ${m.bigOpen.owner}，期限 ${m.bigOpen.dueDate}。`,
      suggestion: '复核金额测算依据与定性，跟踪资金追缴/账务调整与整改佐证。'
    });
  }
  if (m.exceptionPrograms.length) {
    risks.push({
      level: 'MID',
      title: `${m.exceptionPrograms.length} 项审计程序存在例外`,
      evidence: m.exceptionPrograms
        .slice(0, 3)
        .map(p => `${p.def.code} ${p.def.name}：${p.state?.conclusion || '已登记例外'}`)
        .join('；'),
      suggestion: '逐项核查例外结论与追加程序，例外事项须有证据与复核签字。'
    });
  }
  if (m.lowRectProjects.length) {
    risks.push({
      level: 'MID',
      title: `${m.lowRectProjects.length} 个在办项目平均整改率低于 70%`,
      evidence: m.lowRectProjects
        .slice(0, 3)
        .map(p => `「${p.name}」整改率 ${p.rectRate}%`)
        .join('；'),
      suggestion: '分析整改进度滞后原因，更新整改台账并向责任单位催办。'
    });
  }
  // catalog 内置重点风险点（alert=true）作为规则命中补充，最多 3 条
  for (const rp of m.def.risks.filter(r => r.alert).slice(0, 3)) {
    risks.push({
      level: severityToLevel(rp.level),
      title: `模型/风险点命中：${rp.risk}`,
      evidence: `领域 ${rp.area}；信号：${rp.signal}；累计命中 ${rp.hits} 次、涉及 ${fmtWan(rp.amountWan)} 万元（special-catalog 种子风险点）。`,
      suggestion: `按程序 ${rp.programCode} 实施核查并固化底稿，核实后再定性。`
    });
  }
  if (m.hint) {
    const matched = m.def.risks.filter(r => m.hint?.riskRe.test(`${r.area}${r.risk}${r.signal}`)).slice(0, 2);
    for (const rp of matched) {
      const duplicated = risks.some(x => x.title.includes(rp.risk));
      if (!duplicated) {
        risks.push({
          level: 'MID',
          title: `标杆专项关注：${rp.risk}`,
          evidence: `匹配「${m.hint.label}」差异化规则；领域 ${rp.area}，信号 ${rp.signal}。`,
          suggestion: m.hint.points[1] || m.hint.points[0]
        });
      }
    }
  }
  if (!risks.length) {
    risks.push({
      level: 'LOW',
      title: '本专项当前未触发高风险规则',
      evidence: `项目 ${m.stats.projects}、未闭环问题 ${m.stats.openFindings}、程序完成率 ${m.stats.programRate}%。`,
      suggestion: '按审计方案完成剩余程序并保持台账更新。'
    });
  }
  return risks;
}

function buildProgramEvidence(
  programList: ProgramEntry[]
): Array<{ item: string; status: EvidenceStatus; source: string }> {
  return [
    ...programList.filter(p => p.state?.status === 'EXCEPTION'),
    ...programList.filter(p => p.state?.status === 'IN_PROGRESS'),
    ...programList.filter(p => !p.state || p.state.status === 'NOT_STARTED'),
    ...programList.filter(p => p.state?.status === 'DONE')
  ]
    .slice(0, 5)
    .map(p => {
      const st = p.state?.status;
      return {
        item: `审计程序：${p.def.name}（${p.def.code}）`,
        status: programEvidenceStatus(p.state),
        source: `special-expansion-store · 程序状态 ${st || 'NOT_STARTED'}；数据源：${p.def.dataSource}`
      };
    });
}

function buildSpecialType(ctx: ProductivityContext, key: string): ProductivityResult | null {
  const def = getSpecialType(key);
  if (!def) return null;
  const stats = safeCall(() => spTypeStats(key), null);
  const projects = safeCall(() => spListProjects(key), [] as SpecialProjectList);
  const findings = safeCall(() => spListFindings(key), [] as SpecialFindingList);
  const programStates = safeCall(() => spGetProgramStates(key), {} as ProgramStateMap);
  if (!stats) return null;
  const sources = [
    `special-catalog.ts · getSpecialType('${key}')（${def.code} ${def.name}）`,
    `special-expansion-store.ts · spTypeStats/spListProjects/spListFindings/spGetProgramStates('${key}')`,
    ...snapshotSources(ctx)
  ];
  const hint = BENCHMARK_HINTS[key];

  const highProjects = projects.filter(p => p.riskLevel === 'HIGH');
  const openFindings = findings.filter(f => f.status !== 'CLOSED');
  const overdueFindings = openFindings.filter(f => Boolean(f.dueDate) && overdueDays(f.dueDate) > 0);
  const findingAmount = findings.reduce((s, f) => s + (Number(f.amountWan) || 0), 0);
  const highFindings = findings.filter(f => f.severity === 'HIGH');
  const programList: ProgramEntry[] = def.programs.map(p => ({ def: p, state: programStates[p.code] }));
  const donePrograms = programList.filter(
    p => p.state && (p.state.status === 'DONE' || p.state.status === 'EXCEPTION')
  );
  const exceptionPrograms = programList.filter(p => p.state?.status === 'EXCEPTION');
  const notStartedPrograms = programList.filter(p => !p.state || p.state.status === 'NOT_STARTED');
  const lowRectProjects = projects.filter(p => p.rectRate < 70 && p.status !== 'CLOSED');
  const bigOpen = [...openFindings].sort((a, b) => b.amountWan - a.amountWan)[0];

  const interpretation = [
    `【${def.name}】${def.tagline}。目录编号 ${def.code}，分类 ${def.category}，优先级 ${def.priority}；${def.summary}`,
    `项目台账 ${stats.projects} 个：在办 ${stats.active}、已闭环 ${stats.closed}（另有计划/暂停项目 ${stats.projects - stats.active - stats.closed} 个）；高风险项目 ${highProjects.length} 个，项目口径涉及金额 ${fmtWan(stats.amountWan)} 万元，平均整改率 ${stats.rectRate}%。`,
    `问题清单 ${stats.findings} 项：未闭环 ${stats.openFindings} 项（其中高严重度 ${highFindings.length} 项、超期 ${overdueFindings.length} 项），问题口径金额合计 ${fmtWan(findingAmount)} 万元（与项目口径并列、不混用）。`,
    `审计程序 ${stats.programsDone}/${stats.programsTotal} 已完成（完成率 ${stats.programRate}%），例外 ${exceptionPrograms.length} 项、未开始 ${notStartedPrograms.length} 项；评价指标综合得分 ${stats.overallScore} 分。`,
    def.basis.length
      ? `主要依据：${def.basis
          .slice(0, 3)
          .map(b => `${b.name}（${b.clause}）`)
          .join('；')}。`
      : '',
    hint ? `标杆深化方向（${hint.label}）：${hint.points[0]}` : ''
  ].filter(Boolean);

  const risks = buildSpecialRisks({
    def,
    stats,
    projects,
    findings,
    highProjects,
    openFindings,
    overdueFindings,
    highFindings,
    bigOpen,
    exceptionPrograms,
    lowRectProjects,
    hint
  });
  const programEvidence = buildProgramEvidence(programList);
  const remedyHeading = hint ? '五、整改建议与跟踪安排' : '四、整改建议与跟踪安排';
  const appendixHeading = hint ? '六、附件与证据索引' : '五、附件与证据索引';

  return buildResult({
    ctx,
    profile: resolveAdvisorProfile(key, getAuditNavMeta(key)),
    dataReady: true,
    dataSources: sources,
    interpretation,
    risks,
    evidenceChecklist: [
      {
        item: `专项审计依据（${def.basis.length} 项法规/制度/准则）`,
        status: def.basis.length ? 'READY' : 'MISSING',
        source: 'special-catalog · def.basis'
      },
      {
        item: '专项项目台账与审计方案',
        status: projects.length ? 'READY' : 'MISSING',
        source: `spListProjects（${projects.length} 个项目）`
      },
      {
        item: '问题清单、定性依据与整改期限',
        status: findings.length ? 'READY' : 'MISSING',
        source: `spListFindings（${findings.length} 项）`
      },
      ...programEvidence,
      {
        item: `评价指标（${def.indicators.length} 项）与评分`,
        status: def.indicators.length ? 'PARTIAL' : 'MISSING',
        source: 'spGetIndicators / special-catalog'
      },
      {
        item: `底稿模板（${def.templates.length} 套）与证据索引`,
        status: def.templates.length ? 'PARTIAL' : 'MISSING',
        source: 'special-catalog · def.templates + workpaper'
      }
    ],
    draftOutline: {
      title: `${def.name}审计报告（草稿提纲 · 本地规则生成）`,
      sections: [
        {
          heading: '一、审计概况',
          points: [
            `审计依据：${
              def.basis
                .slice(0, 2)
                .map(b => b.name)
                .join('、') || '见目录'
            }`,
            `审计范围：${def.scope}`,
            `项目 ${stats.projects} 个（在办 ${stats.active}），审计期间与样本以项目台账为准。`
          ]
        },
        {
          heading: '二、审计程序执行情况',
          points: [
            `程序完成 ${stats.programsDone}/${stats.programsTotal}（${stats.programRate}%），例外 ${exceptionPrograms.length} 项。`,
            ...donePrograms.slice(0, 3).map(p => `${p.def.code} ${p.def.name}：${p.state?.conclusion || '已完成'}`)
          ]
        },
        {
          heading: '三、审计发现与风险评价',
          points: openFindings
            .slice(0, 6)
            .map(
              f =>
                `${f.code}「${f.title}」${fmtWan(f.amountWan)} 万元（${f.severity}/${f.status}，责任单位 ${f.owner}）`
            )
        },
        ...(hint ? [{ heading: `四、${hint.label}专项分析`, points: hint.points }] : []),
        {
          heading: remedyHeading,
          points: [
            `未闭环问题 ${stats.openFindings} 项，其中超期 ${overdueFindings.length} 项，逐项明确责任与期限。`,
            '整改佐证、验收与销号标准，以及回头看安排。',
            ...risks.slice(0, 3).map(r => r.suggestion)
          ]
        },
        { heading: appendixHeading, points: ['底稿、取证单、证据附件清单', '数据模型与导出报表', '整改台账与销号记录'] }
      ]
    },
    remediationAdvice: [
      highProjects.length ? `优先推进 ${highProjects.length} 个高风险项目的现场程序与复核。` : '保持项目风险动态评估。',
      overdueFindings.length
        ? `对 ${overdueFindings.length} 项超期问题启动督办，必要时发函并升级。`
        : '问题整改期限总体可控。',
      exceptionPrograms.length
        ? `闭环 ${exceptionPrograms.length} 项程序例外，补充追加程序与证据。`
        : '程序执行质量保持稳定。',
      '整改销号须核验佐证真实性与长效措施，防止纸面整改；共性问题推动制度修订。',
      ...(hint ? [hint.points[2]] : [])
    ],
    ruleTrace: [
      `special:${key} ← getSpecialType + spTypeStats`,
      `projects=${stats.projects} active=${stats.active}`,
      `findings=${stats.findings} open=${stats.openFindings}`,
      `programRate=${stats.programRate} score=${stats.overallScore}`,
      hint ? `benchmark=${hint.label}` : 'generic-special'
    ]
  });
}

/** 专项规则调度：center 优先，其次 special/*；未命中返回 null */
export function buildSpecialResult(ctx: ProductivityContext): ProductivityResult | null {
  const key = normalizePageKey(ctx.pageKey);
  try {
    if (key === 'special/center') return buildCenter(ctx);
    if (key.startsWith('special/')) return buildSpecialType(ctx, key);
  } catch {
    return null;
  }
  return null;
}

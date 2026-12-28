/**
 * 20261227-chenweihua：L3 核心链路确定性规则（驾驶舱 / 风险库 / 问题台账 / 整改看板 / 审计发现）。
 *
 * 数据全部只读引用既有演示内存库（不修改、不新增种子 ID）：
 * - demo/store.ts：overview()、state.risks（驾驶舱与风险库）；
 * - demo/ext/remediation-ext.ts：remedySummary()、remediationState（问题/督办）；
 * - demo/ext/finding-report.ts：frState（审计发现）。
 * 任一数据源异常时由调度器捕获并降级到通用画像，绝不向页面抛错。
 */
import { state as auditDemoState, overview } from '../../demo/store';
import { ISSUE_SEVERITY_MAP, ISSUE_STATUS_MAP, remediationState, remedySummary } from '../../demo/ext/remediation-ext';
import { FINDING_SEVERITY_MAP, FINDING_STATUS_MAP, frState } from '../../demo/ext/finding-report';
import { getAuditNavMeta, resolveAdvisorProfile } from '../../demo/ext/ai-advisor-rules';
import type { DashboardOverview } from '../../types';
import { buildResult, hasSnapshotData, snapshotSources } from './builder';
import type { EvidenceStatus, ProductivityContext, ProductivityResult, ProductivityRisk } from './types';
import { fmtInt, fmtPct, fmtWan, normalizePageKey, overdueDays, safeCall } from './util';

const RISK_LEVEL_LABEL: Record<string, string> = {
  CRITICAL: '重大',
  HIGH: '较大',
  MEDIUM: '一般',
  LOW: '低'
};

const RISK_LEVEL_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const REMEDIATION_PAGE_LABEL: Record<string, string> = {
  'remediation/dashboard': '整改看板',
  'remediation/escalation': '督办中心',
  'remediation/my': '我的整改任务',
  'issue/list': '问题台账'
};

function riskPageHint(key: string): string {
  if (key === 'risk/heatmap') {
    return '热力图按残余可能性×影响定位风险集中区域，建议结合风险库清单与评估记录下钻核查。';
  }
  if (key === 'risk-category') {
    return '风险分类框架按三级以上叶子分类挂接风险，建议核查是否存在空叶子分类或未挂接风险的分类。';
  }
  return '风险评估采用可能性×影响打分，等级与阈值由 constants.calcLevel 统一计算；调级属于 WRITE 操作，须走审批。';
}

// ---------------- 驾驶舱 dashboard ----------------

function buildDashboardRisks(o: DashboardOverview, topRisks: DashboardOverview['topRisks']): ProductivityRisk[] {
  const risks: ProductivityRisk[] = [];
  if (o.criticalRiskCount > 0) {
    risks.push({
      level: 'HIGH',
      title: `重大风险 ${o.criticalRiskCount} 项需重点盯防`,
      evidence: `驾驶舱风险等级分布：重大 ${o.criticalRiskCount} 项、较大 ${o.highRiskCount} 项（demo/store.ts overview）。`,
      suggestion: '逐项核对应对方案、责任人和监测指标，重大风险纳入董事会风险委员会报告并按季复评。'
    });
  } else if (o.highRiskCount >= 10) {
    risks.push({
      level: 'HIGH',
      title: `较大风险 ${o.highRiskCount} 项，集中度偏高`,
      evidence: `当前较大风险 ${o.highRiskCount} 项、关键风险 ${o.keyRiskTotal} 项。`,
      suggestion: '按业务维度拆解高风险分布，优先安排专项审计与控制测试，避免风险长期挂账。'
    });
  }
  if (o.coverageRate < 90) {
    risks.push({
      level: 'MID',
      title: `RCM 整体覆盖率 ${fmtPct(o.coverageRate)}，低于 90% 管理目标`,
      evidence: `RCM 共 ${o.rcmTotal} 套、已发布 ${o.publishedRcmCount} 套，整体覆盖率 ${fmtPct(o.coverageRate)}、关键风险覆盖率 ${fmtPct(o.keyCoverageRate)}。`,
      suggestion: '补齐未覆盖风险的控制矩阵条目，优先覆盖关键风险，并在年度内控评价中复测。'
    });
  }
  if (o.controlTestRate < 80) {
    risks.push({
      level: 'MID',
      title: `控制测试率 ${fmtPct(o.controlTestRate)}，测试覆盖不足`,
      evidence: `有效控制 ${o.controlTotal} 项，已测试 ${o.controlTested} 项（测试率 ${fmtPct(o.controlTestRate)}）。`,
      suggestion: '按风险等级安排控制测试计划，关键控制每年至少测试一次，测试底稿与证据归档。'
    });
  }
  if (o.controlEffectiveRate < 90 && o.controlTested > 0) {
    risks.push({
      level: 'MID',
      title: `已测试控制有效率 ${fmtPct(o.controlEffectiveRate)}，存在运行缺陷`,
      evidence: `已测试 ${o.controlTested} 项，有效 ${o.controlEffective} 项。`,
      suggestion: '对无效控制认定缺陷并纳入缺陷台账，明确整改措施、期限与复测安排。'
    });
  }
  const top = topRisks[0];
  if (top && top.residualScore >= 15) {
    risks.push({
      level: 'HIGH',
      title: `Top 风险「${top.name}」残余分值 ${top.residualScore}`,
      evidence: `风险编号 ${top.code || top.id}，固有 ${top.inherentScore} → 残余 ${top.residualScore}，等级 ${RISK_LEVEL_LABEL[top.riskLevel] || top.riskLevel}，责任人 ${top.ownerName || '未指定'}。`,
      suggestion: '复核评估打分依据与应对措施，必要时启动风险等级调整（WRITE 操作须走审批）并联动预警指标。'
    });
  }
  if (!risks.length) {
    risks.push({
      level: 'LOW',
      title: '当前核心指标处于规则阈值内',
      evidence: `重大风险 ${o.criticalRiskCount} 项、覆盖率 ${fmtPct(o.coverageRate)}、测试率 ${fmtPct(o.controlTestRate)}、有效率 ${fmtPct(o.controlEffectiveRate)}。`,
      suggestion: '保持季度复评与数据核对，关注指标趋势变化而非单期快照。'
    });
  }
  return risks;
}

function buildDashboard(ctx: ProductivityContext): ProductivityResult | null {
  const o = safeCall(() => overview(), null);
  if (!o) return null;
  const sources = ['demo/store.ts · overview() 内控驾驶舱演示内存库', ...snapshotSources(ctx)];
  const topRisks = (o.topRisks || []).slice(0, 5);

  const interpretation = [
    `当前在册风险 ${fmtInt(o.riskTotal)} 项（关键风险 ${fmtInt(o.keyRiskTotal)} 项；重大 ${fmtInt(o.criticalRiskCount)}、较大 ${fmtInt(o.highRiskCount)}），其中生效 ${fmtInt(o.activeRiskCount)}、草稿 ${fmtInt(o.draftRiskCount)}，累计风险评估记录 ${fmtInt(o.assessCount)} 条。`,
    `控制库有效控制 ${fmtInt(o.controlTotal)} 项（关键控制 ${fmtInt(o.keyControlTotal)} 项），已测试 ${fmtInt(o.controlTested)} 项、测试率 ${fmtPct(o.controlTestRate)}，已测试控制运行有效率 ${fmtPct(o.controlEffectiveRate)}。`,
    `RCM 控制矩阵 ${fmtInt(o.rcmTotal)} 套（已发布 ${fmtInt(o.publishedRcmCount)} 套），整体风险覆盖率 ${fmtPct(o.coverageRate)}、关键风险覆盖率 ${fmtPct(o.keyCoverageRate)}。`,
    topRisks.length
      ? `残余分值最高的风险：${topRisks
          .map(
            r =>
              `${r.code || r.id}「${r.name}」${r.residualScore} 分（${RISK_LEVEL_LABEL[r.riskLevel] || r.riskLevel}）`
          )
          .join('；')}。`
      : '当前无 Top 风险记录，建议先完成风险评估与等级评定。'
  ];

  const risks = buildDashboardRisks(o, topRisks);

  const checklist = [
    {
      item: '风险库台账与等级分布（排除已取消）',
      status: (o.riskTotal > 0 ? 'READY' : 'MISSING') as EvidenceStatus,
      source: 'demo/store.ts · overview.riskTotal'
    },
    {
      item: '风险评估记录与 Top 风险底稿',
      status: (o.assessCount > 0 ? 'READY' : 'MISSING') as EvidenceStatus,
      source: 'overview.assessCount / topRisks'
    },
    {
      item: '控制库与控制测试结果',
      status: (o.controlTotal > 0 ? 'READY' : 'MISSING') as EvidenceStatus,
      source: 'overview.controlTotal / controlTested'
    },
    {
      item: 'RCM 矩阵发布与覆盖率',
      status: (o.publishedRcmCount > 0 ? 'READY' : 'PARTIAL') as EvidenceStatus,
      source: 'overview.rcmTotal / coverageRate'
    },
    {
      item: '近期操作审计日志',
      status: ((o.recentLogs || []).length > 0 ? 'READY' : 'MISSING') as EvidenceStatus,
      source: 'overview.recentLogs'
    },
    {
      item: '缺陷与整改闭环数据（跨模块核对）',
      status: 'PARTIAL' as EvidenceStatus,
      source: 'ics/defect、remediation/dashboard（需跨模块取数）'
    }
  ];

  return buildResult({
    ctx,
    profile: resolveAdvisorProfile('dashboard', getAuditNavMeta('dashboard')),
    dataReady: true,
    dataSources: sources,
    interpretation,
    risks,
    evidenceChecklist: checklist,
    draftOutline: {
      title: '内控审计驾驶舱分析报告（草稿提纲 · 本地规则生成）',
      sections: [
        {
          heading: '一、总体运行情况',
          points: [
            `风险 ${o.riskTotal} 项（重大 ${o.criticalRiskCount}/较大 ${o.highRiskCount}），控制 ${o.controlTotal} 项，RCM ${o.rcmTotal} 套。`,
            `控制测试率 ${fmtPct(o.controlTestRate)}、有效率 ${fmtPct(o.controlEffectiveRate)}，RCM 覆盖率 ${fmtPct(o.coverageRate)}。`
          ]
        },
        {
          heading: '二、重大风险与 Top 风险',
          points: topRisks.map(
            r =>
              `${r.code || r.id} ${r.name}：残余 ${r.residualScore} 分（${RISK_LEVEL_LABEL[r.riskLevel] || r.riskLevel}）`
          )
        },
        { heading: '三、控制与 RCM 有效性', points: ['控制测试与缺陷认定情况', 'RCM 覆盖缺口与关键风险映射'] },
        { heading: '四、整改与预警联动', points: ['逾期整改与督办情况（详见整改看板）', '预警事件与指标联动命中'] },
        { heading: '五、结论与建议', points: risks.slice(0, 4).map(r => r.suggestion) }
      ]
    },
    remediationAdvice: [
      `对 ${o.criticalRiskCount} 项重大风险与 Top 残余风险逐项落实责任人、应对措施与复评时间。`,
      o.coverageRate < 90
        ? `RCM 覆盖率 ${fmtPct(o.coverageRate)} 未达 90%，优先补齐关键风险控制矩阵。`
        : '保持 RCM 覆盖率并按年度更新。',
      o.controlTestRate < 80
        ? `控制测试率 ${fmtPct(o.controlTestRate)} 偏低，按风险等级补足测试样本与底稿。`
        : '持续开展控制测试并复核运行有效性。',
      '驾驶舱数字与风险库、控制库、整改看板定期对账，口径差异在指标语义层统一。'
    ],
    ruleTrace: [
      'core:dashboard ← demo/store.ts overview()',
      `riskTotal=${o.riskTotal}`,
      `coverage=${o.coverageRate}`,
      `testRate=${o.controlTestRate}`
    ]
  });
}

// ---------------- 风险库 risk/list（含热力图/分类页复用） ----------------

function buildRisk(ctx: ProductivityContext, key: string): ProductivityResult | null {
  const all = safeCall(
    () => auditDemoState.risks.filter(r => r.status !== 'CANCELLED'),
    [] as typeof auditDemoState.risks
  );
  if (!all.length) return null;
  const levelCount = new Map<string, number>();
  for (const r of all) levelCount.set(r.riskLevel, (levelCount.get(r.riskLevel) || 0) + 1);
  const keyCount = all.filter(r => Number(r.isKey) === 1).length;
  const activeCount = all.filter(r => r.status === 'ACTIVE').length;
  const draftCount = all.filter(r => r.status === 'DRAFT').length;
  const top = [...all]
    .sort((a, b) => b.residualScore - a.residualScore || b.inherentScore - a.inherentScore)
    .slice(0, 5);
  const sources = ['demo/store.ts · state.risks 风险台账演示内存库', ...snapshotSources(ctx)];

  const interpretation = [
    `风险库当前在册（排除已取消）${fmtInt(all.length)} 条：${RISK_LEVEL_ORDER.map(lv => `${RISK_LEVEL_LABEL[lv]} ${levelCount.get(lv) || 0} 条`).join('、')}；其中关键风险 ${fmtInt(keyCount)} 条，生效 ${fmtInt(activeCount)} 条、草稿 ${fmtInt(draftCount)} 条。`,
    `残余分值最高：${top.map(r => `${r.code}「${r.name}」${r.residualScore} 分（${RISK_LEVEL_LABEL[r.riskLevel] || r.riskLevel}）`).join('；')}。`,
    riskPageHint(key)
  ];

  const risks: ProductivityRisk[] = [];
  const critical = levelCount.get('CRITICAL') || 0;
  const high = levelCount.get('HIGH') || 0;
  if (critical > 0) {
    risks.push({
      level: 'HIGH',
      title: `重大风险 ${critical} 条`,
      evidence: `风险库等级统计：重大 ${critical}、较大 ${high}（state.risks 实时计算）。`,
      suggestion: '逐条复核评估依据、应对策略与责任人，纳入领导驾驶舱重点跟踪。'
    });
  }
  const topRisk = top[0];
  if (topRisk && topRisk.residualScore >= 15) {
    risks.push({
      level: 'HIGH',
      title: `最高残余风险「${topRisk.name}」${topRisk.residualScore} 分`,
      evidence: `编号 ${topRisk.code}，${topRisk.categoryName || '未分类'}，固有 ${topRisk.inherentScore}→残余 ${topRisk.residualScore}，责任人 ${topRisk.ownerName || '未指定'}。`,
      suggestion: '核查应对措施有效性与指标联动情况，必要时发起调级审批并追加审计程序。'
    });
  }
  if (draftCount > 0) {
    risks.push({
      level: 'MID',
      title: `${draftCount} 条风险仍为草稿态`,
      evidence: 'state.risks 中 status=DRAFT 的记录。',
      suggestion: '组织评估评审后发布，避免草稿风险未纳入热力图与预警。'
    });
  }
  if (keyCount > 0) {
    risks.push({
      level: 'MID',
      title: `关键风险 ${keyCount} 条需匹配控制与指标`,
      evidence: 'isKey=1 的风险条目。',
      suggestion: '在 RCM 矩阵中确认关键控制覆盖，并挂接 KRI/预警指标。'
    });
  }
  if (!risks.length) {
    risks.push({
      level: 'LOW',
      title: '风险等级分布整体平稳',
      evidence: `在册 ${all.length} 条，无重大等级风险。`,
      suggestion: '保持年度评估与季度复评，关注新业务与新兴风险。'
    });
  }

  return buildResult({
    ctx,
    profile: resolveAdvisorProfile('risk/list', getAuditNavMeta('risk/list')),
    dataReady: true,
    dataSources: sources,
    interpretation,
    risks,
    evidenceChecklist: [
      {
        item: '风险分类框架（三级叶子分类且有风险挂接）',
        status: 'PARTIAL',
        source: 'demo/store.ts state.categories / risk-category 页'
      },
      { item: '风险台账与评估打分记录', status: 'READY', source: `state.risks ${all.length} 条` },
      {
        item: '风险应对策略与责任人',
        status: keyCount ? 'PARTIAL' : 'MISSING',
        source: 'Risk.strategy / ownerName 字段'
      },
      { item: '风险热力图与指标联动', status: 'PARTIAL', source: 'risk/heatmap、linkage/indicator' },
      { item: '风险评估审批与调级留痕', status: 'PARTIAL', source: 'risk/list 评估操作 + copilot 审批闭环' }
    ],
    draftOutline: {
      title: '风险库与评估分析底稿（草稿提纲 · 本地规则生成）',
      sections: [
        {
          heading: '一、风险总体分布',
          points: [
            `在册 ${all.length} 条：重大 ${critical}、较大 ${high}、一般 ${levelCount.get('MEDIUM') || 0}、低 ${levelCount.get('LOW') || 0}；关键风险 ${keyCount} 条。`
          ]
        },
        {
          heading: '二、重点风险分析',
          points: top.map(
            r =>
              `${r.code}「${r.name}」残余 ${r.residualScore} 分（${RISK_LEVEL_LABEL[r.riskLevel] || r.riskLevel}），责任人 ${r.ownerName || '未指定'}`
          )
        },
        {
          heading: '三、评估方法与等级校准',
          points: ['可能性×影响打分口径', '评估周期与复评记录', '等级调整审批情况']
        },
        { heading: '四、应对与联动建议', points: risks.slice(0, 4).map(r => r.suggestion) }
      ]
    },
    remediationAdvice: [
      `优先处置 ${critical + high} 条重大/较大风险，逐项落实应对策略与责任人。`,
      draftCount ? `推动 ${draftCount} 条草稿风险完成评审发布。` : '保持风险台账状态及时更新。',
      '关键风险全部映射 RCM 控制与预警指标，形成风险—控制—指标闭环。',
      '风险调级、策略变更等 WRITE 操作走 AI 建议→审批→留痕流程，不直接改库。'
    ],
    ruleTrace: ['core:risk ← demo/store.ts state.risks', `total=${all.length}`, `critical=${critical}`, `high=${high}`]
  });
}

// ---------------- 问题台账 / 整改看板 / 督办 / 我的整改 ----------------

interface RemediationRiskInput {
  summary: ReturnType<typeof remedySummary>;
  overdueIssues: typeof remediationState.issues;
  pendingAccept: typeof remediationState.issues;
  majorOpen: typeof remediationState.issues;
  waitingEsc: typeof remediationState.escalations;
  topOverdue: typeof remediationState.issues;
}

function buildRemediationRisks(m: RemediationRiskInput): ProductivityRisk[] {
  const risks: ProductivityRisk[] = [];
  if (m.overdueIssues.length > 0) {
    risks.push({
      level: 'HIGH',
      title: `${m.overdueIssues.length} 项问题逾期未闭环`,
      evidence: `整改内存库实时统计：OVERDUE 状态 ${m.summary.overdue} 项，按期限计算超期 ${m.overdueIssues.length} 项；最久 ${m.topOverdue[0] ? overdueDays(m.topOverdue[0].deadline) : 0} 天（${m.topOverdue[0]?.title || '-'}）。`,
      suggestion: '按督办分级发起催办/督办函，抄送分管领导；逾期事项在整改看板置顶并纳入问责建议。'
    });
  }
  if (m.pendingAccept.length > 0) {
    risks.push({
      level: 'MID',
      title: `${m.pendingAccept.length} 项整改待验收`,
      evidence: '状态为 PENDING_ACCEPT 的问题，需核验佐证材料与整改成效。',
      suggestion: '及时组织验收，复测通过后销号；验收退回须记录原因并重新跟踪。'
    });
  }
  if (m.majorOpen.length > 0) {
    risks.push({
      level: 'HIGH',
      title: `重大问题 ${m.majorOpen.length} 项尚未闭环`,
      evidence: `严重度=MAJOR 且未销号：${m.majorOpen
        .slice(0, 3)
        .map(i => `「${i.title}」`)
        .join('、')}。`,
      suggestion: '重大问题实行专人跟踪、周调度，整改措施与佐证须经审计复核。'
    });
  }
  if (m.waitingEsc.length > 0) {
    risks.push({
      level: 'MID',
      title: `${m.waitingEsc.length} 件督办单待响应或已升级`,
      evidence: `督办中心状态：${m.waitingEsc
        .slice(0, 3)
        .map(e => `${e.issueNo || e.id}（${e.level}）`)
        .join('、')}。`,
      suggestion: '跟踪响应时限，超时按 LEVEL3/LEVEL4 升级约谈或问责移交。'
    });
  }
  if (!risks.length) {
    risks.push({
      level: 'LOW',
      title: '整改态势总体可控',
      evidence: `完成率 ${fmtPct(m.summary.completionRate)}，逾期 ${m.summary.overdue} 项。`,
      suggestion: '保持验收与销号标准，防止纸面整改。'
    });
  }
  return risks;
}

function buildRemediation(ctx: ProductivityContext, key: string): ProductivityResult | null {
  const summary = safeCall(() => remedySummary(), null);
  const issues = safeCall(() => remediationState.issues.slice(), [] as typeof remediationState.issues);
  if (!summary || !issues.length) return null;
  const escalations = safeCall(() => remediationState.escalations.slice(), [] as typeof remediationState.escalations);
  const sources = [
    'demo/ext/remediation-ext.ts · remedySummary()/remediationState 整改演示内存库',
    ...snapshotSources(ctx)
  ];

  const openIssues = issues.filter(i => i.status !== 'CLOSED' && i.status !== 'ACCEPTED');
  const overdueIssues = issues.filter(
    i =>
      i.status === 'OVERDUE' ||
      (Boolean(i.deadline) && overdueDays(i.deadline) > 0 && i.status !== 'CLOSED' && i.status !== 'ACCEPTED')
  );
  const pendingAccept = issues.filter(i => i.status === 'PENDING_ACCEPT');
  const severityCount = new Map<string, number>();
  for (const i of issues) severityCount.set(i.severity, (severityCount.get(i.severity) || 0) + 1);
  const amountSum = issues.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const waitingEsc = escalations.filter(e => e.status === 'WAITING' || e.status === 'ESCALATED');
  const topOverdue = [...overdueIssues].sort((a, b) => overdueDays(b.deadline) - overdueDays(a.deadline)).slice(0, 5);
  const majorOpen = openIssues.filter(i => i.severity === 'MAJOR');
  const pageLabel = REMEDIATION_PAGE_LABEL[key] || '问题台账';

  const interpretation = [
    `${pageLabel}实时汇总：问题总数 ${fmtInt(summary.total)} 项，整改中 ${fmtInt(summary.fixing)} 项、待验收 ${fmtInt(summary.pendingAccept)} 项、已销号/验收 ${fmtInt(summary.closed)} 项、逾期 ${fmtInt(summary.overdue)} 项，完成率 ${fmtPct(summary.completionRate)}。`,
    `问题严重度分布：${[...severityCount.entries()].map(([lv, n]) => `${ISSUE_SEVERITY_MAP[lv] || lv} ${n} 项`).join('、') || '无'}；台账涉及金额合计 ${fmtWan(amountSum)} 万元（问题口径）。`,
    overdueIssues.length
      ? `逾期/超期未闭环 ${overdueIssues.length} 项，最紧急：${topOverdue.map(i => `「${i.title}」（${i.unit || '未填单位'}，期限 ${i.deadline || '未填'}，已超期 ${overdueDays(i.deadline)} 天）`).join('；')}。`
      : '当前无逾期未闭环问题，保持跟踪节奏。',
    escalations.length
      ? `督办单共 ${escalations.length} 件，其中待响应/已升级 ${waitingEsc.length} 件。`
      : '当前无督办单记录。'
  ];

  const risks = buildRemediationRisks({ summary, overdueIssues, pendingAccept, majorOpen, waitingEsc, topOverdue });

  return buildResult({
    ctx,
    profile: resolveAdvisorProfile('remediation/dashboard', getAuditNavMeta('remediation/dashboard')),
    dataReady: true,
    dataSources: sources,
    interpretation,
    risks,
    evidenceChecklist: [
      {
        item: '问题台账（来源/单位/严重度/期限/状态）',
        status: 'READY',
        source: `remediationState.issues ${issues.length} 条`
      },
      {
        item: '整改措施与进展记录',
        status: issues.some(i => i.progress > 0) ? 'READY' : 'PARTIAL',
        source: 'remediation-ext.ts measures / issue.progress'
      },
      {
        item: '整改佐证附件',
        status: issues.some(i => (i.evidence || []).length) ? 'PARTIAL' : 'MISSING',
        source: 'Issue.evidence[] / evidenceAdd'
      },
      {
        item: '验收记录（通过/退回意见）',
        status: pendingAccept.length || summary.closed ? 'PARTIAL' : 'MISSING',
        source: 'Issue.acceptance / issueAccept'
      },
      {
        item: '督办函与升级记录',
        status: escalations.length ? 'READY' : 'MISSING',
        source: 'remediationState.escalations'
      },
      { item: '问责建议与线索移送', status: 'PARTIAL', source: 'accountability/list、clue/list（跨模块）' }
    ],
    draftOutline: {
      title: `${pageLabel}分析与整改跟踪报告（草稿提纲 · 本地规则生成）`,
      sections: [
        {
          heading: '一、整改总体情况',
          points: [
            `问题 ${summary.total} 项，完成率 ${fmtPct(summary.completionRate)}；整改中 ${summary.fixing}、待验收 ${summary.pendingAccept}、逾期 ${summary.overdue}。`,
            `涉及金额合计 ${fmtWan(amountSum)} 万元（问题口径，不与项目口径混用）。`
          ]
        },
        {
          heading: '二、逾期与重大问题',
          points: topOverdue.map(
            i =>
              `「${i.title}」责任单位 ${i.unit || '-'}，期限 ${i.deadline || '-'}，超期 ${overdueDays(i.deadline)} 天，当前状态 ${ISSUE_STATUS_MAP[i.status] || i.status}`
          )
        },
        {
          heading: '三、整改措施与验收',
          points: ['措施针对性与根因分析', '佐证材料充分性', '验收/销号结论与退回原因']
        },
        {
          heading: '四、督办问责与长效机制',
          points: ['督办分级与升级情况', '问责建议与线索移送', '制度修订与回头看安排']
        }
      ]
    },
    remediationAdvice: [
      overdueIssues.length
        ? `对 ${overdueIssues.length} 项逾期问题按超期天数排序督办，最久 ${topOverdue[0] ? overdueDays(topOverdue[0].deadline) : 0} 天，必要时生成督办函（WRITE 审批）。`
        : '暂无逾期问题，保持周跟踪。',
      pendingAccept.length ? `尽快完成 ${pendingAccept.length} 项待验收问题的复测与销号。` : '验收环节保持标准化。',
      '销号必须核验佐证真实性与措施长效性，防止纸面整改、虚假销号与边改边犯。',
      '对屡查屡犯问题启动问责建议，并推动制度流程修订与整改回头看。'
    ],
    ruleTrace: [
      'core:remediation ← remediation-ext.ts',
      `total=${summary.total}`,
      `overdue=${summary.overdue}`,
      `completion=${summary.completionRate}`
    ]
  });
}

// ---------------- 审计发现 finding/list ----------------

function buildFinding(ctx: ProductivityContext): ProductivityResult | null {
  const findings = safeCall(() => frState.findings.slice(), [] as typeof frState.findings);
  if (!findings.length) return null;
  const sources = ['demo/ext/finding-report.ts · frState.findings 审计发现演示内存库', ...snapshotSources(ctx)];
  const open = findings.filter(f => f.status !== 'CLOSED');
  const major = findings.filter(f => f.severity === 'MAJOR');
  const majorOpen = major.filter(f => f.status !== 'CLOSED');
  const amountSum = findings.reduce((s, f) => s + (Number(f.amount) || 0), 0);
  const overdue = findings.filter(f => f.status !== 'CLOSED' && Boolean(f.deadline) && overdueDays(f.deadline) > 0);
  const byStatus = new Map<string, number>();
  const bySeverity = new Map<string, number>();
  for (const f of findings) {
    byStatus.set(f.status, (byStatus.get(f.status) || 0) + 1);
    bySeverity.set(f.severity, (bySeverity.get(f.severity) || 0) + 1);
  }
  const topAmount = [...open].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const evidenceTotal = findings.reduce((s, f) => s + (f.evidence || []).length, 0);

  const interpretation = [
    `审计发现共 ${fmtInt(findings.length)} 项（未闭环 ${fmtInt(open.length)}、已销号 ${fmtInt(findings.length - open.length)}）；严重度：${[...bySeverity.entries()].map(([lv, n]) => `${FINDING_SEVERITY_MAP[lv as keyof typeof FINDING_SEVERITY_MAP] || lv} ${n} 项`).join('、')}。`,
    `状态分布：${[...byStatus.entries()].map(([st, n]) => `${FINDING_STATUS_MAP[st as keyof typeof FINDING_STATUS_MAP] || st} ${n} 项`).join('、')}；发现涉及金额合计 ${fmtWan(amountSum)} 万元（发现口径）。`,
    overdue.length
      ? `超过整改期限未销号 ${overdue.length} 项；金额较大的未闭环发现：${topAmount.map(f => `「${f.title}」${fmtWan(f.amount)} 万元`).join('；')}。`
      : '未发现超期未销号事项。',
    `发现证据附件共 ${fmtInt(evidenceTotal)} 份，证据充分性需结合底稿与取证单复核。`
  ];

  const risks: ProductivityRisk[] = [];
  if (majorOpen.length) {
    risks.push({
      level: 'HIGH',
      title: `重大审计发现 ${majorOpen.length} 项未销号`,
      evidence: majorOpen
        .slice(0, 3)
        .map(f => `「${f.title}」（${FINDING_SEVERITY_MAP[f.severity]}，${FINDING_STATUS_MAP[f.status]}）`)
        .join('；'),
      suggestion: '重大发现纳入审计报告与整改台账，跟踪整改措施与验收证据。'
    });
  }
  if (overdue.length) {
    risks.push({
      level: 'HIGH',
      title: `${overdue.length} 项发现超过整改期限`,
      evidence: overdue
        .slice(0, 3)
        .map(f => `「${f.title}」期限 ${f.deadline}，已超期 ${overdueDays(f.deadline)} 天`)
        .join('；'),
      suggestion: '与整改看板、督办中心联动，逾期升级督办并通报。'
    });
  }
  const noEvidence = open.filter(f => !(f.evidence || []).length);
  if (noEvidence.length) {
    risks.push({
      level: 'MID',
      title: `${noEvidence.length} 项未闭环发现缺少证据附件`,
      evidence: noEvidence
        .slice(0, 3)
        .map(f => `「${f.title}」`)
        .join('；'),
      suggestion: '补充取证单、底稿索引与附件后再提交确认/下发。'
    });
  }
  if (!risks.length) {
    risks.push({
      level: 'LOW',
      title: '发现台账状态正常',
      evidence: `共 ${findings.length} 项，未闭环 ${open.length} 项。`,
      suggestion: '保持发现—报告—整改—销号联动。'
    });
  }

  return buildResult({
    ctx,
    profile: resolveAdvisorProfile('finding/list', getAuditNavMeta('finding/list')),
    dataReady: true,
    dataSources: sources,
    interpretation,
    risks,
    evidenceChecklist: [
      {
        item: '审计发现台账（事实/影响/原因/建议）',
        status: 'READY',
        source: `frState.findings ${findings.length} 条`
      },
      {
        item: '发现证据附件与取证单',
        status: evidenceTotal ? 'PARTIAL' : 'MISSING',
        source: `Finding.evidence[] 共 ${evidenceTotal} 份`
      },
      {
        item: '发现确认与下发记录',
        status: byStatus.get('CONFIRMED') || byStatus.get('ISSUED') ? 'PARTIAL' : 'MISSING',
        source: 'findingConfirm/findingIssue'
      },
      { item: '审计报告引用与复核意见', status: 'PARTIAL', source: 'frState.reports / reviews' },
      { item: '整改销号与验收映射', status: 'PARTIAL', source: 'remediation-ext 问题台账（跨模块）' }
    ],
    draftOutline: {
      title: '审计发现汇总与报告草稿（提纲 · 本地规则生成）',
      sections: [
        {
          heading: '一、发现总体情况',
          points: [
            `共 ${findings.length} 项，未闭环 ${open.length} 项；重大 ${major.length} 项；金额合计 ${fmtWan(amountSum)} 万元。`
          ]
        },
        {
          heading: '二、重大与金额较大发现',
          points: topAmount.map(
            f =>
              `「${f.title}」${fmtWan(f.amount)} 万元，${FINDING_SEVERITY_MAP[f.severity]}，状态 ${FINDING_STATUS_MAP[f.status]}`
          )
        },
        { heading: '三、事实、依据与定性', points: ['事实描述与影响', '定性依据（制度/法规条款）', '原因分析'] },
        { heading: '四、整改建议与跟踪', points: risks.slice(0, 4).map(r => r.suggestion) }
      ]
    },
    remediationAdvice: [
      `将 ${open.length} 项未闭环发现同步至整改问题台账，统一责任单位与期限。`,
      overdue.length ? `对 ${overdue.length} 项超期发现启动督办并跟踪销号。` : '保持整改期限预警。',
      noEvidence.length ? `优先补齐 ${noEvidence.length} 项缺证发现的证据材料。` : '证据链保持完整。',
      '报告出具前核对发现数量、金额与台账一致性，避免报告与台账两套口径。'
    ],
    ruleTrace: [
      'core:finding ← finding-report.ts frState',
      `total=${findings.length}`,
      `open=${open.length}`,
      `amount=${amountSum}`
    ]
  });
}

// ---------------- 调度与通用兜底 ----------------

/** 核心链路规则；未命中或异常返回 null，由引擎走通用画像 */
export function buildCoreResult(ctx: ProductivityContext): ProductivityResult | null {
  const key = normalizePageKey(ctx.pageKey);
  try {
    if (key === 'dashboard') return buildDashboard(ctx);
    if (key === 'risk/list' || key === 'risk/heatmap' || key === 'risk-category') return buildRisk(ctx, key);
    if (key === 'issue/list') return buildRemediation(ctx, 'issue/list');
    if (key === 'remediation/dashboard') return buildRemediation(ctx, 'remediation/dashboard');
    if (key === 'remediation/my' || key === 'remediation/escalation') return buildRemediation(ctx, key);
    if (key === 'finding/list') return buildFinding(ctx);
  } catch {
    return null;
  }
  return null;
}

/** 无专用数据源页面的确定性画像兜底（不编造数字） */
export function buildGenericResult(ctx: ProductivityContext): ProductivityResult {
  const meta = getAuditNavMeta(ctx.pageKey);
  const profile = resolveAdvisorProfile(
    ctx.pageKey,
    ctx.title || ctx.group ? { title: ctx.title, group: ctx.group } : meta
  );
  const sources = snapshotSources(ctx);
  const ready = hasSnapshotData(ctx);
  return buildResult({
    ctx,
    profile,
    dataReady: ready,
    dataSources: sources,
    interpretation: profile.interpretation,
    ruleTrace: [
      `generic:${profile.profileId}`,
      `navMeta=${meta ? `${meta.group}/${meta.title}` : '未在 AUDIT_NAV_ALL 命中'}`,
      `snapshots=${(ctx.snapshots || []).length}`
    ]
  });
}

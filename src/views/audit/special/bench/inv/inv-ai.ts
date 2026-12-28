/**
 * 20261227：投资后评价标杆 —— 本地 AI 研判规则引擎（确定性、只读）。
 * 不调用后端、不伪造模型输出；全部结论由本页演示数据经规则计算生成，
 * 只给审计建议，不修改任何业务事实；关闭 AI 不影响页面业务功能。
 */
import {
  type InvAssumption,
  type InvCheckItem,
  type InvCheckState,
  type InvDutyItem,
  type InvEvidenceItem,
  type InvImpairmentHit,
  type InvMilestone,
  type InvProject,
  dutyWeightedScore,
  judgeAssumption,
  milestoneStatus,
  projectMetrics
} from './inv-bench-data';
import { round1 } from './inv-finance';

export interface AiRisk {
  level: 'HIGH' | 'MID' | 'LOW';
  title: string;
  detail: string;
}

export interface AiOutlineSection {
  heading: string;
  points: string[];
}

export interface AiSnapshot {
  risks: AiRisk[];
  evidenceReady: number;
  evidenceMissing: number;
  checklistDone: number;
  checklistTotal: number;
  overdueMilestones: number;
  highHits: number;
  hitIssueWan: number;
  outline: AiOutlineSection[];
  conclusion: string;
}

export interface AiInput {
  projects: InvProject[];
  assumptions: InvAssumption[];
  milestones: InvMilestone[];
  duties: InvDutyItem[];
  hits: InvImpairmentHit[];
  checklist: InvCheckItem[];
  checkState: Record<string, InvCheckState>;
  evidence: InvEvidenceItem[];
}

export function buildInvAiSnapshot(input: AiInput): AiSnapshot {
  const { projects, assumptions, milestones, duties, hits, checklist, checkState, evidence } = input;
  const risks: AiRisk[] = [];

  // 1. 效益偏离：实际 IRR 低于基准或可研偏差超过 30%
  for (const p of projects) {
    const m = projectMetrics(p);
    if (m.actualIrr !== null && m.actualIrr < p.baseRate) {
      risks.push({
        level: m.actualIrr < 0 ? 'HIGH' : 'MID',
        title: `${p.name}：实际 IRR ${round1(m.actualIrr)}% 低于基准 ${p.baseRate.toFixed(1)}%`,
        detail: `可研 IRR ${m.planIrr === null ? '—' : `${round1(m.planIrr)}%`}，实际 NPV（基准折现）${Math.round(m.actualNpv).toLocaleString('zh-CN')} 万元；项目涉及金额 ${p.investWan.toLocaleString('zh-CN')} 万元，问题金额 ${p.problemAmountWan.toLocaleString('zh-CN')} 万元。建议复核现金流口径、减值迹象与达产措施。`
      });
    }
  }

  // 2. 假设未达成
  const missed = assumptions.filter(a => judgeAssumption(a).verdict === 'MISSED');
  if (missed.length) {
    const byProject = new Map<string, number>();
    missed.forEach(a => byProject.set(a.projectId, (byProject.get(a.projectId) || 0) + 1));
    const parts = [...byProject.entries()].map(([pid, n]) => {
      const p = projects.find(x => x.id === pid);
      return `${p ? p.code : pid} ${n} 项`;
    });
    risks.push({
      level: 'MID',
      title: `可研假设 ${missed.length} 项未达判定阈值（${parts.join('；')}）`,
      detail: `未达成指标包括：${missed
        .slice(0, 6)
        .map(a => a.name)
        .join('、')}${missed.length > 6 ? ' 等' : ''}。建议在报告中逐项做量价成本归因，并评估可研编制与评审责任。`
    });
  }

  // 3. 里程碑滞后
  const overdue = milestones.filter(m => milestoneStatus(m).state === 'OVERDUE');
  const lateDone = milestones.filter(m => milestoneStatus(m).state === 'DONE_LATE');
  if (overdue.length || lateDone.length) {
    risks.push({
      level: overdue.length >= 3 ? 'HIGH' : 'MID',
      title: `投后里程碑：${overdue.length} 项逾期未完成、${lateDone.length} 项滞后完成`,
      detail: `逾期事项：${
        overdue
          .slice(0, 5)
          .map(m => `${m.name}（${milestoneStatus(m).label}）`)
          .join('、') || '无'
      }。建议核查滞后原因、责任归属与对投产达产、分红退出的连锁影响。`
    });
  }

  // 4. 履职低分
  const lowDuty = projects
    .map(p => ({ p, score: dutyWeightedScore(duties.filter(d => d.projectId === p.id)) }))
    .filter(x => x.score < 60);
  if (lowDuty.length) {
    risks.push({
      level: 'HIGH',
      title: `${lowDuty.length} 个项目投后履职加权评分低于 60 分`,
      detail: `${lowDuty.map(x => `${x.p.code} ${round1(x.score)} 分`).join('；')}。重点关注外派董事/高管缺位、重大事项报告不及时与投后制度执行不到位。`
    });
  }

  // 5. 减值与分红预警命中
  const highHits = hits.filter(h => h.level === 'HIGH');
  const hitIssueWan = hits.reduce((s, h) => s + h.issueWan, 0);
  if (hits.length) {
    risks.push({
      level: highHits.length ? 'HIGH' : 'MID',
      title: `商誉/减值与回报预警命中 ${hits.length} 条（高风险 ${highHits.length} 条）`,
      detail: `命中测算问题/减值金额合计约 ${hitIssueWan.toLocaleString('zh-CN')} 万元（各规则口径存在重叠，不做简单加总，以审计核定为准）；涉及项目涉及金额（账面/投资口径）见命中明细。建议逐条取得证据并执行建议程序。`
    });
  }

  // 6. 程序执行进度
  const done = checklist.filter(c => checkState[c.id]?.checked).length;
  const missingEvidence = evidence.filter(e => e.status === 'MISSING');
  if (done < checklist.length) {
    risks.push({
      level: 'LOW',
      title: `专属审计程序完成 ${done}/${checklist.length} 项，证据待补充 ${missingEvidence.length} 项`,
      detail: '未完成程序与待补充证据应在现场结束前闭环；checklist 执行记录仅保存在当前页面内存态，刷新后复位。'
    });
  }

  const evidenceReady = evidence.filter(e => e.status === 'READY').length;

  const outline: AiOutlineSection[] = [
    {
      heading: '一、评价概况与口径',
      points: [
        `本次评价覆盖 ${projects.length} 个投资项目，项目涉及金额合计 ${projects.reduce((s, p) => s + p.investWan, 0).toLocaleString('zh-CN')} 万元（投资/账面口径），审计问题金额合计 ${projects.reduce((s, p) => s + p.problemAmountWan, 0).toLocaleString('zh-CN')} 万元（发现问题口径），两者不混用。`,
        '评价依据《中央企业投资监督管理办法》（国资委令第34号）、《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）、《企业投资项目后评价管理办法》及《建设项目经济评价方法与参数（第三版）》等。'
      ]
    },
    {
      heading: '二、可研假设与实绩偏差',
      points: [
        `共比对 ${assumptions.length} 项关键假设，其中未达成 ${missed.length} 项、基本达成 ${assumptions.filter(a => judgeAssumption(a).verdict === 'PARTIAL').length} 项。`,
        '按产能、销量、单价、成本、收入与回报率逐项说明偏差率，区分市场因素、建设因素与投后管理因素。'
      ]
    },
    {
      heading: '三、财务效益与敏感性',
      points: projects.map(p => {
        const m = projectMetrics(p);
        return `${p.code}：可研 IRR ${m.planIrr === null ? '—' : `${round1(m.planIrr)}%`} / 实际 IRR ${m.actualIrr === null ? '—' : `${round1(m.actualIrr)}%`}，实际 NPV ${Math.round(m.actualNpv).toLocaleString('zh-CN')} 万元，静态回收期 ${m.actualPbStatic === null ? '评价期内未收回' : `${round1(m.actualPbStatic)} 年`}。`;
      })
    },
    {
      heading: '四、里程碑、履职与治理',
      points: [
        `里程碑逾期未完成 ${overdue.length} 项、滞后完成 ${lateDone.length} 项；投后履职评分低于 60 分项目 ${lowDuty.length} 个。`,
        '重点描述交割、工商变更、委派董事、投产、达产、分红与退出节点的滞后及外派人员履职情况。'
      ]
    },
    {
      heading: '五、商誉减值与风险预警',
      points: [
        `预警命中 ${hits.length} 条（高风险 ${highHits.length} 条），覆盖业绩承诺、商誉/长投减值、连续亏损、分红不达预期与效益低于基准五类规则。`,
        '逐条列示项目、金额（项目涉及金额与问题/减值金额分列）、证据与建议审计程序，减值金额以正式评估与审计核定为准。'
      ]
    },
    {
      heading: '六、审计结论与整改建议',
      points: [
        '对决策合规、概算控制、达产达效、股权管理与减值计提分别给出评价结论；',
        '提出整改责任、时限、追责与成果运用建议，推动后评价结果与投资考核、后续决策挂钩。'
      ]
    }
  ];

  const conclusion =
    `基于本页演示数据的确定性规则研判：本次评价 ${projects.length} 个项目中，${projects.filter(p => projectMetrics(p).actualIrr !== null && (projectMetrics(p).actualIrr as number) < p.baseRate).length} 个项目实际 IRR 低于基准收益率，` +
    `识别预警命中 ${hits.length} 条、逾期里程碑 ${overdue.length} 项、履职低分项目 ${lowDuty.length} 个，` +
    `审计程序完成 ${done}/${checklist.length} 项、证据齐备 ${evidenceReady}/${evidence.length} 项。` +
    '建议优先核查 P4 业绩承诺补偿与商誉/长投减值、P3 连续亏损与固定资产减值及转固滞后、P2 超概审批与达产延迟、P1 未批先建决策程序；' +
    '本结论为 AI 基于演示数据生成的审计建议草稿，不修改业务事实，正式结论以审计证据与复核为准。';

  return {
    risks,
    evidenceReady,
    evidenceMissing: evidence.length - evidenceReady,
    checklistDone: done,
    checklistTotal: checklist.length,
    overdueMilestones: overdue.length,
    highHits: highHits.length,
    hitIssueWan,
    outline,
    conclusion
  };
}

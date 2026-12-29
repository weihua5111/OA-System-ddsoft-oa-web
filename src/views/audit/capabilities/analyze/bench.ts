/**
 * 20261227-chenweihua：5 个标杆专项分析能力（S1 工程超概 / S2 经责画像 / S3 ITGC / S4 境外敞口 / S5 投后评价）。
 * 所有数字由 repository 从 special/bench/* 既有演示数据聚合，禁止另造口径。
 */
import type { AuditCapability } from '../types';
import type { EvidenceChecklistItem } from '../../blocks/types';
import { resolveRepo } from '../repository';
import {
  chartBlock,
  evidenceBlock,
  kpiBlock,
  kpiItem,
  makeRef,
  makeResult,
  nextActionsBlock,
  riskBlock,
  tableBlock
} from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, num, objectSchema, str, strArray } from '../shared/capability';

type RiskLevel = 'HIGH' | 'MID' | 'LOW';
function levelOf(v: unknown): RiskLevel {
  const s = String(v || '').toUpperCase();
  if (s.includes('HIGH') || s.includes('高')) return 'HIGH';
  if (s.includes('LOW') || s.includes('低')) return 'LOW';
  return 'MID';
}

interface EngRow {
  id: string;
  code: string;
  name: string;
  org: string;
  estimateWan: number;
  approvedWan: number;
  submittedWan: number;
  execRate: number;
  overrunRate: number;
  overrun: boolean;
}
interface EngData {
  threshold: number;
  rows: EngRow[];
  cost: { estimateWan: number; approvedWan: number; submittedWan: number; reductionWan: number };
  visa: { count: number; high: number; exposureWan: number };
  snapshot: {
    risks: Array<{ level: string; title: string; detail: string }>;
    evidence: Array<{ item: string; status: string; source: string }>;
  };
}

interface EconFindingRow {
  id: string;
  title: string;
  category: string;
  responsibility: string;
  severity: string;
  status: string;
  projectAmountWan: number;
  issueAmountWan: number;
  description: string;
  basis: string;
}
interface EconData {
  leader: { id: string; name: string; orgName: string; position: string; tenureSummary: string };
  decisions: unknown[];
  findings: EconFindingRow[];
  clues: unknown[];
  score: { dims: Array<{ name: string; score: number }> };
  hits: Array<{ code: string; label: string; level: string; detail: string }>;
  highHits: Array<{ code: string; label: string; level: string; detail: string }>;
  responsibility: Record<string, number>;
  snapshot: {
    summary: string;
    risks: Array<{ level: string; title: string; detail: string; evidence: string[] }>;
  };
}

interface ItControlRow {
  id: string;
  code: string;
  name: string;
  domain: string;
  owner: string;
  conclusion: string;
  exceptionCount: number;
  exceptionSummary: string;
  evidence: string[];
}
interface ItData {
  overview: Record<string, number>;
  controls: ItControlRow[];
  evidenceItems: EvidenceChecklistItem[];
}

interface OvsRow {
  id: string;
  currency: string;
  cnyRate: number;
  exposedForeign: number;
  hedgedPct: number;
  entity: string;
  note: string;
  exposureCny: number;
  unhedgedCny: number;
}
interface OvsData {
  rows: OvsRow[];
  totals: {
    exposureWan: number;
    unhedgedWan: number;
    taxExposureWan: number;
    taxRelatedWan: number;
    screeningWan: number;
    complianceHits: number;
    taxRisks: number;
    taxHigh: number;
    entities: number;
  };
  taxRisks: Array<{
    id: string;
    area: string;
    entity: string;
    country: string;
    level: string;
    exposureWan: number;
    relatedAmountWan: number;
    result: string;
    action: string;
    dueDate: string;
  }>;
  complianceHits: Array<{
    id: string;
    domain: string;
    level: string;
    amountWan: number;
    entity: string;
    finding: string;
  }>;
  aiResult: {
    risks: Array<{ level: string; title: string; evidence: string; suggestion: string }>;
    outline: Array<{ heading: string; points: string[] }>;
  };
}

interface InvData {
  projects: Array<{
    project: {
      id: string;
      code: string;
      name: string;
      org: string;
      leader: string;
      investWan: number;
      actualInvestWan: number;
      problemAmountWan: number;
      status: string;
      riskLevel: string;
    };
    metrics: Record<string, number | null>;
  }>;
  hits: Array<{
    id: string;
    projectId: string;
    ruleName: string;
    level: string;
    exposureWan: number;
    issueWan: number;
    title: string;
    suggestion: string;
  }>;
}

const RESP_LABEL: Record<string, string> = { DIRECT: '直接责任', SUPERVISORY: '主管责任', LEADER: '领导责任' };

function engSuggestion(title: string): string {
  if (title.includes('签证'))
    return '逐笔核验签证真实性与时效，补齐隐蔽验收、监理日志与影像证据，对后补/重复计价暂不计量并启动核减。';
  if (title.includes('结算') || title.includes('核减'))
    return '复核工程量、定额套用、材料价格与取费，形成结算核减台账并与施工单位对账确认。';
  if (title.includes('超概') || title.includes('概算'))
    return '核查超概原因与调概审批程序，未履行调概程序的超概部分追责并纳入后续投资管控。';
  return '按工程审计程序逐项取证并编制底稿，关联合同、签证、结算与资金支付，跟踪整改闭环。';
}

export const benchCapabilities: AuditCapability[] = [
  // ---------------- S1 工程超概 ----------------
  {
    id: 'audit.special.eng.overrun.analyze',
    title: '工程超概专项分析',
    description: '基于工程审计标杆数据计算超概项目、审定/概算金额、签证命中与结算核减，输出 KPI/明细表/风险/证据缺口。',
    kind: 'ANALYZE',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      threshold: { type: 'number', description: '超概幅度阈值（小数，默认 0.1=10%）', default: 0.1 },
      projectIds: { type: 'array', items: { type: 'string' } }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const data = (await repo.engOverrun({
        threshold: num(a.threshold, 0.1),
        projectIds: strArray(a.projectIds)
      })) as unknown as EngData;
      const refs = [
        makeRef('special_type', 'special/eng', '工程建设审计标杆', ROUTES.specialEng, 'special.eng.overrun')
      ];
      const c = data.cost;
      const kpi = kpiBlock(
        '工程超概分析（工程审计标杆口径）',
        [
          kpiItem(
            'overrunProjects',
            '超概项目',
            data.rows.length,
            refs[0],
            '个',
            'danger',
            `超概幅度 > ${Math.round(data.threshold * 100)}%`
          ),
          kpiItem('approvedWan', '审定金额', c.approvedWan, refs[0], '万元', 'primary'),
          kpiItem('estimateWan', '批复概算', c.estimateWan, refs[0], '万元'),
          kpiItem('submittedWan', '送审金额', c.submittedWan, refs[0], '万元'),
          kpiItem('reductionWan', '结算核减', c.reductionWan, refs[0], '万元', 'success'),
          kpiItem(
            'visaCount',
            '签证命中',
            data.visa.count,
            refs[0],
            '条',
            'warning',
            `高风险 ${data.visa.high} 条 / 敞口 ${data.visa.exposureWan} 万元`
          )
        ],
        { refs, fallbackRoute: ROUTES.specialEng }
      );
      const table = tableBlock(
        `超概项目明细（${data.rows.length}）`,
        [
          { key: 'code', label: '项目编号', width: '130px' },
          { key: 'name', label: '项目名称' },
          { key: 'org', label: '建设单位', width: '180px' },
          { key: 'estimateWan', label: '概算(万元)', width: '110px', align: 'right', format: 'wan' },
          { key: 'approvedWan', label: '审定(万元)', width: '110px', align: 'right', format: 'wan' },
          { key: 'execRate', label: '执行率', width: '90px', align: 'right', format: 'percent' },
          { key: 'overrunRate', label: '超概幅度', width: '90px', align: 'right', format: 'percent' }
        ],
        data.rows.map(r => ({ ...r, execRate: r.execRate / 100, overrunRate: r.overrunRate })),
        {
          refs,
          fallbackRoute: ROUTES.specialEng,
          drillRoute: ROUTES.specialEng,
          emptyText: '当前阈值下无超概项目'
        }
      );
      const risks = riskBlock(
        '签证 / 结算 / 超概风险',
        data.snapshot.risks.map(r => ({
          level: levelOf(r.level),
          title: r.title,
          evidence: r.detail,
          suggestion: engSuggestion(r.title),
          sourceRef: refs[0]
        })),
        { refs, fallbackRoute: ROUTES.specialEng }
      );
      const evidence = evidenceBlock(
        '底稿证据缺口（READY / TODO）',
        data.snapshot.evidence.map(e => ({
          item: e.item,
          status: e.status === 'READY' ? ('READY' as const) : ('MISSING' as const),
          source: e.source,
          objectRef: refs[0]
        })),
        { refs, fallbackRoute: ROUTES.specialEng }
      );
      const next = nextActionsBlock(
        '下一步',
        [
          {
            label: '生成工程审计底稿提纲',
            kind: 'CAPABILITY',
            capabilityId: 'audit.workpaper.draft',
            params: { domain: 'eng', focus: ['超概', '变更签证', '结算核减'] }
          },
          {
            label: '查看证据缺口',
            kind: 'CAPABILITY',
            capabilityId: 'audit.evidence.checklist',
            params: { domain: 'eng' }
          },
          { label: '进入工程审计 AI 页面', kind: 'ROUTE', route: ROUTES.specialEng }
        ],
        { refs, fallbackRoute: ROUTES.specialEng }
      );
      return makeResult([kpi, table, risks, evidence, next], refs);
    }
  },

  // ---------------- S2 经责画像 ----------------
  {
    id: 'audit.special.econ.profile.analyze',
    title: '经济责任审计画像分析',
    description: '默认赵洪斌：汇总决策规则命中（20/高危14）、责任分类、评分雷达与问题清单。',
    kind: 'ANALYZE',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      leaderName: { type: 'string', default: '赵洪斌' },
      leaderId: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const data = (await repo.econProfile({
        leaderName: str(a.leaderName, '赵洪斌'),
        leaderId: str(a.leaderId)
      })) as unknown as EconData;
      const refs = [
        makeRef('special_type', 'special/econ-resp', '经济责任审计标杆', ROUTES.specialEcon, 'special.econ.profile')
      ];
      const issueSum = data.findings.reduce((s, f) => s + (Number(f.issueAmountWan) || 0), 0);
      const projectSum = data.findings.reduce((s, f) => s + (Number(f.projectAmountWan) || 0), 0);
      const kpi = kpiBlock(
        `${data.leader.name} 经济责任审计画像（${data.leader.orgName}）`,
        [
          kpiItem('decisions', '决策样本', data.decisions.length, refs[0], '项'),
          kpiItem('hits', '规则命中', data.hits.length, refs[0], '条', 'warning'),
          kpiItem('highHits', '高危命中', data.highHits.length, refs[0], '条', 'danger'),
          kpiItem('findings', '认定问题', data.findings.length, refs[0], '项', 'primary'),
          kpiItem('issueAmount', '问题金额', issueSum, refs[0], '万元', 'danger'),
          kpiItem('projectAmount', '涉及项目金额', projectSum, refs[0], '万元'),
          kpiItem('clues', '信访线索', data.clues.length, refs[0], '条'),
          kpiItem('direct', '直接责任', data.responsibility.DIRECT || 0, refs[0], '项'),
          kpiItem('supervisory', '主管责任', data.responsibility.SUPERVISORY || 0, refs[0], '项'),
          kpiItem('leader', '领导责任', data.responsibility.LEADER || 0, refs[0], '项')
        ],
        { refs, fallbackRoute: ROUTES.specialEcon }
      );
      const radar = chartBlock(
        '任期履职评分雷达（演示）',
        {
          chartType: 'radar',
          categories: data.score.dims.map(d => d.name),
          series: [{ name: '得分', data: data.score.dims.map(d => d.score) }],
          unit: '分',
          summary: data.leader.tenureSummary
        },
        { refs, fallbackRoute: ROUTES.specialEcon }
      );
      const table = tableBlock(
        '命中问题与责任分类',
        [
          { key: 'id', label: '问题编号', width: '120px' },
          { key: 'title', label: '问题' },
          { key: 'category', label: '类别', width: '110px' },
          { key: 'responsibilityLabel', label: '责任分类', width: '100px', format: 'status' },
          { key: 'severity', label: '严重程度', width: '90px', format: 'status' },
          { key: 'issueAmountWan', label: '问题金额(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'projectAmountWan', label: '项目金额(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'status', label: '状态', width: '90px', format: 'status' }
        ],
        data.findings.map(f => ({ ...f, responsibilityLabel: RESP_LABEL[f.responsibility] || f.responsibility })),
        {
          refs,
          fallbackRoute: ROUTES.specialEcon,
          drillRoute: ROUTES.specialEcon
        }
      );
      const risks = riskBlock(
        '责任认定风险提示',
        data.snapshot.risks.map(r => ({
          level: levelOf(r.level),
          title: r.title,
          evidence: `${r.detail}${r.evidence && r.evidence.length ? `；证据：${r.evidence.join('；')}` : ''}`,
          suggestion:
            '结合岗位职责、会议表决与审批记录界定直接/主管/领导责任，形成责任认定建议并征求被审计领导人员意见。',
          sourceRef: refs[0]
        })),
        { refs, fallbackRoute: ROUTES.specialEcon }
      );
      const next = nextActionsBlock(
        '下一步',
        [
          {
            label: '生成问题责任认定建议',
            kind: 'CAPABILITY',
            capabilityId: 'audit.finding.analyze',
            params: { leaderName: data.leader.name }
          },
          { label: '进入经责审计 AI 页面', kind: 'ROUTE', route: ROUTES.specialEcon }
        ],
        { refs, fallbackRoute: ROUTES.specialEcon }
      );
      return makeResult([kpi, radar, table, risks, next], refs);
    }
  },

  // ---------------- S3 ITGC ----------------
  {
    id: 'audit.special.it.itgc.analyze',
    title: 'ITGC 控制分析',
    description: '汇总 24 项 ITGC 控制有效性、例外、账号命中与运维例外，输出明细表与风险。',
    kind: 'ANALYZE',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ controlIds: { type: 'array', items: { type: 'string' } }, domain: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const data = (await repo.itgc({
        controlIds: strArray(a.controlIds),
        domain: str(a.domain)
      })) as unknown as ItData;
      const o = data.overview;
      const refs = [makeRef('special_type', 'special/it', 'ITGC 审计标杆', ROUTES.specialIt, 'itgc.controlTotal')];
      const kpi = kpiBlock(
        'ITGC 控制测试汇总',
        [
          kpiItem('controlTotal', '控制总数', o.controlTotal, refs[0], '项', 'primary'),
          kpiItem('effective', '有效', o.effectiveCount, refs[0], '项', 'success'),
          kpiItem('exception', '例外', o.exceptionCount, refs[0], '项', 'danger'),
          kpiItem('na', '不适用', o.naCount, refs[0], '项'),
          kpiItem('hitTotal', '账号命中', o.hitTotal, refs[0], '条', 'warning', `高风险 ${o.hitHigh}`),
          kpiItem('opsException', '运维例外', o.opsException, refs[0], `/${o.opsTotal} 项`, 'danger'),
          kpiItem('checkException', '程序例外', o.checkException, refs[0], `/${o.checkTotal} 项`),
          kpiItem('systems', '纳管系统', o.systemTotal, refs[0], '个')
        ],
        { refs, fallbackRoute: ROUTES.specialIt }
      );
      const table = tableBlock(
        `ITGC 控制与例外明细（${data.controls.length}）`,
        [
          { key: 'code', label: '控制编号', width: '120px' },
          { key: 'name', label: '控制活动' },
          { key: 'domain', label: '域', width: '110px' },
          { key: 'conclusion', label: '结论', width: '100px', format: 'status' },
          { key: 'exceptionCount', label: '例外数', width: '80px', align: 'right', format: 'number' },
          { key: 'exceptionSummary', label: '例外说明' },
          { key: 'owner', label: '责任人', width: '120px' },
          { key: 'evidenceCount', label: '证据数', width: '80px', align: 'right', format: 'number' }
        ],
        data.controls.map(c => ({
          id: c.id,
          code: c.code,
          name: c.name,
          domain: c.domain,
          owner: c.owner,
          conclusion: c.conclusion,
          exceptionCount: c.exceptionCount,
          exceptionSummary: c.exceptionSummary,
          evidenceCount: c.evidence.length
        })),
        {
          refs,
          fallbackRoute: ROUTES.specialIt,
          drillRoute: ROUTES.specialIt
        }
      );
      const risks = riskBlock(
        'ITGC 例外风险',
        data.controls
          .filter(c => c.conclusion === 'EXCEPTION')
          .map(c => ({
            level: 'HIGH' as RiskLevel,
            title: `【${c.code}】${c.name}（${c.exceptionCount} 项例外）`,
            evidence: c.exceptionSummary || '控制测试发现例外，详见 ITGC 底稿。',
            suggestion: '限期整改账号/权限/变更缺陷，补测控制运行有效性，评估对财务报表与业务系统的影响。',
            sourceRef: refs[0]
          })),
        { refs, fallbackRoute: ROUTES.specialIt }
      );
      const next = nextActionsBlock(
        '下一步',
        [
          {
            label: '查看 ITGC 证据核验清单',
            kind: 'CAPABILITY',
            capabilityId: 'audit.evidence.checklist',
            params: { domain: 'it' }
          },
          { label: '进入 IT 审计 AI 页面', kind: 'ROUTE', route: ROUTES.specialIt }
        ],
        { refs, fallbackRoute: ROUTES.specialIt }
      );
      return makeResult([kpi, table, risks, next], refs);
    }
  },

  // ---------------- S4 境外敞口 ----------------
  {
    id: 'audit.special.overseas.exposure.analyze',
    title: '境外业务敞口分析',
    description: '汇率敞口 132920.7 万、未套保 94594.3 万、税务敞口 38200 万、合规筛查 83500 万，含币种表与图表。',
    kind: 'ANALYZE',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ regions: { type: 'array', items: { type: 'string' } }, currency: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const data = (await repo.overseasExposure({
        regions: strArray(a.regions),
        currency: str(a.currency)
      })) as unknown as OvsData;
      const t = data.totals;
      const refs = [
        makeRef('special_type', 'special/overseas', '境外审计标杆', ROUTES.specialOverseas, 'special.overseas.exposure')
      ];
      const kpi = kpiBlock(
        '境外业务风险敞口（万元，演示口径）',
        [
          kpiItem('exposureWan', '外币敞口(折人民币)', t.exposureWan, refs[0], '万元', 'primary'),
          kpiItem('unhedgedWan', '未套保敞口', t.unhedgedWan, refs[0], '万元', 'danger'),
          kpiItem('taxExposureWan', '税务风险敞口', t.taxExposureWan, refs[0], '万元', 'danger'),
          kpiItem(
            'screeningWan',
            '合规筛查金额',
            t.screeningWan,
            refs[0],
            '万元',
            'warning',
            `${t.complianceHits} 项命中`
          ),
          kpiItem('taxRisks', '税务风险项', t.taxRisks, refs[0], '项', 'warning', `高风险 ${t.taxHigh}`),
          kpiItem('entities', '境外机构/项目', t.entities, refs[0], '个')
        ],
        { refs, fallbackRoute: ROUTES.specialOverseas }
      );
      const chart = chartBlock(
        '分币种敞口与未套保（万元）',
        {
          chartType: 'bar',
          categories: data.rows.map(r => r.currency),
          series: [
            { name: '敞口', data: data.rows.map(r => r.exposureCny) },
            { name: '未套保', data: data.rows.map(r => r.unhedgedCny) }
          ],
          unit: '万元'
        },
        { refs, fallbackRoute: ROUTES.specialOverseas }
      );
      const table = tableBlock(
        '币种敞口明细',
        [
          { key: 'currency', label: '币种', width: '80px' },
          { key: 'entity', label: '主要机构/项目' },
          { key: 'cnyRate', label: '汇率', width: '90px', align: 'right', format: 'number' },
          { key: 'exposedForeign', label: '外币敞口', width: '120px', align: 'right', format: 'number' },
          { key: 'hedgedPct', label: '套保比例', width: '90px', align: 'right', format: 'percent' },
          { key: 'exposureCny', label: '折人民币(万元)', width: '140px', align: 'right', format: 'wan' },
          { key: 'unhedgedCny', label: '未套保(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'note', label: '说明' }
        ],
        data.rows.map(r => ({ ...r, hedgedPct: r.hedgedPct / 100 })),
        { refs, fallbackRoute: ROUTES.specialOverseas }
      );
      const risks = riskBlock(
        '境外合规/税务/资金/汇率风险',
        data.aiResult.risks.map(r => ({
          level: levelOf(r.level),
          title: r.title,
          evidence: r.evidence,
          suggestion: r.suggestion,
          sourceRef: refs[0]
        })),
        { refs, fallbackRoute: ROUTES.specialOverseas }
      );
      const next = nextActionsBlock(
        '下一步',
        [
          {
            label: '生成境外敞口报告草稿',
            kind: 'CAPABILITY',
            capabilityId: 'audit.special.draft',
            params: { domain: 'overseas', title: '境外业务风险敞口审计报告（草稿）' }
          },
          { label: '进入境外审计 AI 页面', kind: 'ROUTE', route: ROUTES.specialOverseas }
        ],
        { refs, fallbackRoute: ROUTES.specialOverseas }
      );
      return makeResult([kpi, chart, table, risks, next], refs);
    }
  },

  // ---------------- S5 投后评价 ----------------
  {
    id: 'audit.special.inv.posteval.analyze',
    title: '重大投资投后评价分析',
    description: '基于投后评价标杆数据对比可研/实际 IRR、NPV、回收期与减值命中。',
    kind: 'ANALYZE',
    domain: 'special',
    requiresApproval: false,
    inputSchema: objectSchema({ projectIds: { type: 'array', items: { type: 'string' } } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const data = (await repo.invPosteval({ projectIds: strArray(a.projectIds) })) as unknown as InvData;
      const refs = [
        makeRef('special_type', 'special/inv', '投资投后评价标杆', ROUTES.specialInv, 'special.inv.posteval')
      ];
      const avgActualIrr = data.projects.length
        ? Math.round(
            (data.projects.reduce((s, p) => s + (Number(p.metrics.actualIrr) || 0), 0) / data.projects.length) * 10
          ) / 10
        : 0;
      const totalInvest = data.projects.reduce((s, p) => s + p.project.actualInvestWan, 0);
      const totalProblem = data.projects.reduce((s, p) => s + p.project.problemAmountWan, 0);
      const kpi = kpiBlock(
        '投资项目投后评价',
        [
          kpiItem('projects', '评价项目', data.projects.length, refs[0], '个', 'primary'),
          kpiItem('actualIrr', '平均实际 IRR', avgActualIrr, refs[0], '%', 'warning'),
          kpiItem('invest', '实际总投资', totalInvest, refs[0], '万元'),
          kpiItem('problem', '问题金额', totalProblem, refs[0], '万元', 'danger'),
          kpiItem('hits', '减值规则命中', data.hits.length, refs[0], '条', 'danger')
        ],
        { refs, fallbackRoute: ROUTES.specialInv }
      );
      const table = tableBlock(
        '项目可研—实际效益对比',
        [
          { key: 'code', label: '编号', width: '120px' },
          { key: 'name', label: '项目名称' },
          { key: 'org', label: '单位', width: '160px' },
          { key: 'actualInvestWan', label: '实际投资(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'planIrr', label: '可研 IRR', width: '90px', align: 'right', format: 'percent' },
          { key: 'actualIrr', label: '实际 IRR', width: '90px', align: 'right', format: 'percent' },
          { key: 'planNpv', label: '可研 NPV(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'actualNpv', label: '实际 NPV(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'status', label: '状态', width: '90px', format: 'status' },
          { key: 'riskLevel', label: '风险', width: '80px', format: 'status' }
        ],
        data.projects.map(p => ({
          code: p.project.code,
          name: p.project.name,
          org: p.project.org,
          actualInvestWan: p.project.actualInvestWan,
          planIrr: Number(p.metrics.planIrr || 0) / 100,
          actualIrr: Number(p.metrics.actualIrr || 0) / 100,
          planNpv: Math.round(Number(p.metrics.planNpv || 0)),
          actualNpv: Math.round(Number(p.metrics.actualNpv || 0)),
          status: p.project.status,
          riskLevel: p.project.riskLevel
        })),
        { refs, fallbackRoute: ROUTES.specialInv }
      );
      const risks = riskBlock(
        '减值与投后风险',
        data.hits.map(h => ({
          level: levelOf(h.level),
          title: h.title,
          evidence: `规则 ${h.ruleName}；敞口 ${h.exposureWan} 万元，测算问题/减值 ${h.issueWan} 万元。`,
          suggestion: h.suggestion,
          sourceRef: refs[0]
        })),
        { refs, fallbackRoute: ROUTES.specialInv }
      );
      return makeResult([kpi, table, risks], refs);
    }
  }
];

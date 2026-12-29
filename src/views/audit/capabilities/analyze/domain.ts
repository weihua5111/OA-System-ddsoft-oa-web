/**
 * 20261227-chenweihua：领域分析能力 —— audit.finding.analyze、audit.remediation.suggest、audit.special.analyze。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { getSpecialType } from '../../demo/ext/special-catalog';
import { metricsTypeStats } from '../../demo/ext/special-metrics';
import {
  emptyResult,
  kpiBlock,
  kpiItem,
  makeRef,
  makeResult,
  nextActionsBlock,
  riskBlock,
  tableBlock
} from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, bool, objectSchema, resolveAuditRoute, str, strArray } from '../shared/capability';

type RiskLevel = 'HIGH' | 'MID' | 'LOW';
function levelOf(v: unknown): RiskLevel {
  const s = String(v || '').toUpperCase();
  if (s.includes('HIGH') || s.includes('高')) return 'HIGH';
  if (s.includes('LOW') || s.includes('低')) return 'LOW';
  return 'MID';
}

const RESP_LABEL: Record<string, string> = { DIRECT: '直接责任', SUPERVISORY: '主管责任', LEADER: '领导责任' };

function remediationMeasure(category: string, title: string): string {
  const text = `${category}${title}`;
  if (text.includes('工程') || text.includes('签证') || text.includes('超概')) {
    return '核查超概与签证真实性，补齐隐蔽验收/监理/影像证据，对无依据签证不予计量，完善变更与调概审批并核减结算。';
  }
  if (text.includes('IT') || text.includes('账号') || text.includes('权限')) {
    return '清理离职/僵尸账号与特权共享，特权账号纳管堡垒机，落实 SoD 季度复核与变更审批留痕。';
  }
  if (text.includes('税') || text.includes('境外') || text.includes('外汇')) {
    return '补齐转让定价/常设机构/备案文档，逐笔复核跨境支付税务与外汇登记，测算敞口并计提预计负债。';
  }
  if (text.includes('资金') || text.includes('预付') || text.includes('担保')) {
    return '补充集体决策与法律审查，完善分级授权与拆分识别，追回预付款/落实反担保，追责违规审批。';
  }
  if (text.includes('资产') || text.includes('转让')) {
    return '补充评估与进场交易程序，核查关联关系与决策权限，追回损失并完善资产处置内控。';
  }
  return '制定整改方案与责任人清单，补充佐证材料，明确完成时限，整改完成后申请销号验收并完善制度。';
}

export const domainAnalyzeCapabilities: AuditCapability[] = [
  {
    id: 'audit.finding.analyze',
    title: '问题分析与责任认定建议',
    description: '按问题 ID/领导人员/领域分析高风险问题；传 leaderName（如赵洪斌）时返回经责责任分类与认定建议。',
    kind: 'ANALYZE',
    domain: 'finding',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      findingIds: { type: 'array', items: { type: 'string' } },
      leaderName: { type: 'string', description: '经济责任审计领导人员姓名，默认不启用' },
      domain: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const leaderName = str(a.leaderName);
      const refs = [makeRef('finding', 'finding-analysis', '问题分析', ROUTES.findingList, 'finding.analyze')];

      // 经责领导人员分支（S2）
      if (leaderName) {
        const data = (await repo.econProfile({ leaderName })) as unknown as {
          leader: { id: string; name: string; orgName: string };
          findings: Array<{
            id: string;
            title: string;
            category: string;
            responsibility: string;
            severity: string;
            status: string;
            issueAmountWan: number;
            projectAmountWan: number;
            description: string;
            basis: string;
          }>;
          snapshot: { risks: Array<{ level: string; title: string; detail: string; evidence: string[] }> };
        };
        const econRef = makeRef(
          'special_type',
          'special/econ-resp',
          '经责审计标杆',
          ROUTES.specialEcon,
          'special.econ.profile'
        );
        const high = data.findings.filter(f => f.severity === 'HIGH');
        const kpi = kpiBlock(
          `${data.leader.name} 经责问题分析（${data.leader.orgName}）`,
          [
            kpiItem('findings', '认定问题', data.findings.length, econRef, '项', 'primary'),
            kpiItem('high', '高危问题', high.length, econRef, '项', 'danger'),
            kpiItem(
              'direct',
              '直接责任',
              data.findings.filter(f => f.responsibility === 'DIRECT').length,
              econRef,
              '项'
            ),
            kpiItem(
              'supervisory',
              '主管责任',
              data.findings.filter(f => f.responsibility === 'SUPERVISORY').length,
              econRef,
              '项'
            ),
            kpiItem(
              'leader',
              '领导责任',
              data.findings.filter(f => f.responsibility === 'LEADER').length,
              econRef,
              '项'
            )
          ],
          { refs: [econRef, ...refs], fallbackRoute: ROUTES.specialEcon }
        );
        const table = tableBlock(
          '高风险问题与责任认定建议',
          [
            { key: 'id', label: '编号', width: '120px' },
            { key: 'title', label: '问题' },
            { key: 'severity', label: '严重程度', width: '90px', format: 'status' },
            { key: 'responsibilityLabel', label: '责任分类建议', width: '120px', format: 'status' },
            { key: 'issueAmountWan', label: '问题金额(万元)', width: '130px', align: 'right', format: 'wan' },
            { key: 'suggestion', label: '责任认定/整改建议' }
          ],
          data.findings.map(f => ({
            ...f,
            responsibilityLabel: RESP_LABEL[f.responsibility] || f.responsibility,
            suggestion: `建议认定为${RESP_LABEL[f.responsibility] || f.responsibility}：结合决策、表决与审批记录，${remediationMeasure(f.category, f.title)}`
          })),
          { refs: [econRef, ...refs], fallbackRoute: ROUTES.specialEcon }
        );
        const risks = riskBlock(
          '风险与定性依据',
          data.snapshot.risks.map(r => ({
            level: levelOf(r.level),
            title: r.title,
            evidence: `${r.detail}${r.evidence && r.evidence.length ? `；${r.evidence.join('；')}` : ''}`,
            suggestion: '责任认定须以决策记录、岗位职责与证据链为依据，听取被审计领导人员陈述申辩。',
            sourceRef: econRef
          })),
          { refs: [econRef, ...refs], fallbackRoute: ROUTES.specialEcon }
        );
        return makeResult([kpi, table, risks], [econRef, ...refs]);
      }

      // 通用问题分支
      const ids = strArray(a.findingIds);
      const rows = await repo.listFindings({ findingIds: ids, domain: str(a.domain) });
      if (!rows.length) return emptyResult('未找到符合条件的问题，无法分析。', refs, ROUTES.findingList);
      const high = rows.filter(f => f.severity === 'HIGH');
      const kpi = kpiBlock(
        '问题分析',
        [
          kpiItem('total', '问题数', rows.length, refs[0], '项', 'primary'),
          kpiItem('high', '高风险', high.length, refs[0], '项', 'danger'),
          kpiItem('open', '未闭环', rows.filter(f => f.status !== 'CLOSED').length, refs[0], '项', 'warning'),
          kpiItem(
            'amount',
            '问题金额',
            rows.reduce((s, f) => s + f.amountWan, 0),
            refs[0],
            '万元'
          )
        ],
        { refs, fallbackRoute: ROUTES.findingList }
      );
      const table = tableBlock(
        '问题明细与分析建议',
        [
          { key: 'id', label: '编号', width: '120px' },
          { key: 'title', label: '问题' },
          { key: 'category', label: '类别', width: '100px' },
          { key: 'severity', label: '等级', width: '80px', format: 'status' },
          { key: 'amountWan', label: '金额(万元)', width: '110px', align: 'right', format: 'wan' },
          { key: 'status', label: '状态', width: '90px', format: 'status' },
          { key: 'suggestion', label: '分析与整改方向' }
        ],
        rows.map(f => ({ ...f, suggestion: remediationMeasure(f.category, f.title) })),
        { refs, fallbackRoute: ROUTES.findingList }
      );
      const risks = riskBlock(
        '高风险问题',
        high.map(f => ({
          level: 'HIGH' as RiskLevel,
          title: f.title,
          evidence: `${f.description}（依据：${f.basis}）`,
          suggestion: remediationMeasure(f.category, f.title),
          sourceRef: makeRef('finding', f.id, f.title, ROUTES.findingList, 'finding.high')
        })),
        { refs, fallbackRoute: ROUTES.findingList }
      );
      return makeResult([kpi, table, risks], refs);
    }
  },

  {
    id: 'audit.remediation.suggest',
    title: '整改建议生成',
    description:
      '按问题集合/未闭环/高风险筛选，为每个问题生成责任人、期限与整改措施建议（只读，不写库），并给出发起整改的下一步。',
    kind: 'ANALYZE',
    domain: 'remediation',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      findingIds: { type: 'array', items: { type: 'string' } },
      unclosedOnly: { type: 'boolean', default: true },
      highRiskOnly: { type: 'boolean', default: false }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const ids = strArray(a.findingIds);
      const rows = await repo.listFindings({
        findingIds: ids,
        unclosedOnly: ids.length ? false : bool(a.unclosedOnly, true),
        highRiskOnly: bool(a.highRiskOnly)
      });
      const refs = [
        makeRef('remediation', 'remediation-suggest', '整改建议', ROUTES.remediationDashboard, 'remediation.suggest')
      ];
      if (!rows.length)
        return emptyResult('没有符合条件的未闭环问题，无需生成整改建议。', refs, ROUTES.remediationDashboard);
      const suggestions = rows.map(f => ({
        findingId: f.id,
        findingTitle: f.title,
        owner: f.owner,
        dueAt: f.dueAt,
        severity: f.severity,
        measure: remediationMeasure(f.category, f.title),
        suggestion: `建议由 ${f.owner} 牵头，于 ${f.dueAt} 前提交整改方案与佐证材料，审计部复核销号。`
      }));
      const table = tableBlock(
        `整改建议（${suggestions.length} 项，尚未写库）`,
        [
          { key: 'findingId', label: '问题编号', width: '130px' },
          { key: 'findingTitle', label: '问题' },
          { key: 'severity', label: '等级', width: '80px', format: 'status' },
          { key: 'owner', label: '建议责任人/单位', width: '190px' },
          { key: 'dueAt', label: '建议期限', width: '110px' },
          { key: 'measure', label: '建议整改措施' },
          { key: 'suggestion', label: '跟进建议' }
        ],
        suggestions.map(s => ({ ...s })),
        { refs, fallbackRoute: ROUTES.remediationDashboard }
      );
      const risks = riskBlock(
        '优先整改（高风险）',
        suggestions
          .filter(s => s.severity === 'HIGH')
          .slice(0, 6)
          .map(s => ({
            level: 'HIGH' as RiskLevel,
            title: `${s.findingId} ${s.findingTitle}`,
            evidence: s.measure,
            suggestion: s.suggestion,
            sourceRef: makeRef('finding', s.findingId, s.findingTitle, ROUTES.findingList, 'finding.high')
          })),
        { refs, fallbackRoute: ROUTES.remediationDashboard }
      );
      const next = nextActionsBlock(
        '确认后发起整改（WRITE 需审批）',
        suggestions.slice(0, 8).map(s => ({
          label: `发起整改 ${s.findingId}`,
          kind: 'CAPABILITY' as const,
          capabilityId: 'audit.remediation.create',
          requiresApproval: true,
          params: {
            findingId: s.findingId,
            findingTitle: s.findingTitle,
            owner: s.owner,
            dueAt: s.dueAt,
            measure: s.measure,
            suggestion: s.suggestion
          }
        })),
        { refs, fallbackRoute: ROUTES.remediationDashboard }
      );
      return makeResult([table, risks, next], refs);
    }
  },

  {
    id: 'audit.special.analyze',
    title: '专项审计通用分析',
    description: '按专项 domain/key 返回专项方法链、指标与重点风险；标杆专项可下钻对应分析能力。',
    kind: 'ANALYZE',
    domain: 'special',
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string', description: '专项 key，如 special/eng' },
      focus: { type: 'array', items: { type: 'string' } },
      title: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input) {
      const a = asObject(input);
      const domain = str(a.domain, 'special/center');
      const focus = strArray(a.focus);
      const def = getSpecialType(domain);
      const detailRoute = resolveAuditRoute(`/audit/${domain}`);
      const refs = [makeRef('special_type', domain, def?.name || '专项审计', detailRoute, 'special.analyze')];
      if (!def) {
        return emptyResult(
          `未找到专项类型 ${domain}，可使用 audit.special.catalog 查看 46 类专项目录。`,
          refs,
          ROUTES.specialCenter
        );
      }
      const stats = metricsTypeStats(domain);
      const kpi = kpiBlock(
        `${def.name} · 专项分析`,
        [
          kpiItem('projects', '项目数', stats.projectsTotal, refs[0], '个', 'primary'),
          kpiItem('findings', '问题数', stats.findingsTotal, refs[0], '项'),
          kpiItem('openFindings', '未闭环问题', stats.findingsOpen, refs[0], '项', 'warning'),
          kpiItem('projectAmount', '项目金额', stats.projectAmountWan, refs[0], '万元'),
          kpiItem('findingAmount', '问题金额', stats.findingAmountWan, refs[0], '万元', 'danger'),
          kpiItem('programRate', '程序执行率', stats.programRate, refs[0], '%', 'success'),
          kpiItem('score', '综合评分', stats.overallScore, refs[0], '分')
        ],
        { refs, fallbackRoute: detailRoute }
      );
      const risks = riskBlock(
        '重点风险点（专项方法库）',
        def.risks.slice(0, 8).map(r => ({
          level: levelOf(r.level),
          title: `${r.area}：${r.risk}`,
          evidence: `信号：${r.signal}；命中 ${r.hits} 次 / 涉及 ${r.amountWan} 万元；程序 ${r.programCode}。`,
          suggestion: `按 ${r.programCode} 审计程序取样核查，结合 ${def.name} 底稿模板取证。`,
          sourceRef: refs[0]
        })),
        { refs, fallbackRoute: detailRoute }
      );
      const benchMap: Record<string, { id: string; label: string }> = {
        'special/eng': { id: 'audit.special.eng.overrun.analyze', label: '工程超概标杆分析' },
        'special/econ-resp': { id: 'audit.special.econ.profile.analyze', label: '经责画像标杆分析' },
        'special/it': { id: 'audit.special.it.itgc.analyze', label: 'ITGC 标杆分析' },
        'special/overseas': { id: 'audit.special.overseas.exposure.analyze', label: '境外敞口标杆分析' },
        'special/inv': { id: 'audit.special.inv.posteval.analyze', label: '投后评价标杆分析' }
      };
      const bench = benchMap[def.key];
      const next = nextActionsBlock(
        '下一步',
        [
          ...(bench ? [{ label: bench.label, kind: 'CAPABILITY' as const, capabilityId: bench.id }] : []),
          {
            label: '生成专项报告草稿',
            kind: 'CAPABILITY' as const,
            capabilityId: 'audit.special.draft',
            params: { domain: def.key, focus, title: str(a.title) || `${def.name}审计报告（草稿）` }
          },
          { label: '进入专项 AI 页面', kind: 'ROUTE' as const, route: detailRoute }
        ],
        { refs, fallbackRoute: detailRoute }
      );
      return makeResult([kpi, risks, next], refs);
    }
  }
];

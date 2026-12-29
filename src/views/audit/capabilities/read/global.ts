/**
 * 20261227-chenweihua：全局能力 —— 总览 / 对象中心 / 我的任务 / 审批 / 传统目录 / 指标。
 */
import type { AuditCapability } from '../types';
import type { AuditObjectRecord } from '../repository-types';
import type { AuditObjectRef, AuditObjectType } from '../../semantic/objects';
import { resolveRepo } from '../repository';
import {
  cardsBlock,
  emptyResult,
  kpiBlock,
  kpiItem,
  makeRef,
  makeResult,
  nextActionsBlock,
  tableBlock
} from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, num, objectSchema, str } from '../shared/capability';

function toCard(o: AuditObjectRecord) {
  return {
    type: o.type,
    id: o.id,
    title: o.title,
    status: o.status,
    route: o.route,
    description: o.subtitle,
    metrics: o.metrics || []
  };
}

/** 指标 key → 真实对象来源引用（修复 KPI/指标卡 sourceRefs 错挂：风险卡不得挂专项项目口径） */
function metricSourceRef(key: string): AuditObjectRef {
  const k = key.toLowerCase();
  if (k.startsWith('risk.')) return makeRef('risk', 'risk-register', '风险登记册', ROUTES.riskList, 'risk.total');
  if (k.startsWith('control.') || k.startsWith('rcm.'))
    return makeRef('control', 'control-register', '控制矩阵与 RCM', ROUTES.controlList, 'control.total');
  if (k.startsWith('project.') || k.startsWith('procedure.'))
    return makeRef('project', 'project-list', '审计项目台账', ROUTES.projectList, 'project.total');
  if (k.startsWith('finding.')) return makeRef('finding', 'finding-list', '问题台账', ROUTES.findingList, 'finding.total');
  if (k.startsWith('evidence.')) return makeRef('evidence', 'evidence-list', '审计证据清单', ROUTES.evidenceList, 'evidence.total');
  if (k.startsWith('workpaper.'))
    return makeRef('workpaper', 'workpaper-library', '审计底稿库', ROUTES.workpaperLibrary, 'workpaper.total');
  if (k.startsWith('remediation.') || k.startsWith('approval.'))
    return makeRef('remediation', 'remediation-dashboard', '整改看板与审批轨迹', ROUTES.remediationDashboard, 'remediation.total');
  if (k.startsWith('compliance.') || k.startsWith('obligation.'))
    return makeRef('regulation', 'obligation-list', '合规义务库', ROUTES.complianceObligation, 'obligation.total');
  if (k.startsWith('regulation.'))
    return makeRef('regulation', 'regulation-search', '法规制度库', ROUTES.rulebookList, 'regulation.total');
  if (k.startsWith('org.')) return makeRef('org', 'org-list', '内控组织', ROUTES.orgGrc, 'org.total');
  if (k.startsWith('task.')) return makeRef('task', 'my-tasks', '我的审计任务', ROUTES.taskMy, 'task.open');
  if (k.startsWith('report.')) return makeRef('report', 'report-center', '报告中心', ROUTES.reportCenter, 'report.total');
  return makeRef('special_type', 'special-center', '专项审计中心', ROUTES.specialCenter, 'special.types');
}

export const globalCapabilities: AuditCapability[] = [
  {
    id: 'audit.overview.get',
    title: '审计总览',
    description: '汇总专项审计指标与核心台账（风险/控制/项目/问题/整改/审批）的演示总览，支持下钻 AI 原生页面。',
    kind: 'READ',
    domain: 'overview',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({}),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(_input, ctx) {
      const repo = resolveRepo(ctx);
      const data = await repo.overview();
      // 每张 KPI 卡携带与口径一致的独立 sourceRef（C-03：禁止统一挂块级首个 ref 造成错挂）
      const refSpecial = makeRef('special_type', 'special-center', '专项审计中心', ROUTES.specialCenter, 'special.projectsTotal');
      const refRisk = makeRef('risk', 'risk-register', '风险登记册（436）', ROUTES.riskList, 'risk.total');
      const refControl = makeRef('control', 'control-register', '控制矩阵（148）与 RCM（3 套/405 项）', ROUTES.controlList, 'control.total');
      const refFinding = makeRef('finding', 'finding-list', '问题台账（331）', ROUTES.findingList, 'finding.open');
      const refRemediation = makeRef('remediation', 'remediation-dashboard', '整改看板', ROUTES.remediationDashboard, 'remediation.open');
      const refEvidence = makeRef('evidence', 'evidence-list', '审计证据清单（13）', ROUTES.evidenceList, 'evidence.total');
      const refWorkpaper = makeRef('workpaper', 'workpaper-library', '审计底稿库（12）', ROUTES.workpaperLibrary, 'workpaper.total');
      const refObligation = makeRef('regulation', 'obligation-list', '合规义务库（10）', ROUTES.complianceObligation, 'obligation.total');
      const refOrg = makeRef('org', 'org-list', '内控组织（11）', ROUTES.orgGrc, 'org.total');
      const refTask = makeRef('task', 'my-tasks', '我的审计任务（8）', ROUTES.taskMy, 'task.open');
      const refs = [
        refSpecial,
        refRisk,
        refControl,
        refFinding,
        refRemediation,
        refEvidence,
        refWorkpaper,
        refObligation,
        refOrg,
        refTask
      ];
      const s = data.special;
      const c = data.core;
      const kpi = kpiBlock(
        '审计监督总览（GRC 演示库 + 专项 3.0 台账统一口径）',
        [
          kpiItem('specialTypes', '专项类型', s.types, refSpecial, '类', 'primary'),
          kpiItem('specialProjects', '专项项目', s.projectsTotal, refSpecial, '个'),
          kpiItem('specialOpenFindings', '未闭环问题（专项台账）', s.findingsOpen, refFinding, '项', 'warning'),
          kpiItem('projectAmount', '项目涉及金额', s.projectAmountWan, refSpecial, '万元'),
          kpiItem('findingAmount', '问题金额', s.findingAmountWan, refSpecial, '万元', 'danger'),
          kpiItem('programRate', '审计程序执行率', s.programRate, refSpecial, '%', 'success'),
          kpiItem('risks', '风险台账', c.risks, refRisk, '项'),
          kpiItem('highRisks', '高风险风险项', c.highRisks, refRisk, '项', 'danger'),
          kpiItem('controls', '内控控制', c.controls, refControl, '项'),
          kpiItem('rcm', 'RCM 矩阵/明细', `${c.rcmMatrices} 套 / ${c.rcmItems} 项`, refControl, ''),
          kpiItem('remediationsOpen', '未闭环整改', c.remediationsOpen, refRemediation, '项'),
          kpiItem('evidence', '审计证据', c.evidence, refEvidence, '份'),
          kpiItem('workpapers', '审计底稿', c.workpapers, refWorkpaper, '份'),
          kpiItem('obligations', '合规义务', c.obligations, refObligation, '项'),
          kpiItem('orgs', '审计组织', c.orgs, refOrg, '个'),
          kpiItem('tasksOpen', '待办任务', c.tasksOpen, refTask, '项', 'warning')
        ],
        { refs, fallbackRoute: ROUTES.dashboard }
      );
      const next = nextActionsBlock(
        '建议下一步',
        [
          {
            label: '查看未闭环高风险问题',
            kind: 'CAPABILITY',
            capabilityId: 'audit.finding.list',
            params: { unclosedOnly: true, highRiskOnly: true }
          },
          {
            label: '发起整改建议',
            kind: 'CAPABILITY',
            capabilityId: 'audit.remediation.suggest',
            params: { unclosedOnly: true, highRiskOnly: true }
          },
          { label: '进入专项审计中心', kind: 'ROUTE', route: ROUTES.specialCenter }
        ],
        { refs, fallbackRoute: ROUTES.dashboard }
      );
      return makeResult([kpi, next], refs);
    }
  },
  {
    id: 'audit.object.search',
    title: '审计对象全局搜索',
    description: '在风险、控制、项目、问题、证据、底稿、整改、法规、组织、专项类型等对象集合中按关键词检索。',
    kind: 'READ',
    domain: 'object',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      query: { type: 'string', description: '关键词（标题/编号/责任人/状态）' },
      keyword: { type: 'string' },
      type: { type: 'string', description: '对象类型，如 risk/finding/project' },
      limit: { type: 'number', default: 50 }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const keyword = str(a.query || a.keyword);
      const rows = await repo.searchObjects({
        keyword,
        type: str(a.type) as AuditObjectType | undefined,
        limit: num(a.limit, 50)
      });
      const refs = [makeRef('special_type', 'object-search', '对象中心', ROUTES.dashboard, 'object.search')];
      if (!rows.length) {
        return emptyResult(
          `未检索到与“${keyword || '空关键词'}”匹配的审计对象，请更换关键词或对象类型。`,
          refs,
          ROUTES.dashboard
        );
      }
      const cards = cardsBlock(`对象检索结果（${rows.length}）`, rows.map(toCard), {
        refs,
        fallbackRoute: ROUTES.dashboard
      });
      return makeResult([cards], refs);
    }
  },
  {
    id: 'audit.object.get',
    title: '审计对象详情',
    description: '按对象类型与 ID 获取单一审计对象的卡片详情与下钻路由。',
    kind: 'READ',
    domain: 'object',
    requiresApproval: false,
    inputSchema: objectSchema({ type: { type: 'string', required: true }, id: { type: 'string', required: true } }, [
      'type',
      'id'
    ]),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const type = str(a.type) as AuditObjectType;
      const id = str(a.id);
      const repo = resolveRepo(ctx);
      const obj = await repo.getObject(type, id);
      const refs = [makeRef(type || 'special_type', id || 'unknown', obj?.title, obj?.route, 'object.get')];
      if (!obj)
        return emptyResult(`未找到对象 ${String(type)}/${id}，可能已被归档或 ID 有误。`, refs, ROUTES.dashboard);
      const card = cardsBlock(obj.title, [toCard(obj)], { refs, fallbackRoute: obj.route || ROUTES.dashboard });
      return makeResult([card], refs);
    }
  },
  {
    id: 'audit.task.my',
    title: '我的审计任务',
    description: '返回当前演示用户负责的审计任务清单与到期优先级。',
    kind: 'READ',
    domain: 'task',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ status: { type: 'string' }, limit: { type: 'number' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      let rows = await repo.myTasks();
      if (a.status) rows = rows.filter(t => t.status === a.status);
      if (a.limit) rows = rows.slice(0, num(a.limit, rows.length));
      const refs = [makeRef('task', 'my-tasks', '我的任务', ROUTES.taskMy, 'task.open')];
      const table = tableBlock(
        '我的审计任务',
        [
          { key: 'id', label: '任务编号', width: '130px' },
          { key: 'title', label: '任务' },
          { key: 'objectType', label: '对象类型', width: '110px' },
          { key: 'owner', label: '责任人', width: '110px' },
          { key: 'status', label: '状态', width: '90px', format: 'status' },
          { key: 'priority', label: '优先级', width: '90px', format: 'status' },
          { key: 'dueAt', label: '截止日期', width: '110px' }
        ],
        rows.map(t => ({ ...t })),
        { refs, fallbackRoute: ROUTES.taskMy }
      );
      const next = nextActionsBlock(
        '任务处理',
        [
          {
            label: '查看未闭环问题',
            kind: 'CAPABILITY',
            capabilityId: 'audit.finding.list',
            params: { unclosedOnly: true }
          },
          { label: '进入我的工时/任务页', kind: 'ROUTE', route: ROUTES.taskMy }
        ],
        { refs, fallbackRoute: ROUTES.taskMy }
      );
      return makeResult([table, next], refs);
    }
  },
  {
    id: 'audit.approval.list',
    title: '审批单列表',
    description: '返回整改创建等写操作的审批轨迹与待办审批单（演示内存态）。',
    kind: 'READ',
    domain: 'approval',
    requiresApproval: false,
    inputSchema: objectSchema({ status: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      let rows = await repo.listApprovals();
      if (a.status) rows = rows.filter(x => x.status === a.status);
      const refs = [makeRef('approval', 'approval-list', '审批列表', ROUTES.remediationDashboard, 'approval.pending')];
      if (!rows.length) {
        return emptyResult(
          '当前会话暂无审计写操作审批单：既有 GRC 演示库未提供审计审批单数据源；整改 WRITE 能力经审批执行器通过后，审批轨迹会在此留痕（含申请人/审批人/时间/对象/动作/结果）。审计审批中心请访问 /workflow/workflow/approval。',
          refs,
          ROUTES.remediationDashboard
        );
      }
      const table = tableBlock(
        '审批单（演示）',
        [
          { key: 'id', label: '审批编号', width: '140px' },
          { key: 'action', label: '动作' },
          { key: 'objectId', label: '业务对象', width: '140px' },
          { key: 'applicant', label: '申请人', width: '110px' },
          { key: 'approver', label: '审批人', width: '120px' },
          { key: 'status', label: '状态', width: '100px', format: 'status' },
          { key: 'submittedAt', label: '提交时间', width: '170px' },
          { key: 'decidedAt', label: '决策时间', width: '170px' },
          { key: 'comment', label: '审批意见' }
        ],
        rows.map(x => ({
          ...x,
          approver: x.approver || '—',
          decidedAt: x.decidedAt || '—',
          comment: x.comment || '—'
        })),
        { refs, fallbackRoute: ROUTES.remediationDashboard }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.legacy.catalog',
    title: 'AI 原生页面目录',
    description: '读取 nav.ts 的 AUDIT_NAV_ALL 生成 AI 原生页面清单，供 AI 能力下钻与页面导航。',
    kind: 'READ',
    domain: 'legacy',
    requiresApproval: false,
    inputSchema: objectSchema({ group: { type: 'string' }, keyword: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const catalog = await repo.legacyCatalog();
      let items = catalog.items;
      if (a.group) items = items.filter(i => i.group === a.group);
      const kw = str(a.keyword).toLowerCase();
      if (kw) items = items.filter(i => `${i.title}${i.group}${i.path}`.toLowerCase().includes(kw));
      const refs = [makeRef('special_type', 'legacy-nav', 'AI 原生页面导航', ROUTES.dashboard, 'legacy.navTotal')];
      const kpi = kpiBlock(
        'AI 原生页面目录',
        [
          kpiItem('total', 'AI 页面总数', catalog.total, refs[0], '个', 'primary'),
          kpiItem('groups', '导航分组', catalog.groups.length, refs[0], '组'),
          kpiItem('returned', '本次返回', items.length, refs[0], '个')
        ],
        { refs, fallbackRoute: ROUTES.dashboard }
      );
      const table = tableBlock(
        'AI 原生页面清单（AUDIT_NAV_ALL）',
        [
          { key: 'group', label: '分组', width: '150px' },
          { key: 'title', label: '视图名称' },
          { key: 'path', label: '路由 path', width: '260px' },
          { key: 'route', label: '完整路由', width: '260px' }
        ],
        items.map(i => ({ ...i })),
        {
          refs,
          fallbackRoute: ROUTES.dashboard,
          emptyText: '没有匹配的 AI 页面'
        }
      );
      return makeResult([kpi, table], refs);
    }
  },
  {
    id: 'audit.metric.get',
    title: '审计指标查询',
    description: '按统一 metricKey 查询专项指标或核心台账指标，数值来自 special-metrics 与演示仓库。',
    kind: 'READ',
    domain: 'metric',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema(
      { key: { type: 'string', required: true, description: 'metricKey，如 special.projectsTotal / risk.total' } },
      ['key']
    ),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const key = str(a.key);
      const repo = resolveRepo(ctx);
      const metric = await repo.getMetric(key);
      const sourceRef = metricSourceRef(key || 'unknown');
      if (metric) sourceRef.metricKey = metric.key;
      const refs = [sourceRef];
      if (!metric) {
        return emptyResult(`未找到指标 ${key}，请使用 audit.overview.get 查看可用指标。`, refs, sourceRef.route || ROUTES.specialCenter);
      }
      const kpi = kpiBlock(
        `指标：${metric.label}`,
        [kpiItem(metric.key, metric.label, metric.value, sourceRef, metric.unit, 'primary', metric.source)],
        { refs, fallbackRoute: sourceRef.route || ROUTES.specialCenter }
      );
      return makeResult([kpi], refs);
    }
  }
];

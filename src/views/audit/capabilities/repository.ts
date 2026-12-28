/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W2 能力层数据端口。
 * - AuditRepository：DemoAdapter / 未来 HttpAdapter 共用的只读 + 写状态端口；
 * - DemoAuditRepository：纯前端内存演示实现，只读数据来自既有纯 TS 演示模块与确定性种子，
 *   写方法仅维护内存集合、idempotencyKey 去重与审批/时间线轨迹，不调用任何网络/后端；
 * - 刷新页面即复位；resetDemoAuditRepository() 供测试复位写状态与审批轨迹。
 */
/* eslint-disable class-methods-use-this -- 演示仓库的只读聚合方法为无状态端口实现，与未来 HttpAdapter 保持同形 */
import type { EvidenceChecklistItem } from '../blocks/types';
import { AUDIT_NAV_ALL } from '../nav';
import { metricsAllFindings, metricsAllProjects, metricsOverview, metricsTypeStats } from '../demo/ext/special-metrics';
import { SPECIAL_CATEGORIES, SPECIAL_TYPES, getSpecialType } from '../demo/ext/special-catalog';
import { remediationState } from '../demo/ext/remediation-ext';
import type {
  Issue as LegacyRemediationIssue,
  Measure as LegacyRemediationMeasure,
  TimelineItem as LegacyRemediationTimelineItem
} from '../demo/ext/remediation-ext';
import {
  ENG_CHECKLIST,
  ENG_PROJECTS,
  ENG_VISA_HITS,
  buildEngAiSnapshot,
  execRateOf,
  sumCost,
  sumVisaHits
} from '../special/bench/eng/eng-data';
import {
  ECON_CLUES,
  ECON_DECISIONS,
  ECON_FINDINGS,
  ECON_LEADERS,
  ECON_SCORES,
  buildEconAiSnapshot,
  validateDecisionList
} from '../special/bench/econ/econ-data';
import { itbOverview, itbStore } from '../special/bench/it/it-bench-data';
import {
  OVS_COMPLIANCE,
  OVS_ENTITIES,
  OVS_FX_EXPOSURES,
  OVS_TAX_RISKS,
  buildOvsAiResult,
  buildOvsChecklist,
  fxExposureCny,
  fxUnhedgedCny,
  taxStats
} from '../special/bench/overseas/overseas-bench-data';
import {
  INV_CHECKLIST,
  INV_EVIDENCE,
  INV_IMPAIRMENT_HITS,
  INV_PROJECTS,
  projectMetrics
} from '../special/bench/inv/inv-bench-data';
import { getMetric as getSemanticMetric } from '../semantic/metrics';
import type { CapabilityContext } from './types';
import { auditNavRoute, resolveAuditRoute } from './shared/capability';
import { type UnifiedData, buildUnifiedData } from './unified-data';
import type {
  AuditApprovalRecord,
  AuditControlRecord,
  AuditEvidenceRecord,
  AuditFindingRecord,
  AuditObjectRecord,
  AuditObligationRecord,
  AuditOrgRecord,
  AuditProcedureRecord,
  AuditProjectRecord,
  AuditQuery,
  AuditRegulationRecord,
  AuditRemediationRecord,
  AuditRepository,
  AuditRiskRecord,
  AuditTaskRecord,
  AuditWorkpaperRecord,
  LegacyCatalog,
  MetricValue,
  OverviewData,
  RemediationCreateInput,
  RemediationWriteResult
} from './repository-types';
const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;
const round1 = (n: number): number => Math.round((Number(n) || 0) * 10) / 10;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function matchKeyword(haystack: Array<string | undefined | null>, kw?: string): boolean {
  if (!kw || !kw.trim()) return true;
  const k = kw.trim().toLowerCase();
  return haystack.some(s =>
    String(s ?? '')
      .toLowerCase()
      .includes(k)
  );
}

/** ITGC 控制 → 证据核验项（规则：有效且证据≥2=READY；例外/单证据=PARTIAL；NA/无证据=MISSING） */
export function buildItEvidenceItems(controlIds?: string[]): EvidenceChecklistItem[] {
  const ids = controlIds && controlIds.length ? new Set(controlIds) : null;
  return itbStore.controls
    .filter(c => !ids || ids.has(c.id) || ids.has(c.code))
    .map(c => {
      let status: EvidenceChecklistItem['status'] = 'READY';
      if (c.conclusion === 'NA' || c.evidence.length === 0) status = 'MISSING';
      else if (c.conclusion === 'EXCEPTION' || c.evidence.length < 2) status = 'PARTIAL';
      return {
        item: `【${c.code}】${c.name}：${c.exceptionSummary || c.objective}`,
        status,
        source: `ITGC 控制测试（${c.domain} / ${c.owner}），证据 ${c.evidence.length} 份`,
        objectRef: {
          type: 'control',
          id: c.id,
          title: c.name,
          route: '/audit/special/it',
          metricKey: 'itgc.controlTotal'
        }
      };
    });
}

export class DemoAuditRepository implements AuditRepository {
  private risks: AuditRiskRecord[] = [];
  private controls: AuditControlRecord[] = [];
  private projects: AuditProjectRecord[] = [];
  private procedures: AuditProcedureRecord[] = [];
  private findings: AuditFindingRecord[] = [];
  private evidence: AuditEvidenceRecord[] = [];
  private workpapers: AuditWorkpaperRecord[] = [];
  private remediations: AuditRemediationRecord[] = [];
  private obligations: AuditObligationRecord[] = [];
  private regulations: AuditRegulationRecord[] = [];
  private orgs: AuditOrgRecord[] = [];
  private tasks: AuditTaskRecord[] = [];
  private approvals: AuditApprovalRecord[] = [];
  /** GRC 原始快照（demo-data.json 适配，保留原 ID 与字段） */
  private grc: Pick<UnifiedData, 'categories' | 'assessments' | 'logs' | 'rcmMatrices' | 'rcmItems' | 'reports'> = {
    categories: [],
    assessments: [],
    logs: [],
    rcmMatrices: [],
    rcmItems: [],
    reports: []
  };
  private writeKeys = new Map<string, string>();
  /** D-WB-02：本轮 AI WRITE 同步到传统 remediation-ext 内存库的记录 ID（reset 时精准移除） */
  private syncedLegacyIssueIds = new Set<string>();
  private syncedLegacyMeasureIds = new Set<string>();

  constructor() {
    this.loadUnified();
  }

  /** 从既有 GRC/ext 演示库重新适配全部只读集合（每次返回全新对象，写态可复位） */
  private loadUnified(): void {
    const d = buildUnifiedData();
    this.risks = clone(d.risks);
    this.controls = clone(d.controls);
    this.projects = clone(d.projects);
    this.procedures = clone(d.procedures);
    this.findings = clone(d.findings);
    this.evidence = clone(d.evidence);
    this.workpapers = clone(d.workpapers);
    this.remediations = clone(d.remediations);
    this.obligations = clone(d.obligations);
    this.regulations = clone(d.regulations);
    this.orgs = clone(d.orgs);
    this.tasks = clone(d.tasks);
    this.approvals = clone(d.approvals);
    this.grc = {
      categories: clone(d.categories),
      assessments: clone(d.assessments),
      logs: clone(d.logs),
      rcmMatrices: clone(d.rcmMatrices),
      rcmItems: clone(d.rcmItems),
      reports: clone(d.reports)
    };
  }

  reset(): void {
    // D-WB-02：先移除本轮 AI 写入同步到传统整改内存库的记录，恢复 ext 基线 12 条
    this.removeLegacyAiSync();
    this.loadUnified();
    this.writeKeys.clear();
  }

  // ---------------- 全局 ----------------
  async overview(): Promise<OverviewData> {
    const m = metricsOverview();
    const special: Record<string, number> = {
      types: m.types,
      categories: m.categories,
      projectsTotal: m.projectsTotal,
      projectsActive: m.projectsActive,
      findingsTotal: m.findingsTotal,
      findingsOpen: m.findingsOpen,
      projectAmountWan: m.projectAmountWan,
      findingAmountWan: m.findingAmountWan,
      programRate: m.programRate,
      avgScore: m.avgScore,
      programsTotal: m.programsTotal,
      programsDone: m.programsDone
    };
    const core: Record<string, number> = {
      risks: this.risks.length,
      highRisks: this.risks.filter(r => r.level === 'HIGH').length,
      midRisks: this.risks.filter(r => r.level === 'MID').length,
      lowRisks: this.risks.filter(r => r.level === 'LOW').length,
      controls: this.controls.length,
      controlEffective: this.controls.filter(c => c.effectiveness === 'EFFECTIVE').length,
      controlPartial: this.controls.filter(c => c.effectiveness === 'PARTIAL').length,
      controlExceptions: this.controls.filter(c => c.effectiveness === 'EXCEPTION').length,
      controlNa: this.controls.filter(c => c.effectiveness === 'NA').length,
      rcmMatrices: this.grc.rcmMatrices.length,
      rcmItems: this.grc.rcmItems.length,
      categories: this.grc.categories.length,
      assessments: this.grc.assessments.length,
      logs: this.grc.logs.length,
      projects: this.projects.length,
      procedures: this.procedures.length,
      findings: this.findings.length,
      // 与 special-metrics 3.0 口径一致：OPEN/RECTIFYING 为未闭环，CLOSED 为已闭环
      openFindings: this.findings.filter(f => f.status !== 'CLOSED').length,
      closedFindings: this.findings.filter(f => f.status === 'CLOSED').length,
      highFindings: this.findings.filter(f => f.severity === 'HIGH' && f.status !== 'CLOSED').length,
      evidence: this.evidence.length,
      evidenceReady: this.evidence.filter(e => e.status === 'READY').length,
      evidencePartial: this.evidence.filter(e => e.status === 'PARTIAL').length,
      evidenceMissing: this.evidence.filter(e => e.status === 'MISSING').length,
      workpapers: this.workpapers.length,
      remediations: this.remediations.length,
      remediationsOpen: this.remediations.filter(r => r.status !== 'CLOSED' && r.status !== 'VERIFIED').length,
      obligations: this.obligations.length,
      regulations: this.regulations.length,
      reports: this.grc.reports.length,
      orgs: this.orgs.length,
      tasks: this.tasks.length,
      tasksOpen: this.tasks.filter(t => t.status !== 'DONE').length,
      approvals: this.approvals.length,
      approvalsPending: this.approvals.filter(a => a.status === 'PENDING').length
    };
    return { generatedAt: new Date().toISOString(), special, core };
  }

  async searchObjects(query: AuditQuery): Promise<AuditObjectRecord[]> {
    const kw = query.keyword;
    const type = query.type;
    const out: AuditObjectRecord[] = [];
    const push = (rec: AuditObjectRecord): void => {
      if (type && rec.type !== type) return;
      if (!matchKeyword([rec.title, rec.id, rec.subtitle, rec.status], kw)) return;
      out.push(rec);
    };
    this.risks.forEach(r =>
      push({
        type: 'risk',
        id: r.id,
        title: r.title,
        status: r.level,
        subtitle: `${r.dimension} / ${r.owner}`,
        route: '/audit/risk/list',
        metricKey: 'risk.total'
      })
    );
    this.controls.forEach(c =>
      push({
        type: 'control',
        id: c.id,
        title: c.title,
        status: c.effectiveness,
        subtitle: `${c.domain} / ${c.rcmMapping}`,
        route: '/audit/control/list',
        metricKey: 'control.total'
      })
    );
    this.projects.forEach(p =>
      push({
        type: 'project',
        id: p.id,
        title: p.name,
        status: p.status,
        subtitle: `${p.code} / ${p.auditedOrg}`,
        route: '/audit/project/list',
        metricKey: 'project.total'
      })
    );
    this.procedures.forEach(p =>
      push({
        type: 'procedure',
        id: p.id,
        title: `${p.code} ${p.objective}`,
        status: p.status,
        subtitle: p.projectId,
        route: '/audit/project/list'
      })
    );
    this.findings.forEach(f =>
      push({
        type: 'finding',
        id: f.id,
        title: f.title,
        status: f.status,
        subtitle: `${f.severity} / ${f.category} / ${f.amountWan} 万元`,
        route: '/audit/finding/list',
        metricKey: 'finding.total'
      })
    );
    this.evidence.forEach(e =>
      push({
        type: 'evidence',
        id: e.id,
        title: e.item,
        status: e.status,
        subtitle: e.source,
        route: '/audit/evidence/list'
      })
    );
    this.workpapers.forEach(w =>
      push({
        type: 'workpaper',
        id: w.id,
        title: `${w.index} ${w.title}`,
        status: w.reviewStatus,
        subtitle: `${w.version} / ${w.author}`,
        route: '/audit/workpaper/library'
      })
    );
    this.remediations.forEach(r =>
      push({
        type: 'remediation',
        id: r.id,
        title: r.findingTitle,
        status: r.status,
        subtitle: `${r.owner} / 截止 ${r.dueAt}`,
        route: '/audit/remediation/dashboard',
        metricKey: 'remediation.total'
      })
    );
    this.obligations.forEach(o =>
      push({
        type: 'regulation',
        id: o.id,
        title: o.title,
        status: o.status,
        subtitle: `${o.regulation} ${o.clause}`,
        route: '/audit/compliance/obligation'
      })
    );
    this.regulations.forEach(r =>
      push({
        type: 'regulation',
        id: r.id,
        title: r.title,
        status: r.effectiveness,
        subtitle: `${r.issuer} / ${r.code}`,
        route: '/audit/rulebook/list'
      })
    );
    this.orgs.forEach(o =>
      push({
        type: 'org',
        id: o.id,
        title: o.name,
        status: o.level,
        subtitle: `${o.sector} / ${o.leader}`,
        route: '/audit/grc/org'
      })
    );
    this.tasks.forEach(t =>
      push({
        type: 'task',
        id: t.id,
        title: t.title,
        status: t.status,
        subtitle: t.owner,
        route: '/audit/timesheet/my'
      })
    );
    this.approvals.forEach(a =>
      push({
        type: 'approval',
        id: a.id,
        title: `${a.action}（${a.objectId}）`,
        status: a.status,
        subtitle: a.applicant,
        route: '/audit/remediation/dashboard'
      })
    );
    SPECIAL_TYPES.forEach(s =>
      push({
        type: 'special_type',
        id: s.key,
        title: s.name,
        status: s.priority,
        subtitle: `${s.code} / ${s.tagline}`,
        route: resolveAuditRoute(`/audit/${s.key}`),
        metricKey: 'special.types'
      })
    );
    // 项目/问题已由 this.projects / this.findings（统一适配 special-metrics 249/331）覆盖，不再重复推送
    const limit = query.limit && query.limit > 0 ? query.limit : 50;
    return out.slice(0, limit);
  }

  async getObject(type: AuditObjectRecord['type'], id: string): Promise<AuditObjectRecord | null> {
    const found = (await this.searchObjects({ type, limit: 1000 })).find(o => o.id === id);
    return found ?? null;
  }

  async myTasks(): Promise<AuditTaskRecord[]> {
    return clone(this.tasks);
  }

  async listApprovals(): Promise<AuditApprovalRecord[]> {
    return clone(this.approvals);
  }

  async legacyCatalog(): Promise<LegacyCatalog> {
    const items = AUDIT_NAV_ALL.map(n => ({
      group: n.group,
      title: n.title,
      path: n.path,
      route: auditNavRoute(n.path),
      icon: n.icon
    }));
    return { total: items.length, groups: Array.from(new Set(items.map(i => i.group))), items };
  }

  async getMetric(key: string): Promise<MetricValue | null> {
    // R2：W1 semantic 已落地的 live 指标（special.* / project / finding 等）以 semantic 为单一答案；
    // semantic-unavailable 占位（source 标记）则回退到本仓储统一真实数据源，避免 0 占位。
    const sem = getSemanticMetric(key);
    if (sem && sem.source !== 'semantic-unavailable') {
      return {
        key: sem.key,
        label: sem.label,
        value: sem.value,
        unit: sem.unit,
        source: sem.source,
        metricKey: key
      };
    }
    const overview = await this.overview();
    // 点分 metricKey（与 object 记录上的 metricKey 对齐，亦兼容 W1 semantic 口径）→ overview 字段
    const aliases: Record<string, { group: 'core' | 'special'; field: string; label: string; unit: string; source: string }> = {
      'risk.total': { group: 'core', field: 'risks', label: '风险总数（GRC 风险登记册）', unit: '项', source: 'demo/demo-data.json#risks（436）' },
      'risk.high': { group: 'core', field: 'highRisks', label: '高风险数（残余风险评分≥15）', unit: '项', source: 'demo/demo-data.json#risks 适配' },
      'risk.mid': { group: 'core', field: 'midRisks', label: '中风险数', unit: '项', source: 'demo/demo-data.json#risks 适配' },
      'risk.low': { group: 'core', field: 'lowRisks', label: '低风险数', unit: '项', source: 'demo/demo-data.json#risks 适配' },
      'control.total': { group: 'core', field: 'controls', label: '内控控制总数', unit: '项', source: 'demo/demo-data.json#controls（148）' },
      'control.effective': { group: 'core', field: 'controlEffective', label: '有效控制数', unit: '项', source: 'demo/demo-data.json#controls' },
      'control.partial': { group: 'core', field: 'controlPartial', label: '部分有效控制数', unit: '项', source: 'demo/demo-data.json#controls' },
      'control.exception': { group: 'core', field: 'controlExceptions', label: '控制例外/无效数', unit: '项', source: 'demo/demo-data.json#controls' },
      'control.na': { group: 'core', field: 'controlNa', label: '未评价/不适用控制数', unit: '项', source: 'demo/demo-data.json#controls' },
      'rcm.matrices': { group: 'core', field: 'rcmMatrices', label: 'RCM 控制矩阵数', unit: '套', source: 'demo/demo-data.json#rcms（3）' },
      'rcm.items': { group: 'core', field: 'rcmItems', label: 'RCM 控制明细项', unit: '项', source: 'demo/demo-data.json#rcmItems（405）' },
      'category.total': { group: 'core', field: 'categories', label: '风险分类数', unit: '个', source: 'demo/demo-data.json#categories（295）' },
      'assessment.total': { group: 'core', field: 'assessments', label: '风险评价记录数', unit: '条', source: 'demo/demo-data.json#assessments（64）' },
      'log.total': { group: 'core', field: 'logs', label: '操作日志数', unit: '条', source: 'demo/demo-data.json#logs（50）' },
      'project.total': { group: 'core', field: 'projects', label: '审计项目数（专项台账 3.0 口径）', unit: '个', source: 'demo/ext/special-metrics.ts#metricsAllProjects（249）' },
      'procedure.total': { group: 'core', field: 'procedures', label: '审计程序模板数（46 类合计）', unit: '项', source: 'demo/ext/special-catalog.ts#SPECIAL_TYPES.programs（495）' },
      'finding.total': { group: 'core', field: 'findings', label: '问题总数（专项问题台账）', unit: '项', source: 'demo/ext/special-metrics.ts#metricsAllFindings（331）' },
      'finding.open': { group: 'core', field: 'openFindings', label: '未闭环问题数', unit: '项', source: 'demo/ext/special-metrics.ts（257）' },
      'finding.closed': { group: 'core', field: 'closedFindings', label: '已闭环问题数', unit: '项', source: 'demo/ext/special-metrics.ts（74）' },
      'finding.highOpen': { group: 'core', field: 'highFindings', label: '未闭环高风险问题数', unit: '项', source: 'demo/ext/special-metrics.ts 适配' },
      'evidence.total': { group: 'core', field: 'evidence', label: '审计证据数', unit: '份', source: 'demo/ext/workpaper-ext.ts#evidences（13）' },
      'evidence.ready': { group: 'core', field: 'evidenceReady', label: '已入库证据数', unit: '份', source: 'demo/ext/workpaper-ext.ts#evidences' },
      'evidence.partial': { group: 'core', field: 'evidencePartial', label: '待整理证据数', unit: '份', source: 'demo/ext/workpaper-ext.ts#evidences' },
      'evidence.missing': { group: 'core', field: 'evidenceMissing', label: '缺失/退回证据数', unit: '份', source: 'demo/ext/workpaper-ext.ts#evidences' },
      'workpaper.total': { group: 'core', field: 'workpapers', label: '底稿总数', unit: '份', source: 'demo/ext/workpaper-ext.ts#workpapers（12）' },
      'remediation.total': { group: 'core', field: 'remediations', label: '整改记录数（既有台账+本次新建）', unit: '项', source: 'demo/ext/remediation-ext.ts#issues（12）+ 内存写态' },
      'remediation.open': { group: 'core', field: 'remediationsOpen', label: '未闭环整改数', unit: '项', source: 'demo/ext/remediation-ext.ts#issues 适配' },
      'compliance.obligation.total': { group: 'core', field: 'obligations', label: '合规义务数', unit: '项', source: 'demo/ext/compliance-core.ts#obligations（10）' },
      'obligation.total': { group: 'core', field: 'obligations', label: '合规义务数', unit: '项', source: 'demo/ext/compliance-core.ts#obligations（10）' },
      'regulation.total': { group: 'core', field: 'regulations', label: '法规变更/制度条目数', unit: '条', source: 'demo/ext/compliance-core.ts#laws（10）' },
      'report.total': { group: 'core', field: 'reports', label: '合规报告数', unit: '份', source: 'demo/ext/compliance-ops.ts#reports（8）' },
      'org.total': { group: 'core', field: 'orgs', label: '审计相关组织数', unit: '个', source: 'demo/ext/grc-core-main.ts#orgs（11）' },
      'task.total': { group: 'core', field: 'tasks', label: '待办任务总数', unit: '项', source: 'demo/ext/grc-core-ops.ts#todos（8）' },
      'task.open': { group: 'core', field: 'tasksOpen', label: '待办任务数', unit: '项', source: 'demo/ext/grc-core-ops.ts#todos（8）' },
      'approval.total': { group: 'core', field: 'approvals', label: '审批单总数（本次会话）', unit: '单', source: 'capabilities 内存审批轨迹（无既有审计审批源）' },
      'approval.pending': { group: 'core', field: 'approvalsPending', label: '待审批数（本次会话）', unit: '单', source: 'capabilities 内存审批轨迹' },
      'special.types': { group: 'special', field: 'types', label: '专项类型数', unit: '类', source: 'demo/ext/special-metrics.ts' },
      'special.categories': { group: 'special', field: 'categories', label: '专项分类数', unit: '类', source: 'demo/ext/special-metrics.ts' },
      'special.projects.total': { group: 'special', field: 'projectsTotal', label: '专项项目总数', unit: '个', source: 'demo/ext/special-metrics.ts' },
      'special.projects.active': { group: 'special', field: 'projectsActive', label: '在审专项项目数', unit: '个', source: 'demo/ext/special-metrics.ts' },
      'special.findings.total': { group: 'special', field: 'findingsTotal', label: '专项问题总数', unit: '项', source: 'demo/ext/special-metrics.ts' },
      'special.findings.open': { group: 'special', field: 'findingsOpen', label: '专项未闭环问题数', unit: '项', source: 'demo/ext/special-metrics.ts' },
      'special.project.amountWan': { group: 'special', field: 'projectAmountWan', label: '专项项目金额', unit: '万元', source: 'demo/ext/special-metrics.ts' },
      'special.finding.amountWan': { group: 'special', field: 'findingAmountWan', label: '专项问题金额', unit: '万元', source: 'demo/ext/special-metrics.ts' },
      'special.program.rate': { group: 'special', field: 'programRate', label: '审计程序完成率', unit: '%', source: 'demo/ext/special-metrics.ts' },
      'special.programs.total': { group: 'special', field: 'programsTotal', label: '审计程序总数', unit: '个', source: 'demo/ext/special-metrics.ts' },
      'special.programs.done': { group: 'special', field: 'programsDone', label: '已完成程序数', unit: '个', source: 'demo/ext/special-metrics.ts' }
    };
    const alias = aliases[key];
    if (alias) {
      const bucket = overview[alias.group];
      if (Object.hasOwn(bucket, alias.field)) {
        return { key, label: alias.label, value: bucket[alias.field], unit: alias.unit, source: alias.source, metricKey: key };
      }
    }
    if (Object.hasOwn(overview.special, key)) {
      return {
        key,
        label: key,
        value: overview.special[key],
        unit: '项/万元/%',
        source: 'demo/ext/special-metrics.ts',
        metricKey: key
      };
    }
    if (Object.hasOwn(overview.core, key)) {
      return {
        key,
        label: key,
        value: overview.core[key],
        unit: '项',
        source: 'capabilities/repository 演示台账',
        metricKey: key
      };
    }
    const dict = metricsOverview();
    const dictKey = key as keyof typeof dict;
    if (key in dict && typeof dict[dictKey] === 'number') {
      return { key, label: key, value: dict[dictKey] as number, source: 'demo/ext/special-metrics.ts', metricKey: key };
    }
    return null;
  }

  // ---------------- 风险 ----------------
  async listRisks(query?: AuditQuery): Promise<AuditRiskRecord[]> {
    let rows = clone(this.risks);
    if (query?.severity) rows = rows.filter(r => r.level === query.severity);
    if (query?.status) rows = rows.filter(r => r.status === query.status);
    if (query?.keyword) rows = rows.filter(r => matchKeyword([r.title, r.id, r.dimension, r.owner], query.keyword));
    return rows;
  }

  async getRisk(id: string): Promise<AuditRiskRecord | null> {
    const found = this.risks.find(r => r.id === id);
    return found ? clone(found) : null;
  }

  async riskAnalysis(): Promise<{
    total: number;
    high: number;
    mid: number;
    low: number;
    byDimension: Array<{ dimension: string; count: number; high: number }>;
  }> {
    const dims = new Map<string, { dimension: string; count: number; high: number }>();
    this.risks.forEach(r => {
      const cur = dims.get(r.dimension) || { dimension: r.dimension, count: 0, high: 0 };
      cur.count += 1;
      if (r.level === 'HIGH') cur.high += 1;
      dims.set(r.dimension, cur);
    });
    return {
      total: this.risks.length,
      high: this.risks.filter(r => r.level === 'HIGH').length,
      mid: this.risks.filter(r => r.level === 'MID').length,
      low: this.risks.filter(r => r.level === 'LOW').length,
      byDimension: Array.from(dims.values())
    };
  }

  // ---------------- 控制 / RCM ----------------
  async listControls(query?: AuditQuery): Promise<AuditControlRecord[]> {
    let rows = clone(this.controls);
    if (query?.domain) rows = rows.filter(c => c.domain === query.domain);
    if (query?.status) rows = rows.filter(c => c.effectiveness === query.status);
    if (query?.keyword) rows = rows.filter(c => matchKeyword([c.title, c.id, c.rcmMapping, c.owner], query.keyword));
    if (query?.controlIds && query.controlIds.length) {
      const ids = new Set(query.controlIds);
      rows = rows.filter(c => ids.has(c.id));
    }
    return rows;
  }

  async getControl(id: string): Promise<AuditControlRecord | null> {
    const c = this.controls.find(x => x.id === id);
    return c ? clone(c) : null;
  }

  async rcmSummary(): Promise<{
    total: number;
    matrices: number;
    items: number;
    effective: number;
    partial: number;
    exception: number;
    na: number;
    coverage: number;
    byDomain: Array<{ domain: string; total: number; exception: number }>;
  }> {
    const byDomainMap = new Map<string, { domain: string; total: number; exception: number }>();
    this.controls.forEach(c => {
      const cur = byDomainMap.get(c.domain) || { domain: c.domain, total: 0, exception: 0 };
      cur.total += 1;
      if (c.effectiveness === 'EXCEPTION') cur.exception += 1;
      byDomainMap.set(c.domain, cur);
    });
    const effective = this.controls.filter(c => c.effectiveness === 'EFFECTIVE').length;
    const partial = this.controls.filter(c => c.effectiveness === 'PARTIAL').length;
    const exception = this.controls.filter(c => c.effectiveness === 'EXCEPTION').length;
    const na = this.controls.filter(c => c.effectiveness === 'NA').length;
    return {
      total: this.controls.length,
      matrices: this.grc.rcmMatrices.length,
      items: this.grc.rcmItems.length,
      effective,
      partial,
      exception,
      na,
      coverage: this.controls.length ? Math.round((effective / this.controls.length) * 100) : 0,
      byDomain: Array.from(byDomainMap.values())
    };
  }

  // ---------------- 项目 / 程序 ----------------
  async listProjects(query?: AuditQuery): Promise<AuditProjectRecord[]> {
    let rows = clone(this.projects);
    if (query?.status) rows = rows.filter(p => p.status === query.status);
    if (query?.keyword)
      rows = rows.filter(p => matchKeyword([p.name, p.id, p.code, p.auditedOrg, p.leader], query.keyword));
    return rows;
  }

  async getProject(id: string): Promise<AuditProjectRecord | null> {
    const p = this.projects.find(x => x.id === id || x.code === id);
    return p ? clone(p) : null;
  }

  async projectOverview(id?: string): Promise<Record<string, unknown>> {
    const project = id ? this.projects.find(p => p.id === id || p.code === id) : undefined;
    const pid = project?.id;
    const typeKey = project?.typeKey;
    const findings = this.findings.filter(f => !pid || f.projectId === pid);
    const procedures = this.procedures.filter(p => !typeKey || p.projectId === typeKey);
    const workpapers = this.workpapers.filter(w => !pid || w.projectId === pid);
    // 程序执行完成数：全局取 special-metrics 3.0 聚合（495/230）；单项目按其专项 typeKey 取统计
    let proceduresDone = procedures.filter(p => p.status === 'DONE').length;
    let proceduresTotal = procedures.length;
    if (!project) {
      const m = metricsOverview();
      proceduresTotal = m.programsTotal;
      proceduresDone = m.programsDone;
    } else if (typeKey) {
      try {
        const stats = metricsTypeStats(typeKey);
        proceduresTotal = stats.programsTotal;
        proceduresDone = stats.programsDone;
      } catch {
        // 未知 typeKey 时回退模板条数（模板为未执行状态，done=0 为真实状态）
      }
    }
    return {
      project: project ? clone(project) : null,
      counts: {
        findings: findings.length,
        openFindings: findings.filter(f => f.status !== 'CLOSED').length,
        highFindings: findings.filter(f => f.severity === 'HIGH').length,
        procedures: proceduresTotal,
        proceduresDone,
        workpapers: workpapers.length
      },
      amountWan: Math.round(findings.reduce((s, f) => s + f.amountWan, 0) * 100) / 100
    };
  }

  async listProcedures(query?: AuditQuery): Promise<import('./repository-types').AuditProcedureRecord[]> {
    let rows = clone(this.procedures);
    if (query?.projectId) {
      // 入参可能是专项项目 ID/编号：解析其 typeKey 后匹配程序模板域
      const proj = this.projects.find(p => p.id === query.projectId || p.code === query.projectId);
      const typeKey = proj?.typeKey;
      rows = rows.filter(p => p.projectId === query.projectId || (typeKey ? p.projectId === typeKey : false));
    }
    if (query?.status) rows = rows.filter(p => p.status === query.status);
    return rows;
  }

  async procedureChecklist(projectId?: string): Promise<import('./repository-types').AuditProcedureRecord[]> {
    return this.listProcedures({ projectId });
  }

  // ---------------- 问题 ----------------
  async listFindings(query?: AuditQuery): Promise<AuditFindingRecord[]> {
    let rows = clone(this.findings);
    if (query?.status) rows = rows.filter(f => f.status === query.status);
    if (query?.severity) rows = rows.filter(f => f.severity === query.severity);
    if (query?.unclosedOnly) rows = rows.filter(f => f.status !== 'CLOSED');
    if (query?.highRiskOnly) rows = rows.filter(f => f.severity === 'HIGH');
    if (query?.findingIds && query.findingIds.length) {
      const ids = new Set(query.findingIds);
      rows = rows.filter(f => ids.has(f.id));
    }
    if (query?.domain) {
      const d = query.domain.toLowerCase();
      rows = rows.filter(f => `${f.category}${f.title}${f.basis}`.toLowerCase().includes(d));
    }
    if (query?.keyword) rows = rows.filter(f => matchKeyword([f.title, f.id, f.category, f.owner], query.keyword));
    if (query?.limit && query.limit > 0) rows = rows.slice(0, query.limit);
    return rows;
  }

  async getFinding(id: string): Promise<AuditFindingRecord | null> {
    const f = this.findings.find(x => x.id === id);
    return f ? clone(f) : null;
  }

  // ---------------- 证据 ----------------
  async evidenceChecklist(
    query?: AuditQuery
  ): Promise<{ items: EvidenceChecklistItem[]; summary: Record<'READY' | 'PARTIAL' | 'MISSING', number> }> {
    if (query?.domain === 'it' || (query?.controlIds && query.controlIds.length)) {
      const items = buildItEvidenceItems(query?.controlIds);
      const summary = { READY: 0, PARTIAL: 0, MISSING: 0 };
      items.forEach(i => {
        summary[i.status] += 1;
      });
      return { items, summary };
    }
    let rows = clone(this.evidence);
    if (query?.projectId) rows = rows.filter(e => e.projectId === query.projectId);
    if (query?.findingIds && query.findingIds.length) {
      const ids = new Set(query.findingIds);
      rows = rows.filter(e => e.findingId && ids.has(e.findingId));
    }
    const items: EvidenceChecklistItem[] = rows.map(e => ({
      item: e.item,
      status: e.status,
      source: `${e.source}（${e.id}）${e.note ? `；${e.note}` : ''}`,
      objectRef: { type: 'evidence', id: e.id, title: e.item, route: '/audit/evidence/list' }
    }));
    const summary = { READY: 0, PARTIAL: 0, MISSING: 0 };
    items.forEach(i => {
      summary[i.status] += 1;
    });
    return { items, summary };
  }

  async evidenceGap(query?: AuditQuery): Promise<{ missing: AuditEvidenceRecord[]; partial: AuditEvidenceRecord[] }> {
    let rows = clone(this.evidence);
    if (query?.projectId) rows = rows.filter(e => e.projectId === query.projectId);
    return {
      missing: rows.filter(e => e.status === 'MISSING'),
      partial: rows.filter(e => e.status === 'PARTIAL')
    };
  }

  // ---------------- 底稿 ----------------
  async listWorkpapers(query?: AuditQuery): Promise<AuditWorkpaperRecord[]> {
    let rows = clone(this.workpapers);
    if (query?.projectId) rows = rows.filter(w => w.projectId === query.projectId);
    if (query?.status) rows = rows.filter(w => w.reviewStatus === query.status);
    return rows;
  }

  // ---------------- 整改（写内存态 + 幂等） ----------------
  async listRemediations(query?: AuditQuery): Promise<AuditRemediationRecord[]> {
    let rows = clone(this.remediations);
    if (query?.status) rows = rows.filter(r => r.status === query.status);
    if (query?.findingIds && query.findingIds.length) {
      const ids = new Set(query.findingIds);
      rows = rows.filter(r => ids.has(r.findingId));
    }
    if (query?.keyword)
      rows = rows.filter(r => matchKeyword([r.id, r.findingId, r.findingTitle, r.owner], query.keyword));
    return rows;
  }

  async createRemediation(
    input: RemediationCreateInput,
    idempotencyKey: string,
    actor: { id: string; name: string }
  ): Promise<RemediationWriteResult> {
    const existingId = this.writeKeys.get(idempotencyKey);
    if (existingId) {
      const record = this.remediations.find(r => r.id === existingId);
      if (record) return { record: clone(record), duplicated: true, timeline: clone(record.timeline) };
    }
    const finding = this.findings.find(f => f.id === input.findingId);
    const now = new Date().toISOString();
    // E-04：timeline 六要素（申请人/审批人/时间/对象ID/动作/结果），审批执行器可透传
    const applicant = input.applicant || actor.name;
    const approver = input.approver || '当前审批人';
    const maxNum = this.remediations.reduce((m, r) => {
      const n = Number(r.id.split('-').pop());
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    const id = `REC-2026-${String(maxNum + 1).padStart(3, '0')}`;
    const record: AuditRemediationRecord = {
      id,
      findingId: input.findingId,
      findingTitle: input.findingTitle || finding?.title || input.findingId,
      owner: input.owner || finding?.owner || '待指派',
      dueAt: input.dueAt || finding?.dueAt || '2027-03-31',
      status: 'PENDING',
      measure:
        input.measure ||
        input.suggestion ||
        '按审计发现制定整改措施，明确责任人与完成时限，提交佐证材料并申请销号验收。',
      suggestion: input.suggestion,
      created: true,
      createdAt: now,
      idempotencyKey,
      timeline: [
        {
          at: now,
          actor: applicant,
          action: '创建整改任务',
          detail: `依据 ${input.findingId} 发起整改（幂等键 ${idempotencyKey}）；申请人 ${applicant}；审批人 ${approver}`,
          objectId: id,
          applicant,
          approver,
          result: '整改任务已创建（内存态，待整改）'
        },
        {
          at: now,
          actor: approver,
          action: '审批通过并提交整改审批',
          detail: `WRITE 能力经审批通过后由执行器写入，等待整改责任人确认；申请人 ${applicant}；审批人 ${approver}`,
          objectId: id,
          applicant,
          approver,
          result: '审批通过，已写入内存台账（同幂等键最多一次）'
        }
      ]
    };
    this.remediations.unshift(record);
    this.writeKeys.set(idempotencyKey, id);
    // D-WB-02：批准写入后同步为传统整改页 Issue 形态（运行时内存，不写 localStorage/后端）
    this.syncRemediationToLegacy(record, finding, now);
    // D-WB-03：本记录是“审批已通过并执行”后的留痕，状态必须为 APPROVED 而非永久 PENDING
    this.approvals.unshift({
      id: `APR-2026-${String(this.approvals.length + 1).padStart(3, '0')}`,
      objectType: 'remediation',
      objectId: id,
      action: '整改任务创建审批（WRITE 审批通过后执行）',
      applicant,
      approver,
      status: 'APPROVED',
      submittedAt: now,
      decidedAt: now,
      comment: `WRITE 能力经审批通过，由执行器以幂等键 ${idempotencyKey} 写入内存台账；申请人 ${applicant}，审批人 ${approver}。`
    });
    return { record: clone(record), duplicated: false, timeline: clone(record.timeline) };
  }

  /** ISO 时间 → 传统整改页 timeline/createdAt 使用的 YYYY-MM-DD HH:mm:ss（本地时区） */
  private formatLegacyDateTime(iso?: string): string {
    const d = iso ? new Date(iso) : new Date();
    const base = Number.isNaN(d.getTime()) ? new Date() : d;
    const p = (n: number): string => String(n).padStart(2, '0');
    return `${base.getFullYear()}-${p(base.getMonth() + 1)}-${p(base.getDate())} ${p(base.getHours())}:${p(
      base.getMinutes()
    )}:${p(base.getSeconds())}`;
  }

  /**
   * D-WB-02：把 AI WRITE 新建整改记录同步成 demo/ext/remediation-ext.ts 的传统 Issue 形态，
   * 使 /audit/remediation/dashboard 与 /audit/remediation/my 同屏可见、可操作。
   * 仅追加运行时内存；幂等重放路径在 createRemediation 入口提前返回，不会重复 push。
   */
  private syncRemediationToLegacy(
    record: AuditRemediationRecord,
    finding: AuditFindingRecord | undefined,
    now: string
  ): void {
    if (remediationState.issues.some(i => i.id === record.id)) {
      this.syncedLegacyIssueIds.add(record.id);
      return;
    }
    const severityMap: Record<AuditFindingRecord['severity'], LegacyRemediationIssue['severity']> = {
      HIGH: 'MAJOR',
      MID: 'LARGER',
      LOW: 'NORMAL'
    };
    const legacyTimeline: LegacyRemediationTimelineItem[] = record.timeline.map(t => ({
      date: this.formatLegacyDateTime(t.at),
      action: t.action,
      operator: t.actor
    }));
    const issue: LegacyRemediationIssue = {
      id: record.id,
      title: record.findingTitle,
      source: 'AUDIT',
      unit: finding?.projectName || '集团本部（AI 审计整改写入）',
      category: finding?.category || '审计整改（AI 能力发起）',
      severity: finding ? severityMap[finding.severity] : 'LARGER',
      amount: Number(finding?.amountWan) || 0,
      owner: record.owner,
      dept: '整改责任部门（待责任人确认）',
      deadline: (record.dueAt || '').slice(0, 10) || '2027-03-31',
      status: 'UNFIXED',
      progress: 0,
      facts: `AI 审计能力依据问题 ${record.findingId} 发起整改（幂等键 ${record.idempotencyKey}，审批人 ${record.timeline[1]?.approver || '当前审批人'}）。${record.measure}`,
      basis: finding?.basis || '审计发现及整改要求（AI 审计能力同步，待责任人补充依据）。',
      requirement: record.measure,
      timeline: legacyTimeline,
      evidence: [],
      acceptance: null,
      accountabilityNo: null,
      createdAt: this.formatLegacyDateTime(record.createdAt || now)
    };
    remediationState.issues.unshift(issue);
    // 与传统 issueCreate 保持同形：同步一条整改措施，避免传统详情/措施页缺记录
    const measure: LegacyRemediationMeasure = {
      id: `MSR-2026-AI-${record.id.replace('REC-2026-', '')}`,
      issueId: issue.id,
      measureText: record.measure,
      progressNote: 'AI 审计能力审批通过后写入，待整改责任人确认与提交佐证。',
      attachments: [],
      status: 'PLANNING',
      updatedAt: this.formatLegacyDateTime(now)
    };
    remediationState.measures.unshift(measure);
    this.syncedLegacyIssueIds.add(issue.id);
    this.syncedLegacyMeasureIds.add(measure.id);
  }

  /** D-WB-02：reset 时精准移除本轮 AI 同步的 legacy Issue/Measure，恢复 ext 基线 12 条（不动既有 ISS-2026-*） */
  private removeLegacyAiSync(): void {
    const issueIds = new Set<string>(this.syncedLegacyIssueIds);
    for (const i of remediationState.issues) {
      if (i.id.startsWith('REC-2026-')) issueIds.add(i.id);
    }
    if (issueIds.size) {
      remediationState.issues = remediationState.issues.filter(i => !issueIds.has(i.id));
    }
    const measureIds = new Set<string>(this.syncedLegacyMeasureIds);
    for (const m of remediationState.measures) {
      if (m.id.startsWith('MSR-2026-AI-')) measureIds.add(m.id);
    }
    if (measureIds.size || issueIds.size) {
      remediationState.measures = remediationState.measures.filter(
        m => !measureIds.has(m.id) && !issueIds.has(m.issueId)
      );
    }
    this.syncedLegacyIssueIds.clear();
    this.syncedLegacyMeasureIds.clear();
  }

  // ---------------- 合规 / 法规 / 组织 ----------------
  async listObligations(query?: AuditQuery): Promise<AuditObligationRecord[]> {
    let rows = clone(this.obligations);
    if (query?.domain)
      rows = rows.filter(o => `${o.title}${o.regulation}${o.scenario}`.includes(query.domain as string));
    if (query?.status) rows = rows.filter(o => o.status === query.status);
    return rows;
  }

  async searchRegulations(keyword?: string): Promise<AuditRegulationRecord[]> {
    const kw = keyword?.trim().toLowerCase();
    if (!kw) return clone(this.regulations);
    return clone(
      this.regulations.filter(r =>
        [r.title, r.code, r.issuer, r.clause, r.scenario, ...r.keywords].some(x => String(x).toLowerCase().includes(kw))
      )
    );
  }

  async listOrgs(): Promise<AuditOrgRecord[]> {
    return clone(this.orgs);
  }

  // ---------------- 专项目录 / 总览 / 台账 ----------------
  async specialTypes(): Promise<
    Array<{
      key: string;
      code: string;
      name: string;
      category: string;
      categoryName: string;
      route: string;
      priority: string;
      tagline: string;
    }>
  > {
    return SPECIAL_TYPES.map(t => ({
      key: t.key,
      code: t.code,
      name: t.name,
      category: t.category,
      categoryName: SPECIAL_CATEGORIES.find(c => c.key === t.category)?.name || t.category,
      route: resolveAuditRoute(`/audit/${t.key}`),
      priority: t.priority,
      tagline: t.tagline
    }));
  }

  async specialOverview(): Promise<Record<string, number>> {
    const m = metricsOverview();
    return {
      types: m.types,
      categories: m.categories,
      projectsTotal: m.projectsTotal,
      projectsActive: m.projectsActive,
      findingsTotal: m.findingsTotal,
      findingsOpen: m.findingsOpen,
      projectAmountWan: m.projectAmountWan,
      findingAmountWan: m.findingAmountWan,
      programRate: m.programRate,
      avgScore: m.avgScore
    };
  }

  async specialProjects(query?: AuditQuery): Promise<Array<Record<string, unknown>>> {
    let rows = metricsAllProjects().map(p => ({ ...p })) as Array<Record<string, unknown>>;
    if (query?.domain) rows = rows.filter(r => r.typeKey === query.domain || r.category === query.domain);
    if (query?.status) rows = rows.filter(r => r.status === query.status);
    if (query?.keyword)
      rows = rows.filter(r =>
        matchKeyword([String(r.name), String(r.id), String(r.org), String(r.code)], query.keyword)
      );
    if (query?.limit && query.limit > 0) rows = rows.slice(0, query.limit);
    return rows;
  }

  async specialFindings(query?: AuditQuery): Promise<Array<Record<string, unknown>>> {
    let rows = metricsAllFindings().map(f => ({ ...f })) as Array<Record<string, unknown>>;
    if (query?.domain) rows = rows.filter(r => r.typeKey === query.domain);
    if (query?.status) rows = rows.filter(r => r.status === query.status);
    if (query?.severity) rows = rows.filter(r => r.severity === query.severity);
    if (query?.unclosedOnly) rows = rows.filter(r => r.status !== 'CLOSED');
    if (query?.highRiskOnly) rows = rows.filter(r => r.severity === 'HIGH');
    if (query?.limit && query.limit > 0) rows = rows.slice(0, query.limit);
    return rows;
  }

  // ---------------- 5 个标杆分析数据聚合 ----------------
  async engOverrun(params: AuditQuery): Promise<Record<string, unknown>> {
    const threshold =
      typeof params.threshold === 'number' && Number.isFinite(params.threshold) ? params.threshold : 0.1;
    const idSet = params.projectIds && params.projectIds.length ? new Set(params.projectIds) : null;
    const scoped = ENG_PROJECTS.filter(p => !idSet || idSet.has(p.id) || idSet.has(p.code));
    const rows = scoped
      .map(p => {
        const rate = execRateOf(p);
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          org: p.org,
          estimateWan: p.estimateWan,
          approvedWan: p.approvedWan,
          submittedWan: p.submittedWan,
          execRate: round1(rate),
          overrunRate: round2(rate / 100 - 1),
          overrun: rate > 110
        };
      })
      .filter(r => r.overrunRate > threshold);
    const cost = sumCost(scoped);
    const visa = sumVisaHits(ENG_VISA_HITS);
    const snapshot = buildEngAiSnapshot();
    return { threshold, rows, cost, visa, checklist: ENG_CHECKLIST, snapshot, scope: idSet ? 'selected' : 'all' };
  }

  async econProfile(params: AuditQuery): Promise<Record<string, unknown>> {
    const leader =
      ECON_LEADERS.find(l => l.id === params.leaderId) ||
      ECON_LEADERS.find(l => l.name === params.leaderName) ||
      ECON_LEADERS[0];
    const decisions = ECON_DECISIONS.filter(d => d.leaderId === leader.id);
    const findings = ECON_FINDINGS.filter(f => f.leaderId === leader.id);
    const clues = ECON_CLUES.filter(c => c.leaderId === leader.id);
    const score = ECON_SCORES.find(s => s.leaderId === leader.id) || ECON_SCORES[0];
    const hitResult = validateDecisionList(decisions);
    const snapshot = buildEconAiSnapshot({
      leader,
      decisions,
      findings,
      clues,
      score,
      hitIndex: hitResult.byId
    });
    const responsibility = { DIRECT: 0, SUPERVISORY: 0, LEADER: 0 } as Record<string, number>;
    findings.forEach(f => {
      responsibility[f.responsibility] = (responsibility[f.responsibility] || 0) + 1;
    });
    return {
      leader,
      decisions,
      findings,
      clues,
      score,
      hits: hitResult.flat,
      highHits: hitResult.flat.filter((h: { level: string }) => h.level === 'HIGH'),
      responsibility,
      snapshot
    };
  }

  async itgc(params: AuditQuery): Promise<Record<string, unknown>> {
    const overview = itbOverview();
    let controls = itbStore.controls;
    if (params.controlIds && params.controlIds.length) {
      const ids = new Set(params.controlIds);
      controls = controls.filter(c => ids.has(c.id) || ids.has(c.code));
    }
    if (params.domain && params.domain !== 'it') {
      controls = controls.filter(c => c.domain === params.domain);
    }
    const evidenceItems = buildItEvidenceItems(controls.map(c => c.id));
    return { overview, controls, evidenceItems };
  }

  async overseasExposure(params: AuditQuery): Promise<Record<string, unknown>> {
    const rows = OVS_FX_EXPOSURES.filter(r => !params.currency || r.currency === params.currency).map(r => ({
      id: r.id,
      currency: r.currency,
      cnyRate: r.cnyRate,
      exposedForeign: r.exposedForeign,
      hedgedPct: r.hedgedPct,
      entity: r.entity,
      note: r.note,
      exposureCny: round2(fxExposureCny(r)),
      unhedgedCny: round2(fxUnhedgedCny(r))
    }));
    const totalExposure = round1(OVS_FX_EXPOSURES.reduce((s, r) => s + fxExposureCny(r), 0));
    const totalUnhedged = round1(OVS_FX_EXPOSURES.reduce((s, r) => s + fxUnhedgedCny(r), 0));
    const tax = taxStats();
    const compHits = OVS_COMPLIANCE.filter(c => c.result === 'HIT');
    const screeningAmount = round1(compHits.reduce((s, c) => s + c.amountWan, 0));
    const def = getSpecialType('special/overseas');
    const checklist = def ? buildOvsChecklist(def.programs) : [];
    const mt = metricsTypeStats('special/overseas');
    const aiResult = buildOvsAiResult(
      {
        projectAmountWan: mt.projectAmountWan,
        findingAmountWan: mt.findingAmountWan,
        projectCount: mt.projectsTotal,
        findingCount: mt.findingsTotal,
        programCount: mt.programsTotal,
        indicatorCount: def?.indicators.length ?? 0,
        basisCount: def?.basis.length ?? 0
      },
      checklist,
      new Date().toISOString()
    );
    return {
      rows,
      totals: {
        exposureWan: totalExposure,
        unhedgedWan: totalUnhedged,
        taxExposureWan: tax.exposureWan,
        taxRelatedWan: tax.relatedWan,
        screeningWan: screeningAmount,
        complianceHits: compHits.length,
        taxRisks: tax.total,
        taxHigh: tax.high,
        entities: OVS_ENTITIES.length
      },
      taxRisks: OVS_TAX_RISKS,
      complianceHits: compHits,
      checklist,
      aiResult
    };
  }

  async invPosteval(params: AuditQuery): Promise<Record<string, unknown>> {
    const idSet = params.projectIds && params.projectIds.length ? new Set(params.projectIds) : null;
    const projects = INV_PROJECTS.filter(p => !idSet || idSet.has(p.id) || idSet.has(p.code)).map(p => ({
      project: p,
      metrics: projectMetrics(p)
    }));
    const hits = INV_IMPAIRMENT_HITS.filter(h => !idSet || idSet.has(h.projectId));
    return { projects, hits, checklist: INV_CHECKLIST, evidence: INV_EVIDENCE };
  }
}

let demoRepository: DemoAuditRepository | null = null;

export function getDemoAuditRepository(): AuditRepository {
  if (!demoRepository) demoRepository = new DemoAuditRepository();
  return demoRepository;
}

/** 测试用：复位写状态、幂等键与审批轨迹（只读种子恢复初始） */
export function resetDemoAuditRepository(): void {
  if (demoRepository) demoRepository.reset();
  else demoRepository = new DemoAuditRepository();
}

export function getDefaultAuditRepository(): unknown {
  return getDemoAuditRepository();
}

/** 能力执行时解析仓库：优先使用 runtime 注入且满足端口的 ctx.repo，否则回退演示单例 */
export function resolveRepo(ctx?: CapabilityContext | null): AuditRepository {
  const candidate = ctx?.repo as Partial<AuditRepository> | undefined;
  if (candidate && typeof candidate.listFindings === 'function' && typeof candidate.createRemediation === 'function') {
    return candidate as AuditRepository;
  }
  return getDemoAuditRepository();
}

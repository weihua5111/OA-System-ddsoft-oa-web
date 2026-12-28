/**
 * 20261228-R2：AUDIT AI-NATIVE 4.0 W2 能力层统一数据源适配。
 *
 * 职责：把既有 GRC 演示库（demo/demo-data.json，旧页 demo/store.ts 同源）与
 * 各业务 ext 演示模块（专项指标/底稿证据/整改/合规/法规/组织/待办）适配为
 * capabilities 仓储记录形状。能力层不再维护 12/18/5 条私有小种子：
 * - risks 436 / controls 148 / rcms 3 / rcmItems 405 / categories 295 / assessments 64 / logs 50
 * - projects 249 / findings 331 / procedures 495（special-metrics 3.0 口径 + 46 类程序模板）
 * - workpapers 12 / evidences 13 / remediations 12 / obligations 10 / lawChanges 10 / orgs 11 / todos 8
 *
 * 约束：只读既有演示模块，不修改其状态；每次 buildUnifiedData() 返回全新适配对象，
 * 供 DemoAuditRepository.reset() 恢复能力层内存写态。
 */
import demoData from '../demo/demo-data.json';
import { metricsAllFindings, metricsAllProjects } from '../demo/ext/special-metrics';
import { SPECIAL_TYPES } from '../demo/ext/special-catalog';
import { workpaperState } from '../demo/ext/workpaper-ext';
import { remediationState } from '../demo/ext/remediation-ext';
import { complianceState } from '../demo/ext/compliance-core';
import { complianceOpsState } from '../demo/ext/compliance-ops';
import { grcCoreMainState } from '../demo/ext/grc-core-main';
import { grcCoreOpsState } from '../demo/ext/grc-core-ops';
import type {
  AuditApprovalRecord,
  AuditControlRecord,
  AuditEvidenceRecord,
  AuditFindingRecord,
  AuditObligationRecord,
  AuditOrgRecord,
  AuditProcedureRecord,
  AuditProjectRecord,
  AuditRegulationRecord,
  AuditRemediationRecord,
  AuditRiskRecord,
  AuditTaskRecord,
  AuditWorkpaperRecord,
  RiskLevelLite
} from './repository-types';

type RawRow = Record<string, unknown>;

interface RawGrcJson {
  categories: RawRow[];
  risks: RawRow[];
  controls: RawRow[];
  rcms: RawRow[];
  rcmItems: RawRow[];
  assessments: RawRow[];
  logs: RawRow[];
}

const rawGrc = demoData as unknown as RawGrcJson;

function s(v: unknown, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  const text = String(v);
  return text || fallback;
}

function n(v: unknown, fallback = 0): number {
  const num = Number(v);
  return Number.isFinite(num) ? num : fallback;
}

function levelOfScore(score: number): RiskLevelLite {
  if (score >= 15) return 'HIGH';
  if (score >= 8) return 'MID';
  return 'LOW';
}

function levelOfText(v: unknown): RiskLevelLite {
  const text = s(v).toUpperCase();
  if (text.includes('HIGH') || text.includes('MAJOR') || text.includes('LARGE') || text.includes('高') || text.includes('重大') || text.includes('较大')) {
    return 'HIGH';
  }
  if (text.includes('LOW') || text.includes('MINOR') || text.includes('低') || text.includes('一般')) return 'LOW';
  return 'MID';
}

const RISK_STATUS_MAP: Record<string, AuditRiskRecord['status']> = {
  ACTIVE: 'OPEN',
  OPEN: 'OPEN',
  ASSESSING: 'ASSESSING',
  MITIGATING: 'MITIGATING',
  CLOSED: 'CLOSED',
  ARCHIVED: 'CLOSED'
};

const CONTROL_TYPE_MAP: Record<string, string> = {
  PREVENT: '预防性控制',
  DETECT: '检查性控制',
  CORRECTIVE: '纠正性控制',
  DIRECTIVE: '指导性控制'
};

const CONTROL_MODE_MAP: Record<string, AuditControlRecord['executionMode']> = {
  MANUAL: '人工',
  AUTO: '系统',
  AUTOMATED: '系统',
  HYBRID: '混合',
  MIXED: '混合'
};

const CONTROL_EFFECT_MAP: Record<string, AuditControlRecord['effectiveness']> = {
  EFFECTIVE: 'EFFECTIVE',
  PARTIAL: 'PARTIAL',
  INEFFECTIVE: 'EXCEPTION',
  NONE: 'NA',
  NA: 'NA',
  EXCEPTION: 'EXCEPTION'
};

const EVIDENCE_STATUS_MAP: Record<string, AuditEvidenceRecord['status']> = {
  STORED: 'READY',
  ARCHIVED: 'READY',
  PENDING: 'PARTIAL',
  RETURNED: 'MISSING',
  READY: 'READY',
  PARTIAL: 'PARTIAL',
  MISSING: 'MISSING'
};

const WP_REVIEW_MAP: Record<string, AuditWorkpaperRecord['reviewStatus']> = {
  PENDING: 'DRAFT',
  REVIEWING: 'REVIEWING',
  REVIEWED: 'REVIEWED',
  RETURNED: 'DRAFT',
  APPROVED: 'REVIEWED',
  ARCHIVED: 'ARCHIVED'
};

const REMEDIATION_STATUS_MAP: Record<string, AuditRemediationRecord['status']> = {
  UNFIXED: 'PENDING',
  FIXING: 'IN_PROGRESS',
  OVERDUE: 'IN_PROGRESS',
  PENDING_ACCEPT: 'SUBMITTED',
  ACCEPTED: 'VERIFIED',
  CLOSED: 'CLOSED'
};

const OBLIGATION_STATUS_MAP: Record<string, AuditObligationRecord['status']> = {
  EFFECTIVE: 'EFFECTIVE',
  REPEALED: 'EXPIRED',
  UPDATING: 'PENDING_REVIEW'
};

const ORG_TYPE_MAP: Record<string, string> = {
  BOARD: '董事会',
  MANAGEMENT: '经营管理层',
  AUDIT_COMMITTEE: '审计委员会',
  SUPERVISORY: '监事会',
  HQ: '集团总部',
  SUBSIDIARY: '子企业',
  DEPT: '职能部门'
};

const TASK_STATUS_MAP: Record<string, AuditTaskRecord['status']> = {
  TODO: 'OPEN',
  DOING: 'DOING',
  DONE: 'DONE',
  OVERDUE: 'OVERDUE'
};

function buildCategoryNameMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const c of rawGrc.categories) map.set(s(c.id), s(c.name) || s(c.code));
  return map;
}

function adaptRisks(categoryNames: Map<string, string>): AuditRiskRecord[] {
  return rawGrc.risks.map(r => {
    const inherent = n(r.iL) * n(r.iI);
    const residual = n(r.rL) * n(r.rI);
    const dimension = categoryNames.get(s(r.categoryId)) || s(r.categoryId) || '未分类';
    const descParts = [r.cause, r.consequence, r.impactObject ? `影响对象：${r.impactObject}` : '']
      .map(x => s(x))
      .filter(Boolean);
    return {
      id: s(r.id),
      title: s(r.name, s(r.code)),
      dimension,
      level: levelOfScore(residual || inherent),
      inherentScore: inherent,
      residualScore: residual,
      owner: s(r.ownerName, '未指派'),
      orgId: s(r.orgName),
      status: RISK_STATUS_MAP[s(r.status)] || 'OPEN',
      description: descParts.join('；')
    };
  });
}

function adaptControls(): AuditControlRecord[] {
  const itemCountByControl = new Map<string, number>();
  for (const item of rawGrc.rcmItems) {
    const cid = s(item.controlId);
    if (cid) {
      itemCountByControl.set(cid, (itemCountByControl.get(cid) || 0) + 1);
    }
  }
  return rawGrc.controls.map(c => {
    const cid = s(c.id);
    const rcmCount = itemCountByControl.get(cid) || 0;
    return {
      id: cid,
      title: s(c.name, s(c.code)),
      domain: CONTROL_TYPE_MAP[s(c.controlType)] || s(c.controlType, '未分类控制'),
      executionMode: CONTROL_MODE_MAP[s(c.controlMode)] || '人工',
      effectiveness: CONTROL_EFFECT_MAP[s(c.operatingEffectiveness)] || 'NA',
      rcmMapping: rcmCount > 0 ? `RCM 明细 ${rcmCount} 项` : s(c.rcmId, '未映射 RCM'),
      owner: s(c.ownerName, '未指派'),
      process: s(c.systemName) || s(c.frequency, '控制活动')
    };
  });
}

function adaptProjects(): AuditProjectRecord[] {
  return metricsAllProjects().map(p => ({
    id: p.id,
    code: p.code,
    name: p.name,
    auditedOrg: p.org,
    leader: p.leader,
    period: p.period,
    status: p.status as AuditProjectRecord['status'],
    progress: n(p.progress),
    amountWan: n(p.amountWan),
    riskLevel: levelOfText(p.riskLevel),
    typeKey: p.typeKey
  }));
}

function adaptFindings(): AuditFindingRecord[] {
  return metricsAllFindings().map(f => ({
    id: f.id,
    title: f.title,
    category: f.category || f.typeName || '专项审计问题',
    severity: levelOfText(f.severity),
    amountWan: n(f.amountWan),
    status: f.status as AuditFindingRecord['status'],
    dueAt: f.dueDate,
    owner: f.owner,
    projectId: f.projectId,
    projectName: f.projectName,
    description: `${f.typeName || ''}；${f.title}`.trim(),
    basis: f.basis,
    source: 'SPECIAL'
  }));
}

function adaptProcedures(): AuditProcedureRecord[] {
  const rows: AuditProcedureRecord[] = [];
  for (const t of SPECIAL_TYPES) {
    const programs = (t as unknown as { programs?: Array<Record<string, unknown>> }).programs || [];
    programs.forEach((p, idx) => {
      rows.push({
        id: `${t.key}#${s(p.code) || idx + 1}`,
        projectId: t.key,
        code: s(p.code, `P-${String(idx + 1).padStart(2, '0')}`),
        objective: s(p.name, '审计程序'),
        steps: s(p.method, s(p.dataSource)),
        evidenceRequirement: s(p.dataSource, s(p.sample)),
        status: 'NOT_STARTED',
        executor: '专项审计组'
      });
    });
  }
  return rows;
}

function adaptEvidence(): AuditEvidenceRecord[] {
  return workpaperState.evidences.map(e => ({
    id: e.id,
    item: e.name,
    type: e.type,
    source: `${e.sourceUnit}；收集人 ${e.collector}；${e.collectDate}`,
    status: EVIDENCE_STATUS_MAP[e.status] || 'PARTIAL',
    projectId: e.projectId,
    findingId: e.findingIds && e.findingIds.length ? e.findingIds[0] : undefined,
    note: [e.description, e.matter ? `核验事项：${e.matter}` : ''].filter(Boolean).join('；')
  }));
}

function adaptWorkpapers(): AuditWorkpaperRecord[] {
  return workpaperState.workpapers.map(w => ({
    id: w.id,
    index: w.indexNo || w.code,
    title: w.name,
    projectId: w.projectId,
    reviewStatus: WP_REVIEW_MAP[w.reviewStatus] || 'DRAFT',
    version: 'V1.0',
    author: w.preparer,
    updatedAt: w.prepareDate
  }));
}

function adaptRemediations(): AuditRemediationRecord[] {
  return remediationState.issues.map(i => ({
    id: i.id,
    findingId: i.id,
    findingTitle: i.title,
    owner: `${i.owner}（${i.dept || i.unit}）`,
    dueAt: i.deadline,
    status: REMEDIATION_STATUS_MAP[i.status] || 'PENDING',
    measure: i.requirement || i.facts,
    created: false,
    createdAt: i.createdAt,
    timeline: (i.timeline || []).map(t => ({
      at: t.date,
      actor: t.operator,
      action: t.action,
      detail: t.action,
      objectId: i.id
    }))
  }));
}

function adaptObligations(): AuditObligationRecord[] {
  return complianceState.obligations.map(o => ({
    id: o.id,
    title: o.title,
    regulation: o.sourceName,
    clause: o.articleNo,
    scenario: `${o.sourceType}；责任部门 ${o.ownerDept}；复核周期 ${o.reviewCycle}`,
    ownerOrg: o.ownerDept,
    dueDate: o.effectiveDate,
    status: OBLIGATION_STATUS_MAP[o.effectiveStatus] || 'PENDING_REVIEW'
  }));
}

function adaptRegulations(): AuditRegulationRecord[] {
  const today = new Date().toISOString().slice(0, 10);
  return complianceState.laws.map(l => ({
    id: l.id,
    title: `${l.lawName}：${l.title}`,
    code: l.code,
    issuer: l.issuer,
    effectiveness: l.effectiveDate <= today ? 'EFFECTIVE' : 'DRAFT',
    clause: l.title,
    scenario: l.summary,
    keywords: [l.lawName, l.issuer, l.impactLevel, l.status].filter(Boolean)
  }));
}

function adaptOrgs(): AuditOrgRecord[] {
  return grcCoreMainState.orgs.map(o => ({
    id: o.id,
    name: o.name,
    sector: ORG_TYPE_MAP[o.type] || o.type,
    level: ORG_TYPE_MAP[o.type] || o.type,
    leader: o.people && o.people.length ? o.people[0].name : '',
    parent: o.parentId || undefined
  }));
}

function adaptTasks(): AuditTaskRecord[] {
  return grcCoreOpsState.todos.map(t => ({
    id: t.id,
    title: t.title,
    objectType: 'task' as AuditTaskRecord['objectType'],
    objectId: t.id,
    owner: t.source,
    status: TASK_STATUS_MAP[t.status] || 'OPEN',
    dueAt: t.dueDate,
    priority: levelOfText(t.priority)
  }));
}

export interface UnifiedData {
  risks: AuditRiskRecord[];
  controls: AuditControlRecord[];
  projects: AuditProjectRecord[];
  procedures: AuditProcedureRecord[];
  findings: AuditFindingRecord[];
  evidence: AuditEvidenceRecord[];
  workpapers: AuditWorkpaperRecord[];
  remediations: AuditRemediationRecord[];
  obligations: AuditObligationRecord[];
  regulations: AuditRegulationRecord[];
  orgs: AuditOrgRecord[];
  tasks: AuditTaskRecord[];
  approvals: AuditApprovalRecord[];
  /** GRC 原始快照（保留原 ID/字段，供 RCM/分类/评价/日志口径与 W7 覆盖矩阵读取） */
  categories: RawRow[];
  assessments: RawRow[];
  logs: RawRow[];
  rcmMatrices: RawRow[];
  rcmItems: RawRow[];
  reports: unknown[];
}

/** 从既有演示库与 ext 模块构建全新能力层数据集合（每次调用重新适配，写态可复位）。 */
export function buildUnifiedData(): UnifiedData {
  const categoryNames = buildCategoryNameMap();
  return {
    risks: adaptRisks(categoryNames),
    controls: adaptControls(),
    projects: adaptProjects(),
    procedures: adaptProcedures(),
    findings: adaptFindings(),
    evidence: adaptEvidence(),
    workpapers: adaptWorkpapers(),
    remediations: adaptRemediations(),
    obligations: adaptObligations(),
    regulations: adaptRegulations(),
    orgs: adaptOrgs(),
    tasks: adaptTasks(),
    // 审计审批单无独立既有数据源：仅承载能力层 WRITE 审批执行器产生的内存轨迹（见 createRemediation）
    approvals: [],
    categories: rawGrc.categories.map(r => ({ ...r })),
    assessments: rawGrc.assessments.map(r => ({ ...r })),
    logs: rawGrc.logs.map(r => ({ ...r })),
    rcmMatrices: rawGrc.rcms.map(r => ({ ...r })),
    rcmItems: rawGrc.rcmItems.map(r => ({ ...r })),
    reports: complianceOpsState.reports.map(r => ({ ...r }))
  };
}

/**
 * 20261226-chenweihua：审计作业规则扫描（演示态）——把规则引擎里「扫描型」规则对全部演示内存库跑一遍。
 * 不修改任何状态，只产出命中列表；供规则验收、后续 AI 诊断与质量看板复用。
 * 阻断型规则在各自内存库的写操作里直接 throw，见 rules-engine.ts 的 enforced 标注。
 */
import { assessWeightSum, monitorRows, planningState } from './planning-ext';
import { fieldworkGateMissing, projectState } from './project-ext';
import { workpaperState } from './workpaper-ext';
import { frState } from './finding-report';
import { remediationState } from './remediation-ext';
import {
  AUDIT_RULE_CATALOG,
  accountabilityTriggers,
  archiveChecklist,
  dateDiffDays,
  duplicateIssueCandidates,
  escalationLevelByOverdue,
  evidenceHash,
  findingC5Missing,
  measureEvidenceIssues,
  milestoneAlertOf,
  planEntryDateIssues,
  planHoursExceeded,
  remediationQualityScore,
  rotationOverdueObjects,
  sampleParamIssues,
  schemeMissing,
  todayStr,
  workpaperContradiction,
  workpaperDateIssue,
  workpaperElementMissing,
  workpaperIndexDuplicates,
  workpaperIsEmpty,
  workpaperNoEvidence
} from './rules-engine';
import type { WorkpaperLike } from './rules-engine';

export interface RuleHit {
  target: string;
  message: string;
}

export interface RuleScanItem {
  code: string;
  stage: string;
  title: string;
  checked: number;
  hits: RuleHit[];
}

function hit(code: string, checked: number, hits: RuleHit[]): RuleScanItem {
  const def = AUDIT_RULE_CATALOG.find(r => r.code === code);
  return {
    code,
    stage: def?.stage || '',
    title: def?.title || '',
    checked,
    hits
  };
}

/** 对当前演示内存库全量执行扫描型规则，返回逐条规则的扫描结果 */
export function scanAuditRules(): RuleScanItem[] {
  const today = todayStr();
  const out: RuleScanItem[] = [];

  // ---------- R-PLN-001 轮审到期必审对象（草稿/送审计划） ----------
  {
    const plans = planningState.plans.filter(p => p.status !== 'PUBLISHED');
    const hits: RuleHit[] = [];
    plans.forEach(p => {
      rotationOverdueObjects(
        planningState.objects,
        p.entries.map(e => e.objectId),
        p.year
      ).forEach(o => hits.push({ target: p.id, message: `必审对象「${o.name}」轮审到期未纳入 ${p.year} 年度计划` }));
    });
    out.push(hit('R-PLN-001', plans.length, hits));
  }

  // ---------- R-PLN-002 条目日期 / 工时超限 ----------
  {
    const plans = planningState.plans.filter(p => p.status !== 'PUBLISHED');
    const hits: RuleHit[] = [];
    plans.forEach(p => {
      planEntryDateIssues(p.entries).forEach(m => hits.push({ target: p.id, message: m }));
      const h = planHoursExceeded(p.entries, p.budgetHours);
      if (h.exceeded) hits.push({ target: p.id, message: `计划工时 ${h.total}h 超过上限 ${h.limit}h` });
    });
    out.push(hit('R-PLN-002', plans.length, hits));
  }

  // ---------- R-PLN-003 执行偏差 ----------
  {
    const rows = monitorRows();
    const hits = rows
      .filter(r => r.level !== 'OK')
      .map<RuleHit>(r => ({
        target: r.objectName,
        message: `进度 ${r.progress}%，工时偏差 ${r.deviationRate}%（${r.level === 'RED' ? '红色预警' : '黄色预警'}）`
      }));
    out.push(hit('R-PLN-003', rows.length, hits));
  }

  // ---------- R-PLN-004 评估权重合计 100% ----------
  {
    const sum = assessWeightSum();
    const hits: RuleHit[] = sum !== 100 ? [{ target: '风险评估权重', message: `当前合计 ${sum}%，应为 100%` }] : [];
    out.push(hit('R-PLN-004', 1, hits));
  }

  // ---------- R-SCH-001 方案要素 / 程序关联风险 ----------
  {
    const schemes = projectState.schemes.filter(s => s.approveStatus === 'DRAFT' || s.approveStatus === 'RETURNED');
    const hits: RuleHit[] = [];
    schemes.forEach(s => {
      const miss = schemeMissing({
        objective: s.objective,
        scope: s.scope,
        focus: s.focus,
        schedule: s.schedule,
        staffing: s.staffing
      });
      if (miss.length) hits.push({ target: s.id, message: `方案要素缺失：${miss.join('、')}` });
    });
    projectState.programs
      .filter(pg => !(pg.risk || '').trim())
      .forEach(pg => hits.push({ target: pg.code, message: `程序「${pg.name}」未关联风险` }));
    out.push(hit('R-SCH-001', schemes.length + projectState.programs.length, hits));
  }

  // ---------- R-PRJ-001 独立性声明 ----------
  {
    const projects = projectState.projects.filter(p => p.status !== 'TERMINATED' && p.status !== 'ARCHIVED');
    const hits: RuleHit[] = [];
    projects.forEach(p => {
      const miss = fieldworkGateMissing(p.id);
      if (miss.length) hits.push({ target: p.code, message: `未完成独立性/回避声明签署：${miss.join('、')}` });
    });
    out.push(hit('R-PRJ-001', projects.length, hits));
  }

  // ---------- R-PRJ-002 里程碑超期 ----------
  {
    const hits: RuleHit[] = [];
    projectState.milestones.forEach(m => {
      const res = milestoneAlertOf(m.planDate, m.actualDate || null, today);
      if (res.alert === 'OVER') {
        hits.push({ target: m.name, message: `逾期 ${res.delayDays} 天（${res.level || '提示'}）` });
      }
    });
    out.push(hit('R-PRJ-002', projectState.milestones.length, hits));
  }

  // ---------- R-SMP-001 抽样参数 ----------
  {
    const hits: RuleHit[] = [];
    projectState.samples.forEach(s => {
      const issues = sampleParamIssues({
        popSize: s.popSize,
        sampleSize: s.sampleSize,
        confidence: s.confidence,
        materiality: s.materiality,
        tolerable: s.tolerable
      });
      if (issues.length) hits.push({ target: s.code, message: issues.join('；') });
    });
    out.push(hit('R-SMP-001', projectState.samples.length, hits));
  }

  // ---------- R-WP-001 ~ 006 底稿 QA 扫描 ----------
  const wps = workpaperState.workpapers as unknown as WorkpaperLike[];
  {
    const hits: RuleHit[] = [];
    wps.forEach(w => {
      const miss = workpaperElementMissing(w);
      if (miss.length) hits.push({ target: w.code || '-', message: `要素缺失：${miss.join('、')}` });
    });
    out.push(hit('R-WP-001', wps.length, hits));
  }
  {
    const hits: RuleHit[] = [];
    wps.forEach(w => {
      if (workpaperIsEmpty(w)) hits.push({ target: w.code || '-', message: '空底稿（目标/过程/发现记录均为空）' });
    });
    out.push(hit('R-WP-002', wps.length, hits));
  }
  {
    const hits: RuleHit[] = [];
    wps.forEach(w => {
      const c = workpaperContradiction(w);
      if (c) hits.push({ target: w.code || '-', message: c });
    });
    out.push(hit('R-WP-003', wps.length, hits));
  }
  {
    const byProject = new Map<string, WorkpaperLike[]>();
    workpaperState.workpapers.forEach(w => {
      const list = byProject.get(w.projectId) || [];
      list.push(w as unknown as WorkpaperLike);
      byProject.set(w.projectId, list);
    });
    const hits: RuleHit[] = [];
    byProject.forEach((list, projectId) => {
      workpaperIndexDuplicates(list).forEach(idx => hits.push({ target: projectId, message: `索引号重复：${idx}` }));
    });
    out.push(hit('R-WP-004', byProject.size, hits));
  }
  {
    const hits: RuleHit[] = [];
    wps.forEach(w => {
      const issue = workpaperDateIssue(w, undefined, today);
      if (issue) hits.push({ target: w.code || '-', message: issue });
    });
    out.push(hit('R-WP-005', wps.length, hits));
  }
  {
    const hits: RuleHit[] = [];
    wps
      .filter(w => w.status !== 'ARCHIVED')
      .forEach(w => {
        if (workpaperNoEvidence(w)) hits.push({ target: w.code || '-', message: '未关联任何审计证据' });
      });
    out.push(hit('R-WP-006', wps.filter(w => w.status !== 'ARCHIVED').length, hits));
  }

  // ---------- R-WP-007 结构化公式合计（演示态底稿无公式单元格，登记为不适用） ----------
  out.push(hit('R-WP-007', 0, []));

  // ---------- R-EVD-001 / 002 证据 ----------
  {
    const hits: RuleHit[] = [];
    workpaperState.evidences.forEach(e => {
      if (!e.hash) return;
      const actual = evidenceHash([e.code, e.name, e.type, e.sourceUnit, e.collector, e.collectDate]);
      if (actual !== e.hash) hits.push({ target: e.code, message: '哈希与登记指纹不一致，疑被篡改' });
    });
    out.push(hit('R-EVD-001', workpaperState.evidences.filter(e => Boolean(e.hash)).length, hits));
  }
  {
    const stored = workpaperState.evidences.filter(e => e.status === 'STORED');
    const hits: RuleHit[] = [];
    stored.forEach(e => {
      if (!e.workpaperId && (!e.findingIds || !e.findingIds.length)) {
        hits.push({ target: e.code, message: '已入库证据未关联底稿或审计发现' });
      }
    });
    out.push(hit('R-EVD-002', stored.length, hits));
  }

  // ---------- R-PRJ-003 三级复核未全部通过 ----------
  {
    const inReview = frState.reports.filter(r => r.status === 'INTERNAL_REVIEW');
    const hits: RuleHit[] = [];
    inReview.forEach(r => {
      const rev = frState.reviews.find(x => x.reportId === r.id);
      if (!rev) {
        hits.push({ target: r.id, message: '内部审核中但无三级复核记录' });
        return;
      }
      const notApproved = rev.roles.filter(
        role => !rev.opinions.some(o => o.role === role && o.decision === 'APPROVE')
      );
      if (notApproved.length) hits.push({ target: r.id, message: `尚未通过：${notApproved.join('、')}` });
    });
    out.push(hit('R-PRJ-003', inReview.length, hits));
  }

  // ---------- R-PRJ-004 归档清单 ----------
  {
    const archivable = frState.archives.filter(a => ['PENDING', 'ORGANIZING', 'RETURNED'].includes(a.status));
    const hits: RuleHit[] = [];
    archivable.forEach(a => {
      const reportIssued = frState.reports.some(
        r => r.projectId === a.projectId && (r.status === 'ISSUED' || r.status === 'ARCHIVED')
      );
      const missing = archiveChecklist({ fileCount: a.fileCount, volumes: a.volumes, reportIssued })
        .filter(i => !i.pass)
        .map(i => i.label);
      if (missing.length) hits.push({ target: a.id, message: `归档清单缺项：${missing.join('、')}` });
    });
    out.push(hit('R-PRJ-004', archivable.length, hits));
  }

  // ---------- R-PRJ-005 审计发现 5C ----------
  {
    const open = frState.findings.filter(f => f.status === 'DRAFT' || f.status === 'PENDING_CONFIRM');
    const hits: RuleHit[] = [];
    open.forEach(f => {
      const miss = findingC5Missing({ ...f });
      if (miss.length) hits.push({ target: f.id, message: `5C 缺失：${miss.join('、')}` });
    });
    out.push(hit('R-PRJ-005', open.length, hits));
  }

  // ---------- R-PRJ-006 报告引用发现可对账 ----------
  {
    const hits: RuleHit[] = [];
    frState.reports.forEach(r => {
      if (!r.findingRefs || !r.findingRefs.length) {
        if (r.status !== 'DRAFT' && r.status !== 'WRITING')
          hits.push({ target: r.id, message: '报告未引用任何审计发现，金额无法对账' });
        return;
      }
      const missing = r.findingRefs.filter(id => !frState.findings.some(f => f.id === id));
      if (missing.length) hits.push({ target: r.id, message: `引用发现不存在：${missing.join('、')}` });
    });
    out.push(hit('R-PRJ-006', frState.reports.length, hits));
  }

  // ---------- R-REM-001 整改期限 ----------
  {
    const hits: RuleHit[] = [];
    remediationState.issues.forEach(i => {
      if (!i.deadline) hits.push({ target: i.id, message: '缺少整改期限' });
    });
    out.push(hit('R-REM-001', remediationState.issues.length, hits));
  }

  // ---------- R-REM-002 逾期分级 ----------
  {
    const open = remediationState.issues.filter(i => i.status !== 'CLOSED' && i.status !== 'ACCEPTED');
    const hits: RuleHit[] = [];
    open.forEach(i => {
      const overdue = Math.max(0, dateDiffDays(i.deadline, today));
      const level = escalationLevelByOverdue(overdue);
      if (overdue > 0 && level) hits.push({ target: i.id, message: `逾期 ${overdue} 天，应定级 ${level}` });
    });
    out.push(hit('R-REM-002', open.length, hits));
  }

  // ---------- R-REM-003 待验收问题的措施佐证 ----------
  {
    const pending = remediationState.issues.filter(i => i.status === 'PENDING_ACCEPT');
    const hits: RuleHit[] = [];
    pending.forEach(i => {
      const measures = remediationState.measures.filter(m => m.issueId === i.id);
      const issues = measureEvidenceIssues(measures);
      if (issues.length) hits.push({ target: i.id, message: issues.join('；') });
    });
    out.push(hit('R-REM-003', pending.length, hits));
  }

  // ---------- R-REM-004 虚假整改（事件型，静态扫描无命中） ----------
  out.push(hit('R-REM-004', 0, []));

  // ---------- R-REM-005 重复问题 12 个月 ----------
  {
    const hits: RuleHit[] = [];
    remediationState.issues.forEach(i => {
      const dups = duplicateIssueCandidates(
        remediationState.issues,
        { id: i.id, unit: i.unit, category: i.category },
        today
      );
      if (dups.length)
        hits.push({ target: i.id, message: `同单位同类别 12 个月内已有：${dups.map(d => d.id).join('、')}` });
    });
    out.push(hit('R-REM-005', remediationState.issues.length, hits));
  }

  // ---------- R-REM-006 问责触发 ----------
  {
    const open = remediationState.issues.filter(i => i.status !== 'CLOSED');
    const hits: RuleHit[] = [];
    open.forEach(i => {
      const overdue = Math.max(0, dateDiffDays(i.deadline, today));
      const dups = duplicateIssueCandidates(
        remediationState.issues,
        { id: i.id, unit: i.unit, category: i.category },
        today
      );
      const reasons = accountabilityTriggers({
        severity: i.severity,
        isDuplicate: dups.length > 0,
        falseRectify: false,
        overdueDays: overdue
      });
      if (reasons.length) hits.push({ target: i.id, message: `建议问责情形：${reasons.join('、')}` });
    });
    out.push(hit('R-REM-006', open.length, hits));
  }

  // ---------- R-REM-007 线索移送双人经办 ----------
  {
    const accepted = remediationState.clues.filter(c => c.status === 'ACCEPTED' || c.status === 'VERIFYING');
    const hits: RuleHit[] = [];
    accepted.forEach(c => {
      if (!c.handler.trim() || !c.handlerDept.trim() || c.handlerDept.trim() === '-') {
        hits.push({ target: c.id, message: '未明确承办人与承办部门，不得移送' });
      }
    });
    out.push(hit('R-REM-007', accepted.length, hits));
  }

  // ---------- R-REM-008 整改质量评分 ----------
  {
    const accepted = remediationState.issues.filter(i => i.status === 'ACCEPTED' || i.status === 'CLOSED');
    const hits: RuleHit[] = [];
    accepted.forEach(i => {
      const measures = remediationState.measures.filter(m => m.issueId === i.id);
      const filled = measures.filter(m => (m.measureText || '').trim().length > 0);
      const score = remediationQualityScore({
        measureCount: filled.length,
        measuresWithEvidence: filled.filter(m => m.attachments.length > 0).length,
        accepted: i.acceptance !== null && i.acceptance.result === '通过',
        isDuplicate:
          duplicateIssueCandidates(remediationState.issues, { id: i.id, unit: i.unit, category: i.category }, today)
            .length > 0
      });
      if (score < 60) hits.push({ target: i.id, message: `整改质量评分 ${score} 分，低于 60 分建议复核` });
    });
    out.push(hit('R-REM-008', accepted.length, hits));
  }

  return out;
}

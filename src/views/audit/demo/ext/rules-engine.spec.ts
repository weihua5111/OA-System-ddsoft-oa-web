/**
 * 20261226-chenweihua：审计作业规则引擎与演示态门禁单测。
 * 覆盖：规则纯函数口径 + 五个作业域演示内存库在关键节点的 R-规则拦截。
 */
import dayjs from 'dayjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUDIT_RULE_CATALOG,
  accountabilityTriggers,
  archiveChecklist,
  duplicateIssueCandidates,
  escalationLevelByOverdue,
  evidenceHash,
  findingC5Missing,
  higherEscLevel,
  independenceMissing,
  measureEvidenceIssues,
  milestoneAlertOf,
  planEntryDateIssues,
  planHoursExceeded,
  remediationDefaultDays,
  remediationQualityScore,
  rotationOverdueObjects,
  rotationYears,
  sampleParamIssues,
  schemeMissing,
  workpaperContradiction,
  workpaperDateIssue,
  workpaperElementMissing,
  workpaperIndexDuplicates,
  workpaperIsEmpty,
  workpaperNoEvidence
} from './rules-engine';
import { editorSaveEntries, planCreate, planSubmitReview, planningState, resetPlanningDemo } from './planning-ext';
import {
  fieldworkGateMissing,
  memberAdd,
  milestoneAdvance,
  milestoneCreate,
  programCreate,
  projectState,
  resetProjectDemo,
  sampleCreate,
  schemeApprove,
  schemeSave,
  schemeSubmit
} from './project-ext';
import {
  evidenceConfirm,
  evidenceCreate,
  evidenceVerifyHash,
  resetWorkpaperDemo,
  workpaperApprove,
  workpaperState,
  workpaperSubmitReview
} from './workpaper-ext';
import {
  archiveSubmit,
  findingConfirm,
  frState,
  reportCreate,
  reportSaveDraft,
  reportSubmitReview,
  resetFindingReportDemo,
  reviewAddOpinion,
  reviewToggleCheck
} from './finding-report';
import {
  clueCreate,
  clueTransfer,
  escalationCreate,
  evidenceAdd,
  issueCreate,
  issueDispatch,
  measureUpdate,
  remediationState,
  remedySubmitAcceptance,
  remedyVerify,
  resetRemediationDemo
} from './remediation-ext';
import { scanAuditRules } from './rules-scan';

const zeroDays = (n: number) => dayjs().add(n, 'day').format('YYYY-MM-DD');

describe('规则目录', () => {
  it('规则编号唯一且覆盖计划/准备/实施/报告/归档/整改六个阶段', () => {
    const codes = AUDIT_RULE_CATALOG.map(r => r.code);
    expect(new Set(codes).size).toBe(codes.length);
    const stages = new Set(AUDIT_RULE_CATALOG.map(r => r.stage));
    ['计划', '准备', '实施', '报告', '归档', '整改'].forEach(s => expect(stages.has(s as never)).toBe(true));
  });
});

describe('规则纯函数口径', () => {
  it('R-PLN-001 轮审周期与到期必审对象', () => {
    expect(rotationYears('D')).toBe(2);
    expect(rotationYears('C')).toBe(2);
    expect(rotationYears('B')).toBe(3);
    expect(rotationYears('A')).toBe(5);
    const objs = [
      { id: 'O1', name: '到期D级', grade: 'D', lastAuditDate: '2024-01-01', required: true },
      { id: 'O2', name: '未到期B级', grade: 'B', lastAuditDate: '2025-06-01', required: true },
      { id: 'O3', name: '非必审', grade: 'D', lastAuditDate: '2020-01-01', required: false },
      { id: 'O4', name: '从未审计', grade: 'A', lastAuditDate: '', required: true }
    ];
    const overdue = rotationOverdueObjects(objs, [], 2026).map(o => o.id);
    expect(overdue).toEqual(['O1', 'O4']);
    // 已纳入计划的不再命中
    expect(rotationOverdueObjects(objs, ['O1', 'O4'], 2026)).toEqual([]);
  });

  it('R-PLN-002 计划工时 110% 上限与日期逻辑', () => {
    expect(planHoursExceeded([{ planHours: 100 }], 100).exceeded).toBe(false);
    expect(planHoursExceeded([{ planHours: 111 }], 100).exceeded).toBe(true);
    expect(planHoursExceeded([{ planHours: 120 }], 0).exceeded).toBe(false);
    const issues = planEntryDateIssues([
      { objectName: '甲', startDate: '2026-03-01', endDate: '2026-02-01' },
      { objectName: '乙', startDate: '', endDate: '' }
    ]);
    expect(issues.length).toBe(2);
    expect(issues[0]).toContain('甲');
    expect(issues[1]).toContain('乙');
  });

  it('R-SCH-001 方案必填要素', () => {
    expect(schemeMissing({ objective: 'a', scope: 'b', focus: 'c', schedule: 'd', staffing: 'e' })).toEqual([]);
    expect(schemeMissing({ objective: 'a', scope: ' ', focus: '', schedule: 'd', staffing: 'e' })).toEqual([
      '审计范围',
      '审计重点'
    ]);
    expect(schemeMissing(null).length).toBe(5);
  });

  it('R-PRJ-001 独立性声明缺失成员', () => {
    const members = [
      { name: '甲', status: 'ACTIVE' },
      { name: '乙', status: 'ACTIVE' },
      { name: '丙', status: 'ACTIVE' },
      { name: '丁', status: 'REMOVED' }
    ];
    const decls = [
      { memberName: '甲', reviewStatus: 'PASSED' },
      { memberName: '乙', reviewStatus: 'AVOIDED' },
      { memberName: '丙', reviewStatus: 'PENDING_REVIEW' }
    ];
    expect(independenceMissing(members, decls)).toEqual(['丙']);
  });

  it('R-PRJ-002 里程碑超期自动定级', () => {
    const today = '2026-06-01';
    expect(milestoneAlertOf('2026-04-20', '', today)).toMatchObject({ alert: 'OVER', delayDays: 42, level: '严重' });
    expect(milestoneAlertOf('2026-05-12', '', today)).toMatchObject({ alert: 'OVER', delayDays: 20, level: '警告' });
    expect(milestoneAlertOf('2026-05-22', '', today)).toMatchObject({ alert: 'OVER', delayDays: 10, level: '提示' });
    expect(milestoneAlertOf('2026-06-05', '', today)).toMatchObject({ alert: 'NEAR', delayDays: 0 });
    expect(milestoneAlertOf('2026-06-20', '', today)).toMatchObject({ alert: 'NONE' });
    // 已达成但晚于计划日同样判超期
    expect(milestoneAlertOf('2026-05-01', '2026-05-10', today)).toMatchObject({ alert: 'OVER', delayDays: 9 });
    expect(milestoneAlertOf('2026-05-01', '2026-04-28', today)).toMatchObject({ alert: 'NONE' });
  });

  it('R-PRJ-005 5C 要素完整性', () => {
    expect(findingC5Missing({ facts: 'f', basis: 'b', cause: 'c', impact: 'i', suggestion: 's' })).toEqual([]);
    expect(findingC5Missing({ facts: 'f', basis: 'b', cause: '', impact: 'i', suggestion: ' ' })).toEqual([
      '原因（Cause）',
      '建议（Corrective）'
    ]);
  });

  it('R-PRJ-004 归档清单', () => {
    expect(archiveChecklist({ fileCount: 3, volumes: 1, reportIssued: true }).every(i => i.pass)).toBe(true);
    const miss = archiveChecklist({ fileCount: 0, volumes: 1, reportIssued: false })
      .filter(i => !i.pass)
      .map(i => i.key);
    expect(miss).toEqual(['fileCount', 'report']);
  });

  it('R-SMP-001 抽样参数合法性', () => {
    const ok = { popSize: 100, sampleSize: 25, confidence: 95, materiality: 100, tolerable: 50 };
    expect(sampleParamIssues(ok)).toEqual([]);
    expect(sampleParamIssues({ ...ok, sampleSize: 200 }).join()).toContain('样本量不得超过总体规模');
    expect(sampleParamIssues({ ...ok, materiality: 0, tolerable: 10 }).join()).toContain('重要性水平须大于 0');
    expect(sampleParamIssues({ ...ok, tolerable: 200 }).join()).toContain('可容忍误差不得超过重要性水平');
    expect(sampleParamIssues({ ...ok, confidence: 100 }).join()).toContain('置信水平须在 0–100 之间');
  });

  it('R-WP / R-EVD 底稿与证据规则', () => {
    const wp = {
      preparer: '张三',
      prepareDate: '2026-05-01',
      conclusionText: '控制有效',
      records: [{ content: '抽查 20 份合同' }],
      objective: '验证审批控制',
      procedureRecord: '抽查',
      findings: '',
      conclusion: 'SATISFIED',
      indexNo: 'A-01',
      evidenceIds: []
    };
    expect(workpaperElementMissing(wp)).toEqual([]);
    expect(workpaperElementMissing({ ...wp, conclusionText: ' ', records: [] }).join()).toContain('审计结论');
    expect(workpaperIsEmpty(wp)).toBe(false);
    expect(workpaperIsEmpty({ objective: '', procedureRecord: '', findings: '', records: [{ content: '' }] })).toBe(
      true
    );
    expect(workpaperContradiction({ ...wp, conclusion: 'UNSATISFIED', findings: '' })).toContain('不满足');
    expect(workpaperContradiction({ ...wp, findings: '发现 3 笔例外' })).toContain('例外');
    expect(workpaperIndexDuplicates([wp, { ...wp }, { ...wp, indexNo: 'A-02' }])).toEqual(['A-01']);
    expect(workpaperDateIssue(wp, undefined, '2026-06-01')).toBeNull();
    expect(workpaperDateIssue(wp, undefined, '2026-04-01')).toContain('晚于当前日期');
    expect(workpaperDateIssue(wp, '2026-05-10', '2026-06-01')).toBeNull();
    expect(workpaperDateIssue({ ...wp, prepareDate: '2026-05-10' }, '2026-05-01', '2026-06-01')).toContain(
      '复核日期早于编制日期'
    );
    expect(workpaperNoEvidence(wp)).toBe(true);
    expect(workpaperNoEvidence({ ...wp, evidenceIds: ['E1'] })).toBe(false);
    // 哈希确定性：同输入同结果，改动任一要素即变化
    const h1 = evidenceHash(['EVD-1', '合同', 'CONTRACT', '财务部', '张三', '2026-05-01']);
    const h2 = evidenceHash(['EVD-1', '合同', 'CONTRACT', '财务部', '张三', '2026-05-01']);
    const h3 = evidenceHash(['EVD-1', '合同(改)', 'CONTRACT', '财务部', '张三', '2026-05-01']);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1.startsWith('EVDH-')).toBe(true);
  });

  it('R-REM 整改与问责规则', () => {
    expect(remediationDefaultDays('MAJOR')).toBe(90);
    expect(remediationDefaultDays('LARGER')).toBe(60);
    expect(remediationDefaultDays('NORMAL')).toBe(30);
    expect(remediationDefaultDays(undefined)).toBe(30);
    expect(escalationLevelByOverdue(0)).toBeNull();
    expect(escalationLevelByOverdue(1)).toBe('LEVEL1');
    expect(escalationLevelByOverdue(15)).toBe('LEVEL2');
    expect(escalationLevelByOverdue(30)).toBe('LEVEL3');
    expect(escalationLevelByOverdue(60)).toBe('LEVEL4');
    expect(higherEscLevel('LEVEL1', 'LEVEL3')).toBe('LEVEL3');
    expect(higherEscLevel('LEVEL4', 'LEVEL2')).toBe('LEVEL4');
    expect(higherEscLevel('LEVEL2', null)).toBe('LEVEL2');
    expect(measureEvidenceIssues([{ measureText: '完善制度', attachments: [] }])[0]).toContain('尚无佐证材料');
    expect(measureEvidenceIssues([{ measureText: ' ', attachments: [] }])).toEqual(['尚未填报任何整改措施']);
    expect(measureEvidenceIssues([{ measureText: '完善制度', attachments: ['a.pdf'] }])).toEqual([]);

    const issues = [
      { id: 'I1', unit: '财务部', category: '合同', createdAt: zeroDays(-100), status: 'CLOSED' },
      { id: 'I2', unit: '财务部', category: '合同', createdAt: zeroDays(-400), status: 'CLOSED' },
      { id: 'I3', unit: '采购部', category: '合同', createdAt: zeroDays(-30), status: 'CLOSED' }
    ];
    const dups = duplicateIssueCandidates(issues, { id: 'I0', unit: '财务部', category: '合同' });
    expect(dups.map(d => d.id)).toEqual(['I1']);
    expect(
      accountabilityTriggers({ severity: 'MAJOR', isDuplicate: true, falseRectify: true, overdueDays: 61 })
    ).toEqual(['重大问题', '重复问题', '虚假整改', '逾期 60 天']);
    expect(accountabilityTriggers({ severity: 'NORMAL', overdueDays: 10 })).toEqual([]);
    expect(
      remediationQualityScore({ measureCount: 2, measuresWithEvidence: 2, accepted: true, isDuplicate: false })
    ).toBe(100);
    expect(
      remediationQualityScore({ measureCount: 2, measuresWithEvidence: 0, accepted: false, isDuplicate: true })
    ).toBe(15);
  });
});

describe('演示内存库门禁', () => {
  beforeEach(() => {
    resetPlanningDemo();
    resetProjectDemo();
    resetWorkpaperDemo();
    resetFindingReportDemo();
    resetRemediationDemo();
  });

  it('计划：工时超 110% 拦截，轮审到期必审对象未纳入拦截，补齐后放行', () => {
    const obj = planningState.objects[0];
    // 2021 年度：所有对象上次审计都在 2025 年，无轮审到期对象，只验证 R-PLN-002
    const planId = planCreate({ year: 2021, title: '测试年度计划', budgetHours: 100, remark: '' });
    expect(() =>
      editorSaveEntries(planId, [
        {
          objectId: obj.id,
          projectType: '常规审计',
          planHours: 120,
          startDate: '2021-03-01',
          endDate: '2021-04-01',
          team: '审计一组'
        }
      ])
    ).toThrow(/R-PLN-002/);

    // 日期倒挂同样拦截
    expect(() =>
      editorSaveEntries(planId, [
        {
          objectId: obj.id,
          projectType: '常规审计',
          planHours: 50,
          startDate: '2021-04-01',
          endDate: '2021-03-01',
          team: '审计一组'
        }
      ])
    ).toThrow(/R-PLN-002/);

    // 工时合规即可送审
    editorSaveEntries(planId, [
      {
        objectId: obj.id,
        projectType: '常规审计',
        planHours: 50,
        startDate: '2021-03-01',
        endDate: '2021-04-01',
        team: '审计一组'
      }
    ]);
    planSubmitReview(planId);
    expect(planningState.plans.find(p => p.id === planId)?.status).toBe('REVIEWING');

    // 找一个存在轮审到期必审对象的年度（按演示种子数据动态探测）：未纳入即被 R-PLN-001 拦截
    const year = [2026, 2027, 2028].find(y => rotationOverdueObjects(planningState.objects, [], y).length > 0)!;
    const overdue = rotationOverdueObjects(planningState.objects, [], year);
    expect(overdue.length).toBeGreaterThan(0);
    const planDue = planCreate({ year, title: `${year} 测试计划`, budgetHours: 5000, remark: '' });
    const nonOverdue = planningState.objects.find(o => !overdue.some(x => x.id === o.id))!;
    editorSaveEntries(planDue, [
      {
        objectId: nonOverdue.id,
        projectType: '常规审计',
        planHours: 10,
        startDate: `${year}-03-01`,
        endDate: `${year}-04-01`,
        team: '审计一组'
      }
    ]);
    expect(() => planSubmitReview(planDue)).toThrow(/R-PLN-001/);
    editorSaveEntries(
      planDue,
      overdue.map(o => ({
        objectId: o.id,
        projectType: '常规审计',
        planHours: 10,
        startDate: `${year}-03-01`,
        endDate: `${year}-12-01`,
        team: '审计一组'
      }))
    );
    planSubmitReview(planDue);
    expect(planningState.plans.find(p => p.id === planDue)?.status).toBe('REVIEWING');
  });

  it('项目：方案要素/程序关联风险/独立性/抽样/里程碑规则拦截与自动定级', () => {
    const pid = 'PRJ-2026-01';
    const schemeId = schemeSave({
      projectId: pid,
      version: 'V9.0',
      objective: '验证资金支付内控有效性',
      scope: '',
      focus: '',
      schedule: '',
      staffing: '',
      note: ''
    });
    expect(() => schemeSubmit(schemeId)).toThrow(/R-SCH-001/);

    expect(() =>
      programCreate({ projectId: pid, name: '无风险程序', objective: '', risk: '', type: 'INQUIRE', executor: '张三' })
    ).toThrow(/R-SCH-001/);

    // 新增一名未签独立性声明的成员 → 方案批准被 R-PRJ-001 拦截
    memberAdd(pid, { name: '规则测试员', empNo: 'T-99999', dept: '审计一部', role: 'AUDITOR', section: '', hours: 8 });
    expect(fieldworkGateMissing(pid)).toContain('规则测试员');
    const fullScheme = schemeSave({
      projectId: pid,
      version: 'V9.1',
      objective: '验证资金支付内控有效性',
      scope: '2026 年度全部资金支付',
      focus: '大额支付审批',
      schedule: '2026-11-01 至 2026-11-30',
      staffing: '主审 1 人、组员 2 人',
      note: ''
    });
    schemeSubmit(fullScheme);
    expect(() => schemeApprove(fullScheme, '同意')).toThrow(/R-PRJ-001/);

    // 抽样参数
    expect(() =>
      sampleCreate({
        projectId: pid,
        population: '付款凭证',
        popSize: 100,
        popAmount: 100000,
        method: 'RANDOM',
        sampleSize: 20,
        confidence: 95,
        materiality: 0,
        tolerable: 10,
        programCode: 'P-01'
      })
    ).toThrow(/R-SMP-001/);
    expect(
      sampleCreate({
        projectId: pid,
        population: '付款凭证',
        popSize: 100,
        popAmount: 100000,
        method: 'RANDOM',
        sampleSize: 20,
        confidence: 95,
        materiality: 100,
        tolerable: 50,
        programCode: 'P-01'
      })
    ).toBeTruthy();

    // 里程碑：计划日期在 40 天前且未达成 → 自动判 OVER
    const msId = milestoneCreate({
      projectId: pid,
      name: '规则测试里程碑',
      planDate: zeroDays(-40),
      owner: '张伟'
    });
    milestoneAdvance(msId, { actualDate: '', status: 'DELAYED', alert: 'NONE' });
    const ms = projectState.milestones.find(m => m.id === msId)!;
    expect(ms.alert).toBe('OVER');
  });

  it('底稿与证据：要素/空底稿/复核门禁与证据哈希篡改检测', () => {
    const w = workpaperState.workpapers.find(x => x.records.length > 0 && x.status !== 'ARCHIVED')!;
    expect(w).toBeTruthy();
    const original = { ...w, records: w.records.map(r => ({ ...r })) };
    const restore = () => Object.assign(w, original, { records: original.records.map(r => ({ ...r })) });

    // R-WP-001：结论说明被清空不可提交
    w.conclusionText = '';
    expect(() => workpaperSubmitReview(w.id)).toThrow(/R-WP-001/);
    restore();

    // R-WP-001：复核通过同样要求要素齐全
    w.reviewStatus = 'REVIEWING';
    w.conclusionText = '  ';
    expect(() => workpaperApprove(w.id, '同意')).toThrow(/R-WP-001/);
    restore();

    // R-WP-002：空底稿
    w.objective = '';
    w.procedureRecord = '';
    w.findings = '';
    w.records = [{ id: 'r-empty', date: '', operator: '', content: ' ' }];
    expect(() => workpaperSubmitReview(w.id)).toThrow(/R-WP-002/);
    restore();

    // R-EVD-001：新建证据生成指纹，被篡改后确认入库被拦截
    const level = workpaperState.evidences[0]?.level || 'PRIMARY';
    const evdId = evidenceCreate({
      name: '规则测试合同',
      type: 'CONTRACT',
      projectId: 'PRJ-2026-01',
      workpaperId: w.id,
      sourceUnit: '财务部',
      collector: '张三',
      level: level as never,
      description: '',
      matter: ''
    });
    const evd = workpaperState.evidences.find(e => e.id === evdId)!;
    expect(evd.hash?.startsWith('EVDH-')).toBe(true);
    expect(evidenceVerifyHash(evdId).ok).toBe(true);
    evd.name = '被篡改的合同';
    expect(evidenceVerifyHash(evdId).ok).toBe(false);
    expect(() => evidenceConfirm(evdId)).toThrow(/R-EVD-001/);
    evd.name = '规则测试合同';
    expect(() => evidenceConfirm(evdId)).not.toThrow();
  });

  it('发现与报告：5C 完整性、终审不得流转、三级复核未全通过不得签发', () => {
    const fid = frState.findings.find(f => f.status === 'PENDING_CONFIRM' || f.status === 'DRAFT')?.id;
    expect(fid).toBeTruthy();
    const f = frState.findings.find(x => x.id === fid)!;
    const saved = { ...f };
    f.impact = '';
    f.status = 'PENDING_CONFIRM';
    expect(() => findingConfirm(f.id)).toThrow(/R-PRJ-005/);
    Object.assign(f, saved, {
      impact: '存在合规风险',
      cause: '审批流于形式',
      suggestion: '完善审批',
      basis: '内控制度',
      facts: '抽查发现越权支付'
    });
    f.status = 'PENDING_CONFIRM';
    expect(() => findingConfirm(f.id)).not.toThrow();

    // 报告三级复核：全部勾选检查清单，前两级通过，终审不得 NEXT、通过后签发
    const rid = reportCreate({
      title: '规则测试审计报告',
      type: '正式审计报告',
      orgName: '测试单位',
      author: '测试员'
    });
    reportSaveDraft(rid);
    reportSubmitReview(rid);
    const rev = frState.reviews.find(r => r.reportId === rid)!;
    rev.checklist.forEach(c => {
      if (!c.checked) reviewToggleCheck(rid, c.key);
    });
    reviewAddOpinion(rid, '一级复核通过', 'APPROVE');
    reviewAddOpinion(rid, '二级复核通过', 'APPROVE');
    expect(() => reviewAddOpinion(rid, '转下一级', 'NEXT')).toThrow(/R-PRJ-003/);
    reviewAddOpinion(rid, '终审通过', 'APPROVE');
    expect(frState.reports.find(r => r.id === rid)?.status).toBe('ISSUED');
  });

  it('归档：清单缺项阻断', () => {
    const arc = frState.archives.find(a => ['PENDING', 'ORGANIZING', 'RETURNED'].includes(a.status))!;
    expect(arc).toBeTruthy();
    const saved = { ...arc };
    arc.fileCount = 0;
    expect(() => archiveSubmit(arc.id)).toThrow(/R-PRJ-004/);
    arc.fileCount = 3;
    arc.volumes = 0;
    expect(() => archiveSubmit(arc.id)).toThrow(/R-PRJ-004/);
    Object.assign(arc, saved, { status: 'ORGANIZING', fileCount: 3, volumes: 1, projectId: 'PRJ-NOT-EXIST' });
    expect(() => archiveSubmit(arc.id)).toThrow(/R-PRJ-004/);
  });

  it('整改：默认期限、佐证缺失拦截、逾期自动定级、虚假整改重开并生成问责草稿、线索移送双人经办', () => {
    const base = {
      title: '规则测试问题',
      source: 'AUDIT',
      unit: '测试事业部',
      category: '规则测试类',
      severity: 'MAJOR',
      amount: 1000,
      owner: '张三',
      dept: '财务部',
      deadline: '',
      facts: 'f',
      basis: 'b',
      requirement: 'r'
    };
    // R-REM-001：重大默认 90 天；指定过去日期被拦截
    const id = issueCreate(base);
    expect(remediationState.issues.find(i => i.id === id)?.deadline).toBe(zeroDays(90));
    expect(() => issueCreate({ ...base, title: '过去期限', deadline: zeroDays(-5) })).toThrow(/R-REM-001/);

    // 下发 → 填报措施 → 新增一条无佐证的措施 → 提交验收被 R-REM-003 拦截
    issueDispatch(id);
    const measure = remediationState.measures.find(m => m.issueId === id)!;
    measureUpdate(measure.id, { measureText: '修订审批制度', progressNote: '已完成' });
    expect(() => measureUpdate(measure.id, { measureText: ' ', progressNote: '' })).toThrow(/R-REM-003/);
    remediationState.measures.push({
      id: 'MSR-TEST-02',
      issueId: id,
      measureText: '上线系统控制',
      progressNote: '',
      attachments: [],
      status: 'MEASURE_SUBMITTED',
      updatedAt: ''
    });
    // 佐证挂在第一条措施上（问题级同步可见），第二条措施仍缺佐证 → 提交验收被 R-REM-003 拦截
    evidenceAdd(id, '审批制度.pdf');
    expect(() => remedySubmitAcceptance(id)).toThrow(/R-REM-003/);
    expect(() => remedySubmitAcceptance(id)).toThrow(/措施 2/);
    remediationState.measures.find(m => m.id === 'MSR-TEST-02')!.attachments.push('系统截图.png');
    remedySubmitAcceptance(id);
    expect(remediationState.issues.find(i => i.id === id)?.status).toBe('PENDING_ACCEPT');

    // R-REM-002：逾期 40 天的问题，人工定 LEVEL1 仍被抬升到 LEVEL3
    const overdueId = issueCreate({ ...base, title: '逾期问题', category: '逾期类', deadline: zeroDays(40) });
    const issueOverdue = remediationState.issues.find(i => i.id === overdueId)!;
    issueOverdue.deadline = zeroDays(-40);
    const escId = escalationCreate({ issueId: overdueId, level: 'LEVEL1', reason: '逾期未整改', deadline: '' });
    expect(remediationState.escalations.find(e => e.id === escId)?.level).toBe('LEVEL3');

    // R-REM-004：虚假整改 → 重开 + 生成问责草稿
    Object.assign(issueOverdue, { status: 'ACCEPTED', progress: 100 });
    const accBefore = remediationState.accountabilities.length;
    remedyVerify(overdueId, '虚假整改', '系统截图与现场不符');
    const reopened = remediationState.issues.find(i => i.id === overdueId)!;
    expect(reopened.status).toBe('FIXING');
    expect(remediationState.accountabilities.length).toBe(accBefore + 1);
    expect(reopened.accountabilityNo).toBeTruthy();

    // R-REM-007：未明确承办人的已受理线索不得移送
    const clueId = clueCreate({
      title: '规则测试线索',
      source: 'AUDIT',
      involvedUnit: '测试事业部',
      involvedPerson: '李四',
      category: '利益输送',
      amount: 5000,
      importance: 'IMPORTANT'
    });
    const clue = remediationState.clues.find(c => c.id === clueId)!;
    clue.status = 'ACCEPTED';
    expect(() => clueTransfer(clueId, '转纪委')).toThrow(/R-REM-007/);
  });

  it('整库规则扫描可执行且每条规则都有结果项', () => {
    const items = scanAuditRules();
    expect(items.length).toBe(AUDIT_RULE_CATALOG.length);
    expect(items.map(i => i.code)).toEqual(AUDIT_RULE_CATALOG.map(r => r.code));
    items.forEach(i => {
      expect(typeof i.checked).toBe('number');
      expect(Array.isArray(i.hits)).toBe(true);
    });
    // 扫描不改变任何演示状态
    const snapshot = JSON.stringify({
      plans: planningState.plans.length,
      issues: remediationState.issues.length
    });
    scanAuditRules();
    expect(JSON.stringify({ plans: planningState.plans.length, issues: remediationState.issues.length })).toBe(
      snapshot
    );
  });
});

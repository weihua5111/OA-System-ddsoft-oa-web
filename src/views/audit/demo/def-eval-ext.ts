/**
 * 20261225-chenweihua：W1 后半 缺陷认定 / 评价报告 / 外部协同 演示内存库（reactive）。
 * 数据源：./data/def-eval-ext.json（与后端种子同源同 id）；演示态新增 / 审批 / 措施 / 验证 / 关闭 /
 * 升级 / 转化 / 报告生成复核签发 / 授权撤销 / 发现转台账等操作实时改写本内存库，resetDefEvalExtDemo() 复位。
 * 口径对齐后端服务：定级 R-DEF-001、整改时限 R-DEF-002、结论 R-EVL-001、授权有效性 R-EXT-001。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type {
  AccessCheckCmd,
  AccessCmd,
  AccessExpireScanResult,
  AccessPage,
  AccessQuery,
  ActionVerifyCmd,
  CertControl,
  Certification,
  Deficiency,
  DeficiencyAction,
  DeficiencyActionCmd,
  DeficiencyCandidate,
  DeficiencyCertifyCmd,
  DeficiencyCmd,
  DeficiencyDetail,
  DeficiencyGradeCmd,
  DeficiencyGradeResult,
  DeficiencyPage,
  DeficiencyQuery,
  EvaluationCmd,
  EvaluationDetail,
  EvaluationQuery,
  EvaluationReconcile,
  EvaluationReport,
  EvaluationReportPage,
  EvaluationSection,
  EvaluationSectionCmd,
  ExternalAccess,
  ExternalFinding,
  ExternalRequest,
  FindingCmd,
  FindingPage,
  FindingQuery,
  FindingStatusCmd,
  RequestPage,
  ReviewCmd
} from '../types/def-eval-ext';
import type { PageData } from '../types';
import raw from './data/def-eval-ext.json';

interface SeedShape {
  deficiency: Array<Record<string, unknown>>;
  deficiencyActions: Array<Record<string, unknown>>;
  certifications: Array<Record<string, unknown>>;
  certControls: Array<Record<string, unknown>>;
  evaluationReports: Array<Record<string, unknown>>;
  evaluationSections: Array<Record<string, unknown>>;
  externalAccesses: Array<Record<string, unknown>>;
  externalRequests: Array<Record<string, unknown>>;
  externalFindings: Array<Record<string, unknown>>;
}

const SRC = raw as unknown as SeedShape;

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

export const state = reactive({
  deficiencies: [] as Deficiency[],
  actions: [] as DeficiencyAction[],
  reports: [] as EvaluationReport[],
  sections: [] as EvaluationSection[],
  accesses: [] as ExternalAccess[],
  requests: [] as ExternalRequest[],
  findings: [] as ExternalFinding[],
  certs: [] as Certification[],
  certControls: [] as CertControl[]
});

// ---------------- 播种 / 复位 ----------------

export function resetDefEvalExtDemo(): void {
  // 20261226：种子 JSON 类型为 Record<string, unknown>[]，clone 改为 unknown 入参 + 显式目标类型（运行时仍为深拷贝）
  const clone = <T>(v: unknown): T => JSON.parse(JSON.stringify(v)) as T;
  state.deficiencies = clone<Deficiency[]>(SRC.deficiency);
  state.actions = clone<DeficiencyAction[]>(SRC.deficiencyActions);
  state.certs = clone<Certification[]>(SRC.certifications);
  state.certControls = clone<CertControl[]>(SRC.certControls);
  state.reports = clone<EvaluationReport[]>(SRC.evaluationReports);
  state.sections = clone<EvaluationSection[]>(SRC.evaluationSections);
  state.accesses = clone<ExternalAccess[]>(SRC.externalAccesses);
  state.requests = clone<ExternalRequest[]>(SRC.externalRequests);
  state.findings = clone<ExternalFinding[]>(SRC.externalFindings);
  state.deficiencies.forEach(d => {
    d.isOverdue = Number(d.isOverdue) || 0;
    d.isEscalated = Number(d.isEscalated) || 0;
  });
}

resetDefEvalExtDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

const DEF_LEVEL_LABEL: Record<string, string> = {
  MAJOR: '重大',
  IMPORTANT: '重要',
  GENERAL: '一般'
};

const DEF_SOURCES = ['TEST', 'CSA', 'EXTERNAL', 'MANUAL'];

/** R-DEF-001：金额档 ×3 + 性质分 + 可能性分；≥14 重大、9~13 重要、<9 一般 */
function gradeDefect(impactAmount: number, natureScore: number, likelihoodScore: number): DeficiencyGradeResult {
  const amount = Number(impactAmount) || 0;
  const nature = Number(natureScore) || 0;
  const likelihood = Number(likelihoodScore) || 0;
  if (
    !Number.isInteger(nature) ||
    nature < 1 ||
    nature > 5 ||
    !Number.isInteger(likelihood) ||
    likelihood < 1 ||
    likelihood > 5
  ) {
    throw new Error('AUD-DEF-400 性质 / 可能性取值须为 1~5 的整数');
  }
  let amountBand = 3;
  if (amount <= 100000) amountBand = 1;
  else if (amount <= 1000000) amountBand = 2;
  const amountScore = amountBand * 3;
  const totalScore = amountScore + nature + likelihood;
  let levelCode = 'GENERAL';
  if (totalScore >= 14) levelCode = 'MAJOR';
  else if (totalScore >= 9) levelCode = 'IMPORTANT';
  return {
    impactAmount: amount,
    amountBand,
    amountScore,
    nature,
    likelihood,
    totalScore,
    levelCode,
    levelLabel: DEF_LEVEL_LABEL[levelCode],
    ruleCode: 'R-DEF-001'
  };
}

/** R-DEF-002：一般 90 天 / 重要 180 天 / 重大 360 天，自认定通过时刻起算 */
function deadlineByLevel(level: string, from: string): string {
  let days = 90;
  if (level === 'MAJOR') days = 360;
  else if (level === 'IMPORTANT') days = 180;
  return dayjs(from).add(days, 'day').format('YYYY-MM-DD');
}

/** 空字符串 / null 归一化为 null，非空去空白；演示库存档口径统一 */
function defStr(v?: string | null): string | null {
  if (v == null || v.trim() === '') return null;
  return v.trim();
}

function nextDefCode(): string {
  const year = dayjs().year();
  const head = `DEF-${year}-`;
  let max = 0;
  state.deficiencies.forEach(d => {
    if (d.code && d.code.startsWith(head)) {
      const n = Number(d.code.slice(head.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  });
  return `${head}${String(max + 1).padStart(4, '0')}`;
}

function findDeficiency(id: string): Deficiency {
  // 20261225-chenweihua：路由参数既可能是主键 id，也可能被手输 / 外链填成缺陷编号 code；
  // 先按 id 匹配，再按 code 兜底，仍查不到才抛 404。
  const d = state.deficiencies.find(x => x.id === id) || state.deficiencies.find(x => x.code === id);
  if (!d) throw new Error('AUD-DEF-404 缺陷不存在');
  return d;
}

// ---------------- 缺陷台账 ----------------

export function deficiencyPage(q: DeficiencyQuery): DeficiencyPage {
  const text = kw(q.keyword);
  let list = state.deficiencies.filter(d => {
    if (q.level && d.level !== q.level) return false;
    if (q.source && d.source !== q.source) return false;
    if (q.status && d.status !== q.status) return false;
    if (q.orgId && d.orgId !== q.orgId) return false;
    if (q.ownerName && !kw(d.ownerName).includes(kw(q.ownerName))) return false;
    if (Number(q.overdue) === 1 && Number(d.isOverdue) !== 1) return false;
    if (text && ![d.code, d.title].some(v => kw(v).includes(text))) return false;
    return true;
  });
  list = [...list].sort((a, b) => (b.gradeScore ?? 0) - (a.gradeScore ?? 0));
  return paginate(list, q.pageNum, q.pageSize);
}

export function deficiencyCandidates(): DeficiencyCandidate[] {
  return state.deficiencies.map(d => ({
    source: d.source,
    sourceRefId: d.sourceRefId || '',
    sourceRefType: d.sourceRefType || d.source,
    title: d.title,
    controlId: d.controlId || null,
    controlName: d.controlName || null,
    riskName: d.riskName || null,
    score: Number(d.gradeScore) || 0,
    deficiencyId: d.id
  }));
}

export function deficiencyDetail(id: string): DeficiencyDetail {
  const deficiency = findDeficiency(id);
  const actions = state.actions.filter(a => a.deficiencyId === id).sort((a, b) => (a.sort || 0) - (b.sort || 0));
  return { deficiency, actions };
}

export function deficiencyGrade(cmd: DeficiencyGradeCmd): DeficiencyGradeResult {
  return gradeDefect(cmd.impactAmount, cmd.natureScore, cmd.likelihoodScore);
}

function applyGrade(d: Deficiency, cmd: DeficiencyCmd): void {
  if (cmd.impactAmount != null || cmd.natureScore != null || cmd.likelihoodScore != null) {
    const g = gradeDefect(
      Number(cmd.impactAmount) || 0,
      Number(cmd.natureScore) || 1,
      Number(cmd.likelihoodScore) || 1
    );
    d.impactAmount = g.impactAmount;
    d.natureScore = g.nature;
    d.likelihoodScore = g.likelihood;
    d.gradeScore = g.totalScore;
    d.level = g.levelCode;
    d.gradeEvidenceJson = JSON.stringify({
      amountBand: g.amountBand,
      amountScore: g.amountScore,
      nature: g.nature,
      likelihood: g.likelihood,
      totalScore: g.totalScore,
      rule: g.ruleCode
    });
  }
}

export function deficiencyCreate(cmd: DeficiencyCmd): Deficiency {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-DEF-400 缺陷标题不能为空');
  const source = (cmd.source || 'MANUAL').toUpperCase();
  if (!DEF_SOURCES.includes(source)) throw new Error('AUD-DEF-400 缺陷来源取值非法');
  const orgId = defStr(cmd.orgId) || '0';
  const d: Deficiency = {
    id: uid('def'),
    orgId,
    orgName: defStr(cmd.orgName) || '总部机关',
    code: cmd.code?.trim() || nextDefCode(),
    title,
    level: 'GENERAL',
    source,
    sourceRefId: defStr(cmd.sourceRefId),
    sourceRefType: defStr(cmd.sourceRefType) || source,
    controlId: defStr(cmd.controlId),
    controlName: defStr(cmd.controlName),
    riskId: defStr(cmd.riskId),
    riskName: defStr(cmd.riskName),
    period: defStr(cmd.period) || '2026H1',
    cause: defStr(cmd.cause),
    consequence: defStr(cmd.consequence),
    basis: defStr(cmd.basis),
    impactAmount: cmd.impactAmount ?? null,
    natureScore: cmd.natureScore ?? null,
    likelihoodScore: cmd.likelihoodScore ?? null,
    gradeScore: null,
    gradeEvidenceJson: null,
    status: 'DRAFT',
    reviewStatus: 'PENDING',
    ownerId: defStr(cmd.ownerId),
    ownerName: defStr(cmd.ownerName),
    ownerDept: defStr(cmd.ownerDept),
    deadline: null,
    isOverdue: 0,
    isEscalated: 0,
    reportId: defStr(cmd.reportId),
    certifiedAt: null,
    certifiedBy: null,
    closedAt: null,
    remark: defStr(cmd.remark),
    createdBy: 'demo',
    createdAt: now(),
    updatedBy: 'demo',
    updatedAt: now(),
    version: 1
  };
  applyGrade(d, cmd);
  state.deficiencies.push(d);
  return d;
}

export function deficiencyUpdate(id: string, cmd: DeficiencyCmd): Deficiency {
  const d = findDeficiency(id);
  if (d.status === 'CLOSED' || d.status === 'ESCALATED') {
    throw new Error('AUD-DEF-409 已关闭 / 已升级的缺陷不可修改');
  }
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-DEF-400 缺陷标题不能为空');
  d.title = title;
  if (cmd.code && cmd.code.trim()) d.code = cmd.code.trim();
  if (cmd.controlId !== undefined) d.controlId = cmd.controlId;
  if (cmd.controlName !== undefined) d.controlName = cmd.controlName;
  if (cmd.riskName !== undefined) d.riskName = cmd.riskName;
  if (cmd.cause !== undefined) d.cause = cmd.cause;
  if (cmd.consequence !== undefined) d.consequence = cmd.consequence;
  if (cmd.basis !== undefined) d.basis = cmd.basis;
  if (cmd.ownerName !== undefined) d.ownerName = cmd.ownerName;
  if (cmd.ownerDept !== undefined) d.ownerDept = cmd.ownerDept;
  if (cmd.remark !== undefined) d.remark = cmd.remark;
  applyGrade(d, cmd);
  d.updatedAt = now();
  return d;
}

export function deficiencyCertify(id: string, cmd: DeficiencyCertifyCmd): Deficiency {
  const d = findDeficiency(id);
  if (!(cmd.opinion || '').trim()) throw new Error('AUD-DEF-400 审批意见不能为空');
  if (d.level === 'MAJOR' && !(cmd.opinion || '').trim()) {
    throw new Error('AUD-DEF-422 重大缺陷必须填写认定审批意见');
  }
  const ts = now();
  if (cmd.approved) {
    d.status = 'CERTIFIED';
    d.reviewStatus = 'APPROVED';
    d.certifiedAt = ts;
    d.certifiedBy = 'cae-01';
    d.deadline = deadlineByLevel(d.level, ts);
  } else {
    d.status = 'DRAFT';
    d.reviewStatus = 'REJECTED';
  }
  d.updatedAt = ts;
  return d;
}

export function actionSave(cmd: DeficiencyActionCmd): DeficiencyAction {
  const d = findDeficiency(cmd.deficiencyId);
  if (d.status === 'CLOSED' || d.status === 'ESCALATED') {
    throw new Error('AUD-DEF-409 已关闭 / 已升级的缺陷不可维护整改措施');
  }
  const measure = (cmd.measure || '').trim();
  if (!measure) throw new Error('AUD-DEF-422 整改措施不能为空');
  if (cmd.id) return updateAction(cmd, measure);
  return createAction(d, cmd, measure);
}

function updateAction(cmd: DeficiencyActionCmd, measure: string): DeficiencyAction {
  const idx = state.actions.findIndex(a => a.id === cmd.id);
  if (idx < 0) throw new Error('AUD-DEF-404 整改措施不存在');
  const a = state.actions[idx];
  a.measure = measure;
  a.ownerName = defStr(cmd.ownerName) ?? a.ownerName;
  a.ownerDept = defStr(cmd.ownerDept) ?? a.ownerDept;
  a.deadline = defStr(cmd.deadline) ?? a.deadline;
  a.progress = Number(cmd.progress ?? a.progress) || 0;
  a.evidence = defStr(cmd.evidence) ?? a.evidence;
  state.actions[idx] = a;
  return a;
}

function createAction(d: Deficiency, cmd: DeficiencyActionCmd, measure: string): DeficiencyAction {
  const sort = cmd.sort ?? state.actions.filter(a => a.deficiencyId === d.id).length + 1;
  const action: DeficiencyAction = {
    id: uid('def-act'),
    orgId: defStr(d.orgId) || '0',
    deficiencyId: d.id,
    measure,
    ownerId: defStr(cmd.ownerId),
    ownerName: defStr(cmd.ownerName),
    ownerDept: defStr(cmd.ownerDept),
    deadline: defStr(cmd.deadline),
    status: 'PENDING',
    progress: Number(cmd.progress) || 0,
    evidence: defStr(cmd.evidence),
    verifiedBy: null,
    verifiedAt: null,
    verifyConclusion: null,
    verifyNote: null,
    sort,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.actions.push(action);
  return action;
}

export function actionVerify(actionId: string, cmd: ActionVerifyCmd): DeficiencyAction {
  const a = state.actions.find(x => x.id === actionId);
  if (!a) throw new Error('AUD-DEF-404 整改措施不存在');
  if (!(cmd.conclusion || '').trim()) throw new Error('AUD-DEF-400 验证结论不能为空');
  a.status = 'VERIFIED';
  a.progress = 100;
  a.verifiedBy = 'cae-01';
  a.verifiedAt = now();
  a.verifyConclusion = cmd.conclusion;
  a.verifyNote = cmd.note || null;
  a.updatedAt = now();
  return a;
}

export function deficiencyClose(id: string): Deficiency {
  const d = findDeficiency(id);
  if (d.status === 'CLOSED') throw new Error('AUD-DEF-409 缺陷已关闭');
  const actions = state.actions.filter(a => a.deficiencyId === id);
  const unfinished = actions.some(a => a.status !== 'VERIFIED');
  if (unfinished) throw new Error('AUD-DEF-422 存在未完成或未验证的整改措施，不可关闭');
  d.status = 'CLOSED';
  d.closedAt = now();
  d.updatedAt = now();
  return d;
}

export function deficiencyEscalate(): Deficiency[] {
  const ts = now();
  const upgraded: Deficiency[] = [];
  state.deficiencies.forEach(d => {
    const overdue = d.deadline != null && dayjs(d.deadline).isBefore(dayjs(ts), 'day');
    if (d.status === 'CLOSED' || d.status === 'ESCALATED') {
      if (overdue) d.isOverdue = 1;
      return;
    }
    if (overdue) {
      d.isOverdue = 1;
      d.isEscalated = 1;
      d.status = 'ESCALATED';
      d.updatedAt = ts;
      upgraded.push(d);
    }
  });
  return upgraded;
}

export function fromTest(testId: string): Deficiency {
  if (!testId) throw new Error('AUD-DEF-400 控制测试记录 ID 不能为空');
  const c = state.deficiencies.find(d => d.source === 'TEST' && d.sourceRefId === testId);
  if (!c) throw new Error('AUD-DEF-404 未找到待转化的控制测试候选');
  return c;
}

export function fromCsa(csaItemId: string): Deficiency {
  if (!csaItemId) throw new Error('AUD-DEF-400 CSA 明细 ID 不能为空');
  const c = state.deficiencies.find(d => d.source === 'CSA' && d.sourceRefId === csaItemId);
  if (!c) throw new Error('AUD-DEF-404 未找到待转化的 CSA 候选');
  return c;
}

export function deficiencyRemove(id: string): void {
  const d = findDeficiency(id);
  if (d.status !== 'DRAFT') throw new Error('AUD-DEF-409 非草稿状态不可删除');
  state.deficiencies = state.deficiencies.filter(x => x.id !== id);
  state.actions = state.actions.filter(a => a.deficiencyId !== id);
}

// ---------------- 内控评价报告 ----------------

export function evaluationPage(q: EvaluationQuery): EvaluationReportPage {
  const text = kw(q.keyword);
  let list = state.reports.filter(r => {
    if (q.evalYear && Number(r.evalYear) !== Number(q.evalYear)) return false;
    if (q.status && r.status !== q.status) return false;
    if (q.conclusion && r.conclusion !== q.conclusion) return false;
    if (q.orgId && r.orgId !== q.orgId) return false;
    if (text && ![r.reportCode, r.reportName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  list = [...list].sort((a, b) => b.evalYear - a.evalYear || b.versionNo - a.versionNo);
  return paginate(list, q.pageNum, q.pageSize);
}

export function evaluationDetail(id: string): EvaluationDetail {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  const sections = state.sections.filter(s => s.reportId === id).sort((a, b) => (a.sort || 0) - (b.sort || 0));
  return { report, sections };
}

function actualCounts(): { major: number; total: number; test: number; csa: number } {
  return {
    major: state.deficiencies.filter(d => d.level === 'MAJOR').length,
    total: state.deficiencies.length,
    test: state.deficiencies.filter(d => d.source === 'TEST').length,
    csa: state.deficiencies.filter(d => d.source === 'CSA').length
  };
}

export function evaluationReconcile(id: string): EvaluationReconcile {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  const actual = actualCounts();
  const reportCounts = {
    majorDeficiencyCount: Number(report.majorDeficiencyCount) || 0,
    totalDeficiencyCount: Number(report.totalDeficiencyCount) || 0,
    controlTestCount: Number(report.controlTestCount) || 0,
    csaItemCount: Number(report.csaItemCount) || 0
  };
  const diff = {
    major: reportCounts.majorDeficiencyCount - actual.major,
    total: reportCounts.totalDeficiencyCount - actual.total,
    test: reportCounts.controlTestCount - actual.test,
    csa: reportCounts.csaItemCount - actual.csa
  };
  const consistent = diff.major === 0 && diff.total === 0 && diff.test === 0 && diff.csa === 0;
  return {
    reportId: report.id,
    reportCode: report.reportCode,
    report: reportCounts,
    actual: {
      majorDeficiencyCount: actual.major,
      totalDeficiencyCount: actual.total,
      controlTestCount: actual.test,
      csaItemCount: actual.csa
    },
    diff,
    consistent
  };
}

export function evaluationCreate(cmd: EvaluationCmd): EvaluationReport {
  const name = (cmd.reportName || '').trim();
  if (!name) throw new Error('AUD-EVL-400 报告名称不能为空');
  if (!cmd.evalYear || cmd.evalYear < 2000 || cmd.evalYear > 2100) {
    throw new Error('AUD-EVL-400 评价年度取值越界');
  }
  const head = `EVR-${cmd.evalYear}-`;
  let max = 0;
  state.reports.forEach(r => {
    if (r.reportCode.startsWith(head)) {
      const n = Number(r.reportCode.slice(head.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  });
  const report: EvaluationReport = {
    id: uid('evr'),
    orgId: cmd.orgId || '0',
    orgName: cmd.orgName || '总部机关',
    reportCode: `${head}${String(max + 1).padStart(3, '0')}`,
    reportName: name,
    evalYear: Number(cmd.evalYear),
    period: cmd.period || null,
    scopeText: cmd.scopeText || null,
    conclusion: 'NA',
    conclusionReason: '草稿，待缺陷汇总与三级复核完成后自动生成结论',
    majorDeficiencyCount: 0,
    totalDeficiencyCount: 0,
    controlTestCount: 0,
    csaItemCount: 0,
    status: 'DRAFT',
    reviewStage: 0,
    reviewer: 'quality-01',
    versionNo: 1,
    issuedAt: null,
    issuedBy: null,
    summaryJson: JSON.stringify({ majorCount: 0, importantCount: 0, generalCount: 0 }),
    remark: cmd.remark || null,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.reports.push(report);
  return report;
}

/** R-EVL-001：存在重大缺陷 → INVALID；无重大且有缺陷 → VALID；无缺陷 → NA */
function resolveConclusion(major: number, total: number): { conclusion: string; reason: string } {
  if (major > 0)
    return { conclusion: 'INVALID', reason: `R-EVL-001：存在 ${major} 项重大缺陷，内部控制整体有效性结论为无效` };
  if (total > 0)
    return { conclusion: 'VALID', reason: 'R-EVL-001：无重大缺陷且存在一般缺陷，内部控制整体有效性结论为有效' };
  return { conclusion: 'NA', reason: '暂无缺陷记录，结论暂为暂无结论' };
}

export function evaluationGenerate(id: string): EvaluationReport {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  if (report.status === 'ISSUED' || report.status === 'REVISED') {
    throw new Error('AUD-EVL-409 已签发报告不可重新生成');
  }
  const counts = actualCounts();
  const bySource = {
    TEST: state.deficiencies.filter(d => d.source === 'TEST').length,
    CSA: state.deficiencies.filter(d => d.source === 'CSA').length,
    EXTERNAL: state.deficiencies.filter(d => d.source === 'EXTERNAL').length,
    MANUAL: state.deficiencies.filter(d => d.source === 'MANUAL').length
  };
  const important = state.deficiencies.filter(d => d.level === 'IMPORTANT').length;
  const general = state.deficiencies.filter(d => d.level === 'GENERAL').length;
  const conclusion = resolveConclusion(counts.major, counts.total);
  report.majorDeficiencyCount = counts.major;
  report.totalDeficiencyCount = counts.total;
  report.controlTestCount = counts.test;
  report.csaItemCount = counts.csa;
  report.conclusion = conclusion.conclusion;
  report.conclusionReason = conclusion.reason;
  report.summaryJson = JSON.stringify({
    majorCount: counts.major,
    importantCount: important,
    generalCount: general,
    bySource
  });
  report.updatedAt = now();

  // 重建五段章节
  state.sections = state.sections.filter(s => s.reportId !== id);
  const seedSections: Array<{ title: string; content: string; dataBlockJson: string }> = [
    {
      title: '一、评价范围与依据',
      content: `本次评价覆盖${report.scopeText || '集团主要业务循环'}，依据公司内部控制制度、RCM 风险控制矩阵及控制测试结果开展。`,
      dataBlockJson: JSON.stringify({ type: 'scope', scopeText: report.scopeText || '' })
    },
    {
      title: '二、缺陷认定汇总',
      content: `本期共认定缺陷 ${counts.total} 项，其中重大 ${counts.major} 项、重要 ${important} 项、一般 ${general} 项；按来源分为控制测试 ${bySource.TEST}、CSA 自评 ${bySource.CSA}、外审发现 ${bySource.EXTERNAL}、手工登记 ${bySource.MANUAL}。`,
      dataBlockJson: JSON.stringify({
        type: 'deficiency_summary',
        major: counts.major,
        important,
        general,
        bySource
      })
    },
    {
      title: '三、控制测试结论',
      content: `本期完成关键控制测试 ${counts.test} 项，测试有效性分布以台账控制测试记录为准。`,
      dataBlockJson: JSON.stringify({ type: 'control_test', total: counts.test })
    },
    {
      title: '四、CSA 自评结论',
      content: `本期 CSA 自评覆盖 ${counts.csa} 个流程任务，评分低于阈值的问题已转入缺陷台账跟踪整改。`,
      dataBlockJson: JSON.stringify({ type: 'csa', items: counts.csa })
    },
    {
      title: '五、评价结论',
      content: `根据 R-EVL-001，${conclusion.reason}。`,
      dataBlockJson: JSON.stringify({
        type: 'conclusion',
        conclusion: conclusion.conclusion,
        majorDeficiencyCount: counts.major,
        rule: 'R-EVL-001'
      })
    }
  ];
  seedSections.forEach((s, idx) => {
    state.sections.push({
      id: uid('evr-sec'),
      orgId: report.orgId || '0',
      reportId: id,
      sectionNo: idx + 1,
      title: s.title,
      content: s.content,
      dataBlockJson: s.dataBlockJson,
      sort: idx + 1,
      createdAt: now(),
      updatedAt: now(),
      version: 1
    });
  });
  return report;
}

export function sectionSave(cmd: EvaluationSectionCmd): EvaluationSection {
  if (!cmd.reportId) throw new Error('AUD-EVL-400 报告 ID 不能为空');
  const report = state.reports.find(r => r.id === cmd.reportId);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  if (report.status === 'ISSUED' || report.status === 'REVISED') {
    throw new Error('AUD-EVL-409 已签发报告章节只读');
  }
  if (cmd.id) {
    const idx = state.sections.findIndex(s => s.id === cmd.id);
    if (idx < 0) throw new Error('AUD-EVL-404 章节不存在');
    const s = state.sections[idx];
    s.title = cmd.title ?? s.title;
    s.content = cmd.content ?? s.content;
    s.dataBlockJson = cmd.dataBlockJson ?? s.dataBlockJson ?? null;
    state.sections[idx] = s;
    return s;
  }
  const section: EvaluationSection = {
    id: uid('evr-sec'),
    orgId: report.orgId || '0',
    reportId: cmd.reportId,
    sectionNo: cmd.sectionNo ?? state.sections.filter(s => s.reportId === cmd.reportId).length + 1,
    title: cmd.title || '未命名章节',
    content: cmd.content || '',
    dataBlockJson: cmd.dataBlockJson || null,
    sort: cmd.sort ?? state.sections.filter(s => s.reportId === cmd.reportId).length + 1,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.sections.push(section);
  return section;
}

export function evaluationReview(id: string, cmd: ReviewCmd): EvaluationReport {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  if (report.status === 'ISSUED' || report.status === 'REVISED') {
    throw new Error('AUD-EVL-409 已签发报告不可再复核');
  }
  if (!cmd.stage || cmd.stage < 1 || cmd.stage > 3) throw new Error('AUD-EVL-400 复核层级取值越界');
  if (report.reviewStage !== cmd.stage - 1) throw new Error('AUD-EVL-409 须按 1→2→3 逐级复核，不可跳级');
  report.reviewStage = cmd.stage;
  report.reviewer = 'quality-01';
  if (cmd.stage === 3) report.status = 'REVIEWED';
  else report.status = 'REVIEWING';
  report.updatedAt = now();
  return report;
}

export function evaluationIssue(id: string): EvaluationReport {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  if (report.status === 'ISSUED') throw new Error('AUD-EVL-409 报告已签发');
  if (report.reviewStage < 3) throw new Error('AUD-EVL-422 未完成三级复核，不可签发');
  report.status = 'ISSUED';
  report.issuedAt = now();
  report.issuedBy = 'cae-01';
  report.updatedAt = now();
  return report;
}

export function evaluationRevise(id: string): EvaluationReport {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  if (report.status !== 'ISSUED' && report.status !== 'REVISED') {
    throw new Error('AUD-EVL-409 仅已签发 / 已更正报告可生成更正版本');
  }
  const copy: EvaluationReport = {
    ...report,
    id: uid('evr'),
    reportCode: report.reportCode,
    versionNo: report.versionNo + 1,
    status: 'DRAFT',
    reviewStage: 0,
    issuedAt: null,
    issuedBy: null,
    conclusion: report.conclusion,
    conclusionReason: report.conclusionReason,
    remark: `更正版本 V${report.versionNo + 1}（源自 ${report.reportCode}）`,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.reports.push(copy);
  state.sections
    .filter(s => s.reportId === id)
    .forEach(s => {
      state.sections.push({
        ...s,
        id: uid('evr-sec'),
        reportId: copy.id,
        createdAt: now(),
        updatedAt: now(),
        version: 1
      });
    });
  return copy;
}

export function evaluationRemove(id: string): void {
  const report = state.reports.find(r => r.id === id);
  if (!report) throw new Error('AUD-EVL-404 报告不存在');
  if (report.status === 'ISSUED' || report.status === 'REVISED') {
    throw new Error('AUD-EVL-409 已签发报告不可删除，请走更正版本');
  }
  state.reports = state.reports.filter(r => r.id !== id);
  state.sections = state.sections.filter(s => s.reportId !== id);
}

// ---------------- 外部账号授权 ----------------

export function accessPage(q: AccessQuery): AccessPage {
  const text = kw(q.keyword);
  const list = state.accesses.filter(a => {
    if (q.status && a.status !== q.status) return false;
    if (q.orgId && a.orgId !== q.orgId) return false;
    if (text && ![a.applicantName, a.agencyName, a.accountName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function accessDetail(id: string): ExternalAccess {
  const a = state.accesses.find(x => x.id === id);
  if (!a) throw new Error('AUD-EXT-404 授权不存在');
  return a;
}

function scopeArray(a: ExternalAccess): string[] {
  if (!a.resourceScope) return [];
  try {
    const v = JSON.parse(a.resourceScope) as string[];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function accessCheck(cmd: AccessCheckCmd): {
  accessId: string;
  accountName: string;
  active: boolean;
  scope: string;
  allowed: boolean;
} {
  const a = state.accesses.find(x => x.id === cmd.accessId);
  if (!a) throw new Error('AUD-EXT-404 授权不存在');
  const active = a.status === 'ACTIVE' && a.expiresAt != null && dayjs(a.expiresAt).isAfter(dayjs());
  const allowed = active && scopeArray(a).includes(cmd.scope);
  if (!allowed) throw new Error('AWED-EXT-403 授权失效或超出授权资源范围，已记录越权拒绝留痕');
  a.lastAccessAt = now();
  return { accessId: a.id, accountName: a.accountName || '', active, scope: cmd.scope, allowed };
}

export function accessCreate(cmd: AccessCmd): ExternalAccess {
  const applicantName = (cmd.applicantName || '').trim();
  if (!applicantName) throw new Error('AUD-EXT-400 外部人员姓名不能为空');
  if (!cmd.expiresAt) throw new Error('AUD-EXT-400 有效期不能为空');
  const id = uid('ext-acc');
  const account: ExternalAccess = {
    id,
    orgId: '0',
    applicantName,
    agencyName: cmd.agencyName || null,
    accountName: cmd.accountName || `ext-${applicantName}`,
    purpose: cmd.purpose || null,
    resourceScope: cmd.resourceScope || null,
    scopeText: cmd.scopeText || null,
    readonly: Number(cmd.readonly) ? 1 : 0,
    downloadLimit: cmd.downloadLimit ?? null,
    watermarkText: cmd.watermarkText || null,
    expiresAt: cmd.expiresAt,
    revokedAt: null,
    lastAccessAt: null,
    status: 'ACTIVE',
    remark: cmd.remark || null,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.accesses.push(account);
  return account;
}

export function accessUpdate(id: string, cmd: AccessCmd): ExternalAccess {
  const a = state.accesses.find(x => x.id === id);
  if (!a) throw new Error('AUD-EXT-404 授权不存在');
  if (a.status !== 'ACTIVE') throw new Error('AUD-EXT-409 非有效授权不可修改');
  if (cmd.applicantName) a.applicantName = cmd.applicantName;
  if (cmd.agencyName !== undefined) a.agencyName = cmd.agencyName;
  if (cmd.purpose !== undefined) a.purpose = cmd.purpose;
  if (cmd.resourceScope !== undefined) a.resourceScope = cmd.resourceScope;
  if (cmd.scopeText !== undefined) a.scopeText = cmd.scopeText;
  if (cmd.readonly !== undefined) a.readonly = Number(cmd.readonly) ? 1 : 0;
  if (cmd.downloadLimit !== undefined) a.downloadLimit = cmd.downloadLimit;
  if (cmd.watermarkText !== undefined) a.watermarkText = cmd.watermarkText;
  if (cmd.expiresAt) a.expiresAt = cmd.expiresAt;
  if (cmd.remark !== undefined) a.remark = cmd.remark;
  a.updatedAt = now();
  return a;
}

export function accessRevoke(id: string): ExternalAccess {
  const a = state.accesses.find(x => x.id === id);
  if (!a) throw new Error('AUD-EXT-404 授权不存在');
  if (a.status === 'REVOKED') throw new Error('AUD-EXT-409 授权已撤销');
  a.status = 'REVOKED';
  a.revokedAt = now();
  a.updatedAt = now();
  return a;
}

export function accessExpireScan(): AccessExpireScanResult {
  const expiredIds: string[] = [];
  state.accesses.forEach(a => {
    if (a.status === 'ACTIVE' && a.expiresAt != null && dayjs(a.expiresAt).isBefore(dayjs())) {
      a.status = 'EXPIRED';
      a.revokedAt = now();
      a.updatedAt = now();
      expiredIds.push(a.id);
    }
  });
  return { recycled: expiredIds.length, expiredIds };
}

// ---------------- PBC 需求（契约 3.8~3.12，本轮无独立页面） ----------------

export function requestPage(q: {
  keyword?: string;
  status?: string;
  category?: string;
  orgId?: string;
  overdue?: number;
  pageNum?: number;
  pageSize?: number;
}): RequestPage {
  const text = kw(q.keyword);
  const list = state.requests.filter(r => {
    if (q.status && r.status !== q.status) return false;
    if (q.category && r.category !== q.category) return false;
    if (Number(q.overdue) === 1 && Number(r.isOverdue) !== 1) return false;
    if (text && ![r.requestCode, r.title].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function requestCreate(cmd: {
  title: string;
  category?: string;
  period?: string;
  deadline?: string;
  requester?: string;
  provider?: string;
  remark?: string;
}): ExternalRequest {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-EXT-400 需求标题不能为空');
  const head = 'PBC-2026-';
  let max = 0;
  state.requests.forEach(r => {
    if (r.requestCode.startsWith(head)) {
      const n = Number(r.requestCode.slice(head.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  });
  const req: ExternalRequest = {
    id: uid('ext-req'),
    orgId: '0',
    requestCode: `${head}${String(max + 1).padStart(3, '0')}`,
    title,
    category: cmd.category || null,
    period: cmd.period || null,
    deadline: cmd.deadline || null,
    status: 'UPLOADING',
    requester: cmd.requester || null,
    provider: cmd.provider || null,
    uploadedAt: null,
    receivedAt: null,
    confirmedAt: null,
    isOverdue: 0,
    remark: cmd.remark || null,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.requests.push(req);
  return req;
}

export function requestUpload(id: string): ExternalRequest {
  const r = state.requests.find(x => x.id === id);
  if (!r) throw new Error('AUD-EXT-404 需求不存在');
  r.status = 'UPLOADED';
  r.uploadedAt = now();
  return r;
}

export function requestReceive(id: string): ExternalRequest {
  const r = state.requests.find(x => x.id === id);
  if (!r) throw new Error('AUD-EXT-404 需求不存在');
  if (r.status !== 'UPLOADED') throw new Error('AUD-EXT-409 仅已上传资料可签收');
  r.status = 'RECEIVED';
  r.receivedAt = now();
  return r;
}

export function requestConfirm(id: string): ExternalRequest {
  const r = state.requests.find(x => x.id === id);
  if (!r) throw new Error('AUD-EXT-404 需求不存在');
  if (r.status !== 'RECEIVED') throw new Error('AUD-EXT-409 仅已签收资料可确认');
  r.status = 'CONFIRMED';
  r.confirmedAt = now();
  return r;
}

// ---------------- 外审发现 ----------------

export function findingPage(q: FindingQuery): FindingPage {
  const text = kw(q.keyword);
  const list = state.findings.filter(f => {
    if (q.status && f.status !== q.status) return false;
    if (q.sourceType && f.sourceType !== q.sourceType) return false;
    if (q.toIssueStatus && f.toIssueStatus !== q.toIssueStatus) return false;
    if (q.orgId && f.orgId !== q.orgId) return false;
    if (text && ![f.findingCode, f.title].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function findingCreate(cmd: FindingCmd): ExternalFinding {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-EXT-400 发现标题不能为空');
  const head = 'FND-EXT-2026-';
  let max = 0;
  state.findings.forEach(f => {
    if (f.findingCode.startsWith(head)) {
      const n = Number(f.findingCode.slice(head.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  });
  const f: ExternalFinding = {
    id: uid('ext-fnd'),
    orgId: '0',
    findingCode: `${head}${String(max + 1).padStart(3, '0')}`,
    title,
    sourceType: cmd.sourceType || 'EXTERNAL_AUDIT',
    periodStart: cmd.periodStart || null,
    periodEnd: cmd.periodEnd || null,
    amount: cmd.amount ?? null,
    amountType: cmd.amountType || null,
    description: cmd.description || null,
    ownerDept: cmd.ownerDept || null,
    ownerName: cmd.ownerName || null,
    status: cmd.status || 'OPEN',
    toIssueStatus: 'NONE',
    issueId: null,
    closedAt: null,
    remark: cmd.remark || null,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.findings.push(f);
  return f;
}

export function findingUpdate(id: string, cmd: FindingCmd): ExternalFinding {
  const f = state.findings.find(x => x.id === id);
  if (!f) throw new Error('AUD-EXT-404 发现不存在');
  if (cmd.title) f.title = cmd.title;
  if (cmd.sourceType !== undefined) f.sourceType = cmd.sourceType;
  if (cmd.periodStart !== undefined) f.periodStart = cmd.periodStart;
  if (cmd.periodEnd !== undefined) f.periodEnd = cmd.periodEnd;
  if (cmd.amount !== undefined) f.amount = cmd.amount;
  if (cmd.amountType !== undefined) f.amountType = cmd.amountType;
  if (cmd.description !== undefined) f.description = cmd.description;
  if (cmd.ownerDept !== undefined) f.ownerDept = cmd.ownerDept;
  if (cmd.ownerName !== undefined) f.ownerName = cmd.ownerName;
  if (cmd.remark !== undefined) f.remark = cmd.remark;
  f.updatedAt = now();
  return f;
}

export function findingStatus(id: string, cmd: FindingStatusCmd): ExternalFinding {
  const f = state.findings.find(x => x.id === id);
  if (!f) throw new Error('AUD-EXT-404 发现不存在');
  if (!cmd.status) throw new Error('AUD-EXT-400 发现状态不能为空');
  const allowed = ['OPEN', 'RECTIFYING', 'RESOLVED', 'CLOSED'];
  if (!allowed.includes(cmd.status)) throw new Error('AUD-EXT-400 发现状态取值非法');
  f.status = cmd.status;
  if (cmd.status === 'CLOSED') f.closedAt = now();
  f.updatedAt = now();
  return f;
}

export function findingToIssue(id: string): ExternalFinding {
  const f = state.findings.find(x => x.id === id);
  if (!f) throw new Error('AUD-EXT-404 发现不存在');
  f.toIssueStatus = 'PENDING';
  f.updatedAt = now();
  return f;
}

// ---------------- 认证记录（只读） ----------------

export function certList(): Certification[] {
  return [...state.certs];
}

export function certControls(certId: string): CertControl[] {
  return state.certControls.filter(c => c.certId === certId);
}

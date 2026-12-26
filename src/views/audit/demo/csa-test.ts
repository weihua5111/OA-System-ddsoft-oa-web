/**
 * 20261225-chenweihua：CSA 内控自评价 + 控制测试 演示内存库（reactive）。
 * 数据源：./data/csa-test.json（与后端种子同源同 id）；口径与契约 w1-csa-test.md 一致。
 * 被依赖：../api/csa-test-api.ts（演示态唯一数据源）；写动作实时改写本内存库，刷新页面或 resetCsaTestDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type {
  ControlTest,
  ControlTestCmd,
  ControlTestDetail,
  ControlTestPage,
  ControlTestQuery,
  CsaItem,
  CsaLaunchCmd,
  CsaQuestion,
  CsaQuestionCmd,
  CsaResponse,
  CsaResponseItem,
  CsaReviewCmd,
  CsaScheme,
  CsaSchemeCmd,
  CsaSchemeDetail,
  CsaSchemePage,
  CsaSchemeQuery,
  CsaSubmitCmd,
  CsaSummary,
  CsaTask,
  CsaTaskPage,
  CsaTaskQuery,
  SampleExtractCmd,
  SampleExtractResult,
  SampleItem,
  StepItem,
  TestExecuteCmd,
  TestSample,
  TestStep
} from '../types/csa-test';
import raw from './data/csa-test.json';

interface SeedShape {
  csaSchemes: CsaScheme[];
  csaQuestions: CsaQuestion[];
  csaTasks: CsaTask[];
  csaResponses: CsaResponse[];
  csaItems: CsaItem[];
  controlTests: ControlTest[];
  testSamples: TestSample[];
  testSteps: TestStep[];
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

export const csaTestState = reactive({
  schemes: [] as CsaScheme[],
  questions: [] as CsaQuestion[],
  tasks: [] as CsaTask[],
  responses: [] as CsaResponse[],
  items: [] as CsaItem[],
  tests: [] as ControlTest[],
  samples: [] as TestSample[],
  steps: [] as TestStep[]
});

export function resetCsaTestDemo(): void {
  csaTestState.schemes = JSON.parse(JSON.stringify(SRC.csaSchemes)) as CsaScheme[];
  csaTestState.questions = JSON.parse(JSON.stringify(SRC.csaQuestions)) as CsaQuestion[];
  csaTestState.tasks = JSON.parse(JSON.stringify(SRC.csaTasks)) as CsaTask[];
  csaTestState.responses = JSON.parse(JSON.stringify(SRC.csaResponses)) as CsaResponse[];
  csaTestState.items = JSON.parse(JSON.stringify(SRC.csaItems)) as CsaItem[];
  csaTestState.tests = JSON.parse(JSON.stringify(SRC.controlTests)) as ControlTest[];
  csaTestState.samples = JSON.parse(JSON.stringify(SRC.testSamples)) as TestSample[];
  csaTestState.steps = JSON.parse(JSON.stringify(SRC.testSteps)) as TestStep[];
}

resetCsaTestDemo();

// ---------------- 通用工具 ----------------

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): { rows: T[]; total: number; pageNum: number; pageSize: number } {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function recountScheme(schemeId: string): void {
  const scheme = csaTestState.schemes.find(s => s.id === schemeId);
  if (!scheme) return;
  const tasks = csaTestState.tasks.filter(t => t.schemeId === schemeId);
  scheme.taskCount = tasks.length;
  scheme.submittedCount = tasks.filter(t => t.status === 'SUBMITTED' || t.status === 'REVIEWED').length;
  scheme.reviewedCount = tasks.filter(t => t.status === 'REVIEWED').length;
}

function avg(numbers: number[]): number {
  if (!numbers.length) return 0;
  return Math.round((numbers.reduce((s, n) => s + n, 0) / numbers.length) * 100) / 100;
}

// ---------------- CSA 方案 ----------------

export function schemePage(q: CsaSchemeQuery): CsaSchemePage {
  const text = kw(q.keyword);
  const list = csaTestState.schemes.filter(s => {
    if (q.status && s.status !== q.status) return false;
    if (q.assessYear !== null && q.assessYear !== undefined && Number(s.assessYear) !== Number(q.assessYear)) return false;
    if (text && ![s.code, s.name, s.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function schemeDetail(id: string): CsaSchemeDetail {
  const scheme = csaTestState.schemes.find(s => s.id === id);
  if (!scheme) throw new Error('AUD-CSA-404 方案不存在');
  return {
    scheme,
    questions: csaTestState.questions.filter(x => x.schemeId === id),
    tasks: csaTestState.tasks.filter(t => t.schemeId === id)
  };
}

export function schemeCreate(cmd: CsaSchemeCmd): CsaScheme {
  if (!(cmd.name || '').trim()) throw new Error('AUD-CSA-400 方案名称不能为空');
  if (!(cmd.assessYear >= 2000 && cmd.assessYear <= 2100)) throw new Error('AUD-CSA-400 评价年度须在 2000~2100');
  const id = uid('csa-sch');
  const scheme: CsaScheme = {
    id,
    orgId: 'org-hq',
    orgName: '集团总部',
    code: `CSA-${cmd.assessYear}-${String(csaTestState.schemes.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    assessYear: Number(cmd.assessYear),
    periodStart: cmd.periodStart,
    periodEnd: cmd.periodEnd,
    scope: cmd.scope,
    method: cmd.method,
    scopeOrgs: cmd.scopeOrgs,
    scopeProcesses: cmd.scopeProcesses,
    workGroup: cmd.workGroup,
    ownerId: cmd.ownerId || null,
    ownerName: cmd.ownerName || null,
    plannedStart: cmd.plannedStart,
    plannedEnd: cmd.plannedEnd,
    status: 'DRAFT',
    questionCount: 0,
    taskCount: 0,
    submittedCount: 0,
    reviewedCount: 0,
    remark: cmd.remark || null,
    createdBy: 'demo',
    createdAt: now(),
    updatedBy: 'demo',
    updatedAt: now(),
    version: 1
  };
  csaTestState.schemes.push(scheme);
  return scheme;
}

export function schemeUpdate(id: string, cmd: CsaSchemeCmd): void {
  const s = csaTestState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-CSA-404 方案不存在');
  if (s.status === 'COMPLETED' || s.status === 'CLOSED') throw new Error('AUD-CSA-409 已完成或已关闭的方案不可编辑');
  if (!(cmd.name || '').trim()) throw new Error('AUD-CSA-400 方案名称不能为空');
  s.name = cmd.name.trim();
  s.periodStart = cmd.periodStart;
  s.periodEnd = cmd.periodEnd;
  s.scope = cmd.scope;
  s.method = cmd.method;
  s.scopeOrgs = cmd.scopeOrgs;
  s.scopeProcesses = cmd.scopeProcesses;
  s.workGroup = cmd.workGroup;
  s.ownerId = cmd.ownerId || null;
  s.ownerName = cmd.ownerName || null;
  s.plannedStart = cmd.plannedStart;
  s.plannedEnd = cmd.plannedEnd;
  s.remark = cmd.remark || null;
  s.updatedAt = now();
}

export function schemeStatus(id: string, status: string): void {
  const s = csaTestState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-CSA-404 方案不存在');
  s.status = status as CsaScheme['status'];
  s.updatedAt = now();
}

export function schemeLaunch(id: string, cmd: CsaLaunchCmd): { generated: number } {
  const s = csaTestState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-CSA-404 方案不存在');
  if (!cmd.targets.length) throw new Error('AUD-CSA-422 派单目标不能为空');
  if (!csaTestState.questions.some(q => q.schemeId === id)) throw new Error('AUD-CSA-422 方案尚未配置题目');
  let counter = csaTestState.tasks.filter(t => t.schemeId === id).length;
  cmd.targets.forEach(t => {
    counter += 1;
    const task: CsaTask = {
      id: uid('csa-t'),
      schemeId: id,
      schemeCode: s.code,
      taskNo: `T-${String(counter).padStart(2, '0')}`,
      respondentOrgId: t.respondentOrgId,
      respondentOrgName: t.respondentOrgName,
      processName: t.processName,
      controlId: t.controlId || null,
      controlCode: null,
      controlName: null,
      respondentId: t.respondentId || null,
      respondentName: t.respondentName || null,
      reviewerId: t.reviewerId || null,
      reviewerName: t.reviewerName || null,
      status: 'DRAFT',
      totalScore: null,
      questionCount: csaTestState.questions.filter(q => q.schemeId === id).length,
      answeredCount: 0,
      reviewComment: '待填报',
      submittedAt: null,
      reviewedAt: null
    };
    csaTestState.tasks.push(task);
  });
  s.status = 'IN_PROGRESS';
  recountScheme(id);
  return { generated: cmd.targets.length };
}

// ---------------- CSA 题目 ----------------

export function questionList(schemeId: string): CsaQuestion[] {
  return csaTestState.questions.filter(q => q.schemeId === schemeId).sort((a, b) => (a.sort || 0) - (b.sort || 0));
}

function questionFormValues(cmd: CsaQuestionCmd): Pick<
  CsaQuestion,
  'code' | 'dimension' | 'title' | 'description' | 'weight' | 'scoreStd' | 'evidenceRequired' | 'evidenceDesc' | 'riskId' | 'controlId' | 'sort' | 'status'
> {
  return {
    code: cmd.code,
    dimension: cmd.dimension,
    title: cmd.title.trim(),
    description: cmd.description || '',
    weight: Number(cmd.weight),
    scoreStd: cmd.scoreStd,
    evidenceRequired: Number(cmd.evidenceRequired) ? 1 : 0,
    evidenceDesc: cmd.evidenceDesc || null,
    riskId: cmd.riskId || null,
    controlId: cmd.controlId || null,
    sort: Number(cmd.sort) || 0,
    status: cmd.status || 'ENABLE'
  };
}

export function questionSave(schemeId: string, cmd: CsaQuestionCmd): CsaQuestion {
  if (!(cmd.title || '').trim()) throw new Error('AUD-CSA-400 题面不能为空');
  if (!(cmd.weight >= 0 && cmd.weight <= 10)) throw new Error('AUD-CSA-400 权重须在 0~10');
  const values = questionFormValues(cmd);
  if (cmd.id) {
    const idx = csaTestState.questions.findIndex(q => q.id === cmd.id);
    if (idx < 0) throw new Error('AUD-CSA-404 题目不存在');
    const old = csaTestState.questions[idx];
    csaTestState.questions[idx] = { ...old, ...values };
    return csaTestState.questions[idx];
  }
  const q: CsaQuestion = { id: uid('csa-q'), schemeId, ...values };
  csaTestState.questions.push(q);
  const scheme = csaTestState.schemes.find(s => s.id === schemeId);
  if (scheme) scheme.questionCount = csaTestState.questions.filter(x => x.schemeId === schemeId).length;
  return q;
}

export function questionRemove(qid: string): void {
  const q = csaTestState.questions.find(x => x.id === qid);
  if (!q) throw new Error('AUD-CSA-404 题目不存在');
  csaTestState.questions = csaTestState.questions.filter(x => x.id !== qid);
  const scheme = csaTestState.schemes.find(s => s.id === q.schemeId);
  if (scheme) scheme.questionCount = csaTestState.questions.filter(x => x.schemeId === q.schemeId).length;
}

// ---------------- CSA 任务 / 答卷 ----------------

export function taskPage(q: CsaTaskQuery): CsaTaskPage {
  const text = kw(q.keyword);
  const list = csaTestState.tasks.filter(t => {
    if (q.schemeId && t.schemeId !== q.schemeId) return false;
    if (q.status && t.status !== q.status) return false;
    if (q.respondentOrgName && kw(t.respondentOrgName) !== kw(q.respondentOrgName)) return false;
    if (q.respondentId && t.respondentId !== q.respondentId) return false;
    if (text && ![t.taskNo, t.processName, t.controlName, t.respondentName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function taskDetail(id: string): CsaTask {
  const t = csaTestState.tasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-CSA-404 任务不存在');
  return t;
}

export function responseList(taskId: string): CsaResponse[] {
  return csaTestState.responses.filter(r => r.taskId === taskId);
}

function upsertResponses(taskId: string, schemeId: string, items: CsaResponseItem[]): void {
  items.forEach(item => {
    const existing = csaTestState.responses.find(r => r.taskId === taskId && r.questionId === item.questionId);
    const question = csaTestState.questions.find(q => q.id === item.questionId);
    if (existing) {
      existing.score = item.score;
      existing.evidenceIds = item.evidenceIds;
      existing.comment = item.comment;
      existing.respondedAt = now();
    } else {
      csaTestState.responses.push({
        id: uid('csa-r'),
        schemeId,
        taskId,
        questionId: item.questionId,
        questionTitle: question?.title || '',
        dimension: question?.dimension || '',
        score: item.score,
        evidenceIds: item.evidenceIds,
        comment: item.comment,
        respondedAt: now()
      });
    }
  });
}

function refreshTaskProgress(task: CsaTask): void {
  const res = csaTestState.responses.filter(r => r.taskId === task.id);
  task.answeredCount = res.length;
  const scores = res.map(r => Number(r.score)).filter(n => Number.isFinite(n));
  task.totalScore = scores.length ? avg(scores) : null;
}

export function draft(id: string, cmd: CsaSubmitCmd): CsaTask {
  const task = csaTestState.tasks.find(x => x.id === id);
  if (!task) throw new Error('AUD-CSA-404 任务不存在');
  if (task.status === 'REVIEWED') throw new Error('AUD-CSA-409 已复核任务不可再保存');
  upsertResponses(task.id, task.schemeId, cmd.responses);
  refreshTaskProgress(task);
  return task;
}

export function submit(id: string, cmd: CsaSubmitCmd): CsaTask {
  const task = csaTestState.tasks.find(x => x.id === id);
  if (!task) throw new Error('AUD-CSA-404 任务不存在');
  if (task.status === 'REVIEWED') throw new Error('AUD-CSA-409 已复核任务不可重复提交');
  if (!cmd.responses.length) throw new Error('AUD-CSA-422 答卷不能为空');
  const lowMissing = cmd.responses.some(r => {
    const score = Number(r.score);
    return Number.isFinite(score) && (score < 1 || score > 5);
  });
  if (lowMissing) throw new Error('AUD-CSA-400 评分须在 1~5 之间');
  const evidenceMissing = cmd.responses.some(r => Number(r.score) < 4 && !(r.evidenceIds || '').trim());
  if (evidenceMissing) throw new Error('AUD-CSA-422 评分低于 4 分的题目必须填写证据编号');
  upsertResponses(task.id, task.schemeId, cmd.responses);
  refreshTaskProgress(task);
  task.status = 'SUBMITTED';
  task.submittedAt = now();
  // 低分响应生成待转化候选（与后端一致：评分 < 4 落 audit_csa_item，PENDING_DEFICIENCY）
  cmd.responses.forEach(r => {
    const score = Number(r.score);
    if (score < 4 && !csaTestState.items.some(i => i.taskId === task.id && i.questionId === r.questionId)) {
      const question = csaTestState.questions.find(q => q.id === r.questionId);
      csaTestState.items.push({
        id: uid('csa-item'),
        schemeId: task.schemeId,
        taskId: task.id,
        responseId: '',
        questionId: r.questionId,
        questionTitle: question?.title || '',
        itemType: 'LOW_SCORE',
        score,
        status: 'PENDING_DEFICIENCY',
        deficiencyId: null,
        ownerId: task.respondentId || null,
        ownerName: task.respondentName || null,
        description: `「${question?.title || ''}」自评 ${score} 分，低于 4 分阈值，需跟踪整改`
      });
    }
  });
  recountScheme(task.schemeId);
  return task;
}

export function review(id: string, cmd: CsaReviewCmd): CsaTask {
  const task = csaTestState.tasks.find(x => x.id === id);
  if (!task) throw new Error('AUD-CSA-404 任务不存在');
  if (task.status !== 'SUBMITTED') throw new Error('AUD-CSA-409 仅已提交任务可复核');
  task.status = cmd.approved ? 'REVIEWED' : 'RETURNED';
  task.reviewComment = cmd.comment;
  task.reviewedAt = now();
  recountScheme(task.schemeId);
  return task;
}

export function summary(schemeId?: string): CsaSummary {
  const tasks = schemeId ? csaTestState.tasks.filter(t => t.schemeId === schemeId) : csaTestState.tasks;
  const totalTasks = tasks.length;
  const submittedTasks = tasks.filter(t => t.status === 'SUBMITTED' || t.status === 'REVIEWED').length;
  const reviewedTasks = tasks.filter(t => t.status === 'REVIEWED').length;
  const active = tasks.filter(t => t.status !== 'DRAFT' && t.status !== 'RETURNED').length;
  const completionRate = totalTasks ? Math.round((active / totalTasks) * 1000) / 10 : 100;
  const reviewedRate = totalTasks ? Math.round((reviewedTasks / totalTasks) * 1000) / 10 : 100;
  const res = csaTestState.responses.filter(r => !schemeId || r.schemeId === schemeId);
  const scores = res.map(r => Number(r.score)).filter(n => Number.isFinite(n));
  const avgScore = scores.length ? avg(scores) : 0;
  const lowScoreCount = scores.filter(n => n < 4).length;
  const dimMap = new Map<string, number[]>();
  res.forEach(r => {
    const n = Number(r.score);
    if (!Number.isFinite(n)) return;
    const arr = dimMap.get(r.dimension) || [];
    arr.push(n);
    dimMap.set(r.dimension, arr);
  });
  const dimensionAvgs = Array.from(dimMap.entries()).map(([dimension, arr]) => ({
    dimension,
    avgScore: avg(arr),
    count: arr.length
  }));
  const orgMap = new Map<string, CsaTask[]>();
  tasks.forEach(t => {
    const arr = orgMap.get(t.respondentOrgName) || [];
    arr.push(t);
    orgMap.set(t.respondentOrgName, arr);
  });
  const byOrg = Array.from(orgMap.entries()).map(([orgName, arr]) => {
    const orgScores = arr.map(t => Number(t.totalScore)).filter(n => Number.isFinite(n));
    return {
      orgName,
      totalTasks: arr.length,
      submittedTasks: arr.filter(t => t.status === 'SUBMITTED' || t.status === 'REVIEWED').length,
      avgScore: orgScores.length ? avg(orgScores) : 0
    };
  });
  return {
    schemeId: schemeId || '',
    totalTasks,
    submittedTasks,
    reviewedTasks,
    completionRate,
    reviewedRate,
    avgScore,
    lowScoreCount,
    dimensionAvgs,
    byOrg
  };
}

export function issueCandidates(): CsaItem[] {
  return csaTestState.items.filter(i => i.status === 'PENDING_DEFICIENCY');
}

// ---------------- 控制测试 ----------------

export function planPage(q: ControlTestQuery): ControlTestPage {
  const text = kw(q.keyword);
  const list = csaTestState.tests.filter(t => {
    if (q.controlId && t.controlId !== q.controlId) return false;
    if (q.testType && t.testType !== q.testType) return false;
    if (q.conclusion && t.conclusion !== q.conclusion) return false;
    if (q.status && t.status !== q.status) return false;
    if (q.isKeyControl !== null && q.isKeyControl !== undefined && Number(t.isKeyControl) !== Number(q.isKeyControl)) return false;
    if (text && ![t.code, t.controlName, t.controlCode].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function planDetail(id: string): ControlTestDetail {
  const test = csaTestState.tests.find(x => x.id === id);
  if (!test) throw new Error('AUD-TEST-404 测试计划不存在');
  return {
    test,
    samples: csaTestState.samples.filter(s => s.testId === id).sort((a, b) => a.sampleNo.localeCompare(b.sampleNo)),
    steps: csaTestState.steps.filter(s => s.testId === id).sort((a, b) => a.stepNo - b.stepNo)
  };
}

export function planCreate(cmd: ControlTestCmd): ControlTest {
  if (!(cmd.controlId || '').trim()) throw new Error('AUD-TEST-400 受测控制不能为空');
  if (!(cmd.sampleSize >= 0 && cmd.sampleSize <= cmd.populationSize)) throw new Error('AUD-TEST-422 样本量不得超过总体条数');
  const id = uid('ct');
  const test: ControlTest = {
    id,
    orgName: '集团总部',
    code: `CT-${dayjs().year()}-${String(csaTestState.tests.length + 1).padStart(3, '0')}`,
    controlId: cmd.controlId,
    controlCode: null,
    controlName: null,
    periodStart: cmd.periodStart,
    periodEnd: cmd.periodEnd,
    testType: cmd.testType,
    method: cmd.method,
    populationSize: Number(cmd.populationSize),
    sampleSize: Number(cmd.sampleSize),
    confidenceLevel: cmd.confidenceLevel,
    seed: cmd.seed || '',
    conclusion: 'NA',
    conclusionNote: null,
    isKeyControl: 0,
    deficiencyCandidate: 0,
    deficiencyId: null,
    testerId: cmd.testerId || null,
    testerName: cmd.testerName || null,
    reviewerId: null,
    reviewerName: null,
    status: 'DRAFT',
    deviationCount: 0,
    nextTestAt: null,
    remark: cmd.remark || null
  };
  csaTestState.tests.push(test);
  return test;
}

export function planUpdate(id: string, cmd: ControlTestCmd): void {
  const t = csaTestState.tests.find(x => x.id === id);
  if (!t) throw new Error('AUD-TEST-404 测试计划不存在');
  if (t.status !== 'DRAFT') throw new Error('AUD-TEST-409 仅草稿状态计划可修改');
  t.controlId = cmd.controlId;
  t.periodStart = cmd.periodStart;
  t.periodEnd = cmd.periodEnd;
  t.testType = cmd.testType;
  t.method = cmd.method;
  t.populationSize = Number(cmd.populationSize);
  t.sampleSize = Number(cmd.sampleSize);
  t.confidenceLevel = cmd.confidenceLevel;
  t.seed = cmd.seed || t.seed;
  t.testerId = cmd.testerId || null;
  t.testerName = cmd.testerName || null;
  t.remark = cmd.remark || null;
}

export function planRemove(id: string): void {
  const t = csaTestState.tests.find(x => x.id === id);
  if (!t) throw new Error('AUD-TEST-404 测试计划不存在');
  if (t.status !== 'DRAFT') throw new Error('AUD-TEST-409 仅草稿状态计划可删除');
  csaTestState.tests = csaTestState.tests.filter(x => x.id !== id);
  csaTestState.samples = csaTestState.samples.filter(s => s.testId !== id);
  csaTestState.steps = csaTestState.steps.filter(s => s.testId !== id);
}

export function execute(id: string, cmd: TestExecuteCmd): ControlTest {
  const t = csaTestState.tests.find(x => x.id === id);
  if (!t) throw new Error('AUD-TEST-404 测试计划不存在');
  if (t.status === 'REVIEWED') throw new Error('AUD-TEST-409 已复核计划不可再次执行');
  if (cmd.conclusion === 'INEFFECTIVE' && !(cmd.conclusionNote || '').trim()) {
    throw new Error('AUD-TEST-422 结论为「无效」时必须填写结论理由');
  }
  // 先清除旧样本与步骤，再写入本次结果（与后端处理顺序一致）
  csaTestState.samples = csaTestState.samples.filter(s => s.testId !== id);
  csaTestState.steps = csaTestState.steps.filter(s => s.testId !== id);
  cmd.samples.forEach(s => {
    csaTestState.samples.push({
      id: uid('cts'),
      testId: id,
      sampleNo: s.sampleNo,
      sampleDesc: s.sampleDesc,
      evidenceId: s.evidenceId,
      result: s.result,
      exceptionNote: s.exceptionNote || null,
      sampledAt: now()
    });
  });
  cmd.steps.forEach((s: StepItem) => {
    csaTestState.steps.push({
      id: uid('ctstep'),
      testId: id,
      stepNo: s.stepNo,
      procedure: s.procedure,
      expectedResult: s.expectedResult,
      actualResult: s.actualResult,
      result: s.result,
      remark: null
    });
  });
  t.conclusion = cmd.conclusion;
  t.conclusionNote = cmd.conclusionNote;
  t.deviationCount = Number(cmd.deviationCount) || 0;
  t.status = 'SUBMITTED';
  t.deficiencyCandidate = cmd.conclusion === 'INEFFECTIVE' && t.isKeyControl === 1 ? 1 : t.deficiencyCandidate;
  return t;
}

export function reviewTest(id: string, cmd: CsaReviewCmd): ControlTest {
  const t = csaTestState.tests.find(x => x.id === id);
  if (!t) throw new Error('AUD-TEST-404 测试计划不存在');
  if (t.status !== 'SUBMITTED') throw new Error('AUD-TEST-409 仅已提交计划可复核');
  t.status = cmd.approved ? 'REVIEWED' : 'EXECUTING';
  t.reviewerId = 'u-zheng';
  t.reviewerName = '周正';
  t.remark = cmd.comment;
  return t;
}

export function sampleList(id: string): TestSample[] {
  return csaTestState.samples.filter(s => s.testId === id).sort((a, b) => a.sampleNo.localeCompare(b.sampleNo));
}

export function sampleSave(id: string, item: SampleItem): TestSample {
  const existing = csaTestState.samples.find(s => s.testId === id && s.sampleNo === item.sampleNo);
  if (existing) {
    existing.sampleDesc = item.sampleDesc;
    existing.evidenceId = item.evidenceId;
    existing.result = item.result;
    existing.exceptionNote = item.exceptionNote || null;
    return existing;
  }
  const sample: TestSample = {
    id: uid('cts'),
    testId: id,
    sampleNo: item.sampleNo,
    sampleDesc: item.sampleDesc,
    evidenceId: item.evidenceId,
    result: item.result,
    exceptionNote: item.exceptionNote || null,
    sampledAt: now()
  };
  csaTestState.samples.push(sample);
  return sample;
}

export function sampleRemove(sampleId: string): void {
  csaTestState.samples = csaTestState.samples.filter(s => s.id !== sampleId);
}

/** 确定性抽样：同一 seed + 总体 + 样本量得到完全相同的下标（0 基、升序），与后端规则一致 */
export function extractSamples(cmd: SampleExtractCmd): SampleExtractResult {
  const population = Number(cmd.populationSize);
  const size = Number(cmd.sampleSize);
  if (!population || population <= 0) throw new Error('AUD-TEST-400 总体条数不能为空');
  if (size <= 0 || size > population) throw new Error('AUD-TEST-422 样本量须满足下限且不超过总体');
  // 20261225-chenweihua：纯算术 LCG 确定性随机（不使用位运算）；同 seed + 总体 + 样本量结果可复现
  const MOD = 2147483648;
  let state = 1;
  const seedText = cmd.seed || '0';
  for (let i = 0; i < seedText.length; i += 1) {
    state = (state * 31 + seedText.charCodeAt(i)) % MOD;
  }
  const rng = (): number => {
    state = (state * 1664525 + 1013904223) % MOD;
    return state / MOD;
  };
  const pool = Array.from({ length: population }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const indices = pool.slice(0, size).sort((a, b) => a - b);
  const sampleNos = indices.map(n => `S-${String(n + 1).padStart(3, '0')}`);
  return {
    populationSize: population,
    sampleSize: size,
    method: cmd.method,
    seed: cmd.seed || '',
    indices,
    sampleNos
  };
}

export function feedbackResult(): null {
  return null;
}

export function deficiencyCandidates(): ControlTest[] {
  return csaTestState.tests.filter(t => t.deficiencyCandidate === 1);
}

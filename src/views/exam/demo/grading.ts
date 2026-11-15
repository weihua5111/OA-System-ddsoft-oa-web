// 20261115-chenweihua：阅卷与成绩域（批改/复核/发布/申诉/证书颁发）。
// 依赖：demo/store、demo/sessions(finalizeSessionScore)、logic/score、logic/certificate、logic/stats。
// 被依赖：阅卷中心、成绩页、证书页、考生端。
// 约束：改判留痕；发布时排名+及格自动发证（同成绩不重复）；违纪不可申诉。
import {
  examAppealDecide,
  examAppealReview,
  examAppealSubmit,
  examGradeTask,
  examPublishScores
} from '@/service/api/exam';
import type { CertTemplate, ScoreRecord } from '@/types/api/exam';
import type { AppealDecision } from './logic/score';
import { generateCertNo, shouldIssueCert } from './logic/certificate';
import { applyAppealDecision, bestOfAttempts, canAppealTransition } from './logic/score';
import { rankScores } from './logic/stats';
import { getExam } from './exams';
import { demoMode } from './mode';
import { reloadExamData } from './source';
import { finalizeSessionScore } from './sessions';
import { audit, bw, db, nextId, pushToast } from './store';

/* ==================== 阅卷 ==================== */

export interface GradeInput {
  score: number;
  comment: string;
  grader: string;
}

export async function gradeTask(taskId: string, input: GradeInput): Promise<void> {
  if (!demoMode.value) {
    try {
      await examGradeTask(taskId, { score: input.score, comment: input.comment, review: false });
      await reloadExamData();
    } catch {
      pushToast('error', '批改失败');
    }
    return;
  }
  const task = db.gradingTasks.find(t => t.id === taskId);
  if (!task) return;
  const { score, comment, grader } = input;
  if (score < 0 || score > task.maxScore) {
    pushToast('error', `分数必须在 0–${task.maxScore} 之间`);
    return;
  }
  task.score = score;
  task.comment = comment;
  task.grader = grader;
  task.status = 'graded';
  task.gradedAt = Date.now();
  finalizeSessionScore(task.sessionId);
  audit('批改', `任务 ${taskId}`, `${score}/${task.maxScore} 分`);
  maybeAutoPublish(task.examId);
}

export async function reviewTask(taskId: string, input: GradeInput): Promise<void> {
  if (!demoMode.value) {
    try {
      await examGradeTask(taskId, { score: input.score, comment: input.comment, review: true });
      await reloadExamData();
    } catch {
      pushToast('error', '复核失败');
    }
    return;
  }
  const task = db.gradingTasks.find(t => t.id === taskId);
  if (!task || task.status === 'pending') return;
  const { score, comment, grader } = input;
  if (score < 0 || score > task.maxScore) {
    pushToast('error', `分数必须在 0–${task.maxScore} 之间`);
    return;
  }
  task.score = score;
  task.comment = comment;
  task.grader = grader;
  task.status = 'reviewed';
  task.gradedAt = Date.now();
  finalizeSessionScore(task.sessionId);
  audit('复核', `任务 ${taskId}`, `${score}/${task.maxScore} 分`);
}

/** 自动公布策略：该考试全部阅卷任务完成 → 整卷发布 */
function maybeAutoPublish(examId: string): void {
  const exam = getExam(examId);
  if (!exam || exam.publishMode !== 'auto') return;
  const tasks = db.gradingTasks.filter(t => t.examId === examId);
  if (tasks.length === 0 || tasks.some(t => t.status === 'pending')) return;
  publishScores(examId);
}

/* ==================== 发布与排名 ==================== */

function examCode(examId: string): string {
  const exam = getExam(examId);
  return (
    (exam?.name
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'EXAM') + examId.slice(-2).toUpperCase()
  );
}

/** 单条成绩发布 + 排名 + 发证（自动公布路径也走这里） */
export function publishScoreRecord(record: ScoreRecord): void {
  record.status = 'published';
  record.publishedAt = Date.now();
  rankExamScores(record.examId);
  issueCertForScore(record);
}

export async function publishScores(examId: string, ids?: string[]): Promise<void> {
  if (!demoMode.value) {
    try {
      const r = await examPublishScores(examId, ids);
      await reloadExamData();
      pushToast('success', `已公布 ${r.published} 条成绩${r.issued > 0 ? `，自动颁发 ${r.issued} 张证书` : ''}`);
    } catch {
      pushToast('error', '发布成绩失败');
    }
    return;
  }
  const targets = db.scores.filter(
    s => s.examId === examId && (!ids || ids.includes(s.id)) && s.status === 'unpublished'
  );
  if (targets.length === 0) {
    pushToast('info', '没有待公布的成绩');
    return;
  }
  targets.forEach(s => {
    s.status = 'published';
    s.publishedAt = Date.now();
  });
  rankExamScores(examId);
  let issued = 0;
  targets.forEach(s => {
    if (issueCertForScore(s)) issued += 1;
  });
  audit('发布成绩', getExam(examId)?.name ?? examId, `${targets.length} 条，发证 ${issued} 张`);
  pushToast('success', `已公布 ${targets.length} 条成绩${issued > 0 ? `，自动颁发 ${issued} 张证书` : ''}`);
}

export function unpublishScores(examId: string, ids: string[]): void {
  const targets = db.scores.filter(s => ids.includes(s.id));
  targets.forEach(s => {
    s.status = 'unpublished';
    s.publishedAt = undefined;
  });
  audit('撤回成绩', getExam(examId)?.name ?? examId, `${targets.length} 条`);
  pushToast('warning', `已撤回 ${targets.length} 条成绩`);
}

/** 排名口径：每考生取最优成绩（重考取最高），违纪排最后 */
export function rankExamScores(examId: string): void {
  const best = bestOfAttempts(db.scores.filter(s => s.examId === examId));
  rankScores(best);
  best.forEach(b => {
    db.scores
      .filter(s => s.examId === examId && s.candidateId === b.candidateId)
      .forEach(s => {
        s.rank = b.rank;
      });
  });
}

/* ==================== 申诉 ==================== */

export async function submitAppeal(scoreId: string, reason: string): Promise<void> {
  if (!demoMode.value) {
    try {
      await examAppealSubmit(scoreId, reason);
      await reloadExamData();
      pushToast('success', '申诉已提交，等待复核');
    } catch (e) {
      pushToast('error', (e as Error).message || '申诉提交失败');
    }
    return;
  }
  const record = db.scores.find(s => s.id === scoreId);
  if (!record) return;
  if (record.disqualified) {
    pushToast('error', '违纪成绩不可申诉');
    return;
  }
  if (record.status !== 'published' && record.status !== 'adjusted') {
    pushToast('error', '成绩公布后才能申诉');
    return;
  }
  if (!reason.trim()) {
    pushToast('error', '申诉理由必填');
    return;
  }
  record.appeal = { reason, status: 'pending', submittedAt: Date.now(), handler: '', result: '', history: [] };
  record.status = 'appealing';
  audit('提交申诉', record.id, reason);
  pushToast('success', '申诉已提交，等待复核');
}

export async function startAppealReview(scoreId: string): Promise<void> {
  if (!demoMode.value) {
    try {
      await examAppealReview(scoreId);
      await reloadExamData();
    } catch {
      pushToast('error', '受理申诉失败');
    }
    return;
  }
  const record = db.scores.find(s => s.id === scoreId);
  if (!record?.appeal || !canAppealTransition(record.appeal.status, 'reviewing')) return;
  record.appeal.status = 'reviewing';
  audit('受理申诉', record.id, '');
  pushToast('info', '申诉已受理，进入复核');
}

export async function decideAppeal(scoreId: string, decision: AppealDecision): Promise<void> {
  if (!demoMode.value) {
    try {
      await examAppealDecide(scoreId, {
        action: decision.action,
        newScore: decision.newScore,
        reason: decision.reason
      });
      await reloadExamData();
      pushToast('success', decision.action === 'uphold' ? '已维持原分' : '已改判并留痕');
    } catch (e) {
      pushToast('error', (e as Error).message || '申诉复核失败');
    }
    return;
  }
  const record = db.scores.find(s => s.id === scoreId);
  if (
    !record?.appeal ||
    !canAppealTransition(record.appeal.status, decision.action === 'uphold' ? 'upheld' : 'adjusted')
  ) {
    pushToast('error', '当前申诉状态不允许该操作');
    return;
  }
  try {
    const updated = applyAppealDecision(record, decision);
    const exam = getExam(record.examId);
    updated.passed = exam ? updated.totalScore >= exam.passScore : updated.passed;
    Object.assign(record, updated);
    rankExamScores(record.examId);
    issueCertForScore(record);
    audit('申诉复核', record.id, decision.action === 'uphold' ? '维持原分' : `改判为 ${decision.newScore} 分`);
    pushToast('success', decision.action === 'uphold' ? '已维持原分' : '已改判并留痕');
  } catch (e) {
    pushToast('error', (e as Error).message);
  }
}

/* ==================== 证书 ==================== */

/** 颁发（幂等：同成绩已有有效证书则跳过）；返回是否新发 */
export function issueCertForScore(record: ScoreRecord): boolean {
  const exam = getExam(record.examId);
  if (!exam || !shouldIssueCert(record, exam)) return false;
  if (db.certificates.some(c => c.scoreId === record.id && c.status === 'valid')) return false;
  const seq = db.certificates.filter(c => c.examId === record.examId).length + 1;
  db.certificates.push({
    id: nextId('cert'),
    certNo: generateCertNo(examCode(record.examId), seq),
    templateId: exam.certTemplateId,
    scoreId: record.id,
    examId: record.examId,
    candidateId: record.candidateId,
    issuedAt: Date.now(),
    status: 'valid'
  });
  return true;
}

export function revokeCertificate(id: string, reason: string): void {
  const cert = db.certificates.find(c => c.id === id);
  if (!cert) return;
  cert.status = 'revoked';
  audit('撤销证书', cert.certNo, reason);
  pushToast('warning', '证书已撤销');
}

export async function saveCertTemplate(input: CertTemplate): Promise<void> {
  const idx = db.certTemplates.findIndex(t => t.id === input.id);
  const entity = idx >= 0 ? input : { ...input, id: input.id || nextId('t') };
  if (await bw(db.certTemplates, idx >= 0 ? 'update' : 'create', { payload: entity })) return;
  if (idx >= 0) db.certTemplates[idx] = entity;
  else db.certTemplates.push(entity);
  pushToast('success', '证书模板已保存');
}

export async function removeCertTemplate(id: string): Promise<void> {
  if (db.exams.some(e => e.certTemplateId === id)) {
    pushToast('error', '模板已被考试绑定，禁止删除');
    return;
  }
  if (await bw(db.certTemplates, 'remove', { ids: [id] })) return;
  db.certTemplates = db.certTemplates.filter(t => t.id !== id);
  pushToast('warning', '模板已删除');
}

// 20261115-chenweihua：作答会话域（入场/答题保存/防作弊/交卷判分/监考处置/到时自动交卷）。
// 依赖：demo/store、demo/papers、logic/*。被依赖：考生端答题页、监考中心。
// 约束：答案变更即持久化（断点续考）；交卷后不可再改；强制交卷与正常交卷走同一判分路径。
import { examEnter, examMark, examSaveAnswer, examSubmit, examViolation } from '@/service/api/exam';
import type { ExamSession, ScoreRecord, SessionQuestion, ViolationType } from '@/types/api/exam';
import { registerViolation } from './logic/anti-cheat';
import { canEnterExam } from './logic/exam-state';
import { gradeObjectiveTotal } from './logic/grading';
import { shuffleOptions, shuffleQuestions } from './logic/paper';
import { getPaper, resolvePaperQuestions } from './papers';
import { getExam } from './exams';
import { publishScoreRecord } from './grading';
import { demoMode } from './mode';
import { reloadExamData } from './source';
import { audit, bw, db, nextId, persistSessions, pushToast, setAutoSubmitHandler } from './store';

/* FNV-1a 字符串哈希用于会话种子，本质是 32 位位运算，局部关闭 no-bitwise。 */
/* eslint-disable no-bitwise */
function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/* eslint-enable no-bitwise */

export function getOngoingSession(examId: string, candidateId: string): ExamSession | undefined {
  return db.sessions.find(s => s.examId === examId && s.candidateId === candidateId && s.status === 'ongoing');
}

export function getSession(id: string): ExamSession | undefined {
  return db.sessions.find(s => s.id === id);
}

/** 入场：校验 → 组卷快照（一人一卷种子）→ 乱序 → 建会话 */
export async function enterExam(
  examId: string,
  candidateId: string
): Promise<{ session?: ExamSession; reason?: string }> {
  // 后台态：入场组卷由后端完成（一人一卷种子后端生成），前端只刷新数据
  if (!demoMode.value) {
    try {
      const s = await examEnter(examId, candidateId);
      await reloadExamData();
      return { session: db.sessions.find(x => x.id === s.id) ?? s };
    } catch (e) {
      return { reason: (e as Error).message || '进入考试失败' };
    }
  }
  const exam = getExam(examId);
  const ec = db.examCandidates.find(x => x.examId === examId && x.candidateId === candidateId);
  if (!exam || !ec) return { reason: '未找到考试或参考资格' };
  const existing = getOngoingSession(examId, candidateId);
  if (existing) return { session: existing };
  const check = canEnterExam(exam, ec, Date.now());
  if (!check.ok) return { reason: check.reason };
  const paper = getPaper(exam.paperId);
  if (!paper) return { reason: '试卷不存在' };

  const sessionId = nextId('s');
  const seed = hashSeed(sessionId);
  let qs: SessionQuestion[] = resolvePaperQuestions(paper, seed);
  if (exam.antiCheat.shuffleQuestions || paper.shuffleQuestions) {
    qs = shuffleQuestions(qs, seed);
  }
  if (exam.antiCheat.shuffleOptions || paper.shuffleOptions) {
    qs = qs.map((question, i) => shuffleOptions(question, seed + i));
  }
  const now = Date.now();
  const session: ExamSession = {
    id: sessionId,
    examId,
    candidateId,
    questions: qs,
    answers: {},
    marked: [],
    startedAt: now,
    deadline: Math.min(now + exam.duration * 60_000, new Date(exam.endTime).getTime()),
    switchCount: 0,
    violations: [],
    warnings: [],
    status: 'ongoing'
  };
  if (await bw(db.sessions, 'create', { payload: session })) return { session };
  db.sessions.push(session);
  ec.attempts += 1;
  ec.status = 'ongoing';
  persistSessions();
  audit('开始考试', exam.name, `会话 ${sessionId}`);
  return { session };
}

export function saveAnswer(sessionId: string, questionId: string, answer: string[]): void {
  const session = getSession(sessionId);
  if (!session || session.status !== 'ongoing') return;
  session.answers[questionId] = answer;
  if (!demoMode.value) {
    examSaveAnswer(sessionId, questionId, answer).catch(() => pushToast('error', '答案保存失败'));
    return;
  }
  persistSessions();
}

export function toggleMark(sessionId: string, questionId: string): void {
  const session = getSession(sessionId);
  if (!session || session.status !== 'ongoing') return;
  const idx = session.marked.indexOf(questionId);
  if (idx >= 0) session.marked.splice(idx, 1);
  else session.marked.push(questionId);
  if (!demoMode.value) {
    examMark(sessionId, questionId).catch(() => pushToast('error', '标记失败'));
    return;
  }
  persistSessions();
}

/** 防作弊事件入口：返回动作供页面提示；force_submit 时直接交卷 */
export async function reportViolation(
  sessionId: string,
  type: ViolationType
): Promise<'none' | 'record' | 'warn' | 'force_submit'> {
  const session = getSession(sessionId);
  const exam = session ? getExam(session.examId) : undefined;
  if (!session || !exam || session.status !== 'ongoing') return 'none';
  if (!demoMode.value) {
    try {
      const r = await examViolation(sessionId, type);
      await reloadExamData();
      if (r.action === 'force_submit') pushToast('error', '切屏已达上限，系统已强制交卷');
      return r.action as 'none' | 'record' | 'warn' | 'force_submit';
    } catch {
      return 'none';
    }
  }
  const r = registerViolation(session, type, { policy: exam.antiCheat, now: Date.now() });
  session.switchCount = r.switchCount;
  session.violations = r.violations;
  persistSessions();
  if (r.action === 'force_submit') {
    await submitSession(sessionId, true);
    pushToast('error', `切屏已达上限（${exam.antiCheat.switchLimit} 次），系统已强制交卷`);
  }
  return r.action;
}

/** 交卷统一路径：客观判分 → 主观题生成阅卷任务 → 成绩记录（待公布） */
export async function submitSession(sessionId: string, forced = false): Promise<void> {
  const session = getSession(sessionId);
  if (!session || session.status !== 'ongoing') return;
  const exam = getExam(session.examId);
  if (!exam) return;
  if (!demoMode.value) {
    try {
      await examSubmit(sessionId, forced);
      await reloadExamData();
    } catch {
      pushToast('error', '交卷失败');
    }
    return;
  }
  session.status = forced ? 'forced' : 'submitted';
  session.submitTime = Date.now();

  const policy = { multipleStrategy: db.settings.multipleStrategy, blankMatch: db.settings.blankMatch };
  const { objectiveScore, manualQuestionIds } = gradeObjectiveTotal(session.questions, session.answers, policy);

  // 主观题（简答 + 材料题主观子题）生成阅卷任务
  const manualLeaves: { questionId: string; maxScore: number; answer: string[] }[] = [];
  session.questions.forEach(question => {
    if (!manualQuestionIds.includes(question.id)) return;
    if (question.type === 'material') {
      question.children.forEach(child => {
        if (child.type === 'essay' || child.type === 'material') {
          manualLeaves.push({ questionId: child.id, maxScore: child.score, answer: session.answers[child.id] ?? [] });
        }
      });
    } else {
      manualLeaves.push({
        questionId: question.id,
        maxScore: question.paperScore,
        answer: session.answers[question.id] ?? []
      });
    }
  });
  manualLeaves.forEach(leaf => {
    db.gradingTasks.push({
      id: nextId('gt'),
      examId: session.examId,
      sessionId: session.id,
      questionId: leaf.questionId,
      candidateId: session.candidateId,
      answer: leaf.answer,
      maxScore: leaf.maxScore,
      comment: '',
      grader: '',
      status: 'pending'
    });
  });

  // 复用库内记录引用（而非克隆），确保后续 finalize/publish 作用在同一条 db 记录上
  const existing = db.scores.find(s => s.sessionId === session.id);
  const record =
    existing ??
    ({
      id: nextId('sc'),
      examId: session.examId,
      candidateId: session.candidateId,
      sessionId: session.id,
      objectiveScore: 0,
      subjectiveScore: 0,
      totalScore: 0,
      passed: false,
      rank: 0,
      status: 'unpublished',
      disqualified: false
    } as ScoreRecord);
  record.objectiveScore = objectiveScore;
  record.subjectiveScore = 0;
  record.totalScore = objectiveScore;
  record.passed = false;
  record.disqualified = false;
  if (!existing) db.scores.push(record);

  const ec = db.examCandidates.find(x => x.examId === session.examId && x.candidateId === session.candidateId);
  if (ec) ec.status = 'submitted';
  persistSessions();
  audit(forced ? '强制交卷' : '交卷', exam.name, `客观 ${objectiveScore} 分，待阅 ${manualLeaves.length} 题`);

  // 纯客观卷 + 自动公布：立即出分（排名+发证走成绩域统一路径）
  if (manualLeaves.length === 0) {
    finalizeSessionScore(session.id);
    if (exam.publishMode === 'auto') {
      publishScoreRecord(record);
    }
  }
}

/** 阅卷完成后统分：总分=客观+主观，判定及格；全部任务完成时由 grading 域调用 */
export function finalizeSessionScore(sessionId: string): void {
  const session = getSession(sessionId);
  const record = db.scores.find(s => s.sessionId === sessionId);
  const exam = session ? getExam(session.examId) : undefined;
  if (!session || !record || !exam) return;
  const tasks = db.gradingTasks.filter(t => t.sessionId === sessionId);
  const subjectiveScore = tasks.reduce((s, t) => s + (t.score ?? 0), 0);
  record.subjectiveScore = subjectiveScore;
  record.totalScore = Math.round((record.objectiveScore + subjectiveScore) * 100) / 100;
  record.passed = record.totalScore >= exam.passScore;
  const ec = db.examCandidates.find(x => x.examId === session.examId && x.candidateId === session.candidateId);
  if (ec && tasks.every(t => t.status !== 'pending')) ec.status = 'graded';
}

/** 到时自动交卷（外壳 tick 驱动） */
function autoSubmitExpired(): void {
  const now = Date.now();
  db.sessions
    .filter(s => s.status === 'ongoing' && s.deadline <= now)
    .forEach(s => {
      submitSession(s.id, true);
      pushToast('warning', '考试时间已到，系统自动交卷');
    });
}
setAutoSubmitHandler(autoSubmitExpired);

/* ==================== 监考处置 ==================== */

export function proctorWarn(sessionId: string, message: string): void {
  const session = getSession(sessionId);
  if (!session) return;
  session.warnings.push(message);
  persistSessions();
  audit('监考警告', session.candidateId, message);
  pushToast('success', '警告已发送，考生端可见');
}

export function proctorForceSubmit(sessionId: string): void {
  const session = getSession(sessionId);
  if (!session || session.status !== 'ongoing') return;
  submitSession(sessionId, true);
  audit('监考强制交卷', session.candidateId, '');
  pushToast('warning', '已强制交卷');
}

export function disqualifyCandidate(examId: string, candidateId: string, reason: string): void {
  const ec = db.examCandidates.find(x => x.examId === examId && x.candidateId === candidateId);
  if (!ec) return;
  const ongoing = getOngoingSession(examId, candidateId);
  if (ongoing) submitSession(ongoing.id, true);
  ec.status = 'disqualified';
  const record = db.scores.find(s => s.examId === examId && s.candidateId === candidateId);
  if (record) {
    record.totalScore = 0;
    record.objectiveScore = 0;
    record.subjectiveScore = 0;
    record.passed = false;
    record.disqualified = true;
  } else {
    db.scores.push({
      id: nextId('sc'),
      examId,
      candidateId,
      sessionId: '',
      objectiveScore: 0,
      subjectiveScore: 0,
      totalScore: 0,
      passed: false,
      rank: 0,
      status: 'unpublished',
      disqualified: true
    });
  }
  audit('取消资格', candidateId, reason);
  pushToast('warning', `已取消资格（${reason}），成绩记 0`);
}

export function restoreQualification(examId: string, candidateId: string): void {
  const ec = db.examCandidates.find(x => x.examId === examId && x.candidateId === candidateId);
  if (!ec || ec.status !== 'disqualified') return;
  ec.status = ec.attempts > 0 ? 'submitted' : 'pending';
  const record = db.scores.find(s => s.examId === examId && s.candidateId === candidateId && s.disqualified);
  if (record) {
    record.disqualified = false;
    if (record.sessionId) finalizeSessionScore(record.sessionId);
  }
  audit('恢复资格', candidateId, '');
  pushToast('success', '已恢复考试资格');
}

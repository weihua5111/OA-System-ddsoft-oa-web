// 20261115-chenweihua：考试域写操作（生命周期流转/发布校验/参考名单/补考）。
// 依赖：demo/store、logic/exam-state、logic/score。被依赖：考试页、考试详情、考生端。
// 约束：流转只走状态机；发布前校验不合法阻断；归档后只读（页面按状态收敛操作）。
import { examPublish, examTransition } from '@/service/api/exam';
import type { Candidate, Exam, ExamCandidate } from '@/types/api/exam';
import { canTransition, validateExamPublish } from './logic/exam-state';
import { bestOfAttempts } from './logic/score';
import { demoMode } from './mode';
import { reloadExamData } from './source';
import { audit, bw, clone, db, nextId, pushToast } from './store';

export function getExam(id: string): Exam | undefined {
  return db.exams.find(e => e.id === id);
}

export async function saveExam(input: Exam): Promise<Exam | null> {
  const idx = db.exams.findIndex(e => e.id === input.id);
  if (idx >= 0 && db.exams[idx].status === 'archived') {
    pushToast('error', '已归档考试只读，禁止编辑');
    return null;
  }
  const entity: Exam =
    idx >= 0
      ? input
      : { ...input, id: input.id || nextId('e'), status: 'draft', createdAt: new Date().toISOString().slice(0, 10) };
  if (await bw(db.exams, idx >= 0 ? 'update' : 'create', { payload: entity })) return entity;
  if (idx >= 0) db.exams[idx] = entity;
  else db.exams.unshift(entity);
  audit(idx >= 0 ? '编辑考试' : '新建考试', entity.name, `状态 ${entity.status}`);
  pushToast('success', '考试已保存');
  return entity;
}

/** 按参考范围展开考生并去重指派，生成准考证号 */
function scopePool(exam: Exam): Candidate[] {
  if (exam.scope.type === 'all') return db.candidates.filter(c => c.status === 'active');
  if (exam.scope.type === 'dept')
    return db.candidates.filter(c => c.status === 'active' && exam.scope.depts.includes(c.dept));
  return db.candidates.filter(c => exam.scope.candidateIds.includes(c.id));
}
export function assignByScope(exam: Exam): number {
  const pool = scopePool(exam);
  return assignCandidates(
    exam.id,
    pool.map(c => c.id)
  );
}

export function assignCandidates(examId: string, candidateIds: string[]): number {
  const exam = getExam(examId);
  if (!exam) return 0;
  const existing = new Set(db.examCandidates.filter(ec => ec.examId === examId).map(ec => ec.candidateId));
  const fresh = candidateIds.filter(id => !existing.has(id));
  const code =
    exam.name
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'EXAM';
  fresh.forEach((cid, i) => {
    const seq = db.examCandidates.filter(ec => ec.examId === examId).length + 1;
    db.examCandidates.push({
      id: nextId('ec'),
      examId,
      candidateId: cid,
      ticketNo: `${code}${String(seq + i).padStart(4, '0')}`,
      attempts: 0,
      status: 'pending'
    });
  });
  return fresh.length;
}

/** 发布：校验 → 状态机 → 展开参考名单 */
export async function publishExam(id: string): Promise<boolean> {
  if (!demoMode.value) {
    try {
      await examPublish(id);
      await reloadExamData();
      pushToast('success', '考试已发布');
      return true;
    } catch (e) {
      pushToast('error', (e as Error).message || '发布失败');
      return false;
    }
  }
  const exam = getExam(id);
  if (!exam) return false;
  const errors = validateExamPublish(exam);
  if (errors.length > 0) {
    pushToast('error', `发布校验未通过：${errors.join('；')}`);
    return false;
  }
  if (!canTransition(exam.status, 'published')) {
    pushToast('error', '当前状态不允许发布');
    return false;
  }
  if (await bw(db.exams, 'update', { payload: { ...exam, status: 'published' } })) return true;
  exam.status = 'published';
  const added = assignByScope(exam);
  audit('发布考试', exam.name, `参考名单 ${added} 人`);
  pushToast('success', `考试已发布，参考名单 ${added} 人`);
  return true;
}

export async function transitionExam(id: string, to: Exam['status'], reason = ''): Promise<boolean> {
  if (!demoMode.value) {
    try {
      await examTransition(id, to);
      await reloadExamData();
      pushToast('success', '状态已流转');
      return true;
    } catch (e) {
      pushToast('error', (e as Error).message || '状态流转失败');
      return false;
    }
  }
  const exam = getExam(id);
  if (!exam) return false;
  if (!canTransition(exam.status, to)) {
    pushToast('error', `不允许从「${exam.status}」流转到「${to}」`);
    return false;
  }
  if (await bw(db.exams, 'update', { payload: { ...exam, status: to } })) return true;
  const from = exam.status;
  exam.status = to;
  audit('考试状态流转', exam.name, `${from} → ${to}${reason ? `（${reason}）` : ''}`);
  pushToast('success', '状态已流转');
  return true;
}

export async function removeExam(id: string): Promise<void> {
  const exam = getExam(id);
  if (!exam) return;
  if (exam.status !== 'draft') {
    pushToast('error', '仅草稿考试可删除');
    return;
  }
  if (await bw(db.exams, 'remove', { ids: [id] })) return;
  const snapshot = clone(db.exams);
  db.exams = db.exams.filter(e => e.id !== id);
  db.examCandidates = db.examCandidates.filter(ec => ec.examId !== id);
  pushToast('warning', '考试已删除', () => {
    db.exams = snapshot;
  });
}

export async function removeExamCandidate(examId: string, candidateId: string): Promise<void> {
  const ec = db.examCandidates.find(x => x.examId === examId && x.candidateId === candidateId);
  if (!ec) return;
  if (ec.status !== 'pending') {
    pushToast('error', '已参加或已交卷的考生不能移出名单');
    return;
  }
  if (await bw(db.examCandidates, 'remove', { ids: [ec.id] })) return;
  db.examCandidates = db.examCandidates.filter(x => x.id !== ec.id);
  pushToast('info', '已移出参考名单');
}

/** 补考：取该考试未及格（含缺考）考生生成新考试（沿用配置，次数+1） */
export async function createMakeUpExam(sourceId: string): Promise<Exam | null> {
  const src = getExam(sourceId);
  if (!src) return null;
  const best = bestOfAttempts(db.scores.filter(s => s.examId === sourceId));
  const failedIds = best.filter(s => !s.passed).map(s => s.candidateId);
  const absentIds = db.examCandidates
    .filter(ec => ec.examId === sourceId && (ec.status === 'absent' || ec.status === 'pending'))
    .map(ec => ec.candidateId);
  const targets = [...new Set([...failedIds, ...absentIds])];
  if (targets.length === 0) {
    pushToast('info', '没有需要补考的考生');
    return null;
  }
  const now = Date.now();
  const makeUp: Exam = {
    ...clone(src),
    id: nextId('e'),
    name: `${src.name}（补考）`,
    startTime: new Date(now + 86_400_000).toISOString(),
    endTime: new Date(now + 86_400_000 + 4 * 3_600_000).toISOString(),
    maxAttempts: src.maxAttempts + 1,
    scope: { type: 'candidates', depts: [], candidateIds: targets },
    status: 'draft',
    createdAt: new Date().toISOString().slice(0, 10)
  };
  if (await bw(db.exams, 'create', { payload: makeUp })) return makeUp;
  db.exams.unshift(makeUp);
  audit('生成补考', makeUp.name, `${targets.length} 人`);
  pushToast('success', `补考已生成（${targets.length} 人），请确认后发布`);
  return makeUp;
}

/** 考试统计速览（详情页用） */
export function examStats(examId: string) {
  const list = db.examCandidates.filter(ec => ec.examId === examId);
  return {
    total: list.length,
    pending: list.filter(x => x.status === 'pending').length,
    ongoing: list.filter(x => x.status === 'ongoing').length,
    submitted: list.filter(x => x.status === 'submitted' || x.status === 'graded').length,
    disqualified: list.filter(x => x.status === 'disqualified').length
  };
}

export type { ExamCandidate };

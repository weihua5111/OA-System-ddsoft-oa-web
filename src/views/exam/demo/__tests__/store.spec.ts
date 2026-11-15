// 20261115-chenweihua：演示层单测（DEM-T01~T10：写操作/撤销/引用保护/交卷闭环/断点续考/重置）。
// 依赖：vitest、demo/*。约束：mock 后台 API（不触达统一请求层）；每用例前重置演示态。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '@/types/api/exam';
import { db, pushToast, resetDemo, toasts } from '../store';
import { setDemoMode } from '../mode';
import { findDuplicate, removeQuestions, saveQuestion } from '../questions';
import { removePaper, savePaper } from '../papers';
import { publishExam } from '../exams';
import { enterExam, getOngoingSession, saveAnswer, submitSession } from '../sessions';
import { decideAppeal, gradeTask, publishScores, startAppealReview, submitAppeal } from '../grading';

const api = vi.hoisted(() => ({
  examList: vi.fn(),
  examCreate: vi.fn(),
  examUpdate: vi.fn(),
  examRemove: vi.fn()
}));
vi.mock('@/service/api/exam', () => api);

function newQuestion(stem: string): Question {
  return {
    id: '',
    type: 'single',
    categoryId: 'c1',
    difficulty: 2,
    stem,
    options: [
      { key: 'A', text: '甲' },
      { key: 'B', text: '乙' }
    ],
    answer: ['A'],
    referenceAnswer: '',
    analysis: '',
    score: 4,
    tags: [],
    status: 'pending',
    children: [],
    createdBy: '测试',
    createdAt: '',
    usageCount: 0
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  setDemoMode(true);
  resetDemo();
  toasts.value = [];
});

describe('DEM-T01 演示态写操作', () => {
  it('新建题目本地生效 + toast + 审计日志', async () => {
    const before = db.questions.length;
    const saved = await saveQuestion(newQuestion('演示层新题：灭火器的检查周期是？'));
    expect(saved).not.toBeNull();
    expect(db.questions.length).toBe(before + 1);
    expect(toasts.value.some(t => t.type === 'success')).toBe(true);
    expect(db.auditLogs[0].action).toBe('新建题目');
    expect(api.examCreate).not.toHaveBeenCalled();
  });

  it('DEM-T09 题干归一化查重：空白/标点差异视为重复', async () => {
    await saveQuestion(newQuestion('灭火器检查周期是多久？'));
    const dup = await saveQuestion(newQuestion('灭火器检查周期是多久 ?'));
    expect(dup).toBeNull();
    expect(findDuplicate('灭火器检查周期是多久')).toBeTruthy();
  });
});

describe('DEM-T02 删除撤销', () => {
  it('删除未引用题目后可撤销恢复', async () => {
    const saved = await saveQuestion(newQuestion('待删除题目：安全色有几种？'));
    expect(saved).not.toBeNull();
    const id = saved!.id;
    await removeQuestions([id]);
    expect(db.questions.some(q => q.id === id)).toBe(false);
    const undoToast = toasts.value.find(t => t.undo);
    expect(undoToast).toBeTruthy();
    undoToast!.undo!();
    expect(db.questions.some(q => q.id === id)).toBe(true);
  });
});

describe('DEM-T06 引用保护', () => {
  it('被试卷引用的题目禁止删除', async () => {
    const before = db.questions.length;
    await removeQuestions(['q1']);
    expect(db.questions.length).toBe(before);
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('引用'))).toBe(true);
  });

  it('被考试引用的试卷禁止删除', async () => {
    const before = db.papers.length;
    await removePaper('p1');
    expect(db.papers.length).toBe(before);
  });

  it('试卷校验：及格分大于总分阻断保存', async () => {
    const paper = { ...db.papers[0], id: '', name: '非法卷', passScore: 999 };
    const saved = await savePaper(paper);
    expect(saved).toBeNull();
  });
});

describe('DEM-T07/T08 交卷→阅卷→发布闭环', () => {
  it('交卷自动判客观分，主观题生成阅卷任务；批完发布后及格发证', async () => {
    // e1 考生 c06（pending）入场
    const { session, reason } = await enterExam('e1', 'c06');
    expect(reason).toBeUndefined();
    expect(session).toBeTruthy();
    // 全部客观题答对，简答写文本
    session!.questions.forEach(q => {
      if (q.type === 'essay') saveAnswer(session!.id, q.id, ['我的作答']);
      else if (q.type === 'blank')
        saveAnswer(
          session!.id,
          q.id,
          q.answer.map(a => a.split('|')[0])
        );
      else if (q.type !== 'material') saveAnswer(session!.id, q.id, [...q.answer]);
    });
    await submitSession(session!.id);
    const record = db.scores.find(s => s.sessionId === session!.id);
    expect(record).toBeTruthy();
    expect(record!.objectiveScore).toBeGreaterThan(0);
    expect(record!.status).toBe('unpublished');
    const task = db.gradingTasks.find(t => t.sessionId === session!.id);
    expect(task).toBeTruthy();
    expect(task!.status).toBe('pending');
    // 批改 → 发布 → 发证
    await gradeTask(task!.id, { score: 18, comment: '不错', grader: '李阅卷' });
    await publishScores('e1', [record!.id]);
    expect(record!.status).toBe('published');
    expect(record!.totalScore).toBe(record!.objectiveScore + 18);
    expect(record!.passed).toBe(true);
    expect(db.certificates.some(c => c.scoreId === record!.id)).toBe(true);
    // 幂等：重复发布不重复发证
    const certCount = db.certificates.length;
    await publishScores('e1', [record!.id]);
    expect(db.certificates.length).toBe(certCount);
  });

  it('申诉闭环：提交→受理→改判留痕', async () => {
    const record = db.scores.find(s => s.examId === 'e3' && s.status === 'published');
    expect(record).toBeTruthy();
    await submitAppeal(record!.id, '简答给分偏低');
    expect(record!.status).toBe('appealing');
    await startAppealReview(record!.id);
    const old = record!.totalScore;
    await decideAppeal(record!.id, {
      action: 'adjust',
      newScore: old + 5,
      reason: '补判要点',
      by: '阅卷组长',
      now: Date.now()
    });
    expect(record!.status).toBe('adjusted');
    expect(record!.totalScore).toBe(old + 5);
    expect(record!.appeal!.history).toHaveLength(1);
    expect(record!.appeal!.history[0].from).toBe(old);
  });

  it('违纪成绩不可申诉', async () => {
    const record = db.scores.find(s => s.disqualified);
    expect(record).toBeTruthy();
    await submitAppeal(record!.id, '不服');
    expect(record!.appeal).toBeUndefined();
  });
});

describe('DEM-T09 断点续考', () => {
  it('答案保存后快照持久化，重置播种可恢复', async () => {
    const { session } = await enterExam('e1', 'c07');
    expect(session).toBeTruthy();
    const qid = session!.questions[0].id;
    saveAnswer(session!.id, qid, ['B']);
    const raw = localStorage.getItem('exam-session-snapshot');
    expect(raw).toBeTruthy();
    const saved = JSON.parse(raw!) as { id: string; answers: Record<string, string[]> }[];
    expect(saved.find(s => s.id === session!.id)?.answers[qid]).toEqual(['B']);
    // 模拟刷新：reloadExamData 重播种子后合并快照（resetDemo 是显式清档，会清快照，不走这里）
    const { reloadExamData } = await import('../source');
    await reloadExamData();
    const restored = getOngoingSession('e1', 'c07');
    expect(restored?.answers[qid]).toEqual(['B']);
  });
});

describe('DEM-T10 演示重置', () => {
  it('重置后种子规模恢复', async () => {
    await saveQuestion(newQuestion('重置前新增题'));
    resetDemo();
    expect(db.questions.length).toBe(39);
    expect(db.exams.length).toBe(5);
    expect(db.scores.length).toBeGreaterThanOrEqual(14);
  });
});

describe('发布校验', () => {
  it('草稿缺试卷时发布阻断', async () => {
    const draft = db.exams.find(e => e.id === 'e4');
    expect(draft).toBeTruthy();
    draft!.paperId = '';
    const ok = await publishExam('e4');
    expect(ok).toBe(false);
    expect(draft!.status).toBe('draft');
  });
});

describe('pushToast', () => {
  it('toast 自动消退', () => {
    vi.useFakeTimers();
    pushToast('info', '临时提示');
    expect(toasts.value).toHaveLength(1);
    vi.advanceTimersByTime(4000);
    expect(toasts.value).toHaveLength(0);
    vi.useRealTimers();
  });
});

describe('自动公布客观卷（成绩记录引用回归）', () => {
  it('纯客观卷交卷后自动公布且及格，成绩落在 db 同一条记录', async () => {
    const now = Date.now();
    db.exams.push({
      ...db.exams[0],
      id: 'eauto',
      name: '自动公布客观卷',
      paperId: 'p2',
      publishMode: 'auto',
      status: 'ongoing',
      startTime: new Date(now - 60_000).toISOString(),
      endTime: new Date(now + 3_600_000).toISOString(),
      passScore: 36,
      certTemplateId: ''
    });
    db.examCandidates.push({
      id: 'ecauto',
      examId: 'eauto',
      candidateId: 'c08',
      ticketNo: 'AUTO0001',
      attempts: 0,
      status: 'pending'
    });
    const { session, reason } = await enterExam('eauto', 'c08');
    expect(reason).toBeUndefined();
    expect(session).toBeTruthy();
    session!.questions.forEach(q =>
      saveAnswer(
        session!.id,
        q.id,
        q.answer.map(a => a.split('|')[0])
      )
    );
    await submitSession(session!.id);
    const rec = db.scores.find(s => s.sessionId === session!.id);
    expect(rec).toBeTruthy();
    expect(rec!.status).toBe('published');
    expect(rec!.passed).toBe(true);
    expect(rec!.totalScore).toBe(60);
    // 公布状态必须作用在库内记录（而非脱离引用的克隆）
    expect(db.scores.find(s => s.id === rec!.id)!.status).toBe('published');
  });
});

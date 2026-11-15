// 20261115-chenweihua：统计单测（需求 EX-ANA-*，用例 STA-T01~T08）。
import { describe, expect, it } from 'vitest';
import type { Candidate, ScoreRecord, SessionQuestion } from '@/types/api/exam';
import { deptComparison, examSummary, knowledgeMastery, questionAccuracy, rankScores, scoreBuckets } from '../stats';
import { makeQuestion } from './fixtures';

function makeScore(patch: Partial<ScoreRecord>): ScoreRecord {
  return {
    id: `sc${Math.random()}`,
    examId: 'e1',
    candidateId: 'c1',
    sessionId: 's1',
    objectiveScore: 0,
    subjectiveScore: 0,
    totalScore: 0,
    passed: false,
    rank: 0,
    status: 'published',
    disqualified: false,
    ...patch
  };
}

describe('examSummary', () => {
  it('STA-T01 平均/最高/最低/及格率', () => {
    const r = examSummary([55, 65, 75, 85, 95], 60);
    expect(r).toMatchObject({ count: 5, avg: 75, max: 95, min: 55, passRate: 80 });
  });

  it('STA-T02 标准差（总体口径）≈14.14', () => {
    const r = examSummary([55, 65, 75, 85, 95], 60);
    expect(r.stdDev).toBeCloseTo(14.14, 1);
  });

  it('STA-T05 空集返回零值不抛异常', () => {
    expect(examSummary([], 60)).toEqual({ count: 0, avg: 0, max: 0, min: 0, passRate: 0, stdDev: 0 });
  });
});

describe('scoreBuckets', () => {
  it('STA-T03 分数段人数正确且总和=人数（按总分百分比）', () => {
    const buckets = scoreBuckets([55, 65, 75, 85, 95], 100);
    expect(buckets.map(b => b.count)).toEqual([1, 1, 1, 1, 1]);
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(5);
    expect(buckets[0].label).toBe('60%以下');
  });

  it('非 100 总分按百分比归段', () => {
    const buckets = scoreBuckets([30, 50], 50);
    expect(buckets.map(b => b.count)).toEqual([0, 1, 0, 0, 1]);
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(2);
  });
});

describe('rankScores', () => {
  it('STA-T06 同分同名次（1,2,2,4），原地写入 rank', () => {
    const records = [
      makeScore({ candidateId: 'a', totalScore: 90 }),
      makeScore({ candidateId: 'b', totalScore: 80 }),
      makeScore({ candidateId: 'c', totalScore: 80 }),
      makeScore({ candidateId: 'd', totalScore: 70 })
    ];
    rankScores(records);
    expect(records.map(r => r.rank)).toEqual([1, 2, 2, 4]);
  });

  it('违纪 0 分排最后', () => {
    const records = [
      makeScore({ candidateId: 'a', totalScore: 0, disqualified: true }),
      makeScore({ candidateId: 'b', totalScore: 0 })
    ];
    rankScores(records);
    expect(records.find(r => r.candidateId === 'b')?.rank).toBe(1);
    expect(records.find(r => r.candidateId === 'a')?.rank).toBe(2);
  });
});

describe('questionAccuracy', () => {
  it('STA-T04 答对/作答，未答不计入分母', () => {
    const q: SessionQuestion = { ...makeQuestion({ type: 'single', answer: ['A'] }), paperScore: 5 };
    const sessions = [
      { answers: { [q.id]: ['A'] } },
      { answers: { [q.id]: ['B'] } },
      { answers: { [q.id]: ['A'] } },
      { answers: {} }
    ];
    const r = questionAccuracy(q, sessions, { multipleStrategy: 'partial', blankMatch: 'ignoreCase' });
    expect(r).toEqual({ answered: 3, correct: 2, rate: 66.7 });
  });

  it('无人作答返回 0', () => {
    const q: SessionQuestion = { ...makeQuestion({ type: 'single' }), paperScore: 5 };
    expect(questionAccuracy(q, [{ answers: {} }], { multipleStrategy: 'partial', blankMatch: 'ignoreCase' }).rate).toBe(
      0
    );
  });
});

describe('deptComparison', () => {
  it('STA-T07 按部门聚合平均分/及格率', () => {
    const candidates: Candidate[] = [
      { id: 'a', name: '甲', empNo: '1', dept: '生产部', email: '', tags: [], status: 'active' },
      { id: 'b', name: '乙', empNo: '2', dept: '生产部', email: '', tags: [], status: 'active' },
      { id: 'c', name: '丙', empNo: '3', dept: '研发部', email: '', tags: [], status: 'active' }
    ];
    const scores = [
      makeScore({ candidateId: 'a', totalScore: 80, passed: true }),
      makeScore({ candidateId: 'b', totalScore: 40, passed: false }),
      makeScore({ candidateId: 'c', totalScore: 90, passed: true })
    ];
    const r = deptComparison(scores, candidates);
    expect(r).toHaveLength(2);
    const prod = r.find(d => d.dept === '生产部');
    expect(prod).toMatchObject({ count: 2, avg: 60, passRate: 50 });
    expect(r.find(d => d.dept === '研发部')).toMatchObject({ count: 1, avg: 90, passRate: 100 });
  });
});

describe('knowledgeMastery', () => {
  it('STA-T08 按标签聚合得分率', () => {
    const q1: SessionQuestion = { ...makeQuestion({ type: 'single', answer: ['A'], tags: ['消防'] }), paperScore: 10 };
    const q2: SessionQuestion = {
      ...makeQuestion({ type: 'single', answer: ['B'], tags: ['消防', '电气'] }),
      paperScore: 10
    };
    const sessions = [{ answers: { [q1.id]: ['A'], [q2.id]: ['B'] } }, { answers: { [q1.id]: ['A'], [q2.id]: ['C'] } }];
    const r = knowledgeMastery([q1, q2], sessions, { multipleStrategy: 'partial', blankMatch: 'ignoreCase' });
    const fire = r.find(k => k.tag === '消防');
    expect(fire).toMatchObject({ earned: 30, full: 40, rate: 75 });
    expect(r.find(k => k.tag === '电气')).toMatchObject({ earned: 10, full: 20, rate: 50 });
  });
});

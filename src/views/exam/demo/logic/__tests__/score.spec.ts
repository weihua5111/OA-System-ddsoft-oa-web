// 20261115-chenweihua：成绩流转单测（需求 EX-SCO-*，用例 SCO-T01~T05）。
import { describe, expect, it } from 'vitest';
import type { ScoreRecord } from '@/types/api/exam';
import { applyAppealDecision, bestOfAttempts, canAppealTransition, isScoreVisible } from '../score';

function makeScore(patch: Partial<ScoreRecord> = {}): ScoreRecord {
  return {
    id: 'sc1',
    examId: 'e1',
    candidateId: 'c1',
    sessionId: 's1',
    objectiveScore: 50,
    subjectiveScore: 20,
    totalScore: 70,
    passed: true,
    rank: 1,
    status: 'published',
    disqualified: false,
    ...patch
  };
}

describe('isScoreVisible', () => {
  it('SCO-T01 发布/改判/申诉中可见，待公布不可见', () => {
    expect(isScoreVisible(makeScore({ status: 'published' }))).toBe(true);
    expect(isScoreVisible(makeScore({ status: 'adjusted' }))).toBe(true);
    expect(isScoreVisible(makeScore({ status: 'appealing' }))).toBe(true);
    expect(isScoreVisible(makeScore({ status: 'unpublished' }))).toBe(false);
  });
});

describe('canAppealTransition', () => {
  it('SCO-T02 合法流转：pending→reviewing→upheld/adjusted', () => {
    expect(canAppealTransition('pending', 'reviewing')).toBe(true);
    expect(canAppealTransition('reviewing', 'upheld')).toBe(true);
    expect(canAppealTransition('reviewing', 'adjusted')).toBe(true);
  });

  it('非法流转拒绝', () => {
    expect(canAppealTransition('pending', 'adjusted')).toBe(false);
    expect(canAppealTransition('upheld', 'reviewing')).toBe(false);
    expect(canAppealTransition('adjusted', 'pending')).toBe(false);
  });
});

describe('applyAppealDecision', () => {
  it('维持原分：状态与总分不变', () => {
    const record = makeScore({
      status: 'appealing',
      appeal: { reason: '分数有误', status: 'reviewing', submittedAt: 1, handler: '', result: '', history: [] }
    });
    const out = applyAppealDecision(record, { action: 'uphold', reason: '复核无误', by: '阅卷组长', now: 2000 });
    expect(out.totalScore).toBe(70);
    expect(out.appeal?.status).toBe('upheld');
    expect(out.appeal?.result).toBe('复核无误');
    expect(out.status).toBe('published');
  });

  it('SCO-T03 改判：新分写入+原分留痕+理由必填', () => {
    const record = makeScore({
      status: 'appealing',
      appeal: { reason: '漏判一题', status: 'reviewing', submittedAt: 1, handler: '', result: '', history: [] }
    });
    const out = applyAppealDecision(record, {
      action: 'adjust',
      newScore: 85,
      reason: '补判第3题',
      by: '阅卷组长',
      now: 2000
    });
    expect(out.totalScore).toBe(85);
    expect(out.status).toBe('adjusted');
    expect(out.appeal?.status).toBe('adjusted');
    expect(out.appeal?.history).toHaveLength(1);
    expect(out.appeal?.history[0]).toMatchObject({ from: 70, to: 85, by: '阅卷组长', reason: '补判第3题', time: 2000 });
  });

  it('改判缺理由/缺新分 → 抛错', () => {
    const record = makeScore({
      status: 'appealing',
      appeal: { reason: 'x', status: 'reviewing', submittedAt: 1, handler: '', result: '', history: [] }
    });
    expect(() => applyAppealDecision(record, { action: 'adjust', reason: '', by: 'x', now: 1 })).toThrowError(/理由/);
    expect(() => applyAppealDecision(record, { action: 'adjust', reason: 'x', by: 'x', now: 1 })).toThrowError(/新分/);
  });

  it('输入不可变：原记录不被修改', () => {
    const record = makeScore({
      status: 'appealing',
      appeal: { reason: 'x', status: 'reviewing', submittedAt: 1, handler: '', result: '', history: [] }
    });
    applyAppealDecision(record, { action: 'uphold', reason: '无误', by: 'x', now: 1 });
    expect(record.appeal?.status).toBe('reviewing');
    expect(record.totalScore).toBe(70);
  });
});

describe('bestOfAttempts', () => {
  it('SCO-T05 重考取最高分', () => {
    const records = [
      makeScore({ id: 'a', candidateId: 'c1', totalScore: 60, sessionId: 's1' }),
      makeScore({ id: 'b', candidateId: 'c1', totalScore: 82, sessionId: 's2' }),
      makeScore({ id: 'c', candidateId: 'c2', totalScore: 55, sessionId: 's3' })
    ];
    const best = bestOfAttempts(records);
    expect(best).toHaveLength(2);
    expect(best.find(r => r.candidateId === 'c1')?.totalScore).toBe(82);
    expect(best.find(r => r.candidateId === 'c2')?.totalScore).toBe(55);
  });

  it('违纪记录不参与最高分竞争', () => {
    const records = [
      makeScore({ id: 'a', candidateId: 'c1', totalScore: 0, disqualified: true }),
      makeScore({ id: 'b', candidateId: 'c1', totalScore: 82 })
    ];
    const best = bestOfAttempts(records);
    expect(best).toHaveLength(1);
    expect(best[0].totalScore).toBe(82);
  });
});

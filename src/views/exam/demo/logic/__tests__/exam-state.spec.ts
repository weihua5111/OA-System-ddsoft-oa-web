// 20261115-chenweihua：考试生命周期单测（需求 EX-EXAM-*，用例 EXA-T01~T08）。
import { describe, expect, it } from 'vitest';
import type { Exam } from '@/types/api/exam';
import { canEnterExam, canTransition, deriveExamStatus, validateExamPublish } from '../exam-state';

const T0 = new Date('2026-11-15T09:00:00').getTime();
const T1 = new Date('2026-11-15T11:00:00').getTime();

function makeExam(patch: Partial<Exam> = {}): Exam {
  return {
    id: 'e1',
    name: '安全生产考核',
    paperId: 'p1',
    kind: 'formal',
    description: '',
    startTime: '2026-11-15T09:00:00',
    endTime: '2026-11-15T11:00:00',
    duration: 60,
    lateMinutes: 15,
    maxAttempts: 1,
    antiCheat: {
      switchLimit: 3,
      forceSubmit: true,
      disableCopy: true,
      monitorFullscreen: true,
      shuffleQuestions: false,
      shuffleOptions: false
    },
    scope: { type: 'all', depts: [], candidateIds: [] },
    passScore: 60,
    publishMode: 'manual',
    certTemplateId: '',
    status: 'published',
    createdBy: '管理员',
    createdAt: '2026-11-10',
    ...patch
  };
}

describe('canTransition 状态机', () => {
  it('EXA-T01 主链路全部允许', () => {
    expect(canTransition('draft', 'published')).toBe(true);
    expect(canTransition('published', 'ongoing')).toBe(true);
    expect(canTransition('ongoing', 'ended')).toBe(true);
    expect(canTransition('ended', 'archived')).toBe(true);
  });

  it('EXA-T02 非法跳转拒绝', () => {
    expect(canTransition('draft', 'ongoing')).toBe(false);
    expect(canTransition('ended', 'published')).toBe(false);
    expect(canTransition('archived', 'draft')).toBe(false);
    expect(canTransition('archived', 'ended')).toBe(false);
    expect(canTransition('cancelled', 'published')).toBe(false);
  });

  it('EXA-T03 取消：已发布/进行中允许，草稿/已结束拒绝', () => {
    expect(canTransition('published', 'cancelled')).toBe(true);
    expect(canTransition('ongoing', 'cancelled')).toBe(true);
    expect(canTransition('draft', 'cancelled')).toBe(false);
    expect(canTransition('ended', 'cancelled')).toBe(false);
  });
});

describe('deriveExamStatus 时间推导', () => {
  it('EXA-T04 未到开始时间 → 已发布', () => {
    expect(deriveExamStatus(makeExam(), T0 - 1000)).toBe('published');
  });

  it('EXA-T05 时间窗内 → 进行中', () => {
    expect(deriveExamStatus(makeExam(), T0)).toBe('ongoing');
    expect(deriveExamStatus(makeExam(), T1 - 1)).toBe('ongoing');
  });

  it('EXA-T06 到结束时间 → 已结束', () => {
    expect(deriveExamStatus(makeExam(), T1)).toBe('ended');
  });

  it('草稿/已归档/已取消不被时间推导改变', () => {
    expect(deriveExamStatus(makeExam({ status: 'draft' }), T0 + 1)).toBe('draft');
    expect(deriveExamStatus(makeExam({ status: 'archived' }), T0 + 1)).toBe('archived');
    expect(deriveExamStatus(makeExam({ status: 'cancelled' }), T0 + 1)).toBe('cancelled');
  });
});

describe('validateExamPublish 发布校验', () => {
  it('EXA-T07 未选试卷/时间非法/参考范围空 → 字段级错误', () => {
    expect(validateExamPublish(makeExam({ paperId: '' }))).toContain('请选择试卷');
    expect(validateExamPublish(makeExam({ endTime: '2026-11-15T08:00:00' }))).toContain('结束时间必须晚于开始时间');
    expect(validateExamPublish(makeExam({ scope: { type: 'candidates', depts: [], candidateIds: [] } }))).toContain(
      '参考范围不能为空'
    );
    expect(validateExamPublish(makeExam({ scope: { type: 'dept', depts: [], candidateIds: [] } }))).toContain(
      '参考范围不能为空'
    );
    expect(validateExamPublish(makeExam())).toEqual([]);
  });
});

describe('canEnterExam 入场判定', () => {
  const base = { attempts: 0, status: 'pending' as const };

  it('正常入场', () => {
    expect(canEnterExam(makeExam(), base, T0 + 60_000)).toEqual({ ok: true });
  });

  it('EXA-T08 迟到超限拒绝', () => {
    const r = canEnterExam(makeExam(), base, T0 + 16 * 60_000);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/迟到/);
  });

  it('次数用完拒绝', () => {
    const r = canEnterExam(makeExam(), { attempts: 1, status: 'submitted' }, T0 + 1000);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/次数/);
  });

  it('非进行中拒绝；取消资格拒绝；结束时间后拒绝', () => {
    expect(canEnterExam(makeExam({ status: 'published' }), base, T0 - 1000).ok).toBe(false);
    expect(canEnterExam(makeExam(), { attempts: 0, status: 'disqualified' }, T0 + 1000).reason).toMatch(/资格/);
    expect(canEnterExam(makeExam(), base, T1 + 1000).ok).toBe(false);
  });

  it('多次机会：提交过但次数未用完可再入场', () => {
    expect(canEnterExam(makeExam({ maxAttempts: 2 }), { attempts: 1, status: 'submitted' }, T0 + 1000).ok).toBe(true);
  });
});

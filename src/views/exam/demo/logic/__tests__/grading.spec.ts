// 20261115-chenweihua：客观题判分单测（需求 EX-GRA-01，用例 GRA-T01~T12）。
import { describe, expect, it } from 'vitest';
import type { ExamSettings } from '@/types/api/exam';
import { gradeObjective, gradeObjectiveTotal } from '../grading';
import { makeQuestion } from './fixtures';

const POLICY: Pick<ExamSettings, 'multipleStrategy' | 'blankMatch'> = {
  multipleStrategy: 'partial',
  blankMatch: 'ignoreCase'
};

describe('gradeObjective 单选/判断', () => {
  it('GRA-T01 单选：答对满分 / 答错 0 / 未答 0', () => {
    const q = makeQuestion({ type: 'single', answer: ['B'], score: 4 });
    expect(gradeObjective(q, ['B'], { policy: POLICY })).toMatchObject({
      score: 4,
      result: 'full',
      needsManual: false
    });
    expect(gradeObjective(q, ['A'], { policy: POLICY })).toMatchObject({ score: 0, result: 'wrong' });
    expect(gradeObjective(q, undefined, { policy: POLICY })).toMatchObject({ score: 0, result: 'empty' });
    expect(gradeObjective(q, [], { policy: POLICY })).toMatchObject({ score: 0, result: 'empty' });
  });

  it('GRA-T07 判断题', () => {
    const q = makeQuestion({ type: 'judge', answer: ['true'], score: 2 });
    expect(gradeObjective(q, ['true'], { policy: POLICY }).score).toBe(2);
    expect(gradeObjective(q, ['false'], { policy: POLICY }).score).toBe(0);
  });
});

describe('gradeObjective 多选', () => {
  const q = makeQuestion({ type: 'multiple', answer: ['A', 'B', 'C'], score: 6 });

  it('GRA-T02 全对满分（与顺序无关）', () => {
    expect(gradeObjective(q, ['C', 'A', 'B'], { policy: POLICY })).toMatchObject({ score: 6, result: 'full' });
  });

  it('GRA-T03 漏选半分（向下取整到 0.5）', () => {
    expect(gradeObjective(q, ['A', 'B'], { policy: POLICY })).toMatchObject({ score: 3, result: 'partial' });
    const odd = makeQuestion({ type: 'multiple', answer: ['A', 'B'], score: 3 });
    expect(gradeObjective(odd, ['A'], { policy: POLICY }).score).toBe(1.5);
  });

  it('GRA-T04 错选零分（两种策略同）', () => {
    expect(gradeObjective(q, ['A', 'D'], { policy: POLICY })).toMatchObject({ score: 0, result: 'wrong' });
    expect(gradeObjective(q, ['A', 'D'], { policy: { ...POLICY, multipleStrategy: 'strict' } }).score).toBe(0);
  });

  it('GRA-T05 严格策略漏选零分', () => {
    expect(gradeObjective(q, ['A', 'B'], { policy: { ...POLICY, multipleStrategy: 'strict' } })).toMatchObject({
      score: 0,
      result: 'wrong'
    });
  });

  it('GRA-T06 全不选/未答零分', () => {
    expect(gradeObjective(q, [], { policy: POLICY }).result).toBe('empty');
    expect(gradeObjective(q, undefined, { policy: POLICY }).score).toBe(0);
  });
});

describe('gradeObjective 填空', () => {
  it('GRA-T08 忽略大小写与首尾空白', () => {
    const q = makeQuestion({ type: 'blank', answer: ['Hello'], score: 4 });
    expect(gradeObjective(q, ['  hello '], { policy: POLICY }).score).toBe(4);
    expect(gradeObjective(q, ['HELLO'], { policy: POLICY }).score).toBe(4);
  });

  it('精确策略下大小写不同不给分', () => {
    const q = makeQuestion({ type: 'blank', answer: ['Hello'], score: 4 });
    expect(gradeObjective(q, ['hello'], { policy: { ...POLICY, blankMatch: 'exact' } }).score).toBe(0);
  });

  it('GRA-T09 多空按空均分', () => {
    const q = makeQuestion({ type: 'blank', answer: ['北京', '上海'], score: 4 });
    expect(gradeObjective(q, ['北京', '广州'], { policy: POLICY })).toMatchObject({ score: 2, result: 'partial' });
    expect(gradeObjective(q, ['北京', '上海'], { policy: POLICY }).score).toBe(4);
  });

  it('GRA-T10 同空多答案任一匹配即给分', () => {
    const q = makeQuestion({ type: 'blank', answer: ['北京|北京市'], score: 3 });
    expect(gradeObjective(q, ['北京市'], { policy: POLICY }).score).toBe(3);
    expect(gradeObjective(q, ['北京市 '], { policy: POLICY }).score).toBe(3);
  });
});

describe('gradeObjective 主观题与材料题', () => {
  it('GRA-T11 简答/材料题标记需人工，不计客观分', () => {
    const essay = makeQuestion({ type: 'essay', score: 10 });
    expect(gradeObjective(essay, ['作答内容'], { policy: POLICY })).toMatchObject({ score: 0, needsManual: true });
  });

  it('GRA-T12 材料题：客观子题自动判分，主观子题留人工', () => {
    const material = makeQuestion({
      type: 'material',
      score: 9,
      children: [
        makeQuestion({ type: 'single', answer: ['A'], score: 4 }),
        makeQuestion({ type: 'judge', answer: ['false'], score: 2 }),
        makeQuestion({ type: 'essay', score: 3 })
      ]
    });
    const childIds = material.children.map(c => c.id);
    const answers: Record<string, string[]> = {
      [childIds[0]]: ['A'],
      [childIds[1]]: ['false'],
      [childIds[2]]: ['主观作答']
    };
    const r = gradeObjective(material, answers[material.id], { policy: POLICY, allAnswers: answers });
    expect(r.score).toBe(6);
    expect(r.needsManual).toBe(true);
    expect(r.result).toBe('partial');
  });
});

describe('gradeObjectiveTotal', () => {
  it('汇总客观分并收集主观题 id', () => {
    const qs = [
      makeQuestion({ type: 'single', answer: ['A'], score: 5 }),
      makeQuestion({ type: 'essay', score: 10 }),
      makeQuestion({ type: 'judge', answer: ['true'], score: 2 })
    ].map(q => ({ ...q, paperScore: q.score }));
    const answers: Record<string, string[]> = { [qs[0].id]: ['A'], [qs[1].id]: ['文本'], [qs[2].id]: ['false'] };
    const r = gradeObjectiveTotal(qs, answers, POLICY);
    expect(r.objectiveScore).toBe(5);
    expect(r.manualQuestionIds).toEqual([qs[1].id]);
  });
});

// 20261115-chenweihua：组卷逻辑单测（需求 EX-PAP-*，用例 PAP-T01~T09）。
import { describe, expect, it } from 'vitest';
import type { Paper, PaperSection } from '@/types/api/exam';
import { composePaper, createSeededRng, shuffleOptions, shuffleQuestions, validatePaper } from '../paper';
import { CATEGORIES, makePool, makeQuestion } from './fixtures';

function section(patch: Partial<PaperSection>): PaperSection {
  return {
    id: `s${Math.random()}`,
    title: '大题',
    questionType: 'single',
    scoreEach: 5,
    questionIds: [],
    ...patch
  };
}

function makePaper(patch: Partial<Paper>): Paper {
  return {
    id: 'p1',
    name: '试卷',
    mode: 'fixed',
    description: '',
    sections: [],
    totalScore: 100,
    passScore: 60,
    shuffleQuestions: false,
    shuffleOptions: false,
    createdBy: '出题人',
    createdAt: '2026-11-01',
    ...patch
  };
}

describe('composePaper 随机组卷', () => {
  it('PAP-T01 按规则抽题：数量/分值/无重复', () => {
    const pool = makePool('single', 10);
    const sections = [
      section({ questionType: 'single', scoreEach: 5, rule: { categoryId: '', count: 3, difficultyMix: [1, 1, 1] } })
    ];
    const out = composePaper(sections, pool, { categories: CATEGORIES, seed: 42 });
    expect(out).toHaveLength(3);
    expect(new Set(out.map(q => q.id)).size).toBe(3);
    expect(out.every(q => q.paperScore === 5)).toBe(true);
  });

  it('PAP-T02 题库存量不足：抛出含题型与缺口的错误', () => {
    const pool = makePool('single', 2);
    const sections = [
      section({ questionType: 'single', rule: { categoryId: '', count: 5, difficultyMix: [1, 1, 1] } })
    ];
    expect(() => composePaper(sections, pool, { categories: CATEGORIES, seed: 1 })).toThrowError(/单选题.*不足.*缺 ?3/);
  });

  it('PAP-T03 同种子同规则结果完全一致', () => {
    const pool = makePool('single', 20);
    const sections = [
      section({ questionType: 'single', rule: { categoryId: '', count: 5, difficultyMix: [1, 1, 1] } })
    ];
    const a = composePaper(sections, pool, { categories: CATEGORIES, seed: 7 });
    const b = composePaper(sections, pool, { categories: CATEGORIES, seed: 7 });
    expect(a.map(q => q.id)).toEqual(b.map(q => q.id));
  });

  it('PAP-T04 不同种子结果不同', () => {
    const pool = makePool('single', 30);
    const sections = [
      section({ questionType: 'single', rule: { categoryId: '', count: 3, difficultyMix: [1, 1, 1] } })
    ];
    const a = composePaper(sections, pool, { categories: CATEGORIES, seed: 1 });
    const b = composePaper(sections, pool, { categories: CATEGORIES, seed: 999 });
    expect(a.map(q => q.id)).not.toEqual(b.map(q => q.id));
  });

  it('PAP-T05 难度配额：易2中2难1；难档不足时从相邻档补齐且总数不变', () => {
    const easy = makePool('single', 6, { difficulty: 1 });
    const mid = makePool('single', 6, { difficulty: 3 });
    const hard = makePool('single', 1, { difficulty: 5 });
    const sections = [
      section({ questionType: 'single', rule: { categoryId: '', count: 5, difficultyMix: [2, 2, 1] } })
    ];
    const out = composePaper(sections, [...easy, ...mid, ...hard], { categories: CATEGORIES, seed: 5 });
    expect(out).toHaveLength(5);
    expect(out.filter(q => q.difficulty <= 2).length).toBeGreaterThanOrEqual(2);
    expect(out.filter(q => q.difficulty === 3).length).toBeGreaterThanOrEqual(2);
    expect(out.filter(q => q.difficulty >= 4)).toHaveLength(1);
  });

  it('PAP-T06 分类范围限定（含子分类）', () => {
    const inScope = makePool('single', 4, { categoryId: 'c1a' });
    const outScope = makePool('single', 4, { categoryId: 'c2' });
    const sections = [
      section({ questionType: 'single', rule: { categoryId: 'c1', count: 3, difficultyMix: [1, 1, 1] } })
    ];
    const out = composePaper(sections, [...inScope, ...outScope], { categories: CATEGORIES, seed: 3 });
    expect(out.every(q => q.categoryId === 'c1a')).toBe(true);
  });

  it('PAP-T07 混合模式：固定题在前且不被随机重复抽中', () => {
    const pool = makePool('single', 10);
    const fixedIds = [pool[0].id, pool[1].id];
    const sections = [
      section({ title: '固定', questionType: 'single', questionIds: fixedIds, scoreEach: 10 }),
      section({ title: '随机', questionType: 'single', rule: { categoryId: '', count: 3, difficultyMix: [1, 1, 1] } })
    ];
    const out = composePaper(sections, pool, { categories: CATEGORIES, seed: 8 });
    expect(out).toHaveLength(5);
    expect(out.slice(0, 2).map(q => q.id)).toEqual(fixedIds);
    expect(out.slice(2).some(q => fixedIds.includes(q.id))).toBe(false);
    expect(out[0].paperScore).toBe(10);
  });

  it('PAP-T09 选项乱序：同种子稳定，答案 key 随选项文本走', () => {
    const q = makeQuestion({ type: 'single', answer: ['B'] });
    const a = shuffleOptions(q, 11);
    const b = shuffleOptions(q, 11);
    expect(a.options.map(o => o.key)).toEqual(b.options.map(o => o.key));
    const correctText = q.options.find(o => o.key === 'B')?.text;
    const newKey = a.answer[0];
    expect(a.options.find(o => o.key === newKey)?.text).toBe(correctText);
  });
});

describe('shuffleQuestions', () => {
  it('同种子稳定、不同种子大概率不同、元素不丢', () => {
    const pool = makePool('single', 12);
    const a = shuffleQuestions(pool, 3);
    const b = shuffleQuestions(pool, 3);
    expect(a.map(q => q.id)).toEqual(b.map(q => q.id));
    expect(new Set(a.map(q => q.id))).toEqual(new Set(pool.map(q => q.id)));
    expect(a.map(q => q.id)).not.toEqual(pool.map(q => q.id));
  });
});

describe('createSeededRng', () => {
  it('输出 [0,1) 且可复现', () => {
    const r1 = createSeededRng(9);
    const r2 = createSeededRng(9);
    for (let i = 0; i < 50; i += 1) {
      const v = r1();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(v).toBe(r2());
    }
  });
});

describe('validatePaper', () => {
  it('PAP-T08 空卷/总分0/及格分超限/及格分非正 均阻断', () => {
    expect(validatePaper(makePaper({ sections: [], totalScore: 0 }))).toContain('试卷为空');
    expect(validatePaper(makePaper({ sections: [section({ questionIds: ['q1'] })], totalScore: 0 }))).toContain(
      '总分必须大于 0'
    );
    expect(
      validatePaper(makePaper({ sections: [section({ questionIds: ['q1'] })], totalScore: 50, passScore: 60 }))
    ).toContain('及格分不能大于总分');
    expect(
      validatePaper(makePaper({ sections: [section({ questionIds: ['q1'] })], totalScore: 50, passScore: 0 }))
    ).toContain('及格分必须大于 0');
  });

  it('合法试卷无错误', () => {
    expect(
      validatePaper(makePaper({ sections: [section({ questionIds: ['q1'] })], totalScore: 50, passScore: 30 }))
    ).toEqual([]);
  });
});

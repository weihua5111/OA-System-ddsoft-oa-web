// 20261115-chenweihua：考试逻辑单测共用夹具。
import type { Question, QuestionCategory, QuestionType } from '@/types/api/exam';

let seq = 0;

function defaultAnswer(type: QuestionType): string[] {
  if (type === 'judge') return ['true'];
  if (type === 'single') return ['A'];
  if (type === 'multiple') return ['A', 'C'];
  return [];
}

export function makeQuestion(patch: Partial<Question> & { type: QuestionType }): Question {
  seq += 1;
  const base: Question = {
    id: `q${seq}`,
    type: patch.type,
    categoryId: 'c1',
    difficulty: 3,
    stem: `题目${seq}`,
    options:
      patch.type === 'single' || patch.type === 'multiple'
        ? [
            { key: 'A', text: '甲' },
            { key: 'B', text: '乙' },
            { key: 'C', text: '丙' },
            { key: 'D', text: '丁' }
          ]
        : [],
    answer: defaultAnswer(patch.type),
    referenceAnswer: '',
    analysis: '',
    score: 5,
    tags: [],
    status: 'approved',
    children: [],
    createdBy: '出题人',
    createdAt: '2026-11-01',
    usageCount: 0
  };
  return { ...base, ...patch };
}

export function makePool(type: QuestionType, count: number, patch: Partial<Question> = {}): Question[] {
  return Array.from({ length: count }, () => makeQuestion({ type, ...patch }));
}

export const CATEGORIES: QuestionCategory[] = [
  { id: 'c1', name: '安全生产', parentId: '' },
  { id: 'c1a', name: '消防安全', parentId: 'c1' },
  { id: 'c2', name: '规章制度', parentId: '' }
];

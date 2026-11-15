// 20261115-chenweihua：客观题判分纯逻辑（单选/多选/判断/填空/材料题子题）。
// 依赖：types/api/exam。被依赖：demo/store（交卷判分）、stats（正确率）。
// 约束：多选错选始终零分；漏选按策略（strict 零分 / partial 半分，向下取整到 0.5）；
//   填空按空均分、同空多答案 | 分隔任一匹配；简答与材料题主观子题留人工。
import type { ExamSettings, Question, SessionQuestion } from '@/types/api/exam';

export type GradePolicy = Pick<ExamSettings, 'multipleStrategy' | 'blankMatch'>;

export interface GradeResult {
  score: number;
  maxScore: number;
  result: 'full' | 'partial' | 'wrong' | 'empty';
  needsManual: boolean;
}

function scoreOf(q: Question | SessionQuestion): number {
  return 'paperScore' in q ? q.paperScore : q.score;
}

function normalizeBlank(text: string, policy: GradePolicy): string {
  const trimmed = text.trim();
  return policy.blankMatch === 'ignoreCase' ? trimmed.toLowerCase() : trimmed;
}

function blankMatch(expected: string, actual: string, policy: GradePolicy): boolean {
  const norm = normalizeBlank(actual, policy);
  return expected.split('|').some(candidate => normalizeBlank(candidate, policy) === norm);
}

function gradeSingle(q: Question | SessionQuestion, answer: string[] | undefined): GradeResult {
  const max = scoreOf(q);
  if (!answer || answer.length === 0) return { score: 0, maxScore: max, result: 'empty', needsManual: false };
  const ok = answer.length === 1 && answer[0] === q.answer[0];
  return { score: ok ? max : 0, maxScore: max, result: ok ? 'full' : 'wrong', needsManual: false };
}

function gradeMultiple(q: Question | SessionQuestion, answer: string[] | undefined, policy: GradePolicy): GradeResult {
  const max = scoreOf(q);
  if (!answer || answer.length === 0) return { score: 0, maxScore: max, result: 'empty', needsManual: false };
  const expected = new Set(q.answer);
  const picked = new Set(answer);
  const hasWrong = [...picked].some(a => !expected.has(a));
  if (hasWrong) return { score: 0, maxScore: max, result: 'wrong', needsManual: false };
  if (picked.size === expected.size) return { score: max, maxScore: max, result: 'full', needsManual: false };
  if (policy.multipleStrategy === 'strict') return { score: 0, maxScore: max, result: 'wrong', needsManual: false };
  // 漏选半分，向下取整到 0.5（5 分→2.5，3 分→1.5）
  const half = Math.floor(max) / 2;
  return { score: half, maxScore: max, result: 'partial', needsManual: false };
}

function gradeBlank(q: Question | SessionQuestion, answer: string[] | undefined, policy: GradePolicy): GradeResult {
  const max = scoreOf(q);
  if (!answer || answer.length === 0 || answer.every(a => !a || !a.trim())) {
    return { score: 0, maxScore: max, result: 'empty', needsManual: false };
  }
  const perBlank = max / q.answer.length;
  let earned = 0;
  let hit = 0;
  q.answer.forEach((expected, i) => {
    if (blankMatch(expected, answer[i] ?? '', policy)) {
      earned += perBlank;
      hit += 1;
    }
  });
  const score = Math.round(earned * 100) / 100;
  return { score, maxScore: max, result: classify(hit === q.answer.length, hit > 0), needsManual: false };
}

/** 得分归类：全对 / 部分 / 错（避免嵌套三元） */
function classify(full: boolean, partial: boolean): GradeResult['result'] {
  if (full) return 'full';
  if (partial) return 'partial';
  return 'wrong';
}

export interface GradeOptions {
  policy: GradePolicy;
  allAnswers?: Record<string, string[]>;
}

/**
 * 判一道题。材料题：逐子题判分汇总（子题答案从 allAnswers 按子题 id 取），
 * 含主观子题时 needsManual=true（客观部分仍给分）。
 */
export function gradeObjective(
  question: Question | SessionQuestion,
  answer: string[] | undefined,
  opts: GradeOptions
): GradeResult {
  const { policy, allAnswers } = opts;
  const max = scoreOf(question);
  switch (question.type) {
    case 'single':
    case 'judge':
      return gradeSingle(question, answer);
    case 'multiple':
      return gradeMultiple(question, answer, policy);
    case 'blank':
      return gradeBlank(question, answer, policy);
    case 'material': {
      let score = 0;
      let needsManual = false;
      question.children.forEach(child => {
        const r = gradeObjective(child, allAnswers?.[child.id], opts);
        score += r.score;
        needsManual ||= r.needsManual;
      });
      score = Math.round(score * 100) / 100;
      return { score, maxScore: max, result: classify(score >= max, score > 0 || needsManual), needsManual };
    }
    default:
      return { score: 0, maxScore: max, result: 'empty', needsManual: true };
  }
}

/** 整卷客观判分：汇总客观分 + 收集需人工阅卷的题目 id（简答/含主观子题的材料题） */
export function gradeObjectiveTotal(
  questions: SessionQuestion[],
  answers: Record<string, string[]>,
  policy: GradePolicy
): { objectiveScore: number; manualQuestionIds: string[] } {
  let objectiveScore = 0;
  const manualQuestionIds: string[] = [];
  questions.forEach(q => {
    const r = gradeObjective(q, answers[q.id], { policy, allAnswers: answers });
    objectiveScore += r.score;
    if (r.needsManual) manualQuestionIds.push(q.id);
  });
  return { objectiveScore: Math.round(objectiveScore * 100) / 100, manualQuestionIds };
}

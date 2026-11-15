// 20261115-chenweihua：考试统计纯逻辑（概览/分数段/排名/正确率/部门对比/知识点得分率）。
// 依赖：types/api/exam、logic/grading。被依赖：分析页、工作台、成绩页。
// 约束：空集返回零值不抛异常；比率统一保留 1 位小数；排名并列同名次（1,2,2,4）。
import type { Candidate, ScoreRecord, SessionQuestion } from '@/types/api/exam';
import { type GradePolicy, gradeObjective } from './grading';

export interface ExamSummary {
  count: number;
  avg: number;
  max: number;
  min: number;
  passRate: number;
  stdDev: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function examSummary(scores: number[], passScore: number): ExamSummary {
  if (scores.length === 0) return { count: 0, avg: 0, max: 0, min: 0, passRate: 0, stdDev: 0 };
  const count = scores.length;
  const avg = scores.reduce((s, v) => s + v, 0) / count;
  const variance = scores.reduce((s, v) => s + (v - avg) ** 2, 0) / count;
  return {
    count,
    avg: round1(avg),
    max: Math.max(...scores),
    min: Math.min(...scores),
    passRate: round1((scores.filter(s => s >= passScore).length / count) * 100),
    stdDev: round1(Math.sqrt(variance))
  };
}

export interface ScoreBucket {
  label: string;
  count: number;
}

/** 按总分百分比分段：<60% / 60–69% / 70–79% / 80–89% / ≥90% */
export function scoreBuckets(scores: number[], totalScore: number): ScoreBucket[] {
  const buckets: ScoreBucket[] = [
    { label: '60%以下', count: 0 },
    { label: '60%–69%', count: 0 },
    { label: '70%–79%', count: 0 },
    { label: '80%–89%', count: 0 },
    { label: '90%以上', count: 0 }
  ];
  if (totalScore <= 0) return buckets;
  const edges = [60, 70, 80, 90];
  scores.forEach(s => {
    const pct = (s / totalScore) * 100;
    const below = edges.filter(e => pct < e).length;
    buckets[4 - below].count += 1;
  });
  return buckets;
}

/** 竞赛排名：同分同名次，下一名次跳号（1,2,2,4）；违纪 0 分排最后 */
export function rankScores(records: ScoreRecord[]): void {
  const sorted = [...records].sort((a, b) => {
    if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
    return b.totalScore - a.totalScore;
  });
  let lastKey = '';
  let lastRank = 0;
  sorted.forEach((r, i) => {
    const key = `${r.disqualified ? 1 : 0}|${r.totalScore}`;
    if (key !== lastKey) {
      lastRank = i + 1;
      lastKey = key;
    }
    r.rank = lastRank;
  });
}

export interface AccuracyResult {
  answered: number;
  correct: number;
  rate: number;
}

/** 题目正确率：答对人数 / 作答人数（未答不计入分母）；主观题不计 */
export function questionAccuracy(
  question: SessionQuestion,
  sessions: { answers: Record<string, string[]> }[],
  policy: GradePolicy
): AccuracyResult {
  let answered = 0;
  let correct = 0;
  sessions.forEach(s => {
    const r = gradeObjective(question, s.answers[question.id], { policy, allAnswers: s.answers });
    if (r.needsManual) return;
    const raw = s.answers[question.id];
    if (!raw || raw.length === 0 || raw.every(a => !a || !a.trim())) return;
    answered += 1;
    if (r.result === 'full') correct += 1;
  });
  return { answered, correct, rate: answered === 0 ? 0 : round1((correct / answered) * 100) };
}

export interface DeptStat {
  dept: string;
  count: number;
  avg: number;
  passRate: number;
}

export function deptComparison(scores: ScoreRecord[], candidates: Candidate[]): DeptStat[] {
  const deptOf = new Map(candidates.map(c => [c.id, c.dept]));
  const groups = new Map<string, number[]>();
  const passedOf = new Map<string, number>();
  scores.forEach(s => {
    const dept = deptOf.get(s.candidateId) ?? '未分配';
    const list = groups.get(dept) ?? [];
    list.push(s.totalScore);
    groups.set(dept, list);
    if (s.passed) passedOf.set(dept, (passedOf.get(dept) ?? 0) + 1);
  });
  return [...groups.entries()]
    .map(([dept, list]) => ({
      dept,
      count: list.length,
      avg: round1(list.reduce((s, v) => s + v, 0) / list.length),
      passRate: round1(((passedOf.get(dept) ?? 0) / list.length) * 100)
    }))
    .sort((a, b) => b.avg - a.avg);
}

export interface KnowledgeStat {
  tag: string;
  earned: number;
  full: number;
  rate: number;
}

/** 知识点得分率：按标签聚合（得分 / 满分），主观题不计 */
export function knowledgeMastery(
  questions: SessionQuestion[],
  sessions: { answers: Record<string, string[]> }[],
  policy: GradePolicy
): KnowledgeStat[] {
  const map = new Map<string, { earned: number; full: number }>();
  questions.forEach(q => {
    if (q.tags.length === 0) return;
    sessions.forEach(s => {
      const r = gradeObjective(q, s.answers[q.id], { policy, allAnswers: s.answers });
      if (r.needsManual) return;
      q.tags.forEach(tag => {
        const acc = map.get(tag) ?? { earned: 0, full: 0 };
        acc.earned += r.score;
        acc.full += r.maxScore;
        map.set(tag, acc);
      });
    });
  });
  return [...map.entries()]
    .map(([tag, v]) => ({
      tag,
      earned: round1(v.earned),
      full: round1(v.full),
      rate: v.full === 0 ? 0 : round1((v.earned / v.full) * 100)
    }))
    .sort((a, b) => a.rate - b.rate);
}

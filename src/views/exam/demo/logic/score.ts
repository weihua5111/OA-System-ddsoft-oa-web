// 20261115-chenweihua：成绩流转纯逻辑（可见性/申诉状态机/改判留痕/重考取最高）。
// 依赖：types/api/exam。被依赖：demo/store、成绩页、考生端。
// 约束：纯函数不改输入；改判必须带新分与理由并留痕；违纪记录不参与最高分竞争。
import type { AppealStatus, ScoreRecord } from '@/types/api/exam';

/** 考生可见：已公布/已改判/申诉中（申诉期间原分仍可见）；待公布不可见 */
export function isScoreVisible(record: ScoreRecord): boolean {
  return record.status !== 'unpublished';
}

const APPEAL_TRANSITIONS: Record<AppealStatus, AppealStatus[]> = {
  pending: ['reviewing'],
  reviewing: ['upheld', 'adjusted'],
  upheld: [],
  adjusted: []
};

export function canAppealTransition(from: AppealStatus, to: AppealStatus): boolean {
  return APPEAL_TRANSITIONS[from].includes(to);
}

export interface AppealDecision {
  action: 'uphold' | 'adjust';
  newScore?: number;
  reason: string;
  by: string;
  now: number;
}

/** 申诉复核决定：维持 → 回已公布；改判 → 新分+留痕+已改判。返回新对象，不改输入。 */
export function applyAppealDecision(record: ScoreRecord, decision: AppealDecision): ScoreRecord {
  if (!record.appeal) throw new Error('该成绩无申诉记录');
  if (!decision.reason.trim()) throw new Error('复核理由必填');
  if (decision.action === 'adjust' && (decision.newScore === undefined || decision.newScore === null)) {
    throw new Error('改判必须填写新分');
  }
  const appeal = { ...record.appeal, history: [...record.appeal.history] };
  if (decision.action === 'uphold') {
    return {
      ...record,
      status: 'published',
      appeal: { ...appeal, status: 'upheld', handler: decision.by, result: decision.reason }
    };
  }
  const newScore = decision.newScore as number;
  appeal.history.push({
    from: record.totalScore,
    to: newScore,
    by: decision.by,
    reason: decision.reason,
    time: decision.now
  });
  return {
    ...record,
    totalScore: newScore,
    status: 'adjusted',
    appeal: { ...appeal, status: 'adjusted', handler: decision.by, result: decision.reason }
  };
}

/** 重考取最高分：每考生一条最优记录；违纪记录不参与竞争（全部违纪时保留违纪记录） */
export function bestOfAttempts(records: ScoreRecord[]): ScoreRecord[] {
  const byCandidate = new Map<string, ScoreRecord[]>();
  records.forEach(r => {
    const list = byCandidate.get(r.candidateId) ?? [];
    list.push(r);
    byCandidate.set(r.candidateId, list);
  });
  const out: ScoreRecord[] = [];
  byCandidate.forEach(list => {
    const valid = list.filter(r => !r.disqualified);
    const pool = valid.length > 0 ? valid : list;
    out.push(pool.reduce((best, r) => (r.totalScore > best.totalScore ? r : best)));
  });
  return out;
}

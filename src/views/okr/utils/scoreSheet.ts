/**
 * OKR · 评分表视图合成（纯函数，不碰 store / 不发请求）
 *
 * 20261106-chenweihua：三个数据源在页面上对账，是评分页最容易出错的一段算术，
 * 所以从页面里抽出来单测。三份数据各有盲区，任何一份单独都不够：
 * - `fetchKeyResults`：周期内的 KR 全集（含**从未落库评分**的那些）；
 * - `fetchScoresByCycle`：`fe_okr_score` 记录，定稿/锁定/理由只在这里；
 * - `fetchScoreSheet`：后端 join 好的生效分与权重占比，🔴 **它会剔除**没有评分记录
 *   以及「建议分与定稿分都为空」的 KR（`ScoreApplicationService.scoreSheet` 里两处 `continue`），
 *   所以旧页面拿它当全集，才导致「待评分的 KR 一个都看不到」。
 *
 * 分数一律 0-1：`ScoringEngine` 把分数夹在 [0,1]，界面不做 ×100 的第二套口径。
 */
import type { OkrKeyResult, OkrObjective, OkrScore, OkrScoreSheetRow, ScoreLevel } from '@/types/api/okr';
import { krProgressPercent } from './score';

/** 一行的结算状态：决定能点哪些按钮，也决定统计卡的计数 */
export type ScoreRowState = 'unsaved' | 'pending' | 'finalized' | 'locked';

/** 评分表一行（KR 全集口径：包含还没落库评分的 KR） */
export interface ScoreRowView {
  keyResultId: string;
  objectiveId: string;
  title: string;
  ownerName: string | null;
  deptId: string | null;
  /** 绝对权重（库里 0-100） */
  weight: number;
  /** 达成度 0-100，取后端 KR 的 progress 列 */
  achievement: number;
  /**
   * 引擎建议分 0-1。
   * 🔴 优先取评分记录的 `suggestScore`（落库快照），没有记录才取 KR 行的 `score` 列 ——
   * 两者由同一个 `ScoringEngine.calcScore` 写入，KR 列是「此刻重算值」，记录列是「上次落库值」。
   */
  suggest: number | null;
  /** 人工定稿分；未定稿 null */
  final: number | null;
  /** 生效分：sheet 行的 effectiveScore 优先，未进表则回落到定稿分 */
  effective: number | null;
  /** 后端档位；未落库没有档位（不前端猜一档显示） */
  level: ScoreLevel | null;
  /** 评分记录主键：finalize / lock 只认它；null = 还没落库 */
  scoreId: string | null;
  locked: boolean;
  adjustReason: string | null;
  scoreBasis: string | null;
  /** KR 当前重算出的建议分与记录里落库的建议分不一致 → 记录已过期，可重算 */
  stale: boolean;
  state: ScoreRowState;
}

/** 按目标分组后的视图；目标取不到时 `matched=false`，标题如实写「未取到」而不是丢行 */
export interface ScoreGroupView {
  objectiveId: string;
  title: string;
  ownerName: string | null;
  weight: number | null;
  status: string | null;
  matched: boolean;
  rows: ScoreRowView[];
}

/** 部门汇总行 */
export interface DeptScoreView {
  deptId: string | null;
  name: string;
  /** 已生效 KR 的分均值（0-1）；一条都没生效则 null，界面上显示占位而不是 0.00 */
  avg: number | null;
  scoredCount: number;
  krCount: number;
}

/** BigDecimal(4) 与 JSON 浮点的比较容差：小于半个末位才算相等 */
const SCORE_EPSILON = 0.00005;

function sameScore(a: number, b: number): boolean {
  return Math.abs(a - b) < SCORE_EPSILON;
}

function stateOf(locked: boolean, scoreId: string | null, final: number | null): ScoreRowState {
  if (locked) return 'locked';
  if (scoreId === null) return 'unsaved';
  if (final !== null) return 'finalized';
  return 'pending';
}

/**
 * 三份数据合成视图行，顺序跟随 `krs`（后端按 sortOrder 返回）。
 *
 * 以 KR 为基准遍历，而不是以 sheet 行或评分记录为基准 —— 后两者都会漏掉没评分的 KR。
 */
export function buildScoreRows(krs: OkrKeyResult[], scores: OkrScore[], sheet: OkrScoreSheetRow[]): ScoreRowView[] {
  const recordByKr = new Map<string, OkrScore>();
  scores.forEach(item => {
    if (item.keyResultId) recordByKr.set(item.keyResultId, item);
  });
  const rowByKr = new Map<string, OkrScoreSheetRow>();
  sheet.forEach(item => {
    rowByKr.set(item.keyResultId, item);
  });

  return krs.map(kr => toViewRow(kr, recordByKr.get(kr.id) ?? null, rowByKr.get(kr.id) ?? null));
}

/**
 * 单行合成。
 *
 * 🔴 建议分的取值优先级：**有评分记录就只认记录里的 `suggestScore`**，没记录才用 KR 行的
 * `score` 列。反过来（记录里为空就回落到 KR 列）会让界面判定「可以定稿」，
 * 而后端 `finalizeScore` 查的是记录里那个 null，直接报「该关键结果无建议分」——
 * 界面放行、后端拒绝是最难排查的一种不一致。
 */
function toViewRow(kr: OkrKeyResult, record: OkrScore | null, flat: OkrScoreSheetRow | null): ScoreRowView {
  const suggest = record === null ? kr.score : record.suggestScore;
  const final = record === null ? null : record.finalScore;
  const scoreId = record === null ? null : record.id;
  const locked = record !== null && record.lockedFlag === '1';
  const ownerName = record?.ownerName ?? kr.ownerName;
  return {
    keyResultId: kr.id,
    objectiveId: kr.objectiveId,
    title: kr.title,
    ownerName,
    deptId: record?.deptId ?? kr.deptId,
    weight: kr.weight,
    achievement: krProgressPercent(kr),
    suggest,
    final,
    effective: flat?.effectiveScore ?? final,
    level: record?.scoreLevel ?? null,
    scoreId,
    locked,
    adjustReason: record?.adjustReason ?? null,
    scoreBasis: record?.scoreBasis ?? null,
    stale: isStaleRecord(record, kr),
    state: stateOf(locked, scoreId, final)
  };
}

/** KR 行此刻的重算值与记录里落库的建议分不一致 → 记录已过期，界面上标出来并提供重算 */
function isStaleRecord(record: OkrScore | null, kr: OkrKeyResult): boolean {
  if (record === null || kr.score === null) return false;
  const stored = record.suggestScore;
  if (stored === null) return false;
  return !sameScore(kr.score, stored);
}

/** 各状态计数（统计卡与表头「待处理 N 条」共用一份，避免两处各数各的） */
export function countByState(rows: ScoreRowView[]): Record<ScoreRowState, number> {
  const counts: Record<ScoreRowState, number> = { unsaved: 0, pending: 0, finalized: 0, locked: 0 };
  rows.forEach(row => {
    counts[row.state] += 1;
  });
  return counts;
}

/**
 * 按目标分组，组的顺序跟随 `objectives`（对齐树顺序），表里出现但树上没有的目标
 * 追加在末尾并标 `matched=false` —— 静默丢行会让人以为 KR 没进评分表。
 */
export function groupByObjective(rows: ScoreRowView[], objectives: OkrObjective[]): ScoreGroupView[] {
  const rowsByObjective = new Map<string, ScoreRowView[]>();
  rows.forEach(row => {
    const list = rowsByObjective.get(row.objectiveId);
    if (list) list.push(row);
    else rowsByObjective.set(row.objectiveId, [row]);
  });

  const groups: ScoreGroupView[] = [];
  const taken = new Set<string>();
  objectives.forEach(objective => {
    const list = rowsByObjective.get(objective.id);
    if (!list) return;
    taken.add(objective.id);
    groups.push({
      objectiveId: objective.id,
      title: objective.title,
      ownerName: objective.ownerName,
      weight: objective.weight,
      status: objective.status,
      matched: true,
      rows: list
    });
  });
  rowsByObjective.forEach((list, objectiveId) => {
    if (taken.has(objectiveId)) return;
    groups.push({
      objectiveId,
      title: `未取到目标（id ${objectiveId}）`,
      ownerName: null,
      weight: null,
      status: null,
      matched: false,
      rows: list
    });
  });
  return groups;
}

/**
 * 周期加权总分（0-1）= Σ(生效分 × 权重占比)。
 *
 * 🔴 只累加后端 sheet 的行：`weightShare` 是后端在「已出分的 KR」里归一化的占比，
 * 自己按绝对权重算会得到另一套总分。sheet 为空返回 null（没数据≠0 分）。
 */
export function cycleWeightedTotal(sheet: OkrScoreSheetRow[]): number | null {
  if (!sheet.length) return null;
  const total = sheet.reduce((sum, row) => sum + row.effectiveScore * row.weightShare, 0);
  return Math.round(total * 10000) / 10000;
}

/**
 * 部门汇总：均分只统计**已生效**的行（生效分非空），未评分的 KR 不参与 ——
 * 把没分的 KR 当 0 分平均，会把整个部门的分数拉低，那是最容易被误读的算法。
 */
export function buildDeptSummary(rows: ScoreRowView[], teamNames: Map<string, string>): DeptScoreView[] {
  const groups = new Map<string | null, ScoreRowView[]>();
  rows.forEach(row => {
    const key = row.deptId;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  });

  const list: DeptScoreView[] = [];
  groups.forEach((deptRows, deptId) => {
    const effective = deptRows.map(row => row.effective).filter((value): value is number => value !== null);
    const avg = effective.length
      ? Math.round((effective.reduce((sum, v) => sum + v, 0) / effective.length) * 10000) / 10000
      : null;
    list.push({
      deptId,
      // 名称只取后端团队下拉的真实部门名；对不上就把「对不上」写出来，不编一个「部门 3」占位
      name: deptId ? (teamNames.get(deptId) ?? `未匹配到团队（id ${deptId}）`) : '未归属部门',
      avg,
      scoredCount: effective.length,
      krCount: deptRows.length
    });
  });
  return list.sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || b.krCount - a.krCount);
}

/** 定稿分是否偏离建议分（偏离后端要求填原因，界面先把提交拦住） */
export function isAdjustedScore(row: ScoreRowView, value: number | null): boolean {
  if (value === null || row.suggest === null) return false;
  return !sameScore(value, row.suggest);
}

/**
 * 能否定稿：后端 `finalizeScore` 的四条硬约束在界面上的等价判定。
 *
 * 顺序照后端来（id → 建议分 → 区间 → 改分理由），任何一条不满足就禁用按钮并把原因写在 title 上，
 * 比让用户点了才知道报错省一轮往返。
 */
export function canFinalizeScore(row: ScoreRowView, value: number | null, reason: string): boolean {
  if (row.locked || row.scoreId === null) return false;
  if (row.suggest === null) return false;
  if (value === null || value < 0 || value > 1) return false;
  if (isAdjustedScore(row, value) && reason.trim().length < 4) return false;
  return true;
}

/** 定稿按钮为什么点不动：与 canFinalizeScore 同一条判断链，只输出第一条不满足的原因 */
export function finalizeBlockReason(row: ScoreRowView, value: number | null, reason: string): string {
  if (row.locked) return '评分已锁定，后端不接受任何修改';
  if (row.scoreId === null) return '还没有评分记录，先「落库建议分」才能定稿';
  if (row.suggest === null) return '引擎未出分（没打卡或基线不可算），后端禁止无分定稿';
  if (value === null) return '请先填入 0-1 的定稿分';
  if (value < 0 || value > 1) return '定稿分必须在 0 到 1 之间';
  if (isAdjustedScore(row, value) && reason.trim().length < 4) return '改分与建议分不一致时必须填写改分原因（≥4 字）';
  return '';
}

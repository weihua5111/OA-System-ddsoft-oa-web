/**
 * OKR · Mock 异步服务层（签名与真实 API 完全一致）
 *
 * 20261010-chenweihua:
 * - 只同步读取静态常量 + 筛选/排序，不引Pinia、不改内存状态（写入类交互放在页面本地 state）；
 * - 所有派生值（达成度、加权分、平均信心度）都调utils/score.ts 现算，不在数据层写死；
 * - 🔴 绝不回写 KR.currentValue：任务关联只做只读快照 + 提示（v3.1 §2）。
 */
import type {
  Achievement,
  AchievementDistribution,
  ApiResult,
  BlockerStatus,
  OkrBlocker,
  OkrChangeLog,
  OkrCheckin,
  OkrCycle,
  OkrDashboardSummary,
  OkrKeyResult,
  OkrObjective,
  OkrObjectiveNode,
  OkrOrgDrillNode,
  OkrQuery,
  OkrRadarData,
  OkrReview,
  OkrScore,
  OkrScoreSheet,
  OkrScoreSheetRow,
  OkrTaskLink,
  OkrTeam,
  PageResult
} from '@/types/api/okr';
import { calcAchievement, calcAvgAchievement, calcAvgConfidence, calcProgress } from '../utils/score';
import {
  okrBlockers,
  okrChangeLogs,
  okrCheckins,
  okrCycles,
  okrDimensions,
  okrKeyResults,
  okrObjectives,
  okrReviews,
  okrScores,
  okrTaskLinks,
  okrTeamDimensionScores,
  okrTeams
} from './data';

/** 模拟网络延迟，让 NSkeleton 加载态真实可见 */
function delay<T>(data: T, ms = 120): Promise<ApiResult<T>> {
  return new Promise(resolve => {
    setTimeout(() => resolve({ code: 0, message: 'success', data }), ms);
  });
}

/** 统一筛选：周期 / 团队 / 状态 / 关键词。KR 有独立 cycleId，优先用它过滤 */
function filterByQuery<T extends { cycleId?: string; teamId?: string; status?: string; title?: string }>(
  list: T[],
  query?: OkrQuery
): T[] {
  if (!query) return list;
  return list.filter(item => {
    if (query.cycleId && item.cycleId !== query.cycleId) return false;
    if (query.teamId && item.teamId !== query.teamId) return false;
    if (query.status && item.status !== query.status) return false;
    if (query.keyword && !(item.title ?? '').includes(query.keyword)) return false;
    return true;
  });
}

/* ==================== 团队 / 周期 ==================== */

export function fetchTeams(): Promise<ApiResult<OkrTeam[]>> {
  return delay(okrTeams);
}

export function fetchCycles(query?: OkrQuery): Promise<ApiResult<OkrCycle[]>> {
  const list = query?.status ? okrCycles.filter(c => c.status === query.status) : okrCycles;
  return delay(list);
}

export function fetchCycleById(id: string): Promise<ApiResult<OkrCycle>> {
  // 类型上存在 undefined，故用兜底对象而不是 !id 断言，命中即抛给调用方
  const cycle = okrCycles.find(c => c.id === id) ?? okrCycles[0];
  return delay(cycle);
}

/* ==================== 目标 ==================== */

export function fetchObjectives(query?: OkrQuery): Promise<ApiResult<OkrObjective[]>> {
  return delay(filterByQuery(okrObjectives, query));
}

/**
 * 对齐树：返回带 children 的树形结构（根节点数组）
 * 20261010-chenweihua:children 由 parentId 现算而非另存一份，避免两处数据不一致。
 */
export function fetchObjectiveTree(query?: OkrQuery): Promise<ApiResult<OkrObjectiveNode[]>> {
  const flat = filterByQuery(okrObjectives, query);
  const build = (parentId?: string): OkrObjectiveNode[] =>
    flat.filter(o => (o.parentId ?? undefined) === parentId).map(o => ({ ...o, children: build(o.id) }));
  return delay(build(undefined));
}

export function fetchObjectiveById(id: string): Promise<ApiResult<OkrObjective>> {
  const objective = okrObjectives.find(o => o.id === id) ?? okrObjectives[0];
  return delay(objective);
}

/* ==================== KR ==================== */

/** 取某目标下的 KR（供目标详情页用） */
export function fetchKeyResults(query?: OkrQuery): Promise<ApiResult<OkrKeyResult[]>> {
  return delay(filterByQuery(okrKeyResults, query));
}

export function fetchKeyResultsByObjective(objectiveId: string): Promise<ApiResult<OkrKeyResult[]>> {
  return delay(okrKeyResults.filter(k => k.objectiveId === objectiveId));
}

export function fetchKeyResultById(id: string): Promise<ApiResult<OkrKeyResult>> {
  const kr = okrKeyResults.find(k => k.id === id) ?? okrKeyResults[0];
  return delay(kr);
}

/** 分页版本，供 KR 表格页使用 */
export function fetchKeyResultPage(query: OkrQuery): Promise<ApiResult<PageResult<OkrKeyResult>>> {
  const filtered = filterByQuery(okrKeyResults, query);
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 10;
  const start = (page - 1) * pageSize;
  return delay({
    list: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize
  });
}

/* ==================== 打卡 ==================== */

export function fetchCheckins(query?: OkrQuery): Promise<ApiResult<OkrCheckin[]>> {
  const list = query?.cycleId ? okrCheckins.filter(c => c.cycleId === query.cycleId) : okrCheckins;
  return delay(list);
}

/** 打卡日历：按周次倒序返回，同一周多条（同周多个 KR 打卡） */
export function fetchCheckinCalendar(cycleId: string): Promise<ApiResult<OkrCheckin[]>> {
  const list = okrCheckins
    .filter(c => c.cycleId === cycleId)
    .slice()
    .sort((a, b) => b.week - a.week || b.createTime.localeCompare(a.createTime));
  return delay(list);
}

/* ==================== 阻塞 ==================== */

export function fetchBlockers(query?: OkrQuery): Promise<ApiResult<OkrBlocker[]>> {
  const list = query?.status ? okrBlockers.filter(b => b.status === (query.status as BlockerStatus)) : okrBlockers;
  return delay(list);
}

/* ==================== 评分 ==================== */

export function fetchScores(query?: OkrQuery): Promise<ApiResult<OkrScore[]>> {
  const list = query?.keyword
    ? okrScores.filter(s => okrKeyResults.find(k => k.id === s.keyResultId)?.title.includes(query.keyword as string))
    : okrScores;
  return delay(list);
}

/**
 * 缺省周期：当前执行中的周期。
 *
 * 20261010-chenweihua:评分表必须按周期过滤，但「不传 cycleId」不能等同于「不过滤」——
 * 那会把所有周期的评分行混成一张表（业务上是错的）。故缺省取ACTIVE 周期；
 * 找不到 ACTIVE（筹备中/全归档的极端数据）时退回第一条，保证不返回空语义。
 */
function resolveCycleId(cycleId?: string): string {
  if (cycleId) return cycleId;
  return okrCycles.find(c => c.status === 'ACTIVE')?.id ?? okrCycles[0]?.id ?? '';
}

/**
 * 周期评分表（对齐后端 `GET /okr/score/sheet` 的 `CycleScoreRow`）
 *
 * 20261010-chenweihua:🔴 所有展示字段在此**拍平**成标量（title/weight/effectiveScore…），
 * 刻意不把 OkrKeyResult / OkrObjective 整对象挂到行上——
 * 表格组件对无 render 的列会直接 String(value)，挂对象就必然渲染成 `[object Object]`。
 * effectiveScore 与 weightShare 由契约定义现算，不另存一份，避免两处口径漂移。
 *
 * 🔴 cycleId 参与过滤（此前完全不参与，返回全周期混合数据）。
 * 之前放弃过滤是怕已归档周期 c2 的 3 条定稿记录被滤没 —— 顾虑本身是对的，
 * 但解法错了：不该「放弃过滤」，而该区分两种场景：
 *   · 不指定 cycleId → 取当前 ACTIVE 周期（c1），看的是本期要评的东西；
 *   · 显式切到 c2    → 按该周期过滤，历史定稿记录照样完整取回。
 * 过滤是「按指定周期」，而不是「排除归档周期」，所以历史凭据不会丢。
 */
export function fetchScoreSheet(query?: OkrQuery): Promise<ApiResult<OkrScoreSheet>> {
  const cycleId = resolveCycleId(query?.cycleId);
  const rows = okrScores
    .map(score => {
      const kr = okrKeyResults.find(k => k.id === score.keyResultId);
      // 🔴 KR 不存在的孤儿评分行直接丢弃：sheet 的每一行都必须能渲染出标题与权重
      if (!kr) return null;
      // 评分本身没有 cycleId，周期归属要看它挂在哪个 KR 下（KR 带冗余 cycleId 字段）
      if (kr.cycleId !== cycleId) return null;
      return {
        keyResultId: kr.id,
        objectiveId: kr.objectiveId,
        title: kr.title,
        ownerId: kr.ownerName,
        deptId: kr.teamId,
        weight: kr.weight,
        suggestScore: score.suggestScore,
        finalScore: score.finalScore,
        effectiveScore: score.finalScore ?? score.suggestScore,
        finalized: score.finalScore !== null,
        locked: score.locked,
        scoreLevel: levelOf(score.finalScore ?? score.suggestScore),
        weightShare: kr.weight / 100,
        adjustReason: score.finalReason ?? null
      } satisfies OkrScoreSheetRow;
    })
    .filter((row): row is OkrScoreSheetRow => row !== null);
  // cycleName 一并回传：页面要能明确告知「正在看哪个周期」，而不是自己猜
  const cycleName = okrCycles.find(c => c.id === cycleId)?.name ?? cycleId;
  return delay({ cycleId, cycleName, rows });
}

/** 建议分/最终分 → 后端 scoreLevel 三档（契约 §3.6：excellent 达标 / good 基本达标 / poor 未达标） */
function levelOf(score: number): OkrScoreSheetRow['scoreLevel'] {
  if (score >= 1) return 'excellent';
  if (score >= 0.7) return 'good';
  return 'poor';
}

/* ==================== 变更 / 复盘 ==================== */

export function fetchChangeLogs(query?: OkrQuery): Promise<ApiResult<OkrChangeLog[]>> {
  const list = query?.keyword ? okrChangeLogs.filter(c => c.targetId === query.keyword) : okrChangeLogs;
  return delay(list.slice().reverse());
}

export function fetchReviews(query?: OkrQuery): Promise<ApiResult<OkrReview[]>> {
  const list = query?.cycleId ? okrReviews.filter(r => r.cycleId === query.cycleId) : okrReviews;
  return delay(list);
}

/* ==================== 任务关联（M11，只读） ==================== */

export function fetchTaskLinks(keyResultId: string): Promise<ApiResult<OkrTaskLink[]>> {
  return delay(okrTaskLinks.filter(l => l.keyResultId === keyResultId));
}

/** 全量任务关联：看板页需要跨KR 汇总「任务完成 ≠ KR 达成」，故不按 KR 过滤 */
export function fetchAllTaskLinks(): Promise<ApiResult<OkrTaskLink[]>> {
  return delay(okrTaskLinks);
}

/* ==================== 统计（M8） ==================== */

/**
 * 雷达图数据：团队 × 6 维度
 * @param query 只用teamId（单团队聚焦）或 cycleId（当前周期无维度分时返回空）
 */
export function fetchRadarData(query?: OkrQuery): Promise<ApiResult<OkrRadarData>> {
  const teamList = query?.teamId ? okrTeams.filter(t => t.id === query.teamId) : okrTeams;
  const series = teamList.map(team => {
    const scores = okrTeamDimensionScores[team.id] ?? [];
    return {
      name: team.name,
      teamId: team.id,
      points: okrDimensions.map(dimension => {
        const hit = scores.find(s => s.dimensionKey === dimension.key);
        return {
          dimensionKey: dimension.key,
          label: dimension.label,
          target: hit?.target ?? 0,
          actual: hit?.actual ?? 0
        };
      })
    };
  });
  return delay({ dimensions: okrDimensions, series });
}

/** 达成分布：三档命中数与占比 */
export function fetchAchievementDistribution(query?: OkrQuery): Promise<ApiResult<AchievementDistribution[]>> {
  const krs = filterByQuery(okrKeyResults, query);
  const counts: Record<Achievement, number> = { EXCEEDED: 0, ACHIEVED: 0, MISSED: 0 };
  krs.forEach(kr => {
    const progress = calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    });
    counts[calcAchievement(progress)] += 1;
  });
  const total = krs.length;
  const order: Achievement[] = ['EXCEEDED', 'ACHIEVED', 'MISSED'];
  return delay(
    order.map(achievement => ({
      achievement,
      count: counts[achievement],
      percent: total === 0 ? 0 : (counts[achievement] / total) * 100
    }))
  );
}

/** 总览看板聚合：全部由上面几项现算，页面上6 张 StatCard 与此处逐项一致 */
export function fetchDashboardSummary(query?: OkrQuery): Promise<ApiResult<OkrDashboardSummary>> {
  const krs = filterByQuery(okrKeyResults, query);
  const objectives = filterByQuery(okrObjectives, query);
  const cycleId = query?.cycleId;
  const blockers = cycleId
    ? okrBlockers.filter(
        b => b.status !== 'RESOLVED' && krs.some(kr => kr.id === b.keyResultId && kr.cycleId === cycleId)
      )
    : okrBlockers.filter(b => b.status !== 'RESOLVED');
  const links = cycleId
    ? okrTaskLinks.filter(l => krs.some(kr => kr.id === l.keyResultId && kr.cycleId === cycleId))
    : okrTaskLinks;
  const confidences = (cycleId ? okrCheckins.filter(c => c.cycleId === cycleId) : okrCheckins).map(c => c.confidence);
  const cycle = okrCycles.find(c => c.id === cycleId);
  // 本周应打卡 KR 数 = 该周期 ACTIVE 状态 KR 数
  const weekCheckins = (cycleId ? okrCheckins.filter(c => c.cycleId === cycleId) : okrCheckins).filter(
    c => c.week === (cycle?.currentWeek ?? 0)
  );
  return delay({
    objectiveTotal: objectives.length,
    krTotal: krs.length,
    avgAchievement: calcAvgAchievement(krs),
    avgConfidence: calcAvgConfidence(confidences),
    blockerCount: blockers.length,
    overdueLinkCount: links.filter(l => l.taskOverdue).length,
    checkinRate: krs.length === 0 ? 0 : (weekCheckins.length / krs.length) * 100
  });
}

/** 组织下钻：公司 → 团队 两层，达成度由该节点下 KR 现算 */
export function fetchOrgDrill(query?: OkrQuery): Promise<ApiResult<OkrOrgDrillNode>> {
  const teamList = query?.teamId ? okrTeams.filter(t => t.id === query.teamId) : okrTeams;
  const children = teamList.map(team => {
    const krs = okrKeyResults.filter(kr => kr.teamId === team.id && (!query?.cycleId || kr.cycleId === query.cycleId));
    return {
      id: team.id,
      label: team.name,
      avgAchievement: calcAvgAchievement(krs),
      children: []
    };
  });
  return delay({
    id: 'company',
    label: '全公司',
    avgAchievement: calcAvgAchievement(okrKeyResults.filter(kr => !query?.cycleId || kr.cycleId === query.cycleId)),
    children
  });
}

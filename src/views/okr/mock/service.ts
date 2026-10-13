/**
 * OKR · Mock 异步服务层（签名与真实 API 完全一致）
 *
 * 20261010-chenweihua:
 * - 读路径改为从 mock/store.ts 的**可变副本**取数，而不是直接读 data.ts 常量 ——
 *   否则新建的数据写不进mock，页面刷新即消失（data.ts 保持只读基线，见 store.ts 头注）；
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
  OkrChangeLogInput,
  OkrCheckin,
  OkrCycle,
  OkrCycleCreateInput,
  OkrCycleUpdateInput,
  OkrDashboardSummary,
  OkrKeyResult,
  OkrKeyResultCreateInput,
  OkrKeyResultUpdateInput,
  OkrObjective,
  OkrObjectiveCreateInput,
  OkrObjectiveNode,
  OkrObjectiveUpdateInput,
  OkrOrgDrillNode,
  OkrQuery,
  OkrRadarData,
  OkrReview,
  OkrReviewCreateInput,
  OkrReviewUpdateInput,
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
  okrCheckins,
  okrDimensions,
  okrScores,
  okrTaskLinks,
  okrTeamDimensionScores,
  okrTeams
} from './data';
import {
  appendChangeLog,
  createId,
  findCycleByName,
  hasActiveCycle,
  hasObjective,
  keyResultWeightSum,
  readChangeLogs,
  readCycles,
  readKeyResults,
  readObjectives,
  readReviews,
  writableChangeLogs,
  writableCycles,
  writableKeyResults,
  writableObjectives,
  writableReviews
} from './store';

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
  const list = query?.status ? readCycles().filter(c => c.status === query.status) : readCycles();
  return delay(list);
}

export function fetchCycleById(id: string): Promise<ApiResult<OkrCycle>> {
  // 类型上存在 undefined，故用兜底对象而不是 !id 断言，命中即抛给调用方
  const cycle = readCycles().find(c => c.id === id) ?? readCycles()[0];
  return delay(cycle);
}

/* ==================== 目标 ==================== */

export function fetchObjectives(query?: OkrQuery): Promise<ApiResult<OkrObjective[]>> {
  return delay(filterByQuery(readObjectives(), query));
}

/**
 * 对齐树：返回带 children 的树形结构（根节点数组）
 * 20261010-chenweihua:children 由 parentId 现算而非另存一份，避免两处数据不一致。
 */
export function fetchObjectiveTree(query?: OkrQuery): Promise<ApiResult<OkrObjectiveNode[]>> {
  const flat = filterByQuery(readObjectives(), query);
  const build = (parentId?: string): OkrObjectiveNode[] =>
    flat.filter(o => (o.parentId ?? undefined) === parentId).map(o => ({ ...o, children: build(o.id) }));
  return delay(build(undefined));
}

export function fetchObjectiveById(id: string): Promise<ApiResult<OkrObjective>> {
  const objective = readObjectives().find(o => o.id === id) ?? readObjectives()[0];
  return delay(objective);
}

/* ==================== KR ==================== */

/** 取某目标下的 KR（供目标详情页用） */
export function fetchKeyResults(query?: OkrQuery): Promise<ApiResult<OkrKeyResult[]>> {
  return delay(filterByQuery(readKeyResults(), query));
}

export function fetchKeyResultsByObjective(objectiveId: string): Promise<ApiResult<OkrKeyResult[]>> {
  return delay(readKeyResults().filter(k => k.objectiveId === objectiveId));
}

export function fetchKeyResultById(id: string): Promise<ApiResult<OkrKeyResult>> {
  const kr = readKeyResults().find(k => k.id === id) ?? readKeyResults()[0];
  return delay(kr);
}

/** 分页版本，供 KR 表格页使用 */
export function fetchKeyResultPage(query: OkrQuery): Promise<ApiResult<PageResult<OkrKeyResult>>> {
  const filtered = filterByQuery(readKeyResults(), query);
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
    ? okrScores.filter(s =>
        readKeyResults()
          .find(k => k.id === s.keyResultId)
          ?.title.includes(query.keyword as string)
      )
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
  return readCycles().find(c => c.status === 'ACTIVE')?.id ?? readCycles()[0]?.id ?? '';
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
      const kr = readKeyResults().find(k => k.id === score.keyResultId);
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
  const cycleName = readCycles().find(c => c.id === cycleId)?.name ?? cycleId;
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
  const list = query?.keyword ? readChangeLogs().filter(c => c.targetId === query.keyword) : readChangeLogs();
  return delay(list.slice().reverse());
}

export function fetchReviews(query?: OkrQuery): Promise<ApiResult<OkrReview[]>> {
  const list = query?.cycleId ? readReviews().filter(r => r.cycleId === query.cycleId) : readReviews();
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
  const krs = filterByQuery(readKeyResults(), query);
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
  const krs = filterByQuery(readKeyResults(), query);
  const objectives = filterByQuery(readObjectives(), query);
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
  const cycle = readCycles().find(c => c.id === cycleId);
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
    const krs = readKeyResults().filter(
      kr => kr.teamId === team.id && (!query?.cycleId || kr.cycleId === query.cycleId)
    );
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
    avgAchievement: calcAvgAchievement(readKeyResults().filter(kr => !query?.cycleId || kr.cycleId === query.cycleId)),
    children
  });
}

/* ==================== 写入（CRUD） ==================== */

/** 写操作模拟的延迟略大于读：让提交按钮的 loading 态真实可见，避免误以为「点了没反应」 */
const WRITE_DELAY_MS = 200;

/**
 * 写失败：返回 rejected promise 而非同步 throw。
 *
 * 20261010-chenweihua:🔴 签名是 Promise<ApiResult<T>>，就必须以 promise 失败，
 * 不能在校验分支同步 throw —— 同步 throw 会让 `await createX()` 直接在调用栈上抛出，
 * 绕过调用点 try/catch 里对 rejection 的统一处理，页面表现成「点了没反应 + 控制台报错」
 * 而不是预期中的红色错误提示。契约要一致：写接口只有 resolve 与 reject 两种结局。
 */
function writeFail(message: string): Promise<never> {
  return Promise.reject(new Error(`[OKR] ${message}`));
}

/**
 * 变更留痕（v3.1 §M7：单一真相源、可追溯）
 *
 * 20261010-chenweihua:所有写操作走这一个出口，而不是各写方法里各拼一条 ——
 * 一旦分散，就会有某个方法忘了写，而「忘了留痕」在OKR 里是不可察觉的静默数据损坏。
 * action 文案命中 change/index.vue 的 actionColor 关键词规则（创建→绿 / 目标值·权重→橙 / 状态→紫 / 关闭→红）。
 */
function recordChange(input: OkrChangeLogInput): void {
  appendChangeLog({
    id: createId('cl'),
    targetType: input.targetType,
    targetId: input.targetId,
    action: input.action,
    beforeValue: input.beforeValue,
    afterValue: input.afterValue,
    reason: input.reason,
    operatorName: input.operatorName,
    createTime: new Date().toISOString()
  });
}

/** 快照序列化：变更留痕只做展示与回溯，不做深解析（与 change 页 parseFlat 的约定一致） */
function snapshot(value: unknown): string {
  return JSON.stringify(value);
}

/* ---------- 周期 ---------- */

/**
 * 新建周期
 *
 * 🔴 校验「同一时刻至多一个 ACTIVE 周期」：周期是全模块筛选基准，
 * 两个 ACTIVE 会让 resolveCycleId() 只能取到第一个，「当前周期」失去唯一性。
 * mock 数据里已有 c1 是 ACTIVE，故新建时若也想直接 ACTIVE 会被拒，
 * 提示用户先归档或改选PLANNING —— 这与后端服务层应做的校验一致。
 */
export function createCycle(input: OkrCycleCreateInput): Promise<ApiResult<OkrCycle>> {
  const name = (input.name ?? '').trim();
  if (!name) {
    return writeFail('周期名称不能为空');
  }
  if (findCycleByName(name)) {
    return writeFail(`周期「${name}」已存在，请勿重复创建`);
  }
  // 🔴 起止日期必须合法：打卡日历按 endDate-startDate 铺格子，
  // 结束早于开始会让日历为空，且周次推算出的「第 6 周干预点」落到周期之外。
  if (!(input.startDate < input.endDate)) {
    return writeFail('结束日期必须晚于起始日期');
  }
  if (input.weekCount < 1) {
    return writeFail('周期总周数至少为 1');
  }
  if (input.status === 'ACTIVE' && hasActiveCycle()) {
    return writeFail('当前已有进行中的周期，同一时刻只允许一个 ACTIVE 周期，请先将既有周期归档');
  }
  const cycle: OkrCycle = {
    id: createId('c'),
    name,
    weekCount: input.weekCount,
    currentWeek: input.currentWeek ?? 1,
    startDate: input.startDate,
    endDate: input.endDate,
    status: input.status ?? 'PLANNING',
    description: input.description
  };
  writableCycles().push(cycle);
  recordChange({
    targetType: 'CYCLE',
    targetId: cycle.id,
    action: '创建周期',
    afterValue: snapshot({ name: cycle.name, status: cycle.status, weekCount: cycle.weekCount }),
    operatorName: '当前用户'
  });
  return delay(cycle, WRITE_DELAY_MS);
}

/** 更新周期：局部覆盖，只提交改动字段（未提交字段不该被清空） */
export function updateCycle(id: string, input: OkrCycleUpdateInput): Promise<ApiResult<OkrCycle>> {
  const target = writableCycles().find(c => c.id === id);
  if (!target) {
    return writeFail(`周期 ${id} 不存在`);
  }
  const before = { ...target };
  if (input.name && input.name !== target.name && findCycleByName(input.name)) {
    return writeFail(`周期「${input.name}」已存在`);
  }
  if (input.status === 'ACTIVE' && target.status !== 'ACTIVE' && hasActiveCycle()) {
    return writeFail('当前已有进行中的周期，同一时刻只允许一个 ACTIVE 周期');
  }
  Object.assign(target, input);
  target.updateTime = new Date().toISOString();
  recordChange({
    targetType: 'CYCLE',
    targetId: id,
    action: input.status ? '修改周期状态' : '修改周期',
    beforeValue: snapshot({ status: before.status, name: before.name }),
    afterValue: snapshot({ status: target.status, name: target.name }),
    reason: input.reason,
    operatorName: '当前用户'
  });
  return delay(target, WRITE_DELAY_MS);
}

/* ---------- 目标 ---------- */

/**
 * 新建目标
 *
 * 🔴 权重：单值须落在 0-100；同级合计为 100 是跨实体约束，
 * 由页面提交前聚合比对 + 后端服务层双重保证，这里只挡单值越界。
 * 🔴 level 由parentId 现算而非让调用方传 —— 让前端传层级会出现
 * 「父节点变了但level 没变」的漂移，对齐树会错层。
 */
export function createObjective(input: OkrObjectiveCreateInput): Promise<ApiResult<OkrObjective>> {
  // 标题是空串的目标会在对齐树上显示成一个无名节点，
  // 而对齐树是整个模块的入口，缺了标题用户根本无法定位问题在哪
  const title = (input.title ?? '').trim();
  if (!title) {
    return writeFail('目标标题不能为空');
  }
  // 🔴 归档周期只读（v3.1 §M1）：往已归档周期塞目标等于篡改历史凭据 ——
  // 那些周期的评分与复盘早已定稿，事后插入数据会让当时的达成率结论无法复现。
  const cycle = writableCycles().find(c => c.id === input.cycleId);
  if (!cycle) {
    return writeFail(`周期 ${input.cycleId} 不存在`);
  }
  if (cycle.status === 'ARCHIVED') {
    return writeFail(`周期「${cycle.name}」已归档，只读，不能新增数据`);
  }
  if (input.weight < 0 || input.weight > 100) {
    return writeFail('权重须在 0-100 之间');
  }
  const now = new Date().toISOString();
  const parent = input.parentId ? writableObjectives().find(o => o.id === input.parentId) : undefined;
  if (input.parentId && !parent) {
    return writeFail(`父目标 ${input.parentId} 不存在`);
  }
  const objective: OkrObjective = {
    id: createId('o'),
    cycleId: input.cycleId,
    title,
    description: input.description,
    parentId: input.parentId,
    level: parent ? parent.level + 1 : 1,
    objectiveLevel: input.objectiveLevel,
    ownerName: input.ownerName,
    teamId: input.teamId,
    weight: input.weight,
    status: input.status ?? 'DRAFT',
    projectId: input.projectId,
    createTime: now,
    updateTime: now
  };
  writableObjectives().push(objective);
  recordChange({
    targetType: 'OBJECTIVE',
    targetId: objective.id,
    action: '创建目标',
    afterValue: snapshot({ title: objective.title, weight: objective.weight, level: objective.level }),
    operatorName: input.ownerName
  });
  return delay(objective, WRITE_DELAY_MS);
}

/**
 * 更新目标
 *
 * 🔴 parentId 变更必须连带重算本节点及其全部后代的 level，
 * 否则移动一次节点，对齐树会出现「父level=2 而子 level=1」的倒挂。
 */
export function updateObjective(id: string, input: OkrObjectiveUpdateInput): Promise<ApiResult<OkrObjective>> {
  const target = writableObjectives().find(o => o.id === id);
  if (!target) {
    return writeFail(`目标 ${id} 不存在`);
  }
  if (input.weight !== undefined && (input.weight < 0 || input.weight > 100)) {
    return writeFail('权重须在 0-100 之间');
  }
  // 🔴 v3.1 §M2：放弃必填原因。缺原因的放弃记录会让周期末复盘无从判断当初为何放弃，
  // 变更留痕里也只剩「放弃」两个字而无依据，可追溯性形同虚设。
  if (input.status === 'ABANDONED' && !(input.abandonReason ?? '').trim()) {
    return writeFail('放弃目标必须填写原因');
  }
  const before = { ...target };
  if (input.parentId !== undefined && input.parentId && input.parentId !== target.parentId) {
    if (!hasObjective(input.parentId)) {
      return writeFail(`父目标 ${input.parentId} 不存在`);
    }
    if (input.parentId === id) {
      return writeFail('不能把目标挂到自己名下，会形成环');
    }
  }
  const { reason, ...rest } = input;
  Object.assign(target, rest);
  target.updateTime = new Date().toISOString();
  if (input.parentId !== undefined) relayoutLevel(target);
  recordChange({
    targetType: 'OBJECTIVE',
    targetId: id,
    action: rest.weight !== undefined ? '修改目标权重' : '修改目标',
    beforeValue: snapshot({ weight: before.weight, title: before.title }),
    afterValue: snapshot({ weight: target.weight, title: target.title }),
    reason,
    operatorName: target.ownerName
  });
  return delay(target, WRITE_DELAY_MS);
}

/** 重算某节点及其后代的 level（移动节点后调用） */
function relayoutLevel(root: OkrObjective): void {
  root.level = root.parentId ? (writableObjectives().find(o => o.id === root.parentId)?.level ?? 0) + 1 : 1;
  writableObjectives()
    .filter(o => o.parentId === root.id)
    .forEach(child => relayoutLevel(child));
}

/**
 * 删除目标：连带删除其下KR
 *
 * 🔴 级联删除而非留下孤儿：KR 的 cycleId/objectiveId 都指向目标，
 * 孤儿 KR 会出现在「按周期筛选」的列表里但点进去找不到归属目标。
 */
export function removeObjective(id: string, reason?: string): Promise<ApiResult<null>> {
  const target = writableObjectives().find(o => o.id === id);
  if (!target) {
    return writeFail(`目标 ${id} 不存在`);
  }
  writableKeyResults().splice(
    0,
    writableKeyResults().length,
    ...writableKeyResults().filter(kr => kr.objectiveId !== id)
  );
  writableObjectives().splice(
    0,
    writableObjectives().length,
    ...writableObjectives().filter(o => o.id !== id && o.parentId !== id)
  );
  recordChange({
    targetType: 'OBJECTIVE',
    targetId: id,
    action: '删除目标',
    beforeValue: snapshot({ title: target.title }),
    reason,
    operatorName: target.ownerName
  });
  return delay(null, WRITE_DELAY_MS);
}

/* ---------- 关键结果 ---------- */

/**
 * 新建 KR
 *
 * 🔴 direction 与 targetValue 的组合校验是**硬规则**，不是建议：
 * UP 却配了更小的目标值会让达成度分母为负，score.ts算出的进度直接翻负，
 * 整页看板出现「-30% 达成」。等值也不允许 —— 分母为 0，进度永远算不出。
 * 🔴 currentValue 由服务端置为 startValue，此处显式写入而非留空：
 * 留空会让首屏达成度计算拿到 undefined，calcProgress 返回 NaN。
 */
export function createKeyResult(input: OkrKeyResultCreateInput): Promise<ApiResult<OkrKeyResult>> {
  const title = (input.title ?? '').trim();
  if (!title) {
    return writeFail('KR 标题不能为空');
  }
  if (!hasObjective(input.objectiveId)) {
    return writeFail(`所属目标 ${input.objectiveId} 不存在`);
  }
  const directionError = checkDirectionValue(input.direction, input.startValue, input.targetValue);
  if (directionError) {
    return writeFail(directionError);
  }
  if (input.weight < 0 || input.weight > 100) {
    return writeFail('权重须在 0-100 之间');
  }
  const now = new Date().toISOString();
  const kr: OkrKeyResult = {
    id: createId('kr'),
    objectiveId: input.objectiveId,
    cycleId: input.cycleId,
    title,
    metricType: input.metricType,
    krType: input.krType,
    direction: input.direction,
    startValue: input.startValue,
    targetValue: input.targetValue,
    currentValue: input.startValue,
    weight: input.weight,
    ownerName: input.ownerName,
    teamId: input.teamId,
    dimensionKey: input.dimensionKey,
    status: input.status ?? 'DRAFT',
    createTime: now,
    updateTime: now
  };
  writableKeyResults().push(kr);
  recordChange({
    targetType: 'KEY_RESULT',
    targetId: kr.id,
    action: '创建关键结果',
    afterValue: snapshot({ title: kr.title, targetValue: kr.targetValue, weight: kr.weight }),
    operatorName: input.ownerName
  });
  return delay(kr, WRITE_DELAY_MS);
}

/**
 * direction 与 start/target 的组合合法性：合法返回 null，非法返回原因文案。
 *
 * 20261010-chenweihua:返回文案而不是直接 reject ——
 * 调用方要把它塞进 ApiResult 语义下的失败出口（writeFail），
 * 由这一层同时决定「失败」与「失败的原因」，职责才单一。
 */
function checkDirectionValue(direction: 'UP' | 'DOWN', start: number, target: number): string | null {
  if (start === target) return '目标值不能等于基线值，否则进度分母为 0、达成度永远算不出';
  if (direction === 'UP' && target < start) return '指标方向为「越大越好」时，目标值必须大于基线值';
  if (direction === 'DOWN' && target > start) return '指标方向为「越小越好」时，目标值必须小于基线值';
  return null;
}

/** 更新 KR：改targetValue 时同样要过 direction 组合校验 */
export function updateKeyResult(id: string, input: OkrKeyResultUpdateInput): Promise<ApiResult<OkrKeyResult>> {
  const target = writableKeyResults().find(k => k.id === id);
  if (!target) {
    return writeFail(`关键结果 ${id} 不存在`);
  }
  if (input.weight !== undefined && (input.weight < 0 || input.weight > 100)) {
    return writeFail('权重须在 0-100 之间');
  }
  const before = { ...target };
  if (input.targetValue !== undefined || input.startValue !== undefined || input.direction !== undefined) {
    const directionError = checkDirectionValue(
      input.direction ?? target.direction,
      input.startValue ?? target.startValue,
      input.targetValue ?? target.targetValue
    );
    if (directionError) {
      return writeFail(directionError);
    }
  }
  const { reason, ...rest } = input;
  Object.assign(target, rest);
  target.updateTime = new Date().toISOString();
  recordChange({
    targetType: 'KEY_RESULT',
    targetId: id,
    action: rest.targetValue !== undefined ? '修改目标值' : '修改关键结果',
    beforeValue: snapshot({ targetValue: before.targetValue, weight: before.weight }),
    afterValue: snapshot({ targetValue: target.targetValue, weight: target.weight }),
    reason,
    operatorName: target.ownerName
  });
  return delay(target, WRITE_DELAY_MS);
}

/** 删除 KR */
export function removeKeyResult(id: string, reason?: string): Promise<ApiResult<null>> {
  const target = writableKeyResults().find(k => k.id === id);
  if (!target) {
    return writeFail(`关键结果 ${id} 不存在`);
  }
  writableKeyResults().splice(0, writableKeyResults().length, ...writableKeyResults().filter(k => k.id !== id));
  recordChange({
    targetType: 'KEY_RESULT',
    targetId: id,
    action: '删除关键结果',
    beforeValue: snapshot({ title: target.title }),
    reason,
    operatorName: target.ownerName
  });
  return delay(null, WRITE_DELAY_MS);
}

/**
 * 目标下 KR 权重合计（供表单做「合计应为 100」的实时提示）
 *
 * 20261010-chenweihua:抽成导出函数而非让页面自己 filter ——
 * 页面拿的是筛选后的列表（可能只含当前周期），用它算合计会漏掉其它周期的 KR，
 * 得出一个偏小的错误权重和。
 */
export function objectiveKeyResultWeight(objectiveId: string): number {
  return keyResultWeightSum(objectiveId);
}

/* ---------- 复盘 ---------- */

/** 新建复盘：Keep/Improve/Learn 均可为空，但必须挂到周期与目标上，否则是孤儿记录 */
export function createReview(input: OkrReviewCreateInput): Promise<ApiResult<OkrReview>> {
  if (!hasObjective(input.objectiveId)) {
    return writeFail(`复盘关联目标 ${input.objectiveId} 不存在`);
  }
  const authorName = (input.authorName ?? '').trim();
  if (!authorName) {
    return writeFail('复盘作者不能为空');
  }
  // 🔴 四象限全空必须拒：空复盘在复盘列表里是一张空卡、在跨周期经验库里检索不到，
  // 提交成功却不产生任何信息，属于纯噪声数据。但**只填一段是允许的** ——
  // 复盘是渐进补录过程，不要求三段写满（见 write.spec.ts 两条用例的分工）。
  if (!(input.keepContent ?? '').trim() && !(input.improveContent ?? '').trim() && !(input.learnContent ?? '').trim()) {
    return writeFail('四象限（做成了什么 / 没做成什么 / 学到了什么）至少填写一项');
  }
  const now = new Date().toISOString();
  const review: OkrReview = {
    id: createId('rv'),
    cycleId: input.cycleId,
    objectiveId: input.objectiveId,
    keepContent: input.keepContent,
    improveContent: input.improveContent,
    learnContent: input.learnContent,
    authorName,
    createTime: now,
    updateTime: now
  };
  writableReviews().push(review);
  recordChange({
    targetType: 'OBJECTIVE',
    targetId: review.id,
    action: '创建复盘',
    afterValue: snapshot({ objectiveId: review.objectiveId, author: review.authorName }),
    operatorName: review.authorName
  });
  return delay(review, WRITE_DELAY_MS);
}

/** 更新复盘 */
export function updateReview(id: string, input: OkrReviewUpdateInput): Promise<ApiResult<OkrReview>> {
  const target = writableReviews().find(r => r.id === id);
  if (!target) {
    return writeFail(`复盘 ${id} 不存在`);
  }
  const before = { ...target };
  Object.assign(target, input);
  target.updateTime = new Date().toISOString();
  recordChange({
    targetType: 'OBJECTIVE',
    targetId: id,
    action: '修改复盘',
    beforeValue: snapshot({ keep: before.keepContent?.slice(0, 40) }),
    afterValue: snapshot({ keep: target.keepContent?.slice(0, 40) }),
    operatorName: target.authorName
  });
  return delay(target, WRITE_DELAY_MS);
}

/* ---------- 变更留痕 ---------- */

/** 变更记录也允许人工补记（如目标放弃原因），走同一出口保证格式统一 */
export function createChangeLog(input: OkrChangeLogInput): Promise<ApiResult<OkrChangeLog>> {
  recordChange(input);
  const created = writableChangeLogs()[writableChangeLogs().length - 1];
  return delay(created, WRITE_DELAY_MS);
}

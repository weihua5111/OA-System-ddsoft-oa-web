/**
 * OKR 测试用「假后端」—— 只替换 `@/service/request` 这一层
 *
 * 20261106-chenweihua：mock 数据层删除后，页面测试不能再靠 `@/views/okr/mock/service`
 * 造数据。这里把替身下移到**请求底座**，理由有两条：
 *
 * 1. 数据层 `service/api/okr.ts` 的外壳归一、数字归一、空参剔除全部**留在被测范围里**。
 *    若在上层 `fetchXxx` 打桩，页面测到的只是替身返回的形状，真实契约改动不会被发现。
 * 2. 后端返回形态本来就分四种（`R<List>` / `R<PageResultVO>` / `TableDataInfo` / `R<Void>`），
 *    替身按下发原样返回，页面拿到的一直是「归一后」的结果。
 *
 * 🔴 所有数字一律写成字符串（后端 `write-numbers-as-strings: true` 的真实形态），
 * ID 保持字符串（19 位雪花 ID 过 Number 会丢精度）。
 * 这样假后端比真实后端"更难缠"，归一漏了哪个字段就会在断言里暴露。
 */

/** 一次请求的入参，`calls` 按发生顺序记录，供「打了哪个端点」类断言使用 */
export interface FakeCall {
  url: string;
  method: string;
  params?: Record<string, unknown>;
  data?: unknown;
}

/** 响应载荷：与 `createFlatRequest` 出参同形（`data` 已是 transform 之后的形态） */
export interface FakeResponse {
  data: unknown;
  error: null;
}

type Fixture = (ctx: { url: string; params?: Record<string, unknown> }) => unknown;

/* ==================== 种子数据 ==================== */

const NOW = '2026-11-06 10:00:00';

export const CYCLES = [
  {
    id: 'c1',
    cycleName: '2026 年第四季度 OKR',
    cycleCode: '2026Q4',
    cycleType: 'quarter',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    weekCount: '13',
    status: 'active',
    isCurrent: '1',
    deptId: null,
    remark: '当前考核周期',
    createTime: NOW,
    updateTime: NOW
  },
  {
    id: 'c0',
    cycleName: '2026 年第三季度 OKR',
    cycleCode: '2026Q3',
    cycleType: 'quarter',
    startDate: '2026-07-01',
    endDate: '2026-09-30',
    weekCount: '13',
    status: 'archived',
    isCurrent: '0',
    deptId: null,
    remark: null,
    createTime: NOW,
    updateTime: NOW
  }
];

/** 当前周期（`/cycle/current` 只回 is_current='1' 那一条） */
export const CURRENT_CYCLE = CYCLES[0];

export const TEAMS = [
  { id: 'd1', name: '产品研发部' },
  { id: 'd2', name: '增长运营部' }
];

export const OBJECTIVES = [
  {
    id: 'o1',
    cycleId: 'c1',
    parentId: '0',
    objectiveNo: 'O-2026Q4-01',
    title: '把新用户首日激活率做成行业标杆',
    description: '聚焦注册到首次核心动作的转化链路',
    level: '1',
    ownerId: 'u1',
    ownerName: '张伟',
    deptId: 'd1',
    weight: '40',
    progress: '62',
    status: 'active',
    objectiveType: 'committed',
    projectId: null,
    projectNo: null,
    isPublic: '1',
    // 20261110-chenweihua:需求 8 的「指定成员可见」夹具 —— 名单只有 id 没有姓名（后端协作人表只存 user_id）
    visibility: 'specified',
    collaboratorIds: ['u2', 'u3'],
    abandonReason: null,
    sortOrder: '1',
    createTime: NOW,
    updateTime: NOW
  },
  {
    id: 'o2',
    cycleId: 'c1',
    parentId: 'o1',
    objectiveNo: 'O-2026Q4-02',
    title: '搭建自助式新手引导体系',
    description: null,
    level: '2',
    ownerId: 'u2',
    ownerName: '李娜',
    deptId: 'd1',
    weight: '30',
    progress: '21',
    status: 'active',
    objectiveType: 'aspirational',
    projectId: null,
    projectNo: null,
    isPublic: '0',
    abandonReason: null,
    sortOrder: '2',
    createTime: NOW,
    updateTime: NOW
  },
  {
    id: 'o3',
    cycleId: 'c1',
    parentId: '0',
    objectiveNo: 'O-2026Q4-03',
    title: '留存曲线在 30 天不再跳水',
    description: null,
    level: '1',
    ownerId: 'u3',
    ownerName: '王强',
    deptId: 'd2',
    weight: '30',
    progress: '0',
    status: 'draft',
    objectiveType: 'committed',
    projectId: null,
    projectNo: null,
    isPublic: '1',
    abandonReason: null,
    sortOrder: '3',
    createTime: NOW,
    updateTime: NOW
  }
];

export const KEY_RESULTS = [
  {
    id: 'kr1',
    objectiveId: 'o1',
    cycleId: 'c1',
    krNo: 'KR-01',
    title: '新用户首日激活率提升到 55%',
    description: null,
    metricType: 'percent',
    krType: 'committed',
    direction: 'increase',
    unit: '%',
    startValue: '31',
    targetValue: '55',
    currentValue: '46',
    ownerId: 'u1',
    ownerName: '张伟',
    deptId: 'd1',
    weight: '50',
    confidence: 'on_track',
    progress: '62',
    score: '0.62',
    status: 'active',
    sortOrder: '1',
    createTime: NOW,
    updateTime: NOW
  },
  {
    id: 'kr2',
    objectiveId: 'o1',
    cycleId: 'c1',
    krNo: 'KR-02',
    title: '注册流程耗时降到 30 秒内',
    description: null,
    metricType: 'numeric',
    krType: 'committed',
    direction: 'decrease',
    unit: '秒',
    startValue: '90',
    targetValue: '30',
    currentValue: '58',
    ownerId: 'u2',
    ownerName: '李娜',
    deptId: 'd1',
    weight: '50',
    confidence: 'at_risk',
    progress: '53',
    score: null,
    status: 'active',
    sortOrder: '2',
    createTime: NOW,
    updateTime: NOW
  },
  {
    id: 'kr3',
    objectiveId: 'o2',
    cycleId: 'c1',
    krNo: 'KR-03',
    title: '引导任务完成率达到 80%',
    description: null,
    metricType: 'percent',
    krType: 'aspirational',
    direction: 'increase',
    unit: '%',
    startValue: '0',
    targetValue: '80',
    currentValue: '12',
    ownerId: 'u2',
    ownerName: '李娜',
    deptId: 'd1',
    weight: '100',
    confidence: 'off_track',
    progress: '15',
    score: null,
    status: 'active',
    sortOrder: '1',
    createTime: NOW,
    updateTime: NOW
  }
];

export const CHECKINS = [
  {
    id: 'ck1',
    keyResultId: 'kr1',
    objectiveId: 'o1',
    cycleId: 'c1',
    cycleWeek: '10',
    checkinDate: '2026-11-02',
    currentValue: '44',
    confidence: 'on_track',
    progressDesc: '引导页改版灰度 20%',
    blockerFlag: '0',
    ownerId: 'u1',
    ownerName: '张伟',
    deptId: 'd1',
    createTime: NOW
  },
  {
    id: 'ck2',
    keyResultId: 'kr1',
    objectiveId: 'o1',
    cycleId: 'c1',
    cycleWeek: '11',
    checkinDate: '2026-11-06',
    currentValue: '46',
    confidence: 'on_track',
    progressDesc: '激活埋点补齐',
    blockerFlag: '1',
    ownerId: 'u1',
    ownerName: '张伟',
    deptId: 'd1',
    createTime: NOW
  }
];

export const CALENDAR_CELLS = Array.from({ length: 13 }, (_, index) => {
  const week = index + 1;
  const checked = week >= 10;
  return {
    cycleWeek: String(week),
    checked,
    currentValue: checked ? String(40 + week) : null,
    confidence: checked ? 'on_track' : null,
    checkinDate: checked ? `2026-11-0${Math.min(week - 9, 6)}` : null
  };
});

export const BLOCKERS = [
  {
    id: 'b1',
    keyResultId: 'kr1',
    objectiveId: 'o1',
    cycleId: 'c1',
    title: '埋点数据口径与 BI 不一致',
    description: '激活事件重复上报，分母偏大',
    blockerType: 'data',
    severity: 'high',
    status: 'open',
    escalated: '0',
    escalateTo: null,
    escalateTime: null,
    resolveDesc: null,
    ownerId: 'u1',
    ownerName: '张伟',
    deptId: 'd1',
    dueDate: '2026-11-15',
    createTime: NOW,
    updateTime: NOW
  },
  {
    id: 'b2',
    keyResultId: 'kr3',
    objectiveId: 'o2',
    cycleId: 'c1',
    title: '新手引导需要前端排期',
    description: '人力被另一个项目占用',
    blockerType: 'resource',
    severity: 'critical',
    status: 'resolving',
    escalated: '1',
    escalateTo: 'u1',
    escalateTime: '2026-11-04 09:00:00',
    resolveDesc: null,
    ownerId: 'u2',
    ownerName: '李娜',
    deptId: 'd1',
    dueDate: '2026-11-10',
    createTime: NOW,
    updateTime: NOW
  }
];

export const SCORES = [
  {
    id: 'sc1',
    cycleId: 'c1',
    objectiveId: 'o1',
    keyResultId: 'kr1',
    targetType: 'key_result',
    ownerId: 'u1',
    ownerName: '张伟',
    deptId: 'd1',
    suggestScore: '0.62',
    finalScore: null,
    scoreLevel: 'good',
    scoreBasis: '按达成率线性折算',
    adjustReason: null,
    lockedFlag: '0',
    lockTime: null,
    scorerId: null,
    scoreTime: null,
    createTime: NOW,
    updateTime: NOW
  }
];

export const SCORE_SHEET_ROWS = [
  {
    keyResultId: 'kr1',
    objectiveId: 'o1',
    title: '新用户首日激活率提升到 55%',
    ownerId: 'u1',
    deptId: 'd1',
    weight: '50',
    suggestScore: '0.62',
    finalScore: null,
    effectiveScore: '0.62',
    finalized: false,
    locked: false,
    scoreLevel: 'good',
    weightShare: '0.5'
  },
  {
    keyResultId: 'kr3',
    objectiveId: 'o2',
    title: '引导任务完成率达到 80%',
    ownerId: 'u2',
    deptId: 'd1',
    weight: '100',
    suggestScore: '0.15',
    finalScore: null,
    effectiveScore: '0.15',
    finalized: false,
    locked: false,
    scoreLevel: 'poor',
    weightShare: '0.5'
  }
];

/**
 * 留痕的两条真实编码（判据来自后端 `OkrChangeRecorder`）：
 * 字段级 = `fieldName` 非空 + 前后值是**裸标量 JSON**；新建/删除 = `fieldName` 为 null + 整对象快照。
 */
export const CHANGE_LOGS = [
  {
    id: 'cl1',
    cycleId: 'c1',
    targetType: 'key_result',
    targetId: 'kr2',
    action: 'update',
    fieldName: 'targetValue',
    beforeValue: '90',
    afterValue: '60',
    changeReason: '注册流程提速，目标值收紧',
    operatorId: 'u1',
    operatorName: '张伟',
    createTime: NOW
  },
  {
    id: 'cl2',
    cycleId: 'c1',
    targetType: 'objective',
    targetId: 'o3',
    action: 'create',
    fieldName: null,
    beforeValue: null,
    afterValue: '{"title":"留存曲线在 30 天不再跳水","weight":30}',
    changeReason: '新建目标',
    operatorId: 'u3',
    operatorName: '王强',
    createTime: NOW
  }
];

export const REVIEWS = [
  {
    id: 'rv1',
    cycleId: 'c1',
    objectiveId: 'o1',
    deptId: 'd1',
    title: 'Q4 中期复盘：激活率',
    summary: '灰度节奏比计划慢两周',
    goodPoints: '埋点补齐后口径可信',
    badPoints: '跨团队排期没有前置对齐',
    learnings: '指标改动要先冻结口径',
    nextActions: '把引导改版并入下一个迭代',
    ownerId: 'u1',
    ownerName: '张伟',
    status: 'submitted',
    isShared: '1',
    createTime: NOW,
    updateTime: NOW
  }
];

export const INTERVENTION_ITEMS = [
  {
    keyResultId: 'kr3',
    keyResultTitle: '引导任务完成率达到 80%',
    ownerId: 'u2',
    deptId: 'd1',
    objectiveId: 'o2',
    cycleWeek: '11',
    expectedProgress: '77',
    actualProgress: '15',
    health: 'critical',
    reasons: ['实际进度落后预期 62 个百分点', '存在未闭环的 critical 阻塞']
  }
];

export const INTERVENTION_DECISIONS = [
  {
    keyResultId: 'kr3',
    type: 'adjust_resource',
    reason: '增派两名前端至引导改版',
    operatorId: 'u1',
    operatorName: '张伟',
    decideTime: NOW
  }
];

export const LINKED_TASKS = [
  {
    taskId: 't1',
    taskNo: 'T-1001',
    title: '补齐激活事件埋点',
    status: '3',
    statusLabel: '已完成',
    priority: '2',
    progress: '100',
    ownerId: 'u1',
    ownerName: '张伟',
    dueDate: '2026-11-05',
    completeTime: '2026-11-04',
    finished: true,
    overdue: false
  }
];

export const LINK_PROFILE = {
  supportCount: '2',
  milestoneCount: '1',
  finishedCount: '2',
  reachedMilestoneCount: '1',
  overdueCount: '0',
  overdueMilestoneCount: '0',
  suggestUpdate: true,
  risk: false
};

export const LINK_SUGGESTION = {
  totalCount: '2',
  finishedCount: '2',
  overdueCount: '0',
  suggestUpdate: true,
  risk: false,
  message: '关联任务已全部完成，但 KR 指标值需人工确认后才更新'
};

/**
 * 通用关联（`fe_okr_relation`）两条种子：一条项目、一条合同。
 *
 * 20261110-chenweihua：关系表本来就**只有 id、没有标题**，所以这里刻意不下发标题字段，
 * 而 `/oa/project/detail`、`/oa/contract/detail` 在本替身里没登记（GET 一律回落空数组），
 * 于是关联清单必然走「取不到标题 → 兜底文案」这条分支。
 * 这条分支恰恰是最该测的：真库里对象被删、无权限时就是这个形态，
 * 页面必须照常显示这一行、照常能移除，而不是报错或整张卡空白。
 */
export const RELATIONS = [
  { id: 'rel-1', sourceType: 'key_result', sourceId: 'kr1', targetType: 'project', targetId: 'p1', createTime: NOW },
  { id: 'rel-2', sourceType: 'key_result', sourceId: 'kr1', targetType: 'contract', targetId: 'ct1', createTime: NOW }
];

export const STAT_SUMMARY = {
  objectiveCount: '3',
  krCount: '3',
  onTrackCount: '1',
  atRiskCount: '1',
  offTrackCount: '1',
  avgScore: '0.62'
};

export const STAT_RADAR = {
  dimensions: {
    achievementRate: '0.62',
    progressRate: '0.43',
    healthyRate: '0.67',
    checkinRate: '0.31',
    blockerFreeRate: '0.67'
  },
  keyResultCount: '3',
  openBlockerCount: '2'
};

export const STAT_DISTRIBUTION = { excellent: '0', good: '1', poor: '1', unscored: '1' };

export const STAT_QUALITY = {
  confidenceDistribution: { on_track: '1', at_risk: '1', off_track: '1', unknown: '0' },
  openBlockerCount: '2',
  keyResultCount: '3'
};

export const ALIGNMENT_TREE = [
  {
    objectiveId: 'o1',
    title: '把新用户首日激活率做成行业标杆',
    ownerId: 'u1',
    deptId: 'd1',
    level: '1',
    weight: '40',
    progress: '62',
    avgProgress: '0.58',
    keyResultCount: '2',
    children: [
      {
        objectiveId: 'o2',
        title: '搭建自助式新手引导体系',
        ownerId: 'u2',
        deptId: 'd1',
        level: '2',
        weight: '30',
        progress: '21',
        avgProgress: null,
        keyResultCount: '1',
        children: []
      }
    ]
  }
];

export const PROJECTS = [
  {
    projectId: 'p1',
    projectNo: 'PJ-001',
    projectName: '新手引导改版',
    progress: '55',
    status: 'running',
    statusLabel: '进行中',
    managerId: 'u1',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    budget: '120000'
  }
];

/** 分页端点的下发形态（transform 已把 R<PageResultVO> 剥成 `{total, rows, pageNum, pageSize}`） */
function page<T>(rows: T[]) {
  return { total: String(rows.length), rows, pageNum: '1', pageSize: '500' };
}

/** 按 id 找一条，找不到回落第一条 —— 真实后端返回 null 会让详情页显示「未找到」，那是另一条用例的事 */
function byId<T extends { id: string }>(rows: T[], id: string, fallback: T): T {
  return rows.find(row => row.id === id) ?? fallback;
}

/* ==================== 路由表 ==================== */

/** 用户选择器返回行（姓名 + 部门，页面下拉取 userId 作为 ownerId） */
const USERS_FIXTURE = [
  { userId: 'u1', name: '张伟', deptId: 'd1', deptName: '产品研发部' },
  { userId: 'u2', name: '李娜', deptId: 'd1', deptName: '产品研发部' },
  { userId: 'u3', name: '王强', deptId: 'd2', deptName: '增长运营部' }
];

/**
 * 🔴 顺序敏感：`/okr/goal/page` 必须排在 `/okr/goal/{id}` 之前，
 * 否则 `{id}` 的通配会把分页端点吃掉。
 */
const GET_ROUTES: Array<[RegExp, Fixture]> = [
  [/^\/okr\/cycle\/current$/, () => CURRENT_CYCLE],
  [/^\/okr\/cycle\/list$/, () => CYCLES],
  [/^\/okr\/cycle\/page$/, () => page(CYCLES)],
  [/^\/okr\/cycle\/([^/]+)$/, ({ url }) => byId(CYCLES, tail(url), CURRENT_CYCLE)],
  [/^\/okr\/team\/list$/, () => TEAMS],
  [/^\/okr\/goal\/page$/, ({ params }) => page(filterObjective(params))],
  [/^\/okr\/goal\/tree$/, () => OBJECTIVES],
  [/^\/okr\/goal\/count-advice$/, () => '本周期建议 3 个目标，当前已有 3 个'],
  [/^\/okr\/goal\/([^/]+)\/progress$/, () => '62'],
  [/^\/okr\/goal\/([^/]+)$/, ({ url }) => byId(OBJECTIVES, tail(url), OBJECTIVES[0])],
  [/^\/okr\/keyResult\/page$/, () => page(KEY_RESULTS)],
  [/^\/okr\/keyResult\/list$/, ({ params }) => KEY_RESULTS.filter(item => item.objectiveId === params?.objectiveId)],
  [/^\/okr\/keyResult\/([^/]+)$/, ({ url }) => byId(KEY_RESULTS, tail(url), KEY_RESULTS[0])],
  [/^\/okr\/checkin\/page$/, () => page(CHECKINS)],
  [/^\/okr\/checkin\/calendar\/([^/]+)$/, () => CALENDAR_CELLS],
  [/^\/okr\/checkin\/history\/([^/]+)$/, () => CHECKINS],
  [/^\/okr\/checkin\/confidence\/([^/]+)$/, () => 'on_track'],
  [/^\/okr\/blocker\/open$/, () => BLOCKERS.filter(b => b.status === 'open' || b.status === 'resolving')],
  [/^\/okr\/blocker\/list\/([^/]+)$/, ({ url }) => BLOCKERS.filter(b => b.keyResultId === tail(url))],
  [/^\/okr\/score\/page$/, () => page(SCORES)],
  [/^\/okr\/score\/sheet$/, () => SCORE_SHEET_ROWS],
  [/^\/okr\/score\/objectiveSummary$/, () => ({ o1: '0.62', o2: '0.15' })],
  [/^\/okr\/score\/list$/, () => SCORES],
  [/^\/okr\/score\/keyResult\/([^/]+)$/, ({ url }) => SCORES.find(s => s.keyResultId === tail(url)) ?? null],
  [/^\/okr\/score\/suggest\/([^/]+)$/, () => SCORES[0]],
  [/^\/okr\/changelog\/page$/, () => page(CHANGE_LOGS)],
  [/^\/okr\/changelog\/history$/, () => CHANGE_LOGS],
  [/^\/okr\/changelog\/cycle\/([^/]+)$/, () => CHANGE_LOGS],
  [/^\/okr\/review\/page$/, () => page(REVIEWS)],
  [/^\/okr\/review\/library\/search$/, () => REVIEWS],
  [/^\/okr\/review\/library$/, () => REVIEWS],
  [
    /^\/okr\/review\/carry\/([^/]+)$/,
    ({ url }) => ({ fromCycleId: tail(url), reviewCount: '1', summary: '指标口径要先冻结，再谈达成' })
  ],
  [/^\/okr\/review\/cycle\/([^/]+)$/, () => REVIEWS],
  [/^\/okr\/review\/([^/]+)$/, ({ url }) => byId(REVIEWS, tail(url), REVIEWS[0])],
  [/^\/okr\/intervention\/scan$/, () => INTERVENTION_ITEMS],
  [/^\/okr\/intervention\/decisions$/, () => INTERVENTION_DECISIONS],
  [/^\/okr\/intervention\/decision\/([^/]+)$/, () => null],
  [/^\/okr\/link\/tasks\/([^/]+)$/, () => LINKED_TASKS],
  // 🔴 契约 F15：后端 `int[]` 只有两项 [关联总数, 已完成数]，逾期数不在这个端点里
  [/^\/okr\/link\/signal\/([^/]+)$/, () => ['2', '2']],
  [/^\/okr\/link\/suggestion\/([^/]+)$/, () => LINK_SUGGESTION],
  [/^\/okr\/link\/profile\/([^/]+)$/, () => LINK_PROFILE],
  [/^\/okr\/link\/keyResults$/, () => []],
  // 通用关联清单：不区分 sourceType/sourceId，一律回 RELATIONS 两条（面板只读 id / targetType / targetId）
  [/^\/okr\/relation\/list\/[a-z_]+\/([^/]+)$/, () => RELATIONS],
  [/^\/okr\/stat\/summary$/, () => STAT_SUMMARY],
  [/^\/okr\/stat\/radar$/, () => STAT_RADAR],
  [/^\/okr\/stat\/distribution$/, () => STAT_DISTRIBUTION],
  [/^\/okr\/stat\/quality$/, () => STAT_QUALITY],
  [/^\/okr\/stat\/alignmentTree$/, () => ALIGNMENT_TREE],
  [/^\/okr\/stat\/export$/, () => []],
  [
    /^\/okr\/chain\/keyResult\/([^/]+)$/,
    () => ({
      keyResult: {
        keyResultId: 'kr1',
        objectiveId: 'o1',
        title: KEY_RESULTS[0].title,
        ownerId: 'u1',
        deptId: 'd1',
        progress: '62',
        currentValue: '46',
        targetValue: '55',
        weight: '50'
      },
      tasks: LINKED_TASKS,
      project: PROJECTS[0]
    })
  ],
  [/^\/okr\/chain\/objective\/([^/]+)$/, () => []],
  [/^\/okr\/project\/selectable$/, () => PROJECTS],
  [/^\/okr\/project\/briefs$/, () => ({ p1: PROJECTS[0] })],
  [/^\/admin\/userselector\/list$/, () => ({ total: String(USERS_FIXTURE.length), data: USERS_FIXTURE })]
];

/** `/okr/goal/page` 按 cycleId/deptId 过滤：页面 scope 断言要靠它 */
function filterObjective(params?: Record<string, unknown>) {
  return OBJECTIVES.filter(item => {
    if (params?.cycleId && item.cycleId !== params.cycleId) return false;
    if (params?.deptId && item.deptId !== params.deptId) return false;
    if (params?.ownerId && item.ownerId !== params.ownerId) return false;
    return true;
  });
}

function tail(url: string): string {
  const parts = url.split('/');
  return parts[parts.length - 1];
}

/* ==================== 底座替身 ==================== */

/** 记录到的请求，`resetBackend()` 清空 */
export const calls: FakeCall[] = [];

/** 单条用例临时覆盖某个端点的返回（键是精确 url） */
let overrides: Record<string, unknown> = {};

/** 让这些端点直接 reject，模拟网络失败 / 500（数据层会原样抛出，不回退假数据） */
let failures = new Set<string>();

/** 覆盖优先于路由表；`fail` 用来模拟业务码失败（数据层会抛出） */
export function resetBackend(options: { overrides?: Record<string, unknown>; fail?: string[] } = {}): void {
  calls.length = 0;
  overrides = options.overrides ?? {};
  failures = new Set(options.fail ?? []);
}

function pickMethod(config: FakeCall): string {
  return config.method.toUpperCase();
}

function payloadFor(config: FakeCall): unknown {
  if (config.url in overrides) return overrides[config.url];
  if (pickMethod(config) === 'GET') {
    for (const [pattern, fixture] of GET_ROUTES) {
      if (pattern.test(config.url)) return fixture({ url: config.url, params: config.params });
    }
    // 未登记的 GET 一律空数组：让新加端点立刻暴露成「列表为空」而不是假数据
    return [];
  }
  // 写接口：新建回主键，其余回 R<Void> 外壳（transform 对 data=null 原样返回外壳）
  // 关联批量：按下发条数回一串主键；排在通用正则之前，因为通用正则里没有 relation 这一档
  if (/^\/okr\/relation\/batch$/.test(config.url)) {
    const rows = Array.isArray(config.data) ? config.data : [];
    return { code: 200, msg: '操作成功', data: rows.map((_, index) => `rel-${index + 1}`) };
  }
  if (/^\/okr\/relation$/.test(config.url)) {
    return { code: 200, msg: '操作成功', data: 'rel-1' };
  }
  if (/^\/okr\/(cycle|goal|keyResult|blocker|link|review\/draft|review\/submit)$/.test(config.url)) {
    return { code: 200, msg: '操作成功', data: 'new-1' };
  }
  return { code: 200, msg: '操作成功', data: null };
}

/** 替身本体：`request(config)` → `{data, error}`，与 createFlatRequest 的 flat 出参同形 */
export function fakeRequest(config: FakeCall): Promise<FakeResponse> {
  calls.push({ ...config });
  if (failures.has(config.url)) {
    return Promise.reject(new Error(`Request failed with status code 500: ${config.url}`));
  }
  return Promise.resolve({ data: payloadFor(config), error: null });
}

/** 取某端点最后一次请求的参数，供「参数有没有发出去」类断言 */
export function lastParamsOf(url: string): Record<string, unknown> | undefined {
  for (let i = calls.length - 1; i >= 0; i -= 1) {
    if (calls[i].url === url) return calls[i].params;
  }
  return undefined;
}

/** 某端点被请求了几次 */
export function countOf(url: string): number {
  return calls.filter(call => call.url === url).length;
}

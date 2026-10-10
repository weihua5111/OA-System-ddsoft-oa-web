/**
 * OKR · Mock 种子数据（纯常量，无查询/修改函数）
 *
 * 20261010-chenweihua:
 * - 单文件只放数据，职责单一；任何派生值（达成度/加权分）都在 mock/service.ts 用
 *   utils/score.ts 现算，不在这里写死，单测才能锁住算法；
 * - 全部确定性生成，无 Math.random()，保证测试可回归；
 * - 日期相对「今天」计算，保证演示数据永远鲜活；
 * - 🔴 任务关联里 taskProgress:100 但 KR 未达标的数据有 4 条，
 *   专门用于演示 v3.1 §2 红线「任务完成 ≠ KR 达成」。
 */
import type {
  Achievement,
  OkrBlocker,
  OkrChangeLog,
  OkrCheckin,
  OkrCycle,
  OkrDimension,
  OkrKeyResult,
  OkrObjective,
  OkrReview,
  OkrScore,
  OkrTaskLink,
  OkrTeam
} from '@/types/api/okr';

/* ==================== 日期工具（纯函数） ==================== */

/** 相对今天的日期（YYYY-MM-DD），offset 为天偏移，负数向前 */
export function dateOffset(offset: number): string {
  const base = new Date();
  base.setDate(base.getDate() + offset);
  return base.toISOString().slice(0, 10);
}

/** 相对今天的日期时间（YYYY-MM-DDTHH:mm:ss），hour 指定小时 */
export function dateTimeOffset(offset: number, hour = 10): string {
  const base = new Date();
  base.setDate(base.getDate() + offset);
  base.setHours(hour, 0, 0, 0);
  return `${base.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00:00`;
}

/* ==================== 1) 维度字典（顺序即雷达图绘制顺序） ==================== */

export const okrDimensions: OkrDimension[] = [
  { key: 'delivery', label: '产品交付', description: '版本按期交付率与交付节奏稳定性' },
  { key: 'quality', label: '技术质量', description: '性能、稳定性、自动化测试覆盖' },
  { key: 'growth', label: '用户增长', description: '新用户激活、转化漏斗流失下降' },
  { key: 'collaboration', label: '团队协作', description: '跨团队协作规范与返工率控制' },
  { key: 'innovation', label: '创新能力', description: '实验驱动与新能力试点落地' },
  { key: 'satisfaction', label: '客户满意度', description: 'NPS、工单量与投诉处理时效' }
];

/* ==================== 2) 团队 ==================== */

export const okrTeams: OkrTeam[] = [
  { id: 't1', name: '产品团队', leaderName: '李昊', memberCount: 9 },
  { id: 't2', name: '技术团队', leaderName: '王瑾', memberCount: 14 },
  { id: 't3', name: '设计团队', leaderName: '陈曦', memberCount: 6 }
];

/** 团队名解析，未知 ID 回退占位（避免界面出现裸 ID） */
export function teamName(id?: string): string {
  return okrTeams.find(t => t.id === id)?.name ?? '未分配团队';
}

/**
 * 团队 × 6 维度 目标/实际 分（0-100）
 *
 * 20261010-chenweihua:刻意让三个团队各有高低项（产品协作超标但增长/质量偏低、
 * 技术质量与创新超标、设计协作与满意度好但增长最弱），雷达图叠加后才有对比看头，
 * 避免三条线几乎重合。该表是「团队级维度分」权威口径，与单条 KR 的达成度不是
 * 线性关系（一个维度可能由多条 KR 组成并经过归一），故独立维护而非从 KR 反推。
 */
export const okrTeamDimensionScores: Record<string, { dimensionKey: string; target: number; actual: number }[]> = {
  t1: [
    { dimensionKey: 'delivery', target: 90, actual: 85 },
    { dimensionKey: 'quality', target: 85, actual: 78 },
    { dimensionKey: 'growth', target: 80, actual: 68 },
    { dimensionKey: 'collaboration', target: 85, actual: 88 },
    { dimensionKey: 'innovation', target: 75, actual: 72 },
    { dimensionKey: 'satisfaction', target: 90, actual: 86 }
  ],
  t2: [
    { dimensionKey: 'delivery', target: 90, actual: 92 },
    { dimensionKey: 'quality', target: 85, actual: 92 },
    { dimensionKey: 'growth', target: 80, actual: 72 },
    { dimensionKey: 'collaboration', target: 85, actual: 85 },
    { dimensionKey: 'innovation', target: 75, actual: 78 },
    { dimensionKey: 'satisfaction', target: 90, actual: 84 }
  ],
  t3: [
    { dimensionKey: 'delivery', target: 90, actual: 88 },
    { dimensionKey: 'quality', target: 85, actual: 80 },
    { dimensionKey: 'growth', target: 80, actual: 65 },
    { dimensionKey: 'collaboration', target: 85, actual: 90 },
    { dimensionKey: 'innovation', target: 75, actual: 70 },
    { dimensionKey: 'satisfaction', target: 90, actual: 88 }
  ]
};

/* ==================== 3) 周期 ==================== */

export const okrCycles: OkrCycle[] = [
  {
    id: 'c1',
    name: '2026 Q3',
    weekCount: 12,
    currentWeek: 6,
    startDate: dateOffset(-42),
    endDate: dateOffset(42),
    status: 'ACTIVE',
    description: '本季度聚焦「交付节奏稳定 + 用户增长提速」，第 6 周为中期干预检查点。'
  },
  {
    id: 'c2',
    name: '2026 Q2',
    weekCount: 12,
    currentWeek: 12,
    startDate: dateOffset(-126),
    endDate: dateOffset(-42),
    status: 'ARCHIVED',
    description: '已归档周期，评分与复盘只读。'
  },
  {
    id: 'c3',
    name: '2026 Q4',
    weekCount: 12,
    currentWeek: 0,
    startDate: dateOffset(43),
    endDate: dateOffset(127),
    status: 'PLANNING',
    description: '筹备中，尚无目标数据。'
  }
];

/* ==================== 4) 目标（8 条，构成 3 层对齐树） ==================== */

export const okrObjectives: OkrObjective[] = [
  {
    id: 'o1',
    cycleId: 'c1',
    title: '成为客户首选的协同办公 SaaS',
    description: '公司级总目标：本季度把交付节奏、可观测体系与用户体验三件事做到行业领先水位。',
    level: 1,
    objectiveLevel: 'COMPANY',
    ownerName: '周正',
    teamId: 't1',
    weight: 100,
    status: 'ACTIVE',
    projectNo: 'PRJ-2026-001',
    projectName: '协同办公平台 3.0',
    createTime: dateTimeOffset(-42),
    updateTime: dateTimeOffset(-1, 16)
  },
  {
    id: 'o2',
    cycleId: 'c1',
    title: '产品线：交付节奏稳定并提升新用户激活',
    description: '部门级：双周一个可发布版本，同时把新用户 7 日激活率拉起来。',
    parentId: 'o1',
    level: 2,
    objectiveLevel: 'DEPT',
    ownerName: '李昊',
    teamId: 't1',
    weight: 40,
    status: 'ACTIVE',
    projectNo: 'PRJ-2026-002',
    projectName: '激活增长专项',
    createTime: dateTimeOffset(-40),
    updateTime: dateTimeOffset(-2, 11)
  },
  {
    id: 'o3',
    cycleId: 'c1',
    title: '技术线：建成可观测的性能与稳定性体系',
    description: '部门级：核心链路埋点、异常监控与性能看板三件套落地。',
    parentId: 'o1',
    level: 2,
    objectiveLevel: 'DEPT',
    ownerName: '王瑾',
    teamId: 't2',
    weight: 35,
    status: 'ACTIVE',
    projectNo: 'PRJ-2026-003',
    projectName: '可观测性平台',
    createTime: dateTimeOffset(-40),
    updateTime: dateTimeOffset(-1, 9)
  },
  {
    id: 'o4',
    cycleId: 'c1',
    title: '设计线：设计系统 2.0 覆盖核心业务并支持多品牌',
    description: '部门级：组件覆盖率提升到 92%，主题能力支持一键切换。',
    parentId: 'o1',
    level: 2,
    objectiveLevel: 'DEPT',
    ownerName: '陈曦',
    teamId: 't3',
    weight: 25,
    status: 'ACTIVE',
    createTime: dateTimeOffset(-38),
    updateTime: dateTimeOffset(-3, 15)
  },
  {
    id: 'o5',
    cycleId: 'c1',
    title: '双周版本按期交付率达到 95%',
    description: '团队级：需求评审前置 + 设计前置对齐，减少版本延期与紧急插单。',
    parentId: 'o2',
    level: 3,
    objectiveLevel: 'TEAM',
    ownerName: '孙婷',
    teamId: 't1',
    weight: 60,
    status: 'ACTIVE',
    projectNo: 'PRJ-2026-004',
    projectName: '版本节奏治理',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-1, 18)
  },
  {
    id: 'o6',
    cycleId: 'c1',
    title: '新用户 7 日激活率提升至 42%',
    description: '团队级：引导流程重设计 + 首轮触达实验拉动激活。',
    parentId: 'o2',
    level: 3,
    objectiveLevel: 'TEAM',
    ownerName: '林筱',
    teamId: 't1',
    weight: 40,
    status: 'PAUSED',
    abandonReason: '实验流量扶持未到位，第 6 周检查后暂缓投入，等待增长侧资源到位再重启。',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-4, 17)
  },
  {
    id: 'o7',
    cycleId: 'c1',
    title: '核心接口 P95 响应时间降到 300ms 以内',
    description: '团队级：拆 N+1、合并串行请求、上线缓存策略。',
    parentId: 'o3',
    level: 3,
    objectiveLevel: 'TEAM',
    ownerName: '王瑾',
    teamId: 't2',
    weight: 55,
    status: 'ACTIVE',
    projectNo: 'PRJ-2026-005',
    projectName: '性能专项',
    createTime: dateTimeOffset(-35),
    updateTime: dateTimeOffset(-1, 10)
  },
  {
    id: 'o8',
    cycleId: 'c1',
    title: '设计系统组件覆盖率达 92% 并支持多品牌主题',
    description: '团队级：补齐表格、树形选择、日期区间三类业务组件。',
    parentId: 'o4',
    level: 3,
    objectiveLevel: 'TEAM',
    ownerName: '陈曦',
    teamId: 't3',
    weight: 100,
    status: 'DONE',
    createTime: dateTimeOffset(-34),
    updateTime: dateTimeOffset(-5, 14)
  },
  {
    id: 'o9',
    cycleId: 'c2',
    title: '交付效率：缩短履约与工单处理时长',
    description: '2026 Q2 部门级目标：把履约时效与客服工单处理效率一起提上来。',
    level: 1,
    objectiveLevel: 'COMPANY',
    ownerName: '周正',
    teamId: 't1',
    weight: 100,
    status: 'DONE',
    createTime: dateTimeOffset(-126),
    updateTime: dateTimeOffset(-46, 11)
  },
  {
    id: 'o10',
    cycleId: 'c2',
    title: '工单分流：人工分流 + 智能分类双轨上线',
    description: '2026 Q2 团队级目标：先上人工分流兜底，再推进智能分类。',
    parentId: 'o9',
    level: 2,
    objectiveLevel: 'TEAM',
    ownerName: '孙婷',
    teamId: 't1',
    weight: 100,
    status: 'DONE',
    createTime: dateTimeOffset(-124),
    updateTime: dateTimeOffset(-46, 11)
  },
  {
    id: 'o11',
    cycleId: 'c2',
    title: '品牌体验：NPS 与视觉资产库迁移',
    description: '2026 Q2 团队级目标：客户满意度提升 + 设计资产规范化。',
    parentId: 'o9',
    level: 2,
    objectiveLevel: 'TEAM',
    ownerName: '陈曦',
    teamId: 't3',
    weight: 100,
    status: 'DONE',
    createTime: dateTimeOffset(-122),
    updateTime: dateTimeOffset(-48, 13)
  }
];

/* ==================== 5) KR（16 条，覆盖 6 维度 / 5 状态 / 4 指标类型） ==================== */

export const okrKeyResults: OkrKeyResult[] = [
  // o5 · 产品交付维度（PERCENT / NUMBER / DURATION）
  {
    id: 'kr1',
    objectiveId: 'o5',
    cycleId: 'c1',
    title: '版本按期交付率达到 95%',
    metricType: 'PERCENT',
    krType: 'COMMITTED',
    direction: 'UP',
    startValue: 78,
    targetValue: 95,
    currentValue: 92,
    weight: 40,
    ownerName: '孙婷',
    teamId: 't1',
    dimensionKey: 'delivery',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-1, 18)
  },
  {
    id: 'kr2',
    objectiveId: 'o5',
    cycleId: 'c1',
    title: '需求平均交付周期缩短到 10 天',
    metricType: 'NUMBER',
    krType: 'COMMITTED',
    direction: 'DOWN',
    startValue: 16,
    targetValue: 10,
    currentValue: 11,
    weight: 35,
    ownerName: '孙婷',
    teamId: 't1',
    dimensionKey: 'delivery',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-2, 9)
  },
  {
    id: 'kr3',
    objectiveId: 'o5',
    cycleId: 'c1',
    title: '线上 P0/P1 缺陷平均修复时长降到 4 小时以内',
    metricType: 'NUMBER',
    krType: 'ASPIRATIONAL',
    direction: 'DOWN',
    startValue: 9.5,
    targetValue: 4,
    currentValue: 3.6,
    weight: 25,
    ownerName: '赵宇',
    teamId: 't1',
    dimensionKey: 'quality',
    status: 'DONE',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-3, 16)
  },
  // o6 · 用户增长维度
  {
    id: 'kr4',
    objectiveId: 'o6',
    cycleId: 'c1',
    title: '新用户 7 日激活率提升至 42%',
    metricType: 'PERCENT',
    krType: 'COMMITTED',
    direction: 'UP',
    startValue: 35,
    targetValue: 42,
    currentValue: 36,
    weight: 50,
    ownerName: '林筱',
    teamId: 't1',
    dimensionKey: 'growth',
    status: 'PAUSED',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-4, 17)
  },
  {
    id: 'kr5',
    objectiveId: 'o6',
    cycleId: 'c1',
    title: '注册转化漏斗整体流失下降 15%',
    metricType: 'PERCENT',
    krType: 'ASPIRATIONAL',
    // 🔴 流失率类指标必须标DOWN：start(28) > target(13) 是「越小越好」。
    //    误标 'UP' 会让 calcProgress 走 (current-start)/span = (15-28)/15 = -86.7%，
    //    界面渲染出负达成度进度条（QA 于 2026-10-10 抓出）。
    direction: 'DOWN',
    startValue: 28,
    targetValue: 13,
    currentValue: 15,
    weight: 30,
    ownerName: '林筱',
    teamId: 't1',
    dimensionKey: 'growth',
    status: 'PAUSED',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-4, 17)
  },
  {
    id: 'kr6',
    objectiveId: 'o6',
    cycleId: 'c1',
    title: '完成 3 组引导流程 A/B 实验',
    metricType: 'NUMBER',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    startValue: 0,
    targetValue: 3,
    currentValue: 2,
    weight: 20,
    ownerName: '林筱',
    teamId: 't1',
    dimensionKey: 'innovation',
    status: 'PAUSED',
    createTime: dateTimeOffset(-36),
    updateTime: dateTimeOffset(-6, 15)
  },
  // o7 · 技术质量 / 用户增长 / 协作
  {
    id: 'kr7',
    objectiveId: 'o7',
    cycleId: 'c1',
    title: '核心接口 P95 响应时间降到 300ms 以内',
    metricType: 'NUMBER',
    krType: 'COMMITTED',
    direction: 'DOWN',
    startValue: 820,
    targetValue: 300,
    currentValue: 268,
    weight: 35,
    ownerName: '王瑾',
    teamId: 't2',
    dimensionKey: 'quality',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-35),
    updateTime: dateTimeOffset(-1, 10)
  },
  {
    id: 'kr8',
    objectiveId: 'o7',
    cycleId: 'c1',
    title: '前端异常（JS Error）线上发生率下降 50%',
    metricType: 'PERCENT',
    krType: 'COMMITTED',
    direction: 'UP',
    startValue: 4.8,
    targetValue: 2.4,
    currentValue: 2.1,
    weight: 30,
    ownerName: '张远',
    teamId: 't2',
    dimensionKey: 'quality',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-35),
    updateTime: dateTimeOffset(-2, 14)
  },
  {
    id: 'kr9',
    objectiveId: 'o7',
    cycleId: 'c1',
    title: '端到端自动化测试覆盖率达到 70%',
    metricType: 'PERCENT',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    // 🟡 20261010-chenweihua-这条**故意不是**红线案例，别当成数据写错了：
    //   它的 currentValue=63 落在 (32, 70) 区间内，progress=0.8158，本身就未达标；
    //   关键在下方 taskLinks 里给它挂了两条关联任务（进度 100 与 40）。
    //   isTaskDoneButKrUnmet 要求 `every(p => p >= 100)`——只要有一条任务没完成，
    //   就**不该**亮「任务完成 ≠ KR 达成」的红线提示，否则会误报、削弱提示的可信度。
    //   与 kr4/kr5/kr6（任务全 100 完成但指标未达标）构成正反两组对照演示。
    startValue: 32,
    targetValue: 70,
    currentValue: 63,
    weight: 20,
    ownerName: '张远',
    teamId: 't2',
    dimensionKey: 'quality',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-35),
    updateTime: dateTimeOffset(-5, 11)
  },
  {
    id: 'kr10',
    objectiveId: 'o7',
    cycleId: 'c1',
    title: '研发投入成本控制在每季度 320 万元以内',
    metricType: 'CURRENCY',
    krType: 'ASPIRATIONAL',
    direction: 'DOWN',
    startValue: 360,
    targetValue: 320,
    currentValue: 305,
    weight: 15,
    ownerName: '周正',
    teamId: 't2',
    dimensionKey: 'collaboration',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-34),
    updateTime: dateTimeOffset(-3, 9)
  },
  // o8 · 设计维度（协作 / 满意度 / 创新）
  {
    id: 'kr11',
    objectiveId: 'o8',
    cycleId: 'c1',
    title: '设计系统组件覆盖率达到 92%',
    metricType: 'PERCENT',
    krType: 'COMMITTED',
    direction: 'UP',
    startValue: 68,
    targetValue: 92,
    currentValue: 90,
    weight: 60,
    ownerName: '陈曦',
    teamId: 't3',
    dimensionKey: 'collaboration',
    status: 'DONE',
    createTime: dateTimeOffset(-34),
    updateTime: dateTimeOffset(-5, 14)
  },
  {
    id: 'kr12',
    objectiveId: 'o8',
    cycleId: 'c1',
    title: '支持多品牌主题一键切换',
    metricType: 'NUMBER',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    startValue: 0,
    targetValue: 1,
    currentValue: 1,
    weight: 40,
    ownerName: '陈曦',
    teamId: 't3',
    dimensionKey: 'innovation',
    status: 'DONE',
    createTime: dateTimeOffset(-34),
    updateTime: dateTimeOffset(-6, 12)
  },
  {
    id: 'kr17',
    cycleId: 'c1',
    objectiveId: 'o4',
    title: '客户投诉响应时长压到 8 小时以内',
    metricType: 'DURATION',
    krType: 'COMMITTED',
    direction: 'DOWN',
    startValue: 26,
    targetValue: 8,
    currentValue: 9,
    weight: 50,
    ownerName: '陈曦',
    teamId: 't3',
    dimensionKey: 'satisfaction',
    status: 'ACTIVE',
    createTime: dateTimeOffset(-34),
    updateTime: dateTimeOffset(-4, 13)
  },
  {
    id: 'kr18',
    cycleId: 'c1',
    objectiveId: 'o4',
    title: '完成 3 个重点客户的需求走查与体验优化',
    metricType: 'NUMBER',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    startValue: 0,
    targetValue: 3,
    currentValue: 3,
    weight: 50,
    ownerName: '周悦',
    teamId: 't3',
    dimensionKey: 'satisfaction',
    status: 'DONE',
    createTime: dateTimeOffset(-33),
    updateTime: dateTimeOffset(-6, 11)
  },
  // 已归档周期的 KR（2026 Q2，评分已定稿且锁定）
  {
    id: 'kr13',
    objectiveId: 'o10',
    cycleId: 'c2',
    title: '客服工单人工分流上线并覆盖 60% 工单量',
    metricType: 'PERCENT',
    krType: 'COMMITTED',
    direction: 'UP',
    startValue: 0,
    targetValue: 60,
    currentValue: 64,
    weight: 50,
    ownerName: '孙婷',
    teamId: 't1',
    dimensionKey: 'satisfaction',
    status: 'DONE',
    createTime: dateTimeOffset(-120),
    updateTime: dateTimeOffset(-50, 16)
  },
  {
    id: 'kr14',
    objectiveId: 'o10',
    cycleId: 'c2',
    title: '工单智能分类准确率达到 80%',
    metricType: 'PERCENT',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    startValue: 0,
    targetValue: 80,
    currentValue: 51,
    weight: 50,
    ownerName: '张远',
    teamId: 't2',
    dimensionKey: 'innovation',
    status: 'ABANDONED',
    createTime: dateTimeOffset(-120),
    updateTime: dateTimeOffset(-46, 11)
  },
  {
    id: 'kr15',
    objectiveId: 'o11',
    cycleId: 'c2',
    title: '客户 NPS 从 32 提升到 45',
    metricType: 'NUMBER',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    startValue: 32,
    targetValue: 45,
    currentValue: 41,
    weight: 50,
    ownerName: '陈曦',
    teamId: 't3',
    dimensionKey: 'satisfaction',
    status: 'DONE',
    createTime: dateTimeOffset(-120),
    updateTime: dateTimeOffset(-48, 13)
  },
  {
    id: 'kr16',
    objectiveId: 'o11',
    cycleId: 'c2',
    title: '草稿目标：品牌视觉资产库完成迁移（未发布）',
    metricType: 'NUMBER',
    krType: 'ASPIRATIONAL',
    direction: 'UP',
    startValue: 0,
    targetValue: 1,
    currentValue: 0,
    weight: 50,
    ownerName: '陈曦',
    teamId: 't3',
    dimensionKey: 'innovation',
    status: 'DRAFT',
    createTime: dateTimeOffset(-118),
    updateTime: dateTimeOffset(-118, 9)
  }
];

/* ==================== 6) 打卡（覆盖 week 1..6） ==================== */

export const okrCheckins: OkrCheckin[] = [
  {
    id: 'ck1',
    keyResultId: 'kr7',
    cycleId: 'c1',
    week: 6,
    currentValue: 268,
    confidence: 'HIGH',
    progressNote: '首页列表接口联合查询上线，去掉两次串行权限校验，P95 从 280ms 降到 268ms。下周推进订单详情接口。',
    reporterName: '王瑾',
    createTime: dateTimeOffset(-1, 10)
  },
  {
    id: 'ck2',
    keyResultId: 'kr4',
    cycleId: 'c1',
    week: 6,
    currentValue: 36,
    confidence: 'AT_RISK',
    progressNote: '实验组样本量仍不足，第 3 组实验因埋点口径调整推迟两周。引导流程改版已提测但未放量。',
    reporterName: '林筱',
    createTime: dateTimeOffset(-1, 17)
  },
  {
    id: 'ck3',
    keyResultId: 'kr9',
    cycleId: 'c1',
    week: 6,
    currentValue: 63,
    confidence: 'LOW',
    progressNote: '补充了 42 个核心链路 E2E 用例，CI 已接入流水线，但全量任务在 CI 上需 38 分钟，需要评估用例分层。',
    reporterName: '张远',
    createTime: dateTimeOffset(-1, 15)
  },
  {
    id: 'ck4',
    keyResultId: 'kr1',
    cycleId: 'c1',
    week: 6,
    currentValue: 92,
    confidence: 'HIGH',
    progressNote: 'v3.1.0 按期发布，本周无延期，第 7 周版本冻结仅剩 1 个中等需求待决策。',
    reporterName: '孙婷',
    createTime: dateTimeOffset(-1, 18)
  },
  {
    id: 'ck5',
    keyResultId: 'kr2',
    cycleId: 'c1',
    week: 5,
    currentValue: 11,
    confidence: 'MEDIUM',
    progressNote: '需求插单仍较多，平均交付周期卡在 11 天，复盘认为卡点在设计交付而非开发排期。',
    reporterName: '孙婷',
    createTime: dateTimeOffset(-8, 11)
  },
  {
    id: 'ck6',
    keyResultId: 'kr7',
    cycleId: 'c1',
    week: 5,
    currentValue: 280,
    confidence: 'HIGH',
    progressNote: '拆掉搜索接口的 N+1 查询，批量预加载用户信息，本周无性能类线上告警。',
    reporterName: '王瑾',
    createTime: dateTimeOffset(-8, 10)
  },
  {
    id: 'ck7',
    keyResultId: 'kr4',
    cycleId: 'c1',
    week: 5,
    currentValue: 36.5,
    confidence: 'LOW',
    progressNote: '上周实验流量未达预期，转化提升不明显。已与增长团队对齐加大流量扶持。',
    reporterName: '林筱',
    createTime: dateTimeOffset(-8, 17)
  },
  {
    id: 'ck8',
    keyResultId: 'kr8',
    cycleId: 'c1',
    week: 4,
    currentValue: 2.4,
    confidence: 'MEDIUM',
    progressNote: '异常上报接入统一监控大盘，漏报率下降到 3%，本周完成 12 个高频页面的错误收敛。',
    reporterName: '张远',
    createTime: dateTimeOffset(-15, 14)
  },
  {
    id: 'ck9',
    keyResultId: 'kr11',
    cycleId: 'c1',
    week: 4,
    currentValue: 88,
    confidence: 'HIGH',
    progressNote: '补齐表格、树形选择、日期区间三类业务组件，设计走查通过率 100%。',
    reporterName: '陈曦',
    createTime: dateTimeOffset(-15, 15)
  },
  {
    id: 'ck10',
    keyResultId: 'kr1',
    cycleId: 'c1',
    week: 4,
    currentValue: 90,
    confidence: 'MEDIUM',
    progressNote: '本周插入 2 个紧急需求，版本冻结延后两天，已在站会上同步影响面。',
    reporterName: '孙婷',
    createTime: dateTimeOffset(-15, 18)
  }
];

/* ==================== 7) 阻塞（4 条，覆盖 3 种状态） ==================== */

export const okrBlockers: OkrBlocker[] = [
  {
    id: 'bl1',
    keyResultId: 'kr4',
    description: '埋点口径未统一，引导实验无法归因：数据侧事件命名在两个版本间不统一，实验组曝光与激活事件无法对应。',
    escalated: true,
    status: 'ESCALATED',
    reporterName: '林筱',
    impact: '第 3 组实验推迟两周，新用户激活率本月无法验证，若不解决将拖累整个增长方向。',
    createTime: dateTimeOffset(-20, 16),
    updateTime: dateTimeOffset(-12, 10)
  },
  {
    id: 'bl2',
    keyResultId: 'kr2',
    description: '设计资源被抢占，双周版本排期冲突：设计同时支撑两个大项目，本目标界面细节延后交付。',
    escalated: false,
    status: 'OPEN',
    reporterName: '孙婷',
    impact: '开发等待时间增加约 2 天。',
    createTime: dateTimeOffset(-10, 11),
    updateTime: dateTimeOffset(-10, 11)
  },
  {
    id: 'bl3',
    keyResultId: 'kr9',
    description: 'CI 流水线执行时长超预算：全量 E2E 任务在 CI 上需 38 分钟，已影响提交反馈速度。',
    escalated: false,
    status: 'OPEN',
    reporterName: '张远',
    impact: '提交反馈变慢，开发者倾向于绕过流水线。',
    createTime: dateTimeOffset(-8, 9),
    updateTime: dateTimeOffset(-8, 9)
  },
  {
    id: 'bl4',
    keyResultId: 'kr11',
    description: '多品牌设计 token 缺失：第二个品牌色彩规范未由设计侧定稿，主题能力暂时只能覆盖单品牌。',
    escalated: false,
    status: 'RESOLVED',
    reporterName: '陈曦',
    impact: '主题能力范围受限。',
    resolveNote: '设计侧已于本周补齐第二品牌色彩规范，主题切换联调通过。',
    createTime: dateTimeOffset(-18, 14),
    updateTime: dateTimeOffset(-5, 14)
  }
];

/* ==================== 8) 评分（c2 已定稿锁定 / c1 部分仅建议分） ==================== */

/** 建议分统一由 utils/score 从达成度推算的能力在 service 层完成，这里只放人工口径的结果 */
export const okrScores: OkrScore[] = [
  {
    id: 'sc1',
    keyResultId: 'kr13',
    suggestScore: 0.95,
    finalScore: 1,
    suggestAchievement: 'EXCEEDED',
    finalAchievement: 'EXCEEDED',
    finalReason: '履约时效从 3.2 天压到 2.4 天，用户投诉量下降 41%，超出预期。',
    finalizerName: '周正',
    locked: true,
    createTime: dateTimeOffset(-46, 15),
    updateTime: dateTimeOffset(-44, 11)
  },
  {
    id: 'sc2',
    keyResultId: 'kr14',
    suggestScore: 0.58,
    finalScore: 0.45,
    suggestAchievement: 'MISSED',
    finalAchievement: 'MISSED',
    finalReason: '未达标，分流规则依赖的标签体系延期，扣减 13 分。',
    finalizerName: '周正',
    locked: true,
    createTime: dateTimeOffset(-46, 15),
    updateTime: dateTimeOffset(-44, 11)
  },
  {
    id: 'sc3',
    keyResultId: 'kr15',
    suggestScore: 0.78,
    finalScore: 0.78,
    suggestAchievement: 'ACHIEVED',
    finalAchievement: 'ACHIEVED',
    finalReason: '达标区，品牌视觉改版按计划完成，NPS 提升 9 分。',
    finalizerName: '陈曦',
    locked: true,
    createTime: dateTimeOffset(-46, 15),
    updateTime: dateTimeOffset(-44, 11)
  },
  {
    id: 'sc4',
    keyResultId: 'kr7',
    suggestScore: 1.04,
    finalScore: null,
    suggestAchievement: 'EXCEEDED',
    finalAchievement: null,
    locked: false,
    createTime: dateTimeOffset(-1, 10),
    updateTime: dateTimeOffset(-1, 10)
  },
  {
    id: 'sc5',
    keyResultId: 'kr1',
    suggestScore: 0.96,
    finalScore: null,
    suggestAchievement: 'EXCEEDED',
    finalAchievement: null,
    locked: false,
    createTime: dateTimeOffset(-1, 18),
    updateTime: dateTimeOffset(-1, 18)
  },
  {
    id: 'sc6',
    keyResultId: 'kr4',
    suggestScore: 0.57,
    finalScore: null,
    suggestAchievement: 'MISSED',
    finalAchievement: null,
    locked: false,
    createTime: dateTimeOffset(-4, 17),
    updateTime: dateTimeOffset(-4, 17)
  },
  {
    id: 'sc7',
    keyResultId: 'kr9',
    suggestScore: 0.81,
    finalScore: null,
    suggestAchievement: 'ACHIEVED',
    finalAchievement: null,
    locked: false,
    createTime: dateTimeOffset(-5, 11),
    updateTime: dateTimeOffset(-5, 11)
  }
];

/* ==================== 9) 变更留痕 / 复盘 / 任务关联 ==================== */

export const okrChangeLogs: OkrChangeLog[] = [
  {
    id: 'cl1',
    targetType: 'KEY_RESULT',
    targetId: 'kr7',
    action: '修改目标值',
    beforeValue: '{"targetValue":350}',
    afterValue: '{"targetValue":300}',
    reason: '网关层限流改造提前完成，按实际可达成范围重新校准目标。',
    operatorName: '王瑾',
    createTime: dateTimeOffset(-9, 15)
  },
  {
    id: 'cl2',
    targetType: 'KEY_RESULT',
    targetId: 'kr4',
    action: '调整信心度为有风险',
    beforeValue: '{"confidence":"LOW"}',
    afterValue: '{"confidence":"AT_RISK"}',
    reason: '第 3 组实验推迟两周，增长侧流量扶持未到位，已升级阻塞并通知上级负责人。',
    operatorName: '林筱',
    createTime: dateTimeOffset(-12, 10)
  },
  {
    id: 'cl3',
    targetType: 'OBJECTIVE',
    targetId: 'o6',
    action: '暂停目标',
    beforeValue: '{"status":"ACTIVE"}',
    afterValue: '{"status":"PAUSED"}',
    reason: '第 6 周中期检查：完成进度远低于时间进度，等待增长侧资源到位后再重启。',
    operatorName: '李昊',
    createTime: dateTimeOffset(-4, 17)
  },
  {
    id: 'cl4',
    targetType: 'KEY_RESULT',
    targetId: 'kr9',
    action: '登记阻塞项',
    afterValue: '{"blocker":"CI 流水线执行时长超预算"}',
    reason: '全量 E2E 任务耗时 38 分钟，影响提交反馈速度，需要投入做用例分层。',
    operatorName: '张远',
    createTime: dateTimeOffset(-8, 9)
  },
  {
    id: 'cl5',
    targetType: 'KEY_RESULT',
    targetId: 'kr11',
    action: '打卡更新当前值',
    beforeValue: '{"currentValue":88}',
    afterValue: '{"currentValue":90}',
    operatorName: '陈曦',
    createTime: dateTimeOffset(-15, 15)
  },
  {
    id: 'cl6',
    targetType: 'OBJECTIVE',
    targetId: 'o8',
    action: '目标标记为已完成',
    beforeValue: '{"status":"ACTIVE"}',
    afterValue: '{"status":"DONE"}',
    reason: '两个 KR 全部达成，组件覆盖率 90%（超额）与多品牌主题能力均已交付。',
    operatorName: '陈曦',
    createTime: dateTimeOffset(-5, 14)
  }
];

export const okrReviews: OkrReview[] = [
  {
    id: 'rv1',
    cycleId: 'c2',
    objectiveId: 'o9',
    keepContent:
      '① 履约时效从 3.2 天压到 2.4 天，超额完成目标；② 客服工单人工分流上线，一线处理效率提升 27%；③ 建立跨团队需求评审机制，返工率首次低于 6%。',
    improveContent:
      '① 工单智能分类因标签体系延期未落地；② 仓配排期系统自动化只做了 1/3，剩余靠人工；③ 海外仓接入延后一个季度。',
    learnContent:
      '① 目标值定得太理想会导致中途集体打折，应按「可达成的 80% 挑战值 + 100% 承诺值」双轨设定；② 依赖外部团队的 KR 必须有中期检查点，不能等到第 12 周才发现阻塞；③ 数据埋点是所有实验的前提，应作为独立 KR 单独立项而不是隐含在目标里。',
    authorName: '李昊',
    createTime: dateTimeOffset(-40, 16),
    updateTime: dateTimeOffset(-40, 16)
  },
  {
    id: 'rv2',
    cycleId: 'c2',
    objectiveId: 'o10',
    keepContent:
      '① 性能专项提前完成，核心链路 P95 优于目标 30%；② 可观测体系上线后线上问题由「用户反馈才发现」转为「监控主动告警」。',
    improveContent: '① CI 流水线全量任务耗时过长，拖慢提交反馈；② 用例分层方案推进滞后，自动化覆盖率未达承诺值。',
    learnContent: '质量类KR 需要在第 4 周设中期检查点，把「投入-收益」提前算清，避免期末才发现方向不对。',
    authorName: '王瑾',
    createTime: dateTimeOffset(-40, 17),
    updateTime: dateTimeOffset(-38, 9)
  },
  {
    id: 'rv3',
    cycleId: 'c1',
    objectiveId: 'o6',
    keepContent: '引导流程改版已完成设计评审与提测，为下季度实验放量做好准备。',
    improveContent: '埋点口径未统一导致实验无法归因，第 3 组实验推迟两周。',
    learnContent: '数据治理类工作必须独立立项并配专人跟进，不能作为其他 KR 的隐含前置条件。',
    authorName: '林筱',
    createTime: dateTimeOffset(-3, 18),
    updateTime: dateTimeOffset(-3, 18)
  }
];

/**
 * 任务关联（🔴 只读快照，OKR 永不回写 KR.currentValue）
 *
 * 🟥 20261010-chenweihua-修正：本注释原先把 kr4/kr5/kr6/kr9 四条都列为红线案例，
 *   但 kr9 实际**不是**红线（它挂了两条任务、进度 100 与 40，未全完成）。
 *   现按 isTaskDoneButKrUnmet 的真实判定（`every(p => p >= 100)` 且 krProgress < 1）重列：
 *
 *   真实红线（任务全完成、指标未达标）共 3 条，用于演示 v3.1 §2「任务完成 ≠ KR 达成」：
 *     - kr4：35→42 当前 36，progress=0.1429MISSED，任务 [100]
 *     - kr5：28→13 当前 15，progress=0.8667 ACHIEVED，任务 [100]
 *           ↑流失率类指标（direction='DOWN'），已从 28 降到 15、离目标 13 还差 2 个百分点，
 *             属于「任务全部完成但指标没打到位」的典型，比早期那个因direction 标错
 *             而算出 −86.7% 的伪信号有价值得多
 *     - kr6：0→3 当前 2，progress=0.6667 MISSED，任务 [100]
 *
 *   反例（故意不亮红线），用于验证提示不误报：
 *     - kr9：32→70 当前 63，progress=0.8158，任务 [100, 40]
 *           ↑虽然指标同样未达标，但第二条任务只完成 40%，「任务全完成」不成立，
 *             按规则就不该提示 —— 否则红线提示会变成噪音、失去可信度。
 *
 *   UI 侧只出提示，绝不回写 currentValue。
 */
export const okrTaskLinks: OkrTaskLink[] = [
  {
    id: 'tl1',
    keyResultId: 'kr7',
    taskId: '91001',
    taskNo: 'TASK-91001',
    taskTitle: '首页列表接口联合查询改造',
    linkType: 'MILESTONE',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-20, 10)
  },
  {
    id: 'tl2',
    keyResultId: 'kr7',
    taskId: '91002',
    taskNo: 'TASK-91002',
    taskTitle: '搜索接口 N+1 查询治理',
    linkType: 'SUPPORT',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-24, 10)
  },
  {
    id: 'tl3',
    keyResultId: 'kr7',
    taskId: '91003',
    taskNo: 'TASK-91003',
    taskTitle: '订单详情接口缓存策略落地',
    linkType: 'SUPPORT',
    taskProgress: 60,
    taskOverdue: true,
    createTime: dateTimeOffset(-10, 10)
  },
  // 🔴 红线演示 1：任务全完成，KR 仍只有 36/42
  {
    id: 'tl4',
    keyResultId: 'kr4',
    taskId: '92001',
    taskNo: 'TASK-92001',
    taskTitle: '新用户引导流程改版开发完成',
    linkType: 'MILESTONE',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-30, 14)
  },
  // 🔴 红线演示 2
  {
    id: 'tl5',
    keyResultId: 'kr5',
    taskId: '92002',
    taskNo: 'TASK-92002',
    taskTitle: '注册漏斗埋点补齐全量上线',
    linkType: 'MILESTONE',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-28, 14)
  },
  // 🔴 红线演示 3
  {
    id: 'tl6',
    keyResultId: 'kr6',
    taskId: '92003',
    taskNo: 'TASK-92003',
    taskTitle: '引导流程第 1、2 组 A/B 实验执行完毕',
    linkType: 'MILESTONE',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-26, 14)
  },
  // 🔴 红线演示 4
  {
    id: 'tl7',
    keyResultId: 'kr9',
    taskId: '93001',
    taskNo: 'TASK-93001',
    taskTitle: '核心链路 E2E 用例补充 42 个',
    linkType: 'SUPPORT',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-16, 11)
  },
  {
    id: 'tl8',
    keyResultId: 'kr9',
    taskId: '93002',
    taskNo: 'TASK-93002',
    taskTitle: 'CI 流水线接入自动化测试',
    linkType: 'SUPPORT',
    taskProgress: 40,
    taskOverdue: true,
    createTime: dateTimeOffset(-8, 9)
  },
  {
    id: 'tl9',
    keyResultId: 'kr1',
    taskId: '94001',
    taskNo: 'TASK-94001',
    taskTitle: 'v3.1.0 版本按期发布',
    linkType: 'MILESTONE',
    taskProgress: 100,
    taskOverdue: false,
    createTime: dateTimeOffset(-1, 18)
  }
];

/* ==================== 10) 达成档位参考（用于空数据兜底展示） ==================== */

/** 无任何 KR 时的达成分布兜底：全 0，避免统计页空白无解释 */
export const emptyAchievement: Achievement = 'MISSED';

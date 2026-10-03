/**
 * 协同任务管理系统 - Mock 数据工厂
 *
 * 设计说明（§13.4 Mock-First）：
 * - 数据在内存中生成、结构严格对齐 src/types/api/collab-task.ts；
 * - 日期相对"今天"计算，保证演示数据永远鲜活；
 * - 确定性生成（无随机），便于测试与回归。
 */
import type {
  Acceptance,
  CheckItem,
  CostItem,
  Dependency,
  NotifyItem,
  Priority,
  RiskEvent,
  ShareLink,
  Task,
  TaskComment,
  TaskLog,
  TaskRelation,
  TaskReport,
  TaskStatus,
  UserInfo,
  Worklog
} from '@/types/api/collab-task';

/* ================= 日期工具（相对今天） ================= */

const DAY = 24 * 60 * 60 * 1000;

/** 返回今天偏移 offset 天的日期字符串 YYYY-MM-DD */
export function dateOffset(offset: number): string {
  return new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
}

/** 返回今天偏移 offset 天的日期时间字符串 YYYY-MM-DD HH:mm */
export function dateTimeOffset(offset: number, hour = 9): string {
  const d = new Date(Date.now() + offset * DAY);
  d.setHours(hour, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ================= 用户 ================= */

export const mockUsers: UserInfo[] = [
  { id: 'u1', name: '张伟', deptName: '研发部', role: 'LEADER' },
  { id: 'u2', name: '李娜', deptName: '研发部', role: 'MEMBER' },
  { id: 'u3', name: '王强', deptName: '产品部', role: 'LEADER' },
  { id: 'u4', name: '赵敏', deptName: '设计部', role: 'MEMBER' },
  { id: 'u5', name: '陈杰', deptName: '测试部', role: 'MEMBER' },
  { id: 'u6', name: '刘洋', deptName: '研发部', role: 'SYSTEM' },
  { id: 'u7', name: '孙丽', deptName: '运营部', role: 'MEMBER' },
  { id: 'u8', name: '周涛', deptName: '市场部', role: 'MEMBER' }
];

/** 按 id 取用户名 */
export function userName(id?: string): string {
  return mockUsers.find(u => u.id === id)?.name || '未分配';
}

/* ================= 任务种子 ================= */

let seq = 0;
const nextId = (prefix: string) => `${prefix}${++seq}`;

/**
 * 构建任务树：3 个项目、约 40 个任务（含父子层级与事项/依赖/评论/日志/风险等关联数据）
 */
export function seedTasks(): Task[] {
  const tasks: Task[] = [];
  /** 种子任务入参：除系统字段外均可省略，默认值由 add 填充 */
  type SeedInput = Omit<Partial<Task>, 'id' | 'code' | 'level' | 'version' | 'deleted' | 'createTime'> & {
    id: string;
    title: string;
  };
  const add = (t: SeedInput): Task => {
    const task: Task = {
      ...t,
      type: t.type || '开发',
      priority: t.priority || 2,
      status: t.status || 'TODO',
      creatorId: t.creatorId || 'u1',
      creatorName: t.creatorName || userName(t.creatorId),
      code: `TASK-${String(1000 + tasks.length + 1)}`,
      level: 0,
      version: 1,
      deleted: 0,
      createTime: dateTimeOffset(-30),
      participantIds: t.participantIds || [],
      ccIds: t.ccIds || [],
      tags: t.tags || [],
      progress: t.progress ?? 0
    };
    tasks.push(task);
    return task;
  };
  // 层级：先记父 id，再统一计算 level
  const finalize = (parentId?: string, level = 0) => {
    tasks.forEach(t => {
      if (t.parentId === parentId) {
        t.level = level;
        finalize(t.id, level + 1);
      }
    });
  };

  /* ---- 项目一：企业微信 AI 项目 ---- */
  add({
    id: 't1',
    title: '企业微信 AI 助手整体规划',
    type: '需求',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 4,
    status: 'DOING',
    assigneeId: 'u1',
    creatorId: 'u3',
    planStart: dateOffset(-25),
    planEnd: dateOffset(20),
    progress: 45,
    milestone: true,
    milestoneLevel: 1,
    riskLevel: 'MID'
  });
  add({
    id: 't11',
    title: 'AI 会话服务端接口开发',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 4,
    status: 'DOING',
    assigneeId: 'u2',
    creatorId: 'u1',
    parentId: 't1',
    planStart: dateOffset(-20),
    planEnd: dateOffset(5),
    estHours: 120,
    actualHours: 86,
    progress: 70,
    riskLevel: 'MID'
  });
  add({
    id: 't111',
    title: '消息路由模块',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 3,
    status: 'DONE',
    assigneeId: 'u6',
    creatorId: 'u1',
    parentId: 't11',
    planStart: dateOffset(-20),
    planEnd: dateOffset(-12),
    estHours: 32,
    actualHours: 30,
    progress: 100
  });
  add({
    id: 't112',
    title: '会话上下文管理',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 3,
    status: 'DOING',
    assigneeId: 'u2',
    creatorId: 'u1',
    parentId: 't11',
    planStart: dateOffset(-12),
    planEnd: dateOffset(2),
    estHours: 40,
    actualHours: 28,
    progress: 65,
    riskLevel: 'LOW'
  });
  add({
    id: 't113',
    title: '多轮对话接口联调',
    type: '测试',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 2,
    status: 'TODO',
    assigneeId: 'u5',
    creatorId: 'u1',
    parentId: 't11',
    planStart: dateOffset(2),
    planEnd: dateOffset(5),
    estHours: 24,
    progress: 0
  });
  add({
    id: 't12',
    title: '前端会话工作台',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 3,
    status: 'AUDITING',
    assigneeId: 'u6',
    creatorId: 'u1',
    parentId: 't1',
    planStart: dateOffset(-18),
    planEnd: dateOffset(-2),
    estHours: 80,
    actualHours: 92,
    progress: 100,
    riskLevel: 'HIGH'
  });
  add({
    id: 't121',
    title: '会话气泡组件',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 2,
    status: 'DONE',
    assigneeId: 'u6',
    creatorId: 'u6',
    parentId: 't12',
    planStart: dateOffset(-18),
    planEnd: dateOffset(-10),
    estHours: 24,
    actualHours: 20,
    progress: 100
  });
  add({
    id: 't122',
    title: '快捷指令面板',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 2,
    status: 'DONE',
    assigneeId: 'u6',
    creatorId: 'u6',
    parentId: 't12',
    planStart: dateOffset(-10),
    planEnd: dateOffset(-4),
    estHours: 20,
    actualHours: 22,
    progress: 100
  });
  add({
    id: 't123',
    title: 'UI 走查与缺陷修复',
    type: '测试',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 3,
    status: 'DOING',
    assigneeId: 'u5',
    creatorId: 'u4',
    parentId: 't12',
    planStart: dateOffset(-4),
    planEnd: dateOffset(-1),
    estHours: 16,
    actualHours: 18,
    progress: 80,
    riskLevel: 'MID'
  });
  add({
    id: 't13',
    title: '知识库接入',
    type: '开发',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 3,
    status: 'PAUSED',
    assigneeId: 'u6',
    creatorId: 'u1',
    parentId: 't1',
    planStart: dateOffset(-15),
    planEnd: dateOffset(10),
    estHours: 60,
    actualHours: 20,
    progress: 30,
    blockReason: '等待第三方知识库 API 权限开通'
  });
  add({
    id: 't14',
    title: '产品验收文档',
    type: '文档',
    projectId: 'p1',
    projectName: '企业微信 AI 项目',
    priority: 2,
    status: 'TODO',
    assigneeId: 'u3',
    creatorId: 'u3',
    parentId: 't1',
    planStart: dateOffset(10),
    planEnd: dateOffset(20),
    estHours: 20,
    progress: 0
  });

  /* ---- 项目二：协同任务系统建设（本项目） ---- */
  add({
    id: 't2',
    title: '协同任务管理系统一期',
    type: '需求',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 4,
    status: 'DOING',
    assigneeId: 'u1',
    creatorId: 'u1',
    planStart: dateOffset(-10),
    planEnd: dateOffset(40),
    progress: 35,
    milestone: true,
    milestoneLevel: 1,
    riskLevel: 'LOW'
  });
  add({
    id: 't21',
    title: '前端 P0 基础框架搭建',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 4,
    status: 'DOING',
    assigneeId: 'u1',
    creatorId: 'u1',
    parentId: 't2',
    planStart: dateOffset(-8),
    planEnd: dateOffset(3),
    estHours: 40,
    actualHours: 30,
    progress: 80
  });
  add({
    id: 't211',
    title: '类型定义与 API 层',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 4,
    status: 'DOING',
    assigneeId: 'u1',
    creatorId: 'u1',
    parentId: 't21',
    planStart: dateOffset(-8),
    planEnd: dateOffset(-3),
    estHours: 12,
    actualHours: 10,
    progress: 100
  });
  add({
    id: 't212',
    title: 'Mock 数据与路由接入',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 3,
    status: 'DOING',
    assigneeId: 'u1',
    creatorId: 'u1',
    parentId: 't21',
    planStart: dateOffset(-3),
    planEnd: dateOffset(3),
    estHours: 16,
    actualHours: 9,
    progress: 55
  });
  add({
    id: 't22',
    title: 'P1 核心闭环页面',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 4,
    status: 'TODO',
    assigneeId: 'u1',
    creatorId: 'u1',
    parentId: 't2',
    planStart: dateOffset(3),
    planEnd: dateOffset(18),
    estHours: 120,
    progress: 0
  });
  add({
    id: 't221',
    title: '个人工作台',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 4,
    status: 'TODO',
    assigneeId: 'u1',
    creatorId: 'u1',
    parentId: 't22',
    planStart: dateOffset(3),
    planEnd: dateOffset(7),
    estHours: 24,
    progress: 0
  });
  add({
    id: 't222',
    title: '任务详情页',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 4,
    status: 'TODO',
    assigneeId: 'u1',
    creatorId: 'u1',
    parentId: 't22',
    planStart: dateOffset(7),
    planEnd: dateOffset(12),
    estHours: 32,
    progress: 0
  });
  add({
    id: 't23',
    title: '验收与提交审计',
    type: '需求',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 3,
    status: 'SUBMITTED',
    assigneeId: 'u3',
    creatorId: 'u1',
    parentId: 't2',
    planStart: dateOffset(-5),
    planEnd: dateOffset(1),
    estHours: 30,
    actualHours: 26,
    progress: 95
  });
  add({
    id: 't24',
    title: '甘特图与资源负载',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 3,
    status: 'TODO',
    assigneeId: 'u6',
    creatorId: 'u1',
    parentId: 't2',
    planStart: dateOffset(15),
    planEnd: dateOffset(30),
    estHours: 80,
    progress: 0
  });
  add({
    id: 't25',
    title: '风险监控与报表',
    type: '开发',
    projectId: 'p2',
    projectName: '协同任务系统',
    priority: 2,
    status: 'TODO',
    assigneeId: 'u5',
    creatorId: 'u1',
    parentId: 't2',
    planStart: dateOffset(30),
    planEnd: dateOffset(40),
    estHours: 60,
    progress: 0
  });

  /* ---- 项目三：官网改版 ---- */
  add({
    id: 't3',
    title: '官网 3.0 改版上线',
    type: '需求',
    projectId: 'p3',
    projectName: '官网改版',
    priority: 3,
    status: 'DOING',
    assigneeId: 'u4',
    creatorId: 'u7',
    planStart: dateOffset(-35),
    planEnd: dateOffset(15),
    progress: 60,
    milestone: true,
    milestoneLevel: 2
  });
  add({
    id: 't31',
    title: '首页视觉稿',
    type: '设计',
    projectId: 'p3',
    projectName: '官网改版',
    priority: 3,
    status: 'DONE',
    assigneeId: 'u4',
    creatorId: 'u7',
    parentId: 't3',
    planStart: dateOffset(-35),
    planEnd: dateOffset(-25),
    estHours: 40,
    actualHours: 44,
    progress: 100
  });
  add({
    id: 't32',
    title: '前端页面开发',
    type: '开发',
    projectId: 'p3',
    projectName: '官网改版',
    priority: 3,
    status: 'DOING',
    assigneeId: 'u6',
    creatorId: 'u7',
    parentId: 't3',
    planStart: dateOffset(-25),
    planEnd: dateOffset(5),
    estHours: 96,
    actualHours: 70,
    progress: 72,
    riskLevel: 'MID'
  });
  add({
    id: 't33',
    title: 'SEO 与性能优化',
    type: '开发',
    projectId: 'p3',
    projectName: '官网改版',
    priority: 2,
    status: 'PAUSED',
    assigneeId: 'u2',
    creatorId: 'u7',
    parentId: 't3',
    planStart: dateOffset(-10),
    planEnd: dateOffset(5),
    estHours: 40,
    actualHours: 12,
    progress: 25,
    blockReason: '等待 CDN 配置完成'
  });
  add({
    id: 't34',
    title: '内容迁移与核对',
    type: '运营',
    projectId: 'p3',
    projectName: '官网改版',
    priority: 2,
    status: 'TODO',
    assigneeId: 'u7',
    creatorId: 'u7',
    parentId: 't3',
    planStart: dateOffset(5),
    planEnd: dateOffset(15),
    estHours: 30,
    progress: 0
  });

  /* ---- 独立/逾期/阻塞示例 ---- */
  add({
    id: 't4',
    title: '逾期：客户资料导出工具',
    type: '开发',
    priority: 3,
    status: 'DOING',
    assigneeId: 'u2',
    creatorId: 'u3',
    planStart: dateOffset(-20),
    planEnd: dateOffset(-6),
    estHours: 24,
    actualHours: 30,
    progress: 60,
    riskLevel: 'HIGH',
    tags: ['逾期']
  });
  add({
    id: 't5',
    title: '阻塞：供应商合同评审',
    type: '需求',
    priority: 4,
    status: 'DOING',
    assigneeId: 'u3',
    creatorId: 'u8',
    planStart: dateOffset(-15),
    planEnd: dateOffset(-3),
    estHours: 16,
    progress: 40,
    blockReason: '法务审核未通过，需补充材料',
    riskLevel: 'HIGH',
    tags: ['阻塞']
  });
  add({
    id: 't6',
    title: '今日任务：周报数据核对',
    type: '运营',
    priority: 2,
    status: 'TODO',
    assigneeId: 'u1',
    creatorId: 'u7',
    planStart: dateOffset(0),
    planEnd: dateOffset(0),
    estHours: 4,
    progress: 0
  });
  add({
    id: 't7',
    title: '已完成：登录态统一改造',
    type: '开发',
    priority: 3,
    status: 'DONE',
    assigneeId: 'u6',
    creatorId: 'u1',
    planStart: dateOffset(-40),
    planEnd: dateOffset(-33),
    estHours: 48,
    actualHours: 42,
    progress: 100
  });

  // 计算层级（根任务 level=0）
  const roots = tasks.filter(t => !t.parentId);
  roots.forEach(r => finalize(r.id, 1));

  return tasks;
}

/**
 * 生成大规模任务集（F-P4-04 性能演示）
 * 确定性生成 scale 条任务：扁平为主（含少量父子），用于验证万级数据下
 * 列表分页 / 甘特窗口化分片 / 结构图懒收敛的渲染性能。
 * 说明：scale 建议 ≤ 10000；甘特 CPM 为 O(n²) 计算，过大时首屏会变慢（可后续优化）。
 */
export function seedLargeTasks(scale: number): Task[] {
  const tasks: Task[] = [];
  const statuses: TaskStatus[] = [
    'DRAFT',
    'TODO',
    'DOING',
    'SUBMITTED',
    'AUDITING',
    'DONE',
    'PAUSED',
    'CANCELLED',
    'VOID'
  ];
  const projects = [
    { id: 'LP1', name: '大规模项目 A' },
    { id: 'LP2', name: '大规模项目 B' },
    { id: 'LP3', name: '大规模项目 C' }
  ];
  for (let i = 1; i <= scale; i++) {
    const proj = projects[i % projects.length];
    const assignee = mockUsers[i % mockUsers.length];
    const startOff = ((i * 3) % 200) - 100; // 相对今天对称铺开，保证甘特时间跨轴可见
    tasks.push({
      id: `L${i}`,
      code: `BIG-${1000 + i}`,
      title: `批量任务 ${i}`,
      type: i % 4 === 0 ? '测试' : i % 3 === 0 ? '文档' : '开发',
      priority: ((i % 4) + 1) as Priority,
      status: statuses[i % statuses.length],
      level: 0,
      projectId: proj.id,
      projectName: proj.name,
      assigneeId: assignee.id,
      assigneeName: assignee.name,
      creatorId: 'u1',
      creatorName: '张伟',
      participantIds: [],
      ccIds: [],
      planStart: dateOffset(startOff),
      planEnd: dateOffset(startOff + (i % 15) + 2),
      estHours: 8 + (i % 40),
      progress: i % 7 === 0 ? 100 : (i * 13) % 100,
      tags: [],
      version: 1,
      deleted: 0,
      createTime: dateTimeOffset(-(i % 30))
    });
  }
  // 结构图懒分片友好的层级：约 scale/200 个根任务，其余挂在根下（level=1）
  const rootCount = Math.min(scale, Math.max(3, Math.floor(scale / 200)));
  for (let i = 1; i <= scale; i++) {
    const t = tasks[i - 1];
    if (!t) continue;
    if (i <= rootCount) continue; // 根任务
    const parent = tasks[(i - rootCount - 1) % rootCount];
    if (!parent || t.parentId) continue;
    t.parentId = parent.id;
    t.rootId = parent.id;
    t.level = 1;
  }
  return tasks;
}

/* ================= 关联数据种子 ================= */

/** 任务事项（checklist） */
export function seedCheckItems(tasks: Task[]): CheckItem[] {
  const items: CheckItem[] = [];
  const pick = (taskId: string, n: number, doneCount: number) => {
    for (let i = 1; i <= n; i++) {
      items.push({
        id: `${taskId}-ci${i}`,
        taskId,
        title: `检查项 ${i}：${['需求确认', '方案设计', '编码实现', '自测通过', '文档补充'][(i - 1) % 5]}`,
        done: i <= doneCount,
        sort: i,
        assigneeId: tasks.find(t => t.id === taskId)?.assigneeId,
        dueDate: dateOffset(i * 2),
        estHours: 4,
        actualHours: i <= doneCount ? 4 : 0,
        doneBy: i <= doneCount ? tasks.find(t => t.id === taskId)?.assigneeName : undefined,
        doneTime: i <= doneCount ? dateTimeOffset(-i) : undefined,
        needAccept: i === 3,
        accepted: i === 3 && doneCount >= 3
      });
    }
  };
  pick('t11', 4, 2);
  pick('t12', 4, 4);
  pick('t21', 3, 2);
  pick('t221', 3, 0);
  pick('t31', 2, 2);
  return items;
}

/** 任务依赖（FS/SS/FF/SF） */
export function seedDependencies(tasks: Task[]): Dependency[] {
  const deps: Dependency[] = [];
  const link = (taskId: string, targetId: string, type: Dependency['type'], lagDays = 0) =>
    deps.push({ id: `dp${deps.length + 1}`, taskId, targetId, type, lagDays });
  link('t11', 't111', 'SS');
  link('t112', 't111', 'FS');
  link('t113', 't112', 'FS');
  link('t12', 't11', 'FS');
  link('t123', 't121', 'FS');
  link('t22', 't21', 'FS');
  link('t23', 't21', 'FS', 1);
  link('t24', 't22', 'FS');
  link('t32', 't31', 'FS');
  link('t33', 't32', 'FS');
  return deps;
}

/** 评论（含线程回复） */
export function seedComments(): TaskComment[] {
  return [
    {
      id: 'c1',
      taskId: 't11',
      content: '消息路由已按约定拆分完成，@李娜 请确认边界。',
      userId: 'u6',
      userName: '刘洋',
      scope: 'INTERNAL',
      createTime: dateTimeOffset(-4),
      likes: 2,
      mentions: [{ type: 'USER', id: 'u2' }]
    },
    {
      id: 'c2',
      taskId: 't11',
      parentId: 'c1',
      content: '边界 OK，注意超时重试逻辑。',
      userId: 'u2',
      userName: '李娜',
      scope: 'INTERNAL',
      createTime: dateTimeOffset(-3),
      likes: 1
    },
    {
      id: 'c3',
      taskId: 't12',
      content: '会话气泡组件已提测，附用例文档。',
      userId: 'u6',
      userName: '刘洋',
      scope: 'INTERNAL',
      createTime: dateTimeOffset(-2),
      likes: 0
    },
    {
      id: 'c4',
      taskId: 't12',
      content: '外部客户对快捷指令面板有反馈，建议补充引导文案。',
      userId: 'u7',
      userName: '孙丽',
      scope: 'EXTERNAL',
      createTime: dateTimeOffset(-1),
      likes: 0
    },
    {
      id: 'c5',
      taskId: 't23',
      content: '验收标准文档已同步到附件，请查收。',
      userId: 'u3',
      userName: '王强',
      scope: 'INTERNAL',
      createTime: dateTimeOffset(-1),
      likes: 0
    }
  ];
}

/** 汇报 */
export function seedReports(): TaskReport[] {
  return [
    {
      id: 'r1',
      taskId: 't11',
      type: 'WEEKLY',
      title: '第 30 周周报',
      content: '本周完成消息路由与上下文管理模块开发，进度 70%。下周进入多轮对话联调。',
      submitterId: 'u2',
      submitterName: '李娜',
      submitTime: dateTimeOffset(-2),
      reviewed: true,
      reviewRemark: '注意接口性能压测。',
      reviewUserId: 'u1',
      likes: 0
    },
    {
      id: 'r2',
      taskId: 't12',
      type: 'DAILY',
      title: 'UI 走查日报',
      content: '今日修复 12 个缺陷，剩余 3 个待前端确认。',
      submitterId: 'u5',
      submitterName: '陈杰',
      submitTime: dateTimeOffset(-1),
      reviewed: false,
      likes: 0
    },
    {
      id: 'r3',
      taskId: 't23',
      type: 'MILESTONE',
      title: '验收标准阶段性汇报',
      content: '验收标准已覆盖功能、性能、安全三类，共 28 条。',
      submitterId: 'u3',
      submitterName: '王强',
      submitTime: dateTimeOffset(-1),
      reviewed: false,
      likes: 1
    }
  ];
}

/** 操作日志（审计） */
export function seedLogs(tasks: Task[]): TaskLog[] {
  const logs: TaskLog[] = [];
  const push = (
    taskId: string,
    action: string,
    operatorName: string,
    offset: number,
    before?: string,
    after?: string,
    reason?: string
  ) =>
    logs.push({
      id: `lg${logs.length + 1}`,
      taskId,
      action,
      operatorId: '',
      operatorName,
      createTime: dateTimeOffset(offset),
      before,
      after,
      reason
    });
  push('t11', '创建任务', '张伟', -20);
  push('t11', '状态变更', '李娜', -12, '待开始', '进行中');
  push('t11', '进度更新', '李娜', -4, '60%', '70%');
  push('t11', '分配负责人', '张伟', -19, '未分配', '李娜');
  push('t12', '提交验收', '刘洋', -2);
  push('t12', '验收驳回', '王强', -1, '', '', 'UI 存在兼容性问题，请修复后重提');
  push('t5', '创建任务', '周涛', -15);
  push('t5', '标记阻塞', '王强', -3, '', '', '法务审核未通过，需补充材料');
  push('t4', '截止时间变更', '张伟', -8, dateOffset(-6), dateOffset(-3), '客户要求顺延');
  push('t21', '进度更新', '张伟', -1, '70%', '80%');
  return logs;
}

/** 风险事件 */
export function seedRisks(): RiskEvent[] {
  return [
    {
      id: 'rk1',
      taskId: 't4',
      type: 'OVERDUE',
      message: '任务已逾期 6 天（截止 2026-xx-xx）',
      level: 'ERROR',
      createTime: dateTimeOffset(-6),
      handled: false
    },
    {
      id: 'rk2',
      taskId: 't12',
      type: 'LAGGING',
      message: '实际进度滞后计划 25%',
      level: 'WARN',
      createTime: dateTimeOffset(-2),
      handled: true,
      handleTime: dateTimeOffset(-1)
    },
    {
      id: 'rk3',
      taskId: 't13',
      type: 'BLOCKED',
      message: '任务处于阻塞状态 12 天',
      level: 'WARN',
      createTime: dateTimeOffset(-3),
      handled: false
    },
    {
      id: 'rk4',
      taskId: 't5',
      type: 'BLOCKED',
      message: '任务处于阻塞状态 7 天',
      level: 'WARN',
      createTime: dateTimeOffset(-4),
      handled: false
    },
    {
      id: 'rk5',
      taskId: 't33',
      type: 'STALE',
      message: '15 天无进度更新',
      level: 'WARN',
      createTime: dateTimeOffset(-3),
      handled: false
    }
  ];
}

/** 通知 */
export function seedNotifies(): NotifyItem[] {
  return [
    {
      id: 'n1',
      taskId: 't11',
      title: '任务分配',
      content: '李娜 将任务「AI 会话服务端接口开发」分配给您',
      level: 'STRONG',
      read: false,
      createTime: dateTimeOffset(-1)
    },
    {
      id: 'n2',
      taskId: 't23',
      title: '待验收',
      content: '任务「验收与提交审计」等待您验收',
      level: 'STRONG',
      read: false,
      createTime: dateTimeOffset(-1)
    },
    {
      id: 'n3',
      taskId: 't12',
      title: '评论 @',
      content: '刘洋 在评论中 @ 了您',
      level: 'NORMAL',
      read: false,
      createTime: dateTimeOffset(0, 8)
    },
    {
      id: 'n4',
      taskId: 't4',
      title: '逾期提醒',
      content: '任务「客户资料导出工具」已逾期，请及时处理',
      level: 'STRONG',
      read: true,
      createTime: dateTimeOffset(-6)
    }
  ];
}

/** 工时填报 */
export function seedWorklogs(): Worklog[] {
  return [
    {
      id: 'w1',
      taskId: 't11',
      userId: 'u2',
      userName: '李娜',
      workDate: dateOffset(-3),
      hours: 8,
      note: '上下文管理模块开发',
      status: 'APPROVED'
    },
    {
      id: 'w2',
      taskId: 't11',
      userId: 'u2',
      userName: '李娜',
      workDate: dateOffset(-2),
      hours: 8,
      note: '接口联调与修复',
      status: 'DRAFT'
    },
    {
      id: 'w3',
      taskId: 't12',
      userId: 'u6',
      userName: '刘洋',
      workDate: dateOffset(-2),
      hours: 10,
      note: '缺陷修复（超标准工时）',
      status: 'DRAFT'
    }
  ];
}

/** 成本明细 */
export function seedCosts(): CostItem[] {
  return [
    { id: 'cs1', taskId: 't11', type: 'LABOR', name: '开发人力', estCost: 36000, actualCost: 39600 },
    { id: 'cs2', taskId: 't11', type: 'MATERIAL', name: 'API 调用费用', estCost: 5000, actualCost: 4800 },
    { id: 'cs3', taskId: 't12', type: 'LABOR', name: '开发人力', estCost: 24000, actualCost: 27600 },
    { id: 'cs4', taskId: 't2', type: 'OUTSOURCE', name: 'UI 外包', estCost: 15000, actualCost: 15000 }
  ];
}

/** 关联关系 */
export function seedRelations(tasks: Task[]): TaskRelation[] {
  return [
    { id: 'rl1', taskId: 't12', targetId: 't11', type: 'PREDECESSOR' },
    { id: 'rl2', taskId: 't11', targetId: 't12', type: 'SUCCESSOR' },
    { id: 'rl3', taskId: 't13', targetId: 't1', type: 'BLOCK' },
    { id: 'rl4', taskId: 't24', targetId: 't2', type: 'REFERENCE' },
    { id: 'rl5', taskId: 't25', targetId: 't24', type: 'SAME' },
    { id: 'rl6', taskId: 't5', type: 'REFERENCE', refType: 'APPROVAL', refNo: 'AP-2026-0718' }
  ];
}

/** 分享链接 */
export function seedShares(): ShareLink[] {
  return [
    {
      id: 's1',
      taskId: 't12',
      token: 'a1b2c3',
      perm: 'COMMENT',
      watermark: true,
      createTime: dateTimeOffset(-2),
      revoked: false,
      accessLog: [{ who: '外部访客(未登录)', when: dateTimeOffset(-1, 15) }]
    }
  ];
}

/** 验收记录 */
export function seedAcceptances(tasks: Task[]): Acceptance[] {
  return [
    {
      id: 'ac1',
      taskId: 't12',
      method: 'COUNTERSIGN',
      result: 'REJECT',
      rejectReason: 'UI 存在兼容性问题，请修复后重提',
      items: [
        { name: '功能完整性', passed: true },
        { name: '浏览器兼容性', passed: false, opinion: 'Safari 下布局错乱' },
        { name: '性能达标', passed: true }
      ],
      scores: { quality: 78, timeliness: 85, cost: 70, total: 78 },
      comment: '整体完成度高，需修复兼容性问题',
      acceptorId: 'u3',
      acceptorName: '王强',
      acceptTime: dateTimeOffset(-1)
    }
  ];
}

/** 进度填报记录 */
export function seedProgressLogs(tasks: Task[]): {
  id: string;
  taskId: string;
  progress: number;
  note: string;
  userId: string;
  userName: string;
  createTime: string;
}[] {
  return [
    {
      id: 'pl1',
      taskId: 't11',
      progress: 40,
      note: '路由模块完成',
      userId: 'u2',
      userName: '李娜',
      createTime: dateTimeOffset(-8)
    },
    {
      id: 'pl2',
      taskId: 't11',
      progress: 60,
      note: '上下文管理初版',
      userId: 'u2',
      userName: '李娜',
      createTime: dateTimeOffset(-5)
    },
    {
      id: 'pl3',
      taskId: 't11',
      progress: 70,
      note: '接口联调中',
      userId: 'u2',
      userName: '李娜',
      createTime: dateTimeOffset(-4)
    },
    {
      id: 'pl4',
      taskId: 't21',
      progress: 80,
      note: '路由与类型已完成',
      userId: 'u1',
      userName: '张伟',
      createTime: dateTimeOffset(-1)
    }
  ];
}

/* ================= 汇总导出 ================= */

export interface MockDatabase {
  tasks: Task[];
  checkItems: CheckItem[];
  dependencies: Dependency[];
  comments: TaskComment[];
  reports: TaskReport[];
  logs: TaskLog[];
  risks: RiskEvent[];
  notifies: NotifyItem[];
  worklogs: Worklog[];
  costs: CostItem[];
  relations: TaskRelation[];
  shares: ShareLink[];
  acceptances: Acceptance[];
  progressLogs: ProgressLogLike[];
}

type ProgressLogLike = {
  id: string;
  taskId: string;
  progress: number;
  note: string;
  userId: string;
  userName: string;
  createTime: string;
};

/** 生成完整 Mock 数据库（每次调用重新生成，保证确定性） */
export function createMockDatabase(): MockDatabase {
  const tasks = seedTasks();
  return {
    tasks,
    checkItems: seedCheckItems(tasks),
    dependencies: seedDependencies(tasks),
    comments: seedComments(),
    reports: seedReports(),
    logs: seedLogs(tasks),
    risks: seedRisks(),
    notifies: seedNotifies(),
    worklogs: seedWorklogs(),
    costs: seedCosts(),
    relations: seedRelations(tasks),
    shares: seedShares(),
    acceptances: seedAcceptances(tasks),
    progressLogs: seedProgressLogs(tasks)
  };
}

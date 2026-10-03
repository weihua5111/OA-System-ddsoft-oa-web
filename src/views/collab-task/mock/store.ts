/**
 * 协同任务管理系统 - Mock 内存仓储（单一事实源，§13.7 多视图同源）
 *
 * - 所有页面通过 src/service/api/collab-task.ts 访问本仓储；
 * - 写操作自动生成审计日志（§13.8）；
 * - 仅存在于内存：刷新页面即重置，后续对接真实后端时整体替换 API 层实现。
 */
import type {
  Acceptance,
  CheckItem,
  CostItem,
  Dependency,
  GanttNode,
  NotifyItem,
  ProgressLog,
  RiskEvent,
  ShareLink,
  Task,
  TaskComment,
  TaskInput,
  TaskLog,
  TaskQuery,
  TaskRelation,
  TaskReport,
  TaskStatistics,
  UserInfo,
  Worklog
} from '@/types/api/collab-task';
import { createMockDatabase, dateTimeOffset, mockUsers, seedLargeTasks, userName } from './data';

/** 重新导出用户预设，供 API 层在真实列表失败时兜底构建姓名映射缓存 */
export { mockUsers };

/** 当前登录用户（演示固定为张伟，后续接入登录态） */
export const CURRENT_USER: UserInfo = mockUsers[0];

/** 仓储内部状态 */
const db = createMockDatabase();

let seq = 0;
const uid = () => `m${++seq}${Date.now().toString(36)}`;

/* ================= 通用 ================= */

/* ================= 大数据集（F-P4-04 性能演示） ================= */

/**
 * 切换数据规模（用于性能演示，见甘特页「数据规模」下拉）：
 * - scale<=0：恢复默认演示种子（约 40 条关联数据最全）；
 * - scale=1000/5000/10000：生成扁平为主的批量任务（关联数据清空，仅任务），
 *   用于验证列表分页 / 甘特窗口化分片 / 结构图懒收敛在万级数据下的流畅度。
 */
export function setMockScale(scale: number) {
  if (!scale || scale <= 0) {
    Object.assign(db, createMockDatabase());
    return;
  }
  db.tasks = seedLargeTasks(scale);
  db.checkItems = [];
  db.dependencies = [];
  db.comments = [];
  db.reports = [];
  db.logs = [];
  db.risks = [];
  db.notifies = [];
  db.worklogs = [];
  db.costs = [];
  db.relations = [];
  db.shares = [];
  db.acceptances = [];
  db.progressLogs = [];
}

/* ================= 通用 ================= */

/** 简易深拷贝（Mock 场景足够） */
function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

/** 写审计日志（§13.8 强制留痕） */
function audit(
  taskId: string,
  action: string,
  operatorName = CURRENT_USER.name,
  before?: string,
  after?: string,
  reason?: string
) {
  db.logs.unshift({
    id: uid(),
    taskId,
    action,
    operatorId: CURRENT_USER.id,
    operatorName,
    createTime: dateTimeOffset(0),
    before,
    after,
    reason
  });
}

/** 按状态过滤后的任务列表 */
export function listTasks(query: TaskQuery = {}): { list: Task[]; total: number } {
  let list = db.tasks.filter(t => !t.deleted);
  // 说明：filter 回调内属性收窄不生效，先取局部常量再过滤
  const {
    keyword,
    status,
    priority,
    type,
    assigneeId,
    creatorId,
    projectId,
    parentId,
    tag,
    overdueOnly,
    blockedOnly,
    riskOnly,
    dateRange
  } = query;
  if (keyword) {
    const kw = keyword.toLowerCase();
    list = list.filter(t => t.title.toLowerCase().includes(kw) || t.code.toLowerCase().includes(kw));
  }
  if (status) list = list.filter(t => t.status === status);
  if (priority) list = list.filter(t => t.priority === priority);
  if (type) list = list.filter(t => t.type === type);
  if (assigneeId) list = list.filter(t => t.assigneeId === assigneeId || t.participantIds.includes(assigneeId));
  if (creatorId) list = list.filter(t => t.creatorId === creatorId);
  if (projectId) list = list.filter(t => t.projectId === projectId);
  if (parentId) list = list.filter(t => t.parentId === parentId);
  if (tag) list = list.filter(t => t.tags.includes(tag));
  if (overdueOnly) list = list.filter(t => isOverdue(t));
  if (blockedOnly) list = list.filter(t => t.blockReason);
  if (riskOnly) list = list.filter(t => t.riskLevel === 'HIGH' || t.riskLevel === 'MID');
  if (dateRange) {
    const [s, e] = dateRange;
    list = list.filter(t => (t.planStart && t.planStart >= s) || (t.planEnd && t.planEnd <= e));
  }
  // 排序：逾期 > 优先级 > 截止时间
  list = [...list].sort(
    (a, b) =>
      Number(isOverdue(b)) - Number(isOverdue(a)) ||
      b.priority - a.priority ||
      String(a.planEnd || '').localeCompare(String(b.planEnd || ''))
  );
  const total = list.length;
  const page = query.page || 1;
  const pageSize = query.pageSize || 50;
  return { list: clone(list.slice((page - 1) * pageSize, page * pageSize)), total };
}

/** 任务是否逾期（§2.5.1 领域方法 isOverdue） */
export function isOverdue(t: Task): boolean {
  if (t.status === 'DONE' || t.status === 'CANCELLED' || t.status === 'VOID' || t.status === 'PAUSED') return false;
  return Boolean(t.planEnd) && t.planEnd < dateTimeOffset(0).slice(0, 10) && t.progress < 100;
}

/** 任务详情（含计算字段） */
export function getTask(id: string): Task | undefined {
  const t = db.tasks.find(x => x.id === id && !x.deleted);
  return t ? clone(t) : undefined;
}

/** 组装甘特树（含 CPM 浮动时间计算，§6.3.7①） */
export function getGanttTree(projectId?: string): GanttNode[] {
  const nodes: GanttNode[] = clone(db.tasks.filter(t => !t.deleted && (!projectId || t.projectId === projectId)));
  // 依赖时长（天）：计算每个任务的 ES/EF/LS/LF（简化 CPM）
  const durations: Record<string, number> = {};
  nodes.forEach(t => {
    const s = t.planStart ? new Date(t.planStart).getTime() : Date.now();
    const e = t.planEnd ? new Date(t.planEnd).getTime() : Date.now();
    durations[t.id] = Math.max(1, Math.round((e - s) / (24 * 3600 * 1000)));
  });
  const deps = db.dependencies;
  // 前向：ES/EF
  const es: Record<string, number> = {};
  const ef: Record<string, number> = {};
  nodes.forEach(t => (es[t.id] = 0));
  for (let i = 0; i < nodes.length; i++) {
    nodes.forEach(t => {
      const preds = deps.filter(d => d.taskId === t.id);
      preds.forEach(p => {
        const prev = nodes.find(x => x.id === p.targetId);
        if (prev) es[t.id] = Math.max(es[t.id], ef[prev.id] ?? 0);
      });
      ef[t.id] = es[t.id] + durations[t.id];
    });
  }
  const projectEnd = Math.max(0, ...nodes.map(t => ef[t.id]));
  // 后向：LS/LF → 总浮动/自由浮动
  const lf: Record<string, number> = {};
  const ls: Record<string, number> = {};
  nodes.forEach(t => (lf[t.id] = projectEnd));
  for (let i = 0; i < nodes.length; i++) {
    [...nodes].reverse().forEach(t => {
      ls[t.id] = lf[t.id] - durations[t.id];
      deps
        .filter(d => d.taskId === t.id)
        .forEach(p => {
          lf[p.targetId] = Math.min(lf[p.targetId], es[t.id]);
        });
    });
  }
  nodes.forEach(t => {
    t.totalFloat = Math.round((ls[t.id] - es[t.id]) * 10) / 10;
    const freePreds = deps.filter(d => d.taskId === t.id);
    t.freeFloat =
      Math.round(
        (freePreds.length ? Math.min(...freePreds.map(p => es[t.id] - (ef[p.targetId] ?? 0))) : projectEnd - ef[t.id]) *
          10
      ) / 10;
    t.critical = (t.totalFloat ?? 99) <= 0;
  });
  // 组装父子树
  const map = new Map<string, GanttNode>();
  nodes.forEach(n => map.set(n.id, n));
  const roots: GanttNode[] = [];
  nodes.forEach(n => {
    if (n.parentId && map.has(n.parentId)) {
      map.get(n.parentId)!.children = map.get(n.parentId)!.children || [];
      map.get(n.parentId)!.children!.push(n);
    } else {
      roots.push(n);
    }
  });
  return roots;
}

/* ================= 任务 CRUD ================= */

export function createTask(input: TaskInput): Task {
  const now = dateTimeOffset(0);
  const task: Task = {
    id: uid(),
    code: `TASK-${Date.now().toString(36).toUpperCase()}`,
    title: input.title || '未命名任务',
    description: input.description || '',
    type: input.type || '开发',
    priority: input.priority || 2,
    status: input.status || 'TODO',
    level: input.parentId ? (getTask(input.parentId)?.level ?? 0) + 1 : 0,
    parentId: input.parentId,
    rootId: input.parentId ? getTask(input.parentId)?.rootId || input.parentId : undefined,
    assigneeId: input.assigneeId,
    assigneeName: userName(input.assigneeId),
    creatorId: CURRENT_USER.id,
    creatorName: CURRENT_USER.name,
    participantIds: input.participantIds || [],
    ccIds: input.ccIds || [],
    projectId: input.projectId,
    planStart: input.planStart,
    planEnd: input.planEnd,
    estHours: input.estHours,
    progress: 0,
    milestone: input.milestone,
    milestoneLevel: input.milestoneLevel,
    tags: input.tags || [],
    acceptanceCriteria: input.acceptanceCriteria,
    version: 1,
    deleted: 0,
    createTime: now,
    updateTime: now
  };
  db.tasks.push(task);
  audit(task.id, '创建任务', CURRENT_USER.name, undefined, JSON.stringify({ title: task.title, type: task.type }));
  return clone(task);
}

export function updateTask(id: string, patch: TaskInput, reason?: string): Task | undefined {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return undefined;
  // 关键字段变更强制原因（§6.6.5②）
  const p = patch as unknown as Record<string, unknown>;
  const keyChanged = ['planEnd', 'assigneeId', 'priority'].some(
    k => p[k] !== undefined && p[k] !== (t as unknown as Record<string, unknown>)[k]
  );
  if (keyChanged && !reason) throw new Error('截止时间/负责人/优先级变更需填写变更原因');
  const before = JSON.stringify({
    status: t.status,
    progress: t.progress,
    priority: t.priority,
    assigneeId: t.assigneeId,
    planEnd: t.planEnd
  });
  Object.assign(t, patch, { updateTime: dateTimeOffset(0), version: t.version + 1 });
  if (patch.assigneeId) t.assigneeName = userName(patch.assigneeId);
  audit(
    id,
    '更新任务',
    CURRENT_USER.name,
    before,
    JSON.stringify({
      status: t.status,
      progress: t.progress,
      priority: t.priority,
      assigneeId: t.assigneeId,
      planEnd: t.planEnd
    }),
    reason
  );
  return clone(t);
}

/** 软删除（回收站，§6.2.6） */
export function deleteTask(id: string): boolean {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return false;
  t.deleted = 1;
  audit(id, '删除任务（进入回收站）');
  return true;
}

/** 回收站列表 */
export function listRecycle(): Task[] {
  return clone(db.tasks.filter(t => t.deleted));
}

/** 回收站恢复 / 彻底删除 */
export function restoreTask(id: string): boolean {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return false;
  t.deleted = 0;
  audit(id, '恢复任务');
  return true;
}

export function purgeTask(id: string): boolean {
  const i = db.tasks.findIndex(x => x.id === id);
  if (i < 0) return false;
  db.tasks.splice(i, 1);
  return true;
}

/* ================= 状态 / 进度 / 分配 ================= */

export function setStatus(id: string, status: Task['status'], reason?: string): boolean {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return false;
  const before = t.status;
  t.status = status;
  t.updateTime = dateTimeOffset(0);
  if (status === 'DOING' && !t.actualStart) t.actualStart = dateTimeOffset(0).slice(0, 10);
  if (status === 'DONE' && !t.actualEnd) t.actualEnd = dateTimeOffset(0).slice(0, 10);
  if (status === 'PAUSED') t.blockReason = reason;
  audit(id, '状态变更', CURRENT_USER.name, before, status, reason);
  return true;
}

export function setProgress(id: string, progress: number, note?: string): boolean {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return false;
  const before = `${t.progress}%`;
  t.progress = Math.max(0, Math.min(100, progress));
  t.updateTime = dateTimeOffset(0);
  if (note) {
    db.progressLogs.unshift({
      id: uid(),
      taskId: id,
      progress: t.progress,
      note,
      userId: CURRENT_USER.id,
      userName: CURRENT_USER.name,
      createTime: dateTimeOffset(0)
    });
    audit(id, '进度更新', CURRENT_USER.name, before, `${t.progress}%`, note);
  }
  return true;
}

export function setBlocked(id: string, reason: string): boolean {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return false;
  t.blockReason = reason;
  t.riskLevel = 'HIGH';
  audit(id, '标记阻塞', CURRENT_USER.name, undefined, reason);
  return true;
}

/** 复制任务（含子任务） */
export function copyTask(id: string): Task | undefined {
  const src = getTask(id);
  if (!src) return undefined;
  const copy = createTask({ ...src, title: `${src.title}（副本）`, status: 'TODO', progress: 0 });
  return copy;
}

/** 转父/子任务（§2.5.1 /child /parent） */
export function setParent(id: string, parentId?: string): boolean {
  const t = db.tasks.find(x => x.id === id);
  if (!t) return false;
  t.parentId = parentId;
  if (parentId) t.rootId = getTask(parentId)?.rootId || parentId;
  else t.rootId = undefined;
  t.level = parentId ? (getTask(parentId)?.level ?? 0) + 1 : 0;
  audit(id, '调整父子层级', CURRENT_USER.name);
  return true;
}

/** 父任务进度自动汇总（按权重加权，§6.2.2） */
export function refreshParentProgress(id: string) {
  const children = db.tasks.filter(t => t.parentId === id && !t.deleted);
  if (!children.length) return;
  const totalW = children.reduce((s, c) => s + (c.weight || 1), 0) || 1;
  const t = db.tasks.find(x => x.id === id);
  if (t) t.progress = Math.round((children.reduce((s, c) => s + c.progress * (c.weight || 1), 0) / totalW) * 10) / 10;
}

/* ================= 事项（checklist，§6.2.2 / §6.6.5①） ================= */

export function listCheckItems(taskId: string): CheckItem[] {
  return clone(db.checkItems.filter(c => c.taskId === taskId).sort((a, b) => a.sort - b.sort));
}

export function addCheckItem(taskId: string, title: string, assigneeId?: string, dueDate?: string): CheckItem {
  const items = db.checkItems.filter(c => c.taskId === taskId);
  const item: CheckItem = { id: uid(), taskId, title, done: false, sort: items.length + 1, assigneeId, dueDate };
  db.checkItems.push(item);
  audit(taskId, '新增检查项', CURRENT_USER.name, undefined, title);
  return clone(item);
}

export function updateCheckItem(id: string, patch: Partial<CheckItem>): boolean {
  const c = db.checkItems.find(x => x.id === id);
  if (!c) return false;
  // 完成留痕（§6.6.5①）
  if (patch.done !== undefined && patch.done !== c.done) {
    c.done = patch.done;
    c.doneBy = patch.done ? CURRENT_USER.name : undefined;
    c.doneTime = patch.done ? dateTimeOffset(0) : undefined;
  }
  Object.assign(c, patch);
  return true;
}

export function removeCheckItem(id: string): boolean {
  const i = db.checkItems.findIndex(x => x.id === id);
  if (i < 0) return false;
  db.checkItems.splice(i, 1);
  return true;
}

/* ================= 依赖（§6.2.2 / §8.4） ================= */

export function listDependencies(taskId?: string): Dependency[] {
  const list = taskId ? db.dependencies.filter(d => d.taskId === taskId || d.targetId === taskId) : db.dependencies;
  return clone(list);
}

export function addDependency(taskId: string, targetId: string, type: Dependency['type'], lagDays = 0): Dependency {
  const d: Dependency = { id: uid(), taskId, targetId, type, lagDays };
  db.dependencies.push(d);
  audit(taskId, '新增依赖', CURRENT_USER.name, undefined, `${targetId}(${type})`);
  return clone(d);
}

export function removeDependency(id: string): boolean {
  const i = db.dependencies.findIndex(x => x.id === id);
  if (i < 0) return false;
  db.dependencies.splice(i, 1);
  return true;
}

/* ================= 评论（§6.4.1 / §6.4.6①） ================= */

export function listComments(taskId: string): TaskComment[] {
  return clone(db.comments.filter(c => c.taskId === taskId).sort((a, b) => a.createTime.localeCompare(b.createTime)));
}

export function addComment(
  taskId: string,
  content: string,
  parentId?: string,
  scope: TaskComment['scope'] = 'INTERNAL'
): TaskComment {
  const c: TaskComment = {
    id: uid(),
    taskId,
    parentId,
    content,
    userId: CURRENT_USER.id,
    userName: CURRENT_USER.name,
    scope,
    createTime: dateTimeOffset(0),
    likes: 0
  };
  db.comments.push(c);
  audit(taskId, '发表评论', CURRENT_USER.name);
  return clone(c);
}

export function likeComment(id: string): boolean {
  const c = db.comments.find(x => x.id === id);
  if (!c) return false;
  c.likes += 1;
  return true;
}

/* ================= 汇报（§6.4.4 / §6.4.6⑤） ================= */

export function listReports(taskId?: string): TaskReport[] {
  const list = taskId ? db.reports.filter(r => r.taskId === taskId) : db.reports;
  return clone([...list].sort((a, b) => b.submitTime.localeCompare(a.submitTime)));
}

export function submitReport(taskId: string, input: Pick<TaskReport, 'type' | 'title' | 'content'>): TaskReport {
  const r: TaskReport = {
    id: uid(),
    taskId,
    ...input,
    submitterId: CURRENT_USER.id,
    submitterName: CURRENT_USER.name,
    submitTime: dateTimeOffset(0),
    reviewed: false,
    likes: 0
  };
  db.reports.push(r);
  audit(taskId, `提交${input.type === 'DAILY' ? '日报' : '汇报'}`, CURRENT_USER.name);
  return clone(r);
}

export function reviewReport(id: string, remark: string): boolean {
  const r = db.reports.find(x => x.id === id);
  if (!r) return false;
  r.reviewed = true;
  r.reviewRemark = remark;
  r.reviewUserId = CURRENT_USER.id;
  audit(r.taskId, '批阅汇报', CURRENT_USER.name, undefined, remark);
  return true;
}

/** 汇报 → 整改子任务/检查项闭环（§6.4.6⑤） */
export function reportToCheckItem(reportId: string, title: string): boolean {
  const r = db.reports.find(x => x.id === reportId);
  if (!r) return false;
  addCheckItem(r.taskId, title);
  audit(r.taskId, '汇报整改转检查项', CURRENT_USER.name, undefined, title);
  return true;
}

/* ================= 验收（§6.2.5 / §6.6.5⑤） ================= */

export function listAcceptances(taskId: string): Acceptance[] {
  return clone(
    db.acceptances.filter(a => a.taskId === taskId).sort((a, b) => b.acceptTime.localeCompare(a.acceptTime))
  );
}

export function submitAcceptance(
  taskId: string,
  input: Omit<Acceptance, 'id' | 'taskId' | 'acceptorId' | 'acceptorName' | 'acceptTime'>
): Acceptance {
  const a: Acceptance = {
    ...input,
    id: uid(),
    taskId,
    acceptorId: CURRENT_USER.id,
    acceptorName: CURRENT_USER.name,
    acceptTime: dateTimeOffset(0)
  };
  db.acceptances.push(a);
  // 验收通过 → 任务完成；驳回 → 退回进行中（§6.2.5）
  const t = db.tasks.find(x => x.id === taskId);
  if (t) {
    t.status = a.result === 'PASS' ? 'DONE' : 'DOING';
    t.actualEnd = a.result === 'PASS' ? dateTimeOffset(0).slice(0, 10) : t.actualEnd;
    audit(
      taskId,
      a.result === 'PASS' ? '验收通过' : '验收驳回',
      CURRENT_USER.name,
      undefined,
      a.result === 'PASS' ? '' : a.rejectReason
    );
  }
  return clone(a);
}

/* ================= 日志 / 风险 / 通知 ================= */

export function listLogs(taskId?: string): TaskLog[] {
  const list = taskId ? db.logs.filter(l => l.taskId === taskId) : db.logs;
  return clone(list);
}

export function listRisks(taskId?: string): RiskEvent[] {
  const list = taskId ? db.risks.filter(r => r.taskId === taskId) : db.risks;
  return clone(
    [...list].sort((a, b) => Number(a.handled) - Number(b.handled) || b.createTime.localeCompare(a.createTime))
  );
}

/** 一键督办（§6.5.6）：生成强提醒通知 */
export function urgeTask(taskId: string): boolean {
  const t = getTask(taskId);
  if (!t) return false;
  db.notifies.unshift({
    id: uid(),
    taskId,
    title: '风险督办',
    content: `系统督办：任务「${t.title}」存在风险，请及时处理`,
    level: 'STRONG',
    read: false,
    createTime: dateTimeOffset(0)
  });
  audit(taskId, '一键督办', CURRENT_USER.name);
  return true;
}

export function handleRisk(id: string): boolean {
  const r = db.risks.find(x => x.id === id);
  if (!r) return false;
  r.handled = true;
  r.handleTime = dateTimeOffset(0);
  return true;
}

export function listNotifies(): NotifyItem[] {
  return clone([...db.notifies].sort((a, b) => b.createTime.localeCompare(a.createTime)));
}

export function markNotifyRead(id: string): boolean {
  const n = db.notifies.find(x => x.id === id);
  if (n) n.read = true;
  return Boolean(n);
}

/* ================= 分享（§6.4.2 / §6.4.6④） ================= */

export function createShare(
  taskId: string,
  input: { perm: ShareLink['perm']; password?: string; expireAt?: string; watermark?: boolean }
): ShareLink {
  const s: ShareLink = {
    id: uid(),
    taskId,
    token: Math.random().toString(36).slice(2, 8),
    perm: input.perm,
    password: input.password,
    expireAt: input.expireAt,
    watermark: input.watermark ?? true,
    createTime: dateTimeOffset(0),
    revoked: false,
    accessLog: []
  };
  db.shares.unshift(s);
  audit(taskId, '创建分享链接');
  return clone(s);
}

export function revokeShare(id: string): boolean {
  const s = db.shares.find(x => x.id === id);
  if (s) s.revoked = true;
  return Boolean(s);
}

export function listShares(taskId?: string): ShareLink[] {
  const list = taskId ? db.shares.filter(s => s.taskId === taskId) : db.shares;
  return clone(list);
}

/* ================= 工时 / 成本 / 关联（§6.6.5③④） ================= */

export function listWorklogs(taskId: string): Worklog[] {
  return clone(db.worklogs.filter(w => w.taskId === taskId).sort((a, b) => b.workDate.localeCompare(a.workDate)));
}

export function addWorklog(taskId: string, input: Pick<Worklog, 'workDate' | 'hours' | 'note'>): Worklog {
  const w: Worklog = {
    id: uid(),
    taskId,
    userId: CURRENT_USER.id,
    userName: CURRENT_USER.name,
    status: 'DRAFT',
    ...input
  };
  db.worklogs.push(w);
  const t = db.tasks.find(x => x.id === taskId);
  if (t) t.actualHours = (t.actualHours || 0) + input.hours;
  audit(taskId, '填报工时', CURRENT_USER.name, undefined, `${input.hours}h`);
  return clone(w);
}

export function listCosts(taskId: string): CostItem[] {
  return clone(db.costs.filter(c => c.taskId === taskId));
}

export function addCost(taskId: string, input: Pick<CostItem, 'type' | 'name' | 'estCost' | 'actualCost'>): CostItem {
  const c: CostItem = { id: uid(), taskId, ...input };
  db.costs.push(c);
  return clone(c);
}

export function listRelations(taskId: string): TaskRelation[] {
  return clone(db.relations.filter(r => r.taskId === taskId));
}

export function listProgressLogs(taskId: string): ProgressLog[] {
  return clone(
    db.progressLogs.filter(p => p.taskId === taskId).sort((a, b) => b.createTime.localeCompare(a.createTime))
  );
}

/* ================= 统计（§6.1.3 / §6.6.1） ================= */

/** 生成统计：全局/个人/团队（按负责人维度） */
export function getStatistics(scope: 'global' | 'mine' | 'team' = 'global', days = 14): TaskStatistics {
  const tasks = db.tasks.filter(t => !t.deleted);
  const mine = tasks.filter(t => t.assigneeId === CURRENT_USER.id);
  const base = scope === 'mine' ? mine : tasks;
  const done = base.filter(t => t.status === 'DONE').length;
  const doing = base.filter(t => ['DOING', 'SUBMITTED', 'AUDITING'].includes(t.status)).length;
  const overdue = base.filter(isOverdue).length;
  const byStatus: Record<string, number> = {};
  base.forEach(t => (byStatus[t.status] = (byStatus[t.status] || 0) + 1));
  const byType: Record<string, number> = {};
  base.forEach(t => (byType[t.type] = (byType[t.type] || 0) + 1));
  // 趋势：近 days 天新增 vs 完成
  const trend: TaskStatistics['trend'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = dateTimeOffset(-i).slice(0, 10);
    trend.push({
      date: day,
      created: base.filter(t => t.createTime.slice(0, 10) === day).length,
      done: base.filter(t => t.actualEnd === day).length
    });
  }
  // 成员负载（热力图数据）
  const memberLoad = mockUsers.map(u => {
    const userTasks = tasks.filter(t => t.assigneeId === u.id);
    return {
      userId: u.id,
      name: u.name,
      total: userTasks.length,
      done: userTasks.filter(t => t.status === 'DONE').length,
      overdue: userTasks.filter(isOverdue).length,
      workload:
        Math.round((userTasks.filter(t => ['DOING', 'SUBMITTED', 'AUDITING'].includes(t.status)).length / 3) * 100) /
        100
    };
  });
  // 平均完成周期（天）
  const doneTasks = tasks.filter(t => t.status === 'DONE' && t.actualStart && t.actualEnd);
  const avgCycleDays = doneTasks.length
    ? Math.round(
        doneTasks.reduce(
          (s, t) => s + (new Date(t.actualEnd!).getTime() - new Date(t.actualStart!).getTime()) / (24 * 3600 * 1000),
          0
        ) / doneTasks.length
      )
    : 0;
  return {
    total: base.length,
    doing,
    done,
    overdue,
    doneRate: base.length ? Math.round((done / base.length) * 100) : 0,
    avgCycleDays,
    byStatus,
    byType,
    trend,
    memberLoad
  };
}

/** 团队成员任务总览（管理者工作台，§6.1.2） */
export function getTeamOverview() {
  return mockUsers.map(u => {
    const t = db.tasks.filter(x => x.assigneeId === u.id && !x.deleted);
    return {
      name: u.name,
      total: t.length,
      done: t.filter(x => x.status === 'DONE').length,
      doing: t.filter(x => ['DOING', 'SUBMITTED', 'AUDITING'].includes(x.status)).length,
      overdue: t.filter(isOverdue).length
    };
  });
}

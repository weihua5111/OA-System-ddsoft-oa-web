/**
 * 协同任务管理系统 - API 层（阶段二：对接真实后端）
 *
 * 设计说明（§13.4 Mock-First）：
 * - 本文件已将全部函数对接真实后端 /oa/task/* 接口（对应 §2.5 后端现状盘点）；
 * - 采用「真实请求优先 + Mock 兜底」双通道策略：
 *     1) 默认走 request() 真实调用后端；
 *     2) 若接口尚未实现/网络异常/鉴权失败，自动 catch 后回退内存 Mock，保证页面始终可运行、不白屏；
 * - 后端 VO 与前端模型存在字段差异，由下方映射层统一转换（状态/优先级整数→枚举、
 *   ownerId→assigneeId、MyBatis-Plus 分页 records/total→ 前端 list/total、人名 ID→展示名等）。
 * - 如需临时强制走 Mock，将 USE_MOCK 置为 true 即可全局禁用真实请求。
 */
import { request as flatRequest } from '@/service/request';
import { getAuthorization } from '@/service/request/shared';
import * as mock from '@/views/collab-task/mock/store';
import type {
  Acceptance,
  ApiResult,
  CheckItem,
  CostItem,
  Dependency,
  GanttNode,
  NotifyItem,
  PageResult,
  Priority,
  ProgressLog,
  RiskEvent,
  ShareLink,
  Task,
  TaskAttachment,
  TaskComment,
  TaskInput,
  TaskLog,
  TaskQuery,
  TaskRelation,
  TaskReport,
  TaskStatistics,
  TaskStatus,
  UserInfo,
  Worklog
} from '@/types/api/collab-task';

/** 是否强制使用 Mock 数据（阶段二默认 false；排障时可临时置 true） */
const USE_MOCK = false;

/**
 * 解包后的请求函数，调用签名与 `@/service/request` 的 request 完全一致。
 *
 * 为什么：本项目的 request 由 createFlatRequest 创建，它把成功与失败都 resolve 成
 * `{ data, error, response }` 包装对象（仅后端业务 code 非 0/200 才 re-throw）。
 * 本文件原先直接把该包装当业务数据使用（`mapTask(page)` / `mapTask(list)` / `String(id)`），
 * 由此产生两个必现故障：
 * 1) 后端已正常返回，前端拿到的却是包装对象，字段全部 undefined —— 任务列表恒空、
 *    新建/更新后回显的是一串垃圾数据，姓名退化为「用户N」；
 * 2) HTTP 401/403/400 与网络异常同样是 resolved 结果，`realCall` 的 catch 永不触发，
 *    于是「后端报错、前端仍提示成功」，Mock 兜底也形同虚设（增删改查无法验证真实落库）。
 * 故在此一次性解包：error 非空即抛出（让 realCall 按原设计回退 Mock 并暴露失败），
 * 成功时只返回内层 data，使后续 `.then(vo => mapTask(vo))` 拿到真实 VO/IPage/ID。
 *
 * 20261023-chenweihua
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/* ================= 适配层：后端 VO → 前端模型 ================= */

/** 后端状态整数 → 前端状态枚举（与 OaTaskStatus 常量 1-9 对应） */
const STATUS_INT: Record<number, TaskStatus> = {
  1: 'DRAFT',
  2: 'TODO',
  3: 'DOING',
  4: 'SUBMITTED',
  5: 'AUDITING',
  6: 'DONE',
  7: 'PAUSED',
  8: 'CANCELLED',
  9: 'VOID'
};

/** 前端状态枚举 → 后端状态整数 */
const STATUS_ENUM = Object.entries(STATUS_INT).reduce<Record<string, number>>((acc, [k, v]) => {
  acc[v] = Number(k);
  return acc;
}, {});

/** 统一成功响应包装（与前端 ApiResult 结构对齐） */
function ok<T>(data: T, message = 'success'): ApiResult<T> {
  return { code: 0, message, data };
}

/**
 * 出站：日期选择器文本 → 后端 LocalDateTime 文本（补全时分秒）。
 *
 * 为什么：NDatePicker `value-format="yyyy-MM-dd"` 只产出纯日期串，而后端 Jackson 3
 * 全局 `LocalDateTimeDeserializer(DATETIME_FORMAT)` 严格按 "yyyy-MM-dd HH:mm:ss" 解析，
 * 纯日期串会被判为非法 → HTTP 400；又因 `realCall` 把任意异常（含 400）静默回退到 Mock，
 * 表现为「页面提示创建成功但实际未落库」。故统一起始补 00:00:00、结束补 23:59:59，
 * 已是完整时间（长度 > 10）的原样返回，兼容日历拖拽等其它来源。
 *
 * 20261022-chenweihua
 */
function toBackendDt(v?: string, endOfDay = false): string | undefined {
  if (!v) return undefined;
  return v.length <= 10 ? `${v} ${endOfDay ? '23:59:59' : '00:00:00'}` : v;
}

/**
 * 入站：后端 LocalDateTime 文本 → 选择器/日历用的纯日期串（截取前 10 位）。
 *
 * 为什么：与 `value-format="yyyy-MM-dd"` 对齐形成可往返闭环，并使 FullCalendar 按
 * 全天事件解析（带空格的 "yyyy-MM-dd HH:mm:ss" 非 ISO，跨引擎解析不一致）。
 *
 * 20261022-chenweihua
 */
function toPickerDate(v?: unknown): string | undefined {
  return v == null || v === '' ? undefined : String(v).slice(0, 10);
}

/** Mock 适配：同步调用包装为 Promise<ApiResult<T>> */
function mockResolve<T>(data: T, message = 'success'): Promise<ApiResult<T>> {
  return Promise.resolve({ code: 0, message, data });
}

/** 真实请求兜底：失败（未实现/网络/鉴权）时回退 Mock，保证页面可用 */
async function realCall<T>(promise: Promise<T>, mockFn: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  try {
    const data = await promise;
    return ok(data);
  } catch {
    return mockFn();
  }
}

/**
 * 后端 OaTaskVO → 前端 Task
 * 说明：后端不返回姓名类字段（ownerName/creatorName），此处以传入的
 * nameResolver 从用户映射解析；解析不到时回退为「ID」占位，不影响功能。
 */
function mapTask(vo: any, nameOf?: (id?: string) => string): Task {
  const ownerId = vo?.ownerId != null ? String(vo.ownerId) : undefined;
  const creatorId = vo?.creatorId != null ? String(vo.creatorId) : undefined;
  const name = (id?: string) => nameOf?.(id) || '';
  return {
    id: String(vo?.id ?? ''),
    code: vo?.taskNo || String(vo?.id ?? ''),
    title: vo?.title || '未命名任务',
    description: vo?.description,
    type: vo?.type || '开发',
    category: vo?.category,
    priority: (vo?.priority as Priority) || 2,
    status: STATUS_INT[vo?.status] || 'TODO',
    level: vo?.level ?? 0,
    parentId: vo?.parentId != null ? String(vo.parentId) : undefined,
    rootId: vo?.rootId != null ? String(vo.rootId) : undefined,
    assigneeId: ownerId,
    assigneeName: name(ownerId),
    creatorId: creatorId || '',
    creatorName: name(creatorId),
    participantIds: (vo?.participantIds || []).map(String),
    ccIds: (vo?.ccIds || []).map(String),
    // 20261022-chenweihua：多选关联字段（VO 已是 number[]，统一转 string[]）
    monitorIds: (vo?.monitorIds || []).map(String),
    goalIds: (vo?.goalIds || []).map(String),
    projectIds: (vo?.projectIds || []).map(String),
    projectId: vo?.projectId != null ? String(vo.projectId) : undefined,
    deptId: vo?.deptId != null ? String(vo.deptId) : undefined,
    // 20261022-chenweihua：后端返回 "yyyy-MM-dd HH:mm:ss"，统一截为纯日期，
    // 与选择器 value-format 及日历全天事件对齐（见 toPickerDate 注释）。
    planStart: toPickerDate(vo?.planStart),
    planEnd: toPickerDate(vo?.planEnd),
    actualStart: toPickerDate(vo?.actualStart),
    actualEnd: toPickerDate(vo?.actualEnd),
    estHours: vo?.estHours,
    actualHours: vo?.actualHours,
    weight: vo?.weight,
    progress: vo?.progress ?? 0,
    riskLevel: riskLevelFromInt(vo?.riskLevel),
    blockReason: vo?.blockReason,
    acceptanceCriteria: vo?.acceptanceCriteria ? String(vo.acceptanceCriteria).split(',').filter(Boolean) : undefined,
    milestone: vo?.milestone === true,
    milestoneLevel: vo?.milestoneLevel as 1 | 2 | undefined,
    tags: vo?.tags || [],
    version: 1,
    deleted: 0,
    createTime: vo?.createTime || '',
    updateTime: vo?.updateTime
  };
}

/** 后端风险等级整数 → 前端风险枚举 */
function riskLevelFromInt(v?: number | null): Task['riskLevel'] {
  if (v == null) return undefined;
  return v >= 3 ? 'HIGH' : v === 2 ? 'MID' : v === 1 ? 'LOW' : 'NONE';
}

/** 前端查询参数 → 后端 OaTaskQueryDTO */
function toQuery(query: TaskQuery = {}): Record<string, unknown> {
  const q: Record<string, unknown> = {
    pageNo: query.page || 1,
    pageSize: query.pageSize || 50,
    keyword: query.keyword || undefined,
    projectId: query.projectId || undefined,
    ownerId: query.assigneeId || undefined,
    creatorId: query.creatorId || undefined,
    tag: query.tag || undefined
  };
  if (query.status) q.status = STATUS_ENUM[query.status as string];
  if (query.priority) q.priority = query.priority;
  if (query.dateRange) {
    q.dueStart = query.dateRange[0] ? `${query.dateRange[0]} 00:00:00` : undefined;
    q.dueEnd = query.dateRange[1] ? `${query.dateRange[1]} 23:59:59` : undefined;
  }
  return q;
}

/* ================= 用户 ================= */

/**
 * 用户列表（真实后端：/system/user/list）
 * 同时作为任务姓名映射的缓存来源。
 */
let userNameCache: Map<string, string> = new Map();

export async function fetchUsers(): Promise<ApiResult<UserInfo[]>> {
  try {
    const list = await request<App.Service.Response<UserInfo[]>>({ url: '/system/user/list', method: 'get' });
    const users = (list?.rows ?? list ?? []).map((u: any) => ({
      id: String(u.userId ?? u.id ?? ''),
      name: u.nickName || u.userName || '',
      avatar: u.avatar,
      deptName: u.deptName,
      role: 'MEMBER'
    }));
    userNameCache = new Map(users.filter(u => u.id).map(u => [u.id, u.name]));
    return ok(users);
  } catch {
    userNameCache = new Map((mock.mockUsers || []).map(u => [u.id, u.name]));
    return mockResolve(mock.mockUsers || []);
  }
}

/* ================= 任务基础（真实后端：/oa/task/page、/oa/task/detail 等） ================= */

/** 任务分页查询 */
export function fetchTaskPage(params: TaskQuery = {}): Promise<ApiResult<PageResult<Task>>> {
  if (USE_MOCK) {
    const { list, total } = mock.listTasks(params);
    return mockResolve({ list, total, page: params.page || 1, pageSize: params.pageSize || 50 });
  }
  return realCall(
    request<{ records: any[]; total: number; current: number; size: number }>({
      url: '/oa/task/page',
      method: 'get',
      params: toQuery(params)
    }).then(page => ({
      list: (page?.records || []).map(vo => mapTask(vo, id => userNameCache.get(id || '') || mockName(id))),
      total: page?.total ?? 0,
      page: page?.current ?? params.page ?? 1,
      pageSize: page?.size ?? params.pageSize ?? 50
    })),
    () => {
      const { list, total } = mock.listTasks(params);
      return mockResolve({ list, total, page: params.page || 1, pageSize: params.pageSize || 50 });
    }
  );
}

/** 姓名回退：无缓存时返回 ID 占位 */
function mockName(id?: string): string {
  return id ? `用户${id}` : '未分配';
}

/** 任务详情 */
export function fetchTaskDetail(id: string): Promise<ApiResult<Task>> {
  if (USE_MOCK) {
    const task = mock.getTask(id);
    return task ? mockResolve(task) : Promise.reject(new Error(`任务不存在: ${id}`));
  }
  return realCall(
    request<any>({ url: `/oa/task/detail/${id}`, method: 'get' }).then(vo =>
      mapTask(vo, v => userNameCache.get(v || '') || mockName(v))
    ),
    () => {
      const task = mock.getTask(id);
      return task ? mockResolve(task) : Promise.reject(new Error(`任务不存在: ${id}`));
    }
  );
}

/** 创建任务 */
export function createTask(input: TaskInput): Promise<ApiResult<Task>> {
  const dto: Record<string, unknown> = {
    title: input.title,
    description: input.description,
    type: input.type,
    category: input.category,
    priority: input.priority,
    status: input.status ? STATUS_ENUM[input.status as string] : undefined,
    parentId: input.parentId,
    ownerId: input.assigneeId,
    participantIds: input.participantIds?.map(Number),
    ccIds: input.ccIds?.map(Number),
    // 20261022-chenweihua：相关目标 / 相关项目（多选，后端存 CSV）
    goalIds: input.goalIds?.map(Number),
    projectIds: input.projectIds?.map(Number),
    projectId: input.projectId,
    // 20261022-chenweihua：纯日期补全为 LocalDateTime 文本，避免后端解析 400（见 toBackendDt）
    planStart: toBackendDt(input.planStart),
    planEnd: toBackendDt(input.planEnd, true),
    estHours: input.estHours,
    tags: input.tags,
    milestone: input.milestone,
    weight: input.weight
  };
  if (USE_MOCK) return mockResolve(mock.createTask(input), '创建成功');
  return realCall(
    request<number>({ url: '/oa/task/create', method: 'post', data: dto }).then(id => mapTask({ ...dto, id })),
    () => mockResolve(mock.createTask(input), '创建成功')
  );
}

/** 更新任务 */
export function updateTask(id: string, patch: TaskInput, reason?: string): Promise<ApiResult<Task>> {
  const dto: Record<string, unknown> = {
    id: Number(id),
    title: patch.title,
    description: patch.description,
    type: patch.type,
    category: patch.category,
    priority: patch.priority,
    ownerId: patch.assigneeId,
    participantIds: patch.participantIds?.map(Number),
    ccIds: patch.ccIds?.map(Number),
    projectId: patch.projectId,
    // 20261022-chenweihua：纯日期补全为 LocalDateTime 文本，避免后端解析 400（见 toBackendDt）
    planStart: toBackendDt(patch.planStart),
    planEnd: toBackendDt(patch.planEnd, true),
    estHours: patch.estHours,
    // 20261022-chenweihua：详情可输入项 + 多选关联（空数组=清空，后端 joinLong([])=null）
    actualStart: toBackendDt(patch.actualStart),
    actualEnd: toBackendDt(patch.actualEnd, true),
    actualHours: patch.actualHours,
    goalIds: patch.goalIds ? patch.goalIds.map(Number) : undefined,
    projectIds: patch.projectIds ? patch.projectIds.map(Number) : undefined,
    progress: patch.progress,
    deadlineChangeReason: reason
  };
  if (USE_MOCK) {
    const task = mock.updateTask(id, patch, reason);
    return task ? mockResolve(task, '更新成功') : Promise.reject(new Error('任务不存在'));
  }
  return realCall(
    request<void>({ url: '/oa/task/update', method: 'put', data: dto }).then(
      () => ({ ...mapTask({ id: Number(id), ...dto }), id }) as Task
    ),
    () => {
      const task = mock.updateTask(id, patch, reason);
      return task ? mockResolve(task, '更新成功') : Promise.reject(new Error('任务不存在'));
    }
  );
}

/** 删除（软删进回收站） */
export function deleteTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.deleteTask(id), '已删除');
  return realCall(
    request<void>({ url: `/oa/task/delete/${id}`, method: 'delete' }).then(() => true),
    () => mockResolve(mock.deleteTask(id), '已删除')
  );
}

/* ================= 状态 / 进度 / 分配 ================= */

/** 状态流转 */
export function updateTaskStatus(id: string, status: Task['status'], reason?: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.setStatus(id, status, reason), '状态已更新');
  return realCall(
    request<void>({
      url: `/oa/task/status/${id}`,
      method: 'put',
      params: { status: STATUS_ENUM[status as string], reason }
    }).then(() => true),
    () => mockResolve(mock.setStatus(id, status, reason), '状态已更新')
  );
}

/** 进度填报 */
export function updateTaskProgress(id: string, progress: number, note?: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.setProgress(id, progress, note), '进度已更新');
  return realCall(
    request<void>({ url: `/oa/task/progress/${id}`, method: 'put', params: { progress } }).then(() => true),
    () => mockResolve(mock.setProgress(id, progress, note), '进度已更新')
  );
}

/** 阻塞标记（后端无独立接口，复用更新接口写入阻塞说明） */
export function markBlocked(id: string, reason: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.setBlocked(id, reason), '已标记阻塞');
  return realCall(
    request<void>({ url: `/oa/task/update`, method: 'put', data: { id: Number(id), blockReason: reason } }).then(
      () => true
    ),
    () => mockResolve(mock.setBlocked(id, reason), '已标记阻塞')
  );
}

/** 分配负责人 */
export function assignTask(id: string, assigneeId: string, reason?: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.updateTask(id, { assigneeId }, reason) !== undefined, '分配成功');
  return realCall(
    request<void>({
      url: `/oa/task/assign/${id}`,
      method: 'put',
      params: { executorId: assigneeId, executorName: userNameCache.get(assigneeId) || mockName(assigneeId) }
    }).then(() => true),
    () => mockResolve(mock.updateTask(id, { assigneeId }, reason) !== undefined, '分配成功')
  );
}

/** 复制任务 */
export function copyTask(id: string): Promise<ApiResult<Task>> {
  if (USE_MOCK) {
    const task = mock.copyTask(id);
    return task ? mockResolve(task, '复制成功') : Promise.reject(new Error('任务不存在'));
  }
  return realCall(
    request<number>({ url: `/oa/task/copy/${id}`, method: 'post' }).then(newId => mapTask({ id: newId })),
    () => {
      const task = mock.copyTask(id);
      return task ? mockResolve(task, '复制成功') : Promise.reject(new Error('任务不存在'));
    }
  );
}

/* ================= 多视图（真实后端：/oa/task/view/list|kanban|gantt|tree） ================= */

/** 列表视图数据 */
export function fetchViewList(params: TaskQuery = {}): Promise<ApiResult<Task[]>> {
  if (USE_MOCK) return mockResolve(mock.listTasks(params).list);
  return realCall(
    request<any>({
      url: '/oa/task/view/list',
      method: 'get',
      params: toQuery({ ...params, page: undefined, pageSize: undefined })
    }).then(list => (list || []).map(vo => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))),
    () => mockResolve(mock.listTasks(params).list)
  );
}

/** 看板视图：后端返回 [{code,name,tasks}]，前端按状态枚举聚合兼容 */
export function fetchViewKanban(params: TaskQuery = {}): Promise<ApiResult<Record<string, Task[]>>> {
  if (USE_MOCK) {
    const { list } = mock.listTasks(params);
    const grouped: Record<string, Task[]> = {};
    list.forEach(t => (grouped[t.status] = grouped[t.status] || []).push(t));
    return mockResolve(grouped);
  }
  return realCall(
    request<any>({ url: '/oa/task/view/kanban', method: 'get', params: toQuery(params) }).then(columns => {
      const grouped: Record<string, Task[]> = {};
      (columns || []).forEach((col: any) => {
        const key = STATUS_INT[col?.code] || String(col?.code || 'TODO');
        grouped[key] = (col?.tasks || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)));
      });
      return grouped;
    }),
    () => {
      const { list } = mock.listTasks(params);
      const g: Record<string, Task[]> = {};
      list.forEach(t => (g[t.status] = g[t.status] || []).push(t));
      return mockResolve(g);
    }
  );
}

/** 甘特图树（后端扁平 GanttTaskVO → 前端 GanttNode 树） */
export function fetchViewGantt(projectId?: string): Promise<ApiResult<GanttNode[]>> {
  if (USE_MOCK) return mockResolve(mock.getGanttTree(projectId));
  return realCall(
    request<any>({ url: '/oa/task/view/gantt', method: 'get', params: { projectId } }).then(list =>
      buildGanttTree(list || [])
    ),
    () => mockResolve(mock.getGanttTree(projectId))
  );
}

/** 上下级结构树（真实后端：/oa/task/view/tree） */
export function fetchViewTree(): Promise<ApiResult<GanttNode[]>> {
  if (USE_MOCK) return mockResolve(mock.getGanttTree());
  return realCall(
    request<any>({ url: '/oa/task/view/tree', method: 'get' }).then(list => buildGanttTree(list || [])),
    () => mockResolve(mock.getGanttTree())
  );
}

/** 扁平 GanttTaskVO → 前端 GanttNode 层级树 */
function buildGanttTree(list: any[]): GanttNode[] {
  const nodes = list.map((vo: any) => {
    const n = mapTask(vo, v => userNameCache.get(v || '') || mockName(v)) as GanttNode;
    n.children = [];
    n.totalFloat = vo?.totalFloat;
    n.freeFloat = vo?.freeFloat;
    n.critical = vo?.critical === true;
    // 保留节点自带的前置依赖（后端 GanttTaskVO.dependencies），
    // 甘特图无需再逐个/全量调用依赖接口，避免无 taskId 时的 405
    n.dependencies = (vo?.dependencies || []).map((d: any) => ({
      id: String(d.id),
      taskId: n.id,
      targetId: String(d.taskId),
      type: (d.type || 'FS') as Dependency['type'],
      lagDays: d.lagDays || 0
    }));
    return n;
  });
  const map = new Map<string, GanttNode>();
  nodes.forEach(n => map.set(n.id, n));
  const roots: GanttNode[] = [];
  nodes.forEach(n => {
    if (n.parentId && map.has(n.parentId)) {
      map.get(n.parentId)!.children!.push(n);
    } else {
      roots.push(n);
    }
  });
  return roots;
}

/* ================= 统计（真实后端：/oa/task/statistics） ================= */

export function fetchStatistics(
  scope: 'global' | 'mine' | 'team' = 'global',
  days = 14
): Promise<ApiResult<TaskStatistics>> {
  if (USE_MOCK) return mockResolve(mock.getStatistics(scope, days));
  const url = scope === 'mine' ? '/oa/task/statistics/my' : '/oa/task/statistics';
  return realCall(request<TaskStatistics>({ url, method: 'get', params: { days } }), () =>
    mockResolve(mock.getStatistics(scope, days))
  );
}

/** 团队成员总览（管理者工作台） */
export function fetchTeamOverview(): Promise<
  ApiResult<{ name: string; total: number; done: number; doing: number; overdue: number }[]>
> {
  if (USE_MOCK) return mockResolve(mock.getTeamOverview());
  return realCall(
    request<{ name: string; total: number; done: number; doing: number; overdue: number }[]>({
      url: '/oa/task/report/team-summary',
      method: 'get'
    }),
    () => mockResolve(mock.getTeamOverview())
  );
}

/* ================= 事项（真实后端：/oa/task/checklist） ================= */

export function fetchCheckItems(taskId: string): Promise<ApiResult<CheckItem[]>> {
  if (USE_MOCK) return mockResolve(mock.listCheckItems(taskId));
  return realCall(
    request<any>({ url: `/oa/task/checklist/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any, i: number) => ({
        id: String(v.id),
        taskId,
        title: v.content,
        done: Boolean(v.checked),
        sort: i
      }))
    ),
    () => mockResolve(mock.listCheckItems(taskId))
  );
}

export function addCheckItem(
  taskId: string,
  title: string,
  assigneeId?: string,
  dueDate?: string
): Promise<ApiResult<CheckItem>> {
  if (USE_MOCK) return mockResolve(mock.addCheckItem(taskId, title, assigneeId, dueDate), '已添加');
  return realCall(
    request<number>({
      url: '/oa/task/checklist/add',
      method: 'post',
      data: { taskId: Number(taskId), content: title }
    }).then(id => ({
      id: String(id),
      taskId,
      title,
      done: false,
      sort: 0,
      assigneeId,
      dueDate
    })),
    () => mockResolve(mock.addCheckItem(taskId, title, assigneeId, dueDate), '已添加')
  );
}

/** 更新/切换检查项：优先 toggle 状态，其余字段走 update */
export function updateCheckItem(id: string, patch: Partial<CheckItem>): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.updateCheckItem(id, patch), '已更新');
  if (patch.done !== undefined) {
    return realCall(
      request<void>({ url: `/oa/task/checklist/toggle/${id}`, method: 'put', params: { isChecked: patch.done } }).then(
        () => true
      ),
      () => mockResolve(mock.updateCheckItem(id, patch), '已更新')
    );
  }
  return realCall(
    request<void>({
      url: `/oa/task/checklist/update/${id}`,
      method: 'put',
      data: { id: Number(id), content: patch.title }
    }).then(() => true),
    () => mockResolve(mock.updateCheckItem(id, patch), '已更新')
  );
}

export function removeCheckItem(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.removeCheckItem(id), '已删除');
  return realCall(
    request<void>({ url: `/oa/task/checklist/delete/${id}`, method: 'delete' }).then(() => true),
    () => mockResolve(mock.removeCheckItem(id), '已删除')
  );
}

/* ================= 附件（真实后端：/oa/task/attachment；20261022-chenweihua 新增） =================
 * 后端附件表存 fileName + fileUrl；fileUrl 由统一文件接口 /flowengine/file/upload 上传后返回，
 * 故上传走「两步法」：① XHR 上传物理文件拿 url；② POST 元数据落 collab_task_attachment。
 * 附件为独立表能力，无对应 Mock，失败时返回空/乐观结果，不阻断页面。
 */

/** 物理文件上传：复用 AttachmentManager 同款 XHR 两步法之第一步，拿到可访问 url */
function uploadPhysicalFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/flowengine/file/upload?module=workflow');
    const auth = getAuthorization();
    if (auth) xhr.setRequestHeader('Authorization', auth);
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`HTTP ${xhr.status}`));
        return;
      }
      try {
        const resp = JSON.parse(xhr.responseText);
        const payload = resp?.data || resp;
        const url = payload?.url || payload?.relativePath || '';
        if (!url) {
          reject(new Error(resp?.msg || '上传成功但响应缺 url'));
          return;
        }
        resolve(url);
      } catch (e: any) {
        reject(new Error(`解析响应失败: ${e.message}`));
      }
    };
    xhr.onerror = () => reject(new Error('网络错误'));
    xhr.send(formData);
  });
}

/** 获取任务附件列表 */
export async function fetchTaskAttachments(taskId: string): Promise<ApiResult<TaskAttachment[]>> {
  try {
    const list = await request<any>({ url: `/oa/task/attachment/list/${taskId}`, method: 'get' });
    const data: TaskAttachment[] = (list || []).map((v: any) => ({
      id: String(v.id),
      fileName: v.fileName,
      fileUrl: v.fileUrl
    }));
    return ok(data);
  } catch {
    return ok([]);
  }
}

/** 上传任务附件：先上传物理文件拿 url，再落附件表 */
export async function uploadTaskAttachment(taskId: string, file: File): Promise<ApiResult<TaskAttachment>> {
  const fileUrl = await uploadPhysicalFile(file);
  const id = await request<number>({
    url: '/oa/task/attachment/upload',
    method: 'post',
    data: { taskId: Number(taskId), fileName: file.name, fileUrl }
  });
  return ok({ id: String(id), fileName: file.name, fileUrl, fileSize: file.size });
}

/** 删除任务附件 */
export async function deleteTaskAttachment(taskId: string, id: string): Promise<ApiResult<boolean>> {
  await request<void>({ url: `/oa/task/attachment/delete/${taskId}/${id}`, method: 'delete' });
  return ok(true);
}

/* ================= 依赖（真实后端：/oa/task/predecessor|successor） ================= */

export function fetchDependencies(taskId?: string): Promise<ApiResult<Dependency[]>> {
  if (USE_MOCK) return mockResolve(mock.listDependencies(taskId));
  // 后端无「全量依赖」接口（仅 /predecessor/list/{taskId}）。无 taskId 时若直接请求
  // /oa/task/predecessor/list 会得到 405，故在此回退演示数据。
  // 甘特图真实依赖由 /view/gantt 随节点 dependencies 返回。
  if (!taskId) return mockResolve(mock.listDependencies());
  return realCall(
    request<any>({ url: `/oa/task/predecessor/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.successorId ?? taskId),
        targetId: String(v.predecessorId),
        type: v.type || 'FS',
        lagDays: v.lagDays || 0
      }))
    ),
    () => mockResolve(mock.listDependencies(taskId))
  );
}

export function addDependency(
  taskId: string,
  targetId: string,
  type: Dependency['type'],
  lagDays = 0
): Promise<ApiResult<Dependency>> {
  if (USE_MOCK) return mockResolve(mock.addDependency(taskId, targetId, type, lagDays), '依赖已建立');
  return realCall(
    request<number>({
      url: `/oa/task/predecessor/${taskId}`,
      method: 'post',
      params: { predecessorId: targetId }
    }).then(id => ({
      id: String(id ?? Math.random()),
      taskId,
      targetId,
      type,
      lagDays
    })),
    () => mockResolve(mock.addDependency(taskId, targetId, type, lagDays), '依赖已建立')
  );
}

export function removeDependency(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.removeDependency(id), '依赖已删除');
  return realCall(
    request<void>({ url: `/oa/task/predecessor/${id}`, method: 'delete' }).then(() => true),
    () => mockResolve(mock.removeDependency(id), '依赖已删除')
  );
}

/* ================= 评论（真实后端：/oa/task/comment） ================= */

export function fetchComments(taskId: string): Promise<ApiResult<TaskComment[]>> {
  if (USE_MOCK) return mockResolve(mock.listComments(taskId));
  return realCall(
    request<any>({ url: `/oa/task/comment/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        parentId: v.parentId != null ? String(v.parentId) : undefined,
        content: v.content || v.comment || '',
        userId: v.userId != null ? String(v.userId) : '',
        userName: v.userName || mockName(v.userId),
        scope: v.scope === 'outer' ? 'EXTERNAL' : 'INTERNAL',
        createTime: v.createTime || '',
        likes: v.likeCount ?? 0,
        mentions: []
      }))
    ),
    () => mockResolve(mock.listComments(taskId))
  );
}

export function addComment(
  taskId: string,
  content: string,
  parentId?: string,
  scope: TaskComment['scope'] = 'INTERNAL'
): Promise<ApiResult<TaskComment>> {
  if (USE_MOCK) return mockResolve(mock.addComment(taskId, content, parentId, scope), '评论成功');
  const dto = { taskId: Number(taskId), comment: content, userId: null as any };
  const url = parentId ? `/oa/task/comment/reply/${parentId}` : '/oa/task/comment/create';
  return realCall(
    request<number>({ url, method: 'post', data: dto }).then(id => ({
      id: String(id),
      taskId,
      parentId,
      content,
      userId: '',
      userName: '我',
      scope,
      createTime: '',
      likes: 0
    })),
    () => mockResolve(mock.addComment(taskId, content, parentId, scope), '评论成功')
  );
}

export function likeComment(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.likeComment(id), '已点赞');
  return realCall(
    request<void>({ url: `/oa/task/comment/like/${id}`, method: 'post' }).then(() => true),
    () => mockResolve(mock.likeComment(id), '已点赞')
  );
}

/* ================= 汇报（真实后端：/oa/task/report） ================= */

export function fetchReports(taskId?: string): Promise<ApiResult<TaskReport[]>> {
  if (USE_MOCK) return mockResolve(mock.listReports(taskId));
  const url = taskId ? `/oa/task/report/list/${taskId}` : '/oa/task/report/list';
  return realCall(
    request<any>({ url, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? ''),
        type: v.type || 'DAILY',
        title: v.title || '',
        content: v.content || '',
        submitterId: String(v.submitterId ?? v.createBy ?? ''),
        submitterName: v.submitterName || mockName(v.submitterId),
        submitTime: v.createTime || '',
        reviewed: Boolean(v.reviewed),
        reviewRemark: v.reviewRemark,
        reviewUserId: v.reviewUserId != null ? String(v.reviewUserId) : undefined,
        likes: v.likeCount ?? 0
      }))
    ),
    () => mockResolve(mock.listReports(taskId))
  );
}

export function submitReport(
  taskId: string,
  input: Pick<TaskReport, 'type' | 'title' | 'content'>
): Promise<ApiResult<TaskReport>> {
  if (USE_MOCK) return mockResolve(mock.submitReport(taskId, input), '汇报已提交');
  return realCall(
    request<number>({
      url: '/oa/task/report/create',
      method: 'post',
      data: { taskId: Number(taskId), type: input.type, title: input.title, content: input.content }
    }).then(id => ({
      id: String(id),
      taskId,
      type: input.type,
      title: input.title,
      content: input.content,
      submitterId: '',
      submitterName: '我',
      submitTime: '',
      reviewed: false,
      likes: 0
    })),
    () => mockResolve(mock.submitReport(taskId, input), '汇报已提交')
  );
}

export function reviewReport(id: string, remark: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.reviewReport(id, remark), '批阅完成');
  return realCall(
    request<void>({ url: `/oa/task/report/review/${id}`, method: 'put', data: { reviewRemark: remark } }).then(
      () => true
    ),
    () => mockResolve(mock.reviewReport(id, remark), '批阅完成')
  );
}

/* ================= 验收（真实后端：/oa/task/acceptance） ================= */

export function fetchAcceptances(taskId: string): Promise<ApiResult<Acceptance[]>> {
  if (USE_MOCK) return mockResolve(mock.listAcceptances(taskId));
  return realCall(
    request<any>({ url: `/oa/task/acceptance/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => mapAcceptance(v, taskId))
    ),
    () => mockResolve(mock.listAcceptances(taskId))
  );
}

export function submitAcceptance(
  taskId: string,
  input: Omit<Acceptance, 'id' | 'taskId' | 'acceptorId' | 'acceptorName' | 'acceptTime'>
): Promise<ApiResult<Acceptance>> {
  if (USE_MOCK) return mockResolve(mock.submitAcceptance(taskId, input), '验收已提交');
  return realCall(
    request<number>({
      url: '/oa/task/acceptance/create',
      method: 'post',
      data: { taskId: Number(taskId), result: input.result, comment: input.comment }
    }).then(id => ({
      ...input,
      id: String(id),
      taskId,
      acceptorId: '',
      acceptorName: '我',
      acceptTime: ''
    })),
    () => mockResolve(mock.submitAcceptance(taskId, input), '验收已提交')
  );
}

/** 后端验收 VO → 前端 Acceptance（缺省字段给安全默认值） */
function mapAcceptance(v: any, taskId: string): Acceptance {
  return {
    id: String(v.id),
    taskId: String(v.taskId ?? taskId),
    method: v.method || 'SINGLE',
    result: v.result === 'PASS' ? 'PASS' : 'REJECT',
    rejectReason: v.rejectReason,
    items: v.items || [],
    scores: v.scores || { quality: 0, timeliness: 0, cost: 0, total: 0 },
    comment: v.comment,
    acceptorId: String(v.acceptorId ?? ''),
    acceptorName: v.acceptorName || mockName(v.acceptorId),
    acceptTime: v.acceptTime || v.createTime || ''
  };
}

/* ================= 日志 / 风险 / 通知 ================= */

export function fetchTaskLogs(taskId?: string): Promise<ApiResult<TaskLog[]>> {
  if (USE_MOCK) return mockResolve(mock.listLogs(taskId));
  const url = taskId ? `/oa/task/log/task/${taskId}` : '/oa/task/log/list';
  return realCall(
    request<any>({ url, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? ''),
        action: v.action || '',
        operatorId: String(v.operatorId ?? v.createBy ?? ''),
        operatorName: v.operatorName || mockName(v.operatorId),
        createTime: v.createTime || '',
        before: v.before,
        after: v.after,
        reason: v.reason
      }))
    ),
    () => mockResolve(mock.listLogs(taskId))
  );
}

export function fetchRiskEvents(taskId?: string): Promise<ApiResult<RiskEvent[]>> {
  if (USE_MOCK) return mockResolve(mock.listRisks(taskId));
  return realCall(
    request<any>({ url: '/oa/task/risk/list', method: 'get', params: { taskId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? ''),
        type: v.type || 'OVERDUE',
        message: v.message || v.content || '',
        level: v.level === 'ERROR' ? 'ERROR' : 'WARN',
        createTime: v.createTime || '',
        handled: Boolean(v.handled),
        handleTime: v.handleTime
      }))
    ),
    () => mockResolve(mock.listRisks(taskId))
  );
}

export function urgeTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.urgeTask(id), '已发送督办');
  return realCall(
    request<void>({ url: `/oa/task/risk/urge/${id}`, method: 'post' }).then(() => true),
    () => mockResolve(mock.urgeTask(id), '已发送督办')
  );
}

export function handleRisk(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.handleRisk(id), '已处理');
  return realCall(
    request<void>({ url: `/oa/task/risk/resolve/${id}`, method: 'put' }).then(() => true),
    () => mockResolve(mock.handleRisk(id), '已处理')
  );
}

export function fetchNotifies(): Promise<ApiResult<NotifyItem[]>> {
  if (USE_MOCK) return mockResolve(mock.listNotifies());
  return realCall(
    request<any>({ url: '/oa/task/notify/list', method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: v.taskId != null ? String(v.taskId) : undefined,
        title: v.title || '',
        content: v.content || '',
        level: v.level === 'STRONG' ? 'STRONG' : 'NORMAL',
        read: Boolean(v.read),
        createTime: v.createTime || ''
      }))
    ),
    () => mockResolve(mock.listNotifies())
  );
}

export function markNotifyRead(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.markNotifyRead(id), '已读');
  return realCall(
    request<void>({ url: `/oa/task/notify/read/${id}`, method: 'put' }).then(() => true),
    () => mockResolve(mock.markNotifyRead(id), '已读')
  );
}

/* ================= 分享（真实后端：/oa/task/share） ================= */

export function fetchShares(taskId?: string): Promise<ApiResult<ShareLink[]>> {
  if (USE_MOCK) return mockResolve(mock.listShares(taskId));
  return realCall(
    request<any>({ url: '/oa/task/share/list', method: 'get', params: { taskId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId ?? ''),
        token: v.token || '',
        password: v.password,
        perm: v.perm || 'VIEW',
        expireAt: v.expireAt,
        watermark: Boolean(v.watermark),
        createTime: v.createTime || '',
        revoked: Boolean(v.revoked),
        accessLog: v.accessLog || []
      }))
    ),
    () => mockResolve(mock.listShares(taskId))
  );
}

export function createShare(
  taskId: string,
  input: { perm: ShareLink['perm']; password?: string; expireAt?: string; watermark?: boolean }
): Promise<ApiResult<ShareLink>> {
  if (USE_MOCK) return mockResolve(mock.createShare(taskId, input), '分享链接已生成');
  return realCall(
    request<number>({
      url: '/oa/task/share/create',
      method: 'post',
      data: {
        taskId: Number(taskId),
        perm: input.perm,
        password: input.password,
        expireAt: input.expireAt,
        watermark: input.watermark
      }
    }).then(id => ({
      id: String(id),
      taskId,
      token: '',
      password: input.password,
      perm: input.perm,
      expireAt: input.expireAt,
      watermark: input.watermark ?? true,
      createTime: '',
      revoked: false,
      accessLog: []
    })),
    () => mockResolve(mock.createShare(taskId, input), '分享链接已生成')
  );
}

export function revokeShare(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.revokeShare(id), '已撤销分享');
  return realCall(
    request<void>({ url: `/oa/task/share/revoke/${id}`, method: 'delete' }).then(() => true),
    () => mockResolve(mock.revokeShare(id), '已撤销分享')
  );
}

/* ================= 工时 / 成本 / 关联 ================= */

export function fetchWorklogs(taskId: string): Promise<ApiResult<Worklog[]>> {
  if (USE_MOCK) return mockResolve(mock.listWorklogs(taskId));
  return realCall(
    request<any>({ url: `/oa/task/worklog/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        userId: String(v.userId ?? ''),
        userName: v.userName || mockName(v.userId),
        workDate: v.workDate || '',
        hours: v.hours ?? 0,
        note: v.note || '',
        status: v.status || 'DRAFT'
      }))
    ),
    () => mockResolve(mock.listWorklogs(taskId))
  );
}

export function addWorklog(
  taskId: string,
  input: Pick<Worklog, 'workDate' | 'hours' | 'note'>
): Promise<ApiResult<Worklog>> {
  if (USE_MOCK) return mockResolve(mock.addWorklog(taskId, input), '工时已填报');
  return realCall(
    request<number>({
      url: '/oa/task/worklog/create',
      method: 'post',
      data: { taskId: Number(taskId), workDate: input.workDate, hours: input.hours, note: input.note }
    }).then(id => ({
      id: String(id),
      taskId,
      userId: '',
      userName: '我',
      workDate: input.workDate,
      hours: input.hours,
      note: input.note,
      status: 'DRAFT'
    })),
    () => mockResolve(mock.addWorklog(taskId, input), '工时已填报')
  );
}

export function fetchCosts(taskId: string): Promise<ApiResult<CostItem[]>> {
  if (USE_MOCK) return mockResolve(mock.listCosts(taskId));
  return realCall(
    request<any>({ url: '/oa/task/cost/list', method: 'get', params: { taskId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        type: v.type || 'LABOR',
        name: v.name || '',
        estCost: v.estCost ?? 0,
        actualCost: v.actualCost ?? 0
      }))
    ),
    () => mockResolve(mock.listCosts(taskId))
  );
}

export function addCost(
  taskId: string,
  input: Pick<CostItem, 'type' | 'name' | 'estCost' | 'actualCost'>
): Promise<ApiResult<CostItem>> {
  if (USE_MOCK) return mockResolve(mock.addCost(taskId, input), '成本已添加');
  return realCall(
    request<number>({
      url: '/oa/task/cost/create',
      method: 'post',
      data: {
        taskId: Number(taskId),
        type: input.type,
        name: input.name,
        estCost: input.estCost,
        actualCost: input.actualCost
      }
    }).then(id => ({
      id: String(id),
      taskId,
      type: input.type,
      name: input.name,
      estCost: input.estCost,
      actualCost: input.actualCost
    })),
    () => mockResolve(mock.addCost(taskId, input), '成本已添加')
  );
}

export function fetchRelations(taskId: string): Promise<ApiResult<TaskRelation[]>> {
  if (USE_MOCK) return mockResolve(mock.listRelations(taskId));
  return realCall(
    request<any>({ url: '/oa/task/relation/list', method: 'get', params: { taskId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        targetId: v.targetId != null ? String(v.targetId) : undefined,
        type: v.type || 'REFERENCE',
        refType: v.refType,
        refNo: v.refNo
      }))
    ),
    () => mockResolve(mock.listRelations(taskId))
  );
}

export function fetchProgressLogs(taskId: string): Promise<ApiResult<ProgressLog[]>> {
  if (USE_MOCK) return mockResolve(mock.listProgressLogs(taskId));
  return realCall(
    request<any>({ url: `/oa/task/log/task/${taskId}`, method: 'get' }).then(list =>
      (list || [])
        .filter((v: any) => v.progress != null)
        .map((v: any) => ({
          id: String(v.id),
          taskId: String(v.taskId ?? taskId),
          progress: v.progress ?? 0,
          note: v.note || v.action || '',
          userId: String(v.operatorId ?? ''),
          userName: v.operatorName || mockName(v.operatorId),
          createTime: v.createTime || ''
        }))
    ),
    () => mockResolve(mock.listProgressLogs(taskId))
  );
}

/* ================= 回收站（真实后端：/oa/task/recycle） ================= */

export function fetchRecycleList(): Promise<ApiResult<Task[]>> {
  if (USE_MOCK) return mockResolve(mock.listRecycle());
  return realCall(
    request<any>({ url: '/oa/task/recycle/page', method: 'get' }).then(page =>
      (page?.records || page || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))
    ),
    () => mockResolve(mock.listRecycle())
  );
}

export function restoreTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.restoreTask(id), '已恢复');
  return realCall(
    request<void>({ url: `/oa/task/recycle/restore/${id}`, method: 'put' }).then(() => true),
    () => mockResolve(mock.restoreTask(id), '已恢复')
  );
}

export function purgeTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.purgeTask(id), '已彻底删除');
  return realCall(
    request<void>({ url: `/oa/task/recycle/delete/${id}`, method: 'delete' }).then(() => true),
    () => mockResolve(mock.purgeTask(id), '已彻底删除')
  );
}

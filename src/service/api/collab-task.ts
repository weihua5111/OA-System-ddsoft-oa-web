/**
 * 协同任务管理系统 - API 层：全部对接真实后端 /oa/task/* 接口，请求失败一律上抛，禁止回退 Mock。
 * 后端 VO 与前端模型字段差异由下方映射层统一转换（状态/优先级整数→枚举、ownerId→assigneeId、
 * MyBatis-Plus 分页 records/total→前端 list/total、人名 ID→展示名等）。
 */
import { request as flatRequest } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';
import { assertUploadableFile } from '@/utils/upload-guard';
import type {
  Acceptance,
  ApiResult,
  CheckCycle,
  CheckItem,
  CheckItemInput,
  CheckRecord,
  CheckRecordInput,
  ClosingReportInput,
  CostItem,
  Dependency,
  GanttNode,
  MemberReportStat,
  NotifyItem,
  PageResult,
  Priority,
  ProgressLog,
  ReportInput,
  ReportType,
  RiskEvent,
  ShareLink,
  Task,
  TaskAttachment,
  TaskAutomation,
  TaskBaseline,
  TaskBaselineItem,
  TaskComment,
  TaskFieldDef,
  TaskForm,
  TaskInput,
  TaskLog,
  TaskPermScope,
  TaskQuery,
  TaskRelation,
  TaskReport,
  TaskSavedView,
  TaskSet,
  TaskStatistics,
  TaskStatus,
  TaskStatusConfig,
  TaskTag,
  TaskTemplate,
  UserInfo,
  Worklog
} from '@/types/api/collab-task';

/**
 * 解包后的请求函数，调用签名与 `@/service/request` 的 request 完全一致。
 * request 由 createFlatRequest 创建，成功与失败都 resolve 成 `{ data, error, response }` 包装，
 * 故此处 error 非空即抛出、成功只返回内层 data，否则字段全 undefined 且 HTTP 错误被吞。
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  assertNoMockId(config);
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/**
 * 任务接口 URL 中允许出现的静态片段（其余非数字片段一律视为 ID）；
 * 新增接口若引入新片段需同步登记，否则会被假 ID 闸门误拦。
 */
const TASK_URL_STATIC_SEGMENTS = new Set([
  'accept-submit',
  'acceptance',
  'add',
  'approve',
  'assign',
  'attachment',
  'automation',
  'baseline',
  'batch',
  'burndown',
  'by-source',
  'checklist',
  'children',
  'closing',
  'comment',
  'compare',
  'config',
  'convert',
  'copy',
  'cost',
  'create',
  'cumulative-flow',
  'cycle-time',
  'delete',
  'detail',
  'excel',
  'export',
  'field',
  'field-defs',
  'form',
  'gantt',
  'import',
  'instantiate',
  'items',
  'kanban',
  'like',
  'list',
  'log',
  'logs',
  'metric',
  'next',
  'no',
  'notify',
  'oa',
  'overdue-distribution',
  'page',
  'perm',
  'predecessor',
  'progress',
  'read',
  'record',
  'recycle',
  'reject',
  'relation',
  'report',
  'resolve',
  'restore',
  'review',
  'revoke',
  'risk',
  'rule',
  'save',
  'save-from-task',
  'scope',
  'search',
  'set',
  'share',
  'stats',
  'status',
  'submit',
  'tag',
  'task',
  'team-summary',
  'template',
  'toggle',
  'tree',
  'update',
  'upload',
  'urge',
  'view',
  'worklog',
]);

/**
 * 假 ID 闸门：任务接口 URL 路径里出现非数字、且不在静态片段白名单中的段时本地抛错
 * （后端主键是 bigint，数字才是真实 ID）。
 */
function assertNoMockId(config: Parameters<typeof flatRequest>[0]): void {
  const url = String(config.url ?? '');
  // 只校验任务接口，避免误伤其它地址（如 /admin/userselector/list）
  if (url.startsWith('/oa/task/')) {
    const path = url.split('?')[0] || '';
    const hitMockId = path
      .split('/')
      .some(seg => seg !== '' && !/^\d+$/.test(seg) && !TASK_URL_STATIC_SEGMENTS.has(seg));
    if (hitMockId) throw new Error('该任务来自演示数据集，尚未保存到服务器');
  }
  // 写接口的 ID 在 body 里，UUID 之外的假值经 Number() 后会变成 NaN，序列化成 null 打到后端
  const data = config.data as Record<string, unknown> | undefined;
  if (data && typeof data === 'object') {
    const bodyId = data.id ?? data.taskId;
    if (typeof bodyId === 'number' && Number.isNaN(bodyId)) {
      throw new TypeError('该任务来自演示数据集，尚未保存到服务器');
    }
  }
}

/* 适配层：后端 VO → 前端模型 */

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

/**
 * 前端状态枚举 → 后端状态整数（供跨模块复用）。
 * 数据库 collab_task.status 存整数，超级表单实例「任务」tab 的筛选条件需原样上送，只保留这一份映射。
 */
export function taskStatusToBackend(status: TaskStatus): number | undefined {
  return STATUS_ENUM[status];
}

/** 统一成功响应包装（与前端 ApiResult 结构对齐） */
function ok<T>(data: T, message = 'success'): ApiResult<T> {
  return { code: 0, message, data };
}

/**
 * 出站：日期选择器文本 → 后端 LocalDateTime 文本（补全时分秒）。
 * NDatePicker `value-format="yyyy-MM-dd"` 只产出纯日期串，而后端严格按 "yyyy-MM-dd HH:mm:ss" 解析，否则 400；
 * 故起始补 00:00:00、结束补 23:59:59，已是完整时间（长度 > 10）的原样返回。
 */
function toBackendDt(v?: string, endOfDay = false): string | undefined {
  if (!v) return undefined;
  return v.length <= 10 ? `${v} ${endOfDay ? '23:59:59' : '00:00:00'}` : v;
}

/**
 * 入站：后端 LocalDateTime 文本 → 选择器/日历用的纯日期串（截取前 10 位）。
 * 与选择器 value-format 对齐形成往返闭环，并使 FullCalendar 按全天事件解析（带空格的串非 ISO）。
 */
function toPickerDate(v?: unknown): string | undefined {
  return v == null || v === '' ? undefined : String(v).slice(0, 10);
}

/**
 * 读请求通道：失败原样上抛（全局拦截器报错 + 调用方空态），绝不回退 Mock。
 */
async function realCall<T>(promise: Promise<T>): Promise<ApiResult<T>> {
  // 先预热 userId→姓名 缓存：读接口的返回几乎都要反查姓名，否则首屏显示「用户1」；
  // 入参 promise 已并发发出故不增加等待，缓存命中时等同已完成 Promise，全站只发一次 /admin/userselector/list。
  // fetchUsers 不走 realCall 且内部已 try/catch，不会递归、不会 reject。
  await ensureUserNames();
  return ok(await promise);
}

/**
 * 严格请求：失败直接上抛，绝不回退 Mock —— 所有写接口（新建/更新/删除/状态/进度/转派）必须走这里。
 * Mock 兜底对写接口等于「提示已成功、库里却没有」，失败须原样抛给全局拦截器报出具体原因。
 */
async function strictCall<T>(promise: Promise<T>, message?: string): Promise<ApiResult<T>> {
  return ok(await promise, message);
}

/**
 * 后端任务 VO → 前端 Task 契约。
 * 20261108-chenweihua：导出给超级表单实例「任务」tab 复用，转换逻辑必须只有一份实现。
 * 后端不返回 ownerName/creatorName，由传入的 nameOf 从用户映射解析，解析不到回退「用户N」占位。
 */
export function mapTask(vo: any, nameOf?: (id?: string) => string): Task {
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
    // 后端 level 为 1 基且下发为字符串，前端契约为 0 基（0=一级任务），
    // 不归一会让展示层 `(task.level ?? 0) + 1` 变成字符串拼接（"1"+1="11"）；非法值退化为 0。
    level: Math.max(0, (Number(vo?.level) || 1) - 1),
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
    // 20261022-chenweihua：后端返回 "yyyy-MM-dd HH:mm:ss"，统一截为纯日期（见 toPickerDate）。
    planStart: toPickerDate(vo?.planStart),
    planEnd: toPickerDate(vo?.planEnd),
    actualStart: toPickerDate(vo?.actualStart),
    actualEnd: toPickerDate(vo?.actualEnd),
    estHours: vo?.estHours,
    actualHours: vo?.actualHours,
    // 20261206-chenweihua：项目任务表单并入后的「故事点」
    storyPoints: vo?.storyPoints ?? undefined,
    weight: vo?.weight,
    progress: vo?.progress ?? 0,
    riskLevel: riskLevelFromInt(vo?.riskLevel),
    blockReason: vo?.blockReason,
    acceptanceCriteria: vo?.acceptanceCriteria ? String(vo.acceptanceCriteria).split(',').filter(Boolean) : undefined,
    milestone: vo?.milestone === true,
    milestoneLevel: vo?.milestoneLevel as 1 | 2 | undefined,
    tags: vo?.tags || [],
    // 20261130-chenweihua：外部任务同步来源（CRM/PM），用于工作台显示来源标签与回跳
    source: vo?.source || undefined,
    sourceId: vo?.sourceId != null ? String(vo.sourceId) : undefined,
    bizType: vo?.bizType || undefined,
    bizId: vo?.bizId != null ? String(vo.bizId) : undefined,
    bizName: vo?.bizName || undefined,
    sourceStatus: vo?.sourceStatus || undefined,
    sourceUrl: vo?.sourceUrl || undefined,
    // P2-01 自定义字段（后端 jsonb 文本→对象）；P2-06 任务集
    customFields: parseCustomFields(vo?.customFields),
    setId: vo?.setId != null ? String(vo.setId) : undefined,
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

/** P2-01：后端 customFields 为 jsonb 文本，解析为对象；非法/空返回 undefined */
function parseCustomFields(v: unknown): Record<string, unknown> | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'object') return v as Record<string, unknown>;
  try {
    const obj = JSON.parse(String(v));
    return obj && typeof obj === 'object' ? obj : undefined;
  } catch {
    return undefined;
  }
}

/** 前端查询参数 → 后端 OaTaskQueryDTO */
function toQuery(query: TaskQuery = {}): Record<string, unknown> {
  const q: Record<string, unknown> = {
    pageNo: query.page || 1,
    pageSize: query.pageSize || 50,
    keyword: query.keyword || undefined,
    projectId: query.projectId || undefined,
    // 20261130：模块任务面板按「关联业务」取数，客户 / 项目 / 合同共用同一后端接口
    bizType: query.bizType || undefined,
    bizId: numericParam(query.bizId),
    source: query.source || undefined,
    // ownerId/creatorId 在后端是 Long，只接受数字串；历史「筛选方案」里残留的 Mock 用户（u1..u8）
    // 直接透传会绑定失败（400），此处统一丢弃，等价于「没选人」。
    ownerId: numericParam(query.assigneeId),
    creatorId: numericParam(query.creatorId),
    tag: query.tag || undefined
  };
  if (query.status) q.status = STATUS_ENUM[query.status as string];
  if (query.priority) q.priority = query.priority;
  // 原被丢弃的筛选条件一并上送（后端 QueryDTO 已支持）
  if (query.overdueOnly) q.overdueOnly = true;
  if (query.blockedOnly) q.blockedOnly = true;
  if (query.riskOnly) q.riskOnly = true;
  if (query.type) q.type = query.type;
  if (query.parentId) q.parentId = numericParam(query.parentId);
  if (query.orderBy) {
    q.orderBy = query.orderBy;
    q.orderDir = query.orderDir === 'asc' ? 'asc' : 'desc';
  }
  if (query.dateRange) {
    q.dueStart = query.dateRange[0] ? `${query.dateRange[0]} 00:00:00` : undefined;
    q.dueEnd = query.dateRange[1] ? `${query.dateRange[1]} 23:59:59` : undefined;
  }
  return q;
}

/** 只放行纯数字 ID（后端 Long 字段），其余一律视为「未填」 */
function numericParam(v?: string | number | null): string | number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  return /^\d+$/.test(String(v)) ? v : undefined;
}

/* 用户 */

/**
 * 用户列表（真实后端 GET /admin/userselector/list），同时作为任务姓名映射的缓存来源。
 * 用 list 不用 tree：tree 按部门分组会漏掉 deptId 为空的用户；list 只按 status=0 过滤，配合大 pageSize 一次取全。
 * 空列表不写缓存：Mock 用户 id（u1..u8）与真实 userId 永不相等，写入会让 ensureUserNames 因「缓存非空」
 * 短路返回、失去重试机会；保持为空交给 userNameOf 回退「用户N」，下次进入面板仍会重新拉取。
 */
let userNameCache: Map<string, string> = new Map();

export async function fetchUsers(): Promise<ApiResult<UserInfo[]>> {
  let users: UserInfo[] = [];
  try {
    const res = await request<{ total: number; data: any[] }>({
      url: '/admin/userselector/list',
      method: 'get',
      // 后端为内存分页，默认 pageSize=20 会截断全员映射，故一次取满
      params: { pageNum: 1, pageSize: 1000 }
    });
    users = (res?.data || []).map(u => ({
      id: String(u.userId ?? u.id ?? ''),
      name: u.name || u.nickname || u.username || '',
      avatar: u.avatar,
      deptName: u.deptName,
      role: 'MEMBER' as const
    }));
  } catch {
    users = [];
  }
  if (users.length) {
    userNameCache = new Map(users.filter(u => u.id).map(u => [u.id, u.name]));
    return ok(users);
  }
  // 拉取失败/为空时返回空列表，不回退 Mock 用户：Mock id（u1..u8）一旦被选人组件当成候选项，
  // 会以 ownerId=u1 发给后端 Long 字段必然 400；空列表只会导致「暂时选不了人」。
  return ok([]);
}

/* 任务基础（真实后端：/oa/task/page、/oa/task/detail 等） */

/** 任务分页查询 */
export function fetchTaskPage(params: TaskQuery = {}): Promise<ApiResult<PageResult<Task>>> {
  return realCall(
    taskReq(
      request<{ records: any[]; total: number; current: number; size: number }>({
        url: '/oa/task/page',
        method: 'get',
        params: toQuery(params)
      })
    ).then(page => ({
      list: (page?.records || []).map(vo => mapTask(vo, id => userNameCache.get(id || '') || mockName(id))),
      total: page?.total ?? 0,
      page: page?.current ?? params.page ?? 1,
      pageSize: page?.size ?? params.pageSize ?? 50
    }))
  );
}

/** 姓名回退：无缓存时返回 ID 占位 */
function mockName(id?: string): string {
  return id ? `用户${id}` : '未分配';
}

/**
 * 确保 userId→姓名 映射已就绪（详情/汇报/检查事项等展示位共用一份缓存）。
 * 导出供跨模块复用，已加载则直接命中缓存，不产生重复请求。
 * 在途 Promise 由并发调用方共用，全站只发一次 /admin/userselector/list，且所有 await 方都在缓存写入后才继续；
 * 失败时清空在途标记以便下次重试（fetchUsers 内部已 try/catch，不会 reject）。
 */
let userNamesInflight: Promise<void> | null = null;

export async function ensureUserNames(): Promise<void> {
  if (userNameCache.size) return;
  if (!userNamesInflight) {
    userNamesInflight = (async () => {
      try {
        await fetchUsers();
      } finally {
        userNamesInflight = null;
      }
    })();
  }
  await userNamesInflight;
}

/** userId → 姓名（未命中缓存回退「用户N」，空值返回空串） */
export function userNameOf(id?: string | number | null): string {
  if (id == null || id === '') return '';
  return userNameCache.get(String(id)) || mockName(String(id));
}

/**
 * 后端 *_name 字段的显示口径统一。
 * 后端把登录名写入 collab_task_report.submitter_name / reviewer_name、collab_task_check_record.check_by_name，
 * 而基础信息用选人接口的昵称，同一人会在两个页签显示成两个名字；故优先用共享缓存昵称，未命中退回后端已存名字。
 */
export function displayName(id?: string | number | null, storedName?: string): string {
  if (id == null || id === '') return storedName || '';
  return userNameCache.get(String(id)) || storedName || mockName(String(id));
}

/**
 * 任务类请求：在响应被映射成前端模型之前，先保证 userId→姓名 缓存就绪。
 * mapTask 映射时按 ownerId 反查姓名，不预热则列表/看板/甘特首屏卡片退化成「用户1」；
 * 入参请求已发出、两者并发进行故不增加等待，缓存命中时 ensureUserNames 直接返回。
 */
async function taskReq<T>(p: Promise<T>): Promise<T> {
  await ensureUserNames();
  return p;
}

/** 任务详情 */
export function fetchTaskDetail(id: string): Promise<ApiResult<Task>> {
  return realCall(
    taskReq(request<any>({ url: `/oa/task/detail/${id}`, method: 'get' })).then(vo =>
      mapTask(vo, v => userNameCache.get(v || '') || mockName(v))
    )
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
    // 20261130：任务与模块的关系——保存关联业务，模块任务面板即可看到本任务
    bizType: input.bizType || undefined,
    bizId: numericParam(input.bizId),
    bizName: input.bizName || undefined,
    // 20261022-chenweihua：纯日期补全为 LocalDateTime 文本，避免后端解析 400（见 toBackendDt）
    planStart: toBackendDt(input.planStart),
    planEnd: toBackendDt(input.planEnd, true),
    estHours: input.estHours,
    // 20261206-chenweihua：项目任务表单并入后的「故事点」
    storyPoints: input.storyPoints,
    tags: input.tags,
    milestone: input.milestone,
    weight: input.weight,
    customFields: input.customFields,
    setId: input.setId ? Number(input.setId) : undefined
  };
  return strictCall(
    request<number>({ url: '/oa/task/create', method: 'post', data: dto }).then(id => mapTask({ ...dto, id })),
    '创建成功'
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
    // 20261130：模块关联随编辑更新（传空串 / null 即解绑）
    bizType: patch.bizType ?? undefined,
    bizId: patch.bizId === undefined ? undefined : numericParam(patch.bizId),
    bizName: patch.bizName ?? undefined,
    // 20261022-chenweihua：纯日期补全为 LocalDateTime 文本，避免后端解析 400（见 toBackendDt）
    planStart: toBackendDt(patch.planStart),
    planEnd: toBackendDt(patch.planEnd, true),
    estHours: patch.estHours,
    // 20261206-chenweihua：项目任务表单并入后的「故事点」
    storyPoints: patch.storyPoints,
    // 20261022-chenweihua：详情可输入项 + 多选关联（空数组=清空，后端 joinLong([])=null）
    actualStart: toBackendDt(patch.actualStart),
    actualEnd: toBackendDt(patch.actualEnd, true),
    actualHours: patch.actualHours,
    goalIds: patch.goalIds ? patch.goalIds.map(Number) : undefined,
    projectIds: patch.projectIds ? patch.projectIds.map(Number) : undefined,
    progress: patch.progress,
    customFields: patch.customFields,
    setId: patch.setId ? Number(patch.setId) : undefined,
    deadlineChangeReason: reason
  };
  return strictCall(
    request<void>({ url: '/oa/task/update', method: 'put', data: dto }).then(
      () => ({ ...mapTask({ id: Number(id), ...dto }), id }) as Task
    ),
    '更新成功'
  );
}

/** 删除（软删进回收站） */
export function deleteTask(id: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({ url: `/oa/task/delete/${id}`, method: 'delete' }).then(() => true),
    '已删除'
  );
}

/* 状态 / 进度 / 分配 */

/** 状态流转 */
export function updateTaskStatus(id: string, status: Task['status'], reason?: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({
      url: `/oa/task/status/${id}`,
      method: 'put',
      params: { status: STATUS_ENUM[status as string], reason }
    }).then(() => true),
    '状态已更新'
  );
}

/** 提交完成：进行中 → 待提交（后端 /oa/task/submit/{id}） */
export function submitTask(id: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({ url: `/oa/task/submit/${id}`, method: 'put' }).then(() => true),
    '已提交完成'
  );
}

/** 提交验收：待提交 → 待验收（后端 /oa/task/accept-submit/{id}，会通知创建人/负责人验收） */
export function submitTaskForAccept(id: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({ url: `/oa/task/accept-submit/${id}`, method: 'put' }).then(() => true),
    '已提交验收'
  );
}

/** 进度填报 */
export function updateTaskProgress(id: string, progress: number, note?: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({ url: `/oa/task/progress/${id}`, method: 'put', params: { progress } }).then(() => true),
    '进度已更新'
  );
}

/** 阻塞标记（后端无独立接口，复用更新接口写入阻塞说明） */
export function markBlocked(id: string, reason: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({ url: `/oa/task/update`, method: 'put', data: { id: Number(id), blockReason: reason } }).then(
      () => true
    ),
    '已标记阻塞'
  );
}

/** 分配负责人 */
export async function assignTask(id: string, assigneeId: string, reason?: string): Promise<ApiResult<boolean>> {
  // 这里必须预热：executorName 由前端取值后交后端原样写入操作日志，属持久数据，
  // 缓存未就绪会落库「用户1」这类占位名且日后刷新也纠正不了（缓存命中时零开销）。
  await ensureUserNames();
  return strictCall(
    request<void>({
      url: `/oa/task/assign/${id}`,
      method: 'put',
      params: { executorId: assigneeId, executorName: userNameCache.get(assigneeId) || mockName(assigneeId) }
    }).then(() => true),
    '分配成功'
  );
}

/** 复制任务 */
export function copyTask(id: string, withChildren = true): Promise<ApiResult<Task>> {
  return strictCall(
    request<number>({ url: `/oa/task/copy/${id}`, method: 'post', params: { withChildren } }).then(newId =>
      mapTask({ id: newId })
    ),
    '复制成功'
  );
}

/* 多视图（真实后端：/oa/task/view/list|kanban|gantt|tree） */

/** 列表视图数据 */
export function fetchViewList(params: TaskQuery = {}): Promise<ApiResult<Task[]>> {
  return realCall(
    taskReq(
      request<any>({
        url: '/oa/task/view/list',
        method: 'get',
        params: toQuery({ ...params, page: undefined, pageSize: undefined })
      })
    ).then((list: any[]) => (list || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v))))
  );
}

/** 看板视图：后端返回 [{code,name,tasks}]，前端按状态枚举聚合兼容 */
export function fetchViewKanban(params: TaskQuery = {}): Promise<ApiResult<Record<string, Task[]>>> {
  return realCall(
    taskReq(request<any>({ url: '/oa/task/view/kanban', method: 'get', params: toQuery(params) })).then(columns => {
      const grouped: Record<string, Task[]> = {};
      (columns || []).forEach((col: any) => {
        const key = STATUS_INT[col?.code] || String(col?.code || 'TODO');
        grouped[key] = (col?.tasks || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)));
      });
      return grouped;
    })
  );
}

/** 甘特图树（后端扁平 GanttTaskVO → 前端 GanttNode 树） */
export function fetchViewGantt(projectId?: string): Promise<ApiResult<GanttNode[]>> {
  return realCall(
    taskReq(request<any>({ url: '/oa/task/view/gantt', method: 'get', params: { projectId } })).then(list =>
      buildGanttTree(list || [])
    )
  );
}

/** 上下级结构树（真实后端：/oa/task/view/tree） */
export function fetchViewTree(): Promise<ApiResult<GanttNode[]>> {
  return realCall(
    taskReq(request<any>({ url: '/oa/task/view/tree', method: 'get' })).then(list => buildGanttTree(list || []))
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

/* 统计（真实后端：/oa/task/statistics） */

export function fetchStatistics(
  scope: 'global' | 'mine' | 'team' = 'global',
  days = 14
): Promise<ApiResult<TaskStatistics>> {
  const url = scope === 'mine' ? '/oa/task/statistics/my' : '/oa/task/statistics';
  return realCall(request<TaskStatistics>({ url, method: 'get', params: { days } }));
}

/** 团队成员总览（管理者工作台） */
export function fetchTeamOverview(): Promise<
  ApiResult<{ name: string; total: number; done: number; doing: number; overdue: number }[]>
> {
  return realCall(
    request<{ name: string; total: number; done: number; doing: number; overdue: number }[]>({
      url: '/oa/task/report/team-summary',
      method: 'get'
    })
  );
}

/* 子任务（任务分解，真实后端：/oa/task/children） */

/**
 * 任务分解：取某任务的直接子任务（collab_task.parent_id = taskId）。
 * /oa/task/page 不带 parentId 条件、树接口返回的 TaskTreeVO 缺分解所需完整字段，前端拉全量树再本地过滤
 * 既慢又会漏掉未挂上树的节点，故由后端按 parent_id 直查（走索引）。
 */
export function fetchSubTasks(taskId: string): Promise<ApiResult<Task[]>> {
  return realCall(
    taskReq(request<any[]>({ url: `/oa/task/children/${taskId}`, method: 'get' })).then(list =>
      (list || []).map(vo => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))
    )
  );
}

/* 事项（真实后端：/oa/task/checklist） */

/**
 * 后端 OaTaskCheckItemVO → 前端 CheckItem，按 VO 真实字段名（content/checked/sortOrder/assigneeId）完整映射。
 * 日期字段后端已格式化为 yyyy-MM-dd 字符串，仍过一道 toPickerDate 以兼容带时分秒的历史数据。
 */
function mapCheckItem(v: any, taskId: string): CheckItem {
  return {
    id: String(v.id),
    taskId: String(v.taskId ?? taskId),
    title: v.content || '',
    done: Number(v.checked) === 1,
    sort: Number(v.sortOrder ?? 0),
    assigneeId: v.assigneeId != null ? String(v.assigneeId) : undefined,
    dueDate: toPickerDate(v.dueDate),
    subTaskId: v.subTaskId != null ? String(v.subTaskId) : undefined,
    subTaskTitle: v.subTaskTitle || undefined,
    checkCycle: (v.checkCycle || 'ONCE') as CheckCycle,
    nextCheckDate: toPickerDate(v.nextCheckDate),
    // 20261120：新建人 id 透出，供面板控制「仅新建人可编辑」
    createBy: v.createBy === null || v.createBy === undefined ? undefined : String(v.createBy)
  };
}

export function fetchCheckItems(taskId: string): Promise<ApiResult<CheckItem[]>> {
  return realCall(
    request<any[]>({ url: `/oa/task/checklist/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map(v => mapCheckItem(v, taskId))
    )
  );
}

/**
 * 新建检查事项：opts.subTaskId 必传——后端不变式要求检查事项必须关联本任务的「直接子任务」，
 * 无子任务时拒绝创建；写接口走 strictCall，让该业务错误真实暴露，而不是回退 Mock 假装成功。
 */
export function addCheckItem(
  taskId: string,
  title: string,
  opts: Partial<Pick<CheckItemInput, 'subTaskId' | 'assigneeId' | 'dueDate' | 'checkCycle' | 'nextCheckDate'>> = {}
): Promise<ApiResult<CheckItem>> {
  return strictCall(
    request<number>({
      url: '/oa/task/checklist/add',
      method: 'post',
      data: {
        taskId: Number(taskId),
        content: title,
        subTaskId: opts.subTaskId ? Number(opts.subTaskId) : undefined,
        assigneeId: opts.assigneeId ? Number(opts.assigneeId) : undefined,
        checkCycle: opts.checkCycle,
        nextCheckDate: opts.nextCheckDate,
        dueDate: opts.dueDate
      }
    }).then(
      id =>
        ({
          id: String(id),
          taskId,
          title,
          done: false,
          sort: 0,
          assigneeId: opts.assigneeId,
          dueDate: opts.dueDate,
          subTaskId: opts.subTaskId,
          checkCycle: opts.checkCycle || 'ONCE',
          nextCheckDate: opts.nextCheckDate
        }) as CheckItem
    ),
    '已添加'
  );
}

/** 批量新建（整批共用一个子任务）：一次请求，避免 N 次往返 */
export function batchAddCheckItems(taskId: string, subTaskId: string, titles: string[]): Promise<ApiResult<boolean>> {
  const list = titles.map(t => t.trim()).filter(Boolean);
  return strictCall(
    request<void>({
      url: `/oa/task/checklist/batch/add/${taskId}`,
      method: 'post',
      params: { subTaskId: Number(subTaskId) },
      data: list
    }).then(() => true),
    '已添加'
  );
}

/** 更新/切换检查项：优先 toggle 状态，其余字段走 update */
export function updateCheckItem(id: string, patch: Partial<CheckItem>): Promise<ApiResult<boolean>> {
  if (patch.done !== undefined) {
    return strictCall(
      request<void>({ url: `/oa/task/checklist/toggle/${id}`, method: 'put', params: { isChecked: patch.done } }).then(
        () => true
      ),
      '已更新'
    );
  }
  // 20261120：编辑支持全部字段（后端仅新建人可编辑）。
  // 检查人/下次检查日/截止日为空时发 null 显式清空（后端显式 set 列）；子任务/周期非空才更新
  return strictCall(
    request<void>({
      url: `/oa/task/checklist/update/${id}`,
      method: 'put',
      data: {
        id: Number(id),
        content: patch.title,
        subTaskId: patch.subTaskId ? Number(patch.subTaskId) : undefined,
        assigneeId: patch.assigneeId ? Number(patch.assigneeId) : null,
        checkCycle: patch.checkCycle,
        nextCheckDate: patch.nextCheckDate ?? null,
        dueDate: patch.dueDate ?? null
      }
    }).then(() => true),
    '已更新'
  );
}

export function removeCheckItem(id: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({ url: `/oa/task/checklist/delete/${id}`, method: 'delete' }).then(() => true),
    '已删除'
  );
}

/** 后端 OaTaskCheckRecordVO → 前端 CheckRecord */
function mapCheckRecord(v: any): CheckRecord {
  return {
    id: String(v.id),
    checkItemId: String(v.checkItemId),
    taskId: String(v.taskId ?? ''),
    subTaskId: v.subTaskId != null ? String(v.subTaskId) : undefined,
    checkDate: toPickerDate(v.checkDate) || '',
    result: v.result || undefined,
    finished: Number(v.finished) === 1,
    checkBy: v.checkBy != null ? String(v.checkBy) : undefined,
    checkByName: displayName(v.checkBy, v.checkByName),
    createTime: v.createTime || ''
  };
}

/** 某检查事项的历史检查结果（按检查日倒序，后端已排序） */
export function fetchCheckRecords(checkItemId: string): Promise<ApiResult<CheckRecord[]>> {
  return realCall(
    taskReq(request<any[]>({ url: `/oa/task/checklist/record/list/${checkItemId}`, method: 'get' })).then(list =>
      (list || []).map(mapCheckRecord)
    )
  );
}

/**
 * 提交一次定时检查结果。
 * 后端会追加一条记录并把 nextCheckDate 按周期顺延（ONCE 则置空并置为已完成），
 * 因此调用方提交后必须重新拉取列表才能看到新的下次检查日。
 */
export function addCheckRecord(input: CheckRecordInput): Promise<ApiResult<string>> {
  return strictCall(
    request<number>({
      url: '/oa/task/checklist/record/add',
      method: 'post',
      data: {
        checkItemId: Number(input.checkItemId),
        checkDate: input.checkDate,
        result: input.result,
        finished: input.finished ? 1 : 0
      }
    }).then(id => String(id)),
    '检查结果已记录'
  );
}

/* 附件（真实后端：/oa/task/attachment）
 * 后端附件表存 fileName + fileUrl，fileUrl 由统一文件接口 /flowengine/file/upload 上传后返回，
 * 故上传走「两步法」：① 上传物理文件拿 url；② POST 元数据落 collab_task_attachment。
 */

/** 物理文件上传：20261123-chenweihua 改走统一入口，返回可直接访问的 fileHref */
async function uploadPhysicalFile(file: File): Promise<string> {
  // 任务附件与流程附件共用 workflow 目录口径，避免同一业务两套目录
  const info: any = await uploadFile(file, 'workflow');
  const href = info?.fileHref || '';
  if (!href) {
    throw new Error('上传成功但响应缺 fileHref');
  }
  return href;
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

/* 依赖（真实后端：/oa/task/predecessor|successor） */

export function fetchDependencies(taskId?: string): Promise<ApiResult<Dependency[]>> {
  // 无 taskId 返回空列表（未指定任务即无依赖）；甘特真实依赖由 /view/gantt 随节点下发。
  if (!taskId) return Promise.resolve(ok<Dependency[]>([]));
  return realCall(
    request<any>({ url: `/oa/task/predecessor/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.successorId ?? taskId),
        targetId: String(v.predecessorId),
        type: v.type || 'FS',
        lagDays: v.lagDays || 0
      }))
    )
  );
}

export function addDependency(
  taskId: string,
  targetId: string,
  type: Dependency['type'],
  lagDays = 0
): Promise<ApiResult<Dependency>> {
  return strictCall(
    request<number>({
      url: `/oa/task/predecessor/${taskId}`,
      method: 'post',
      params: { predecessorId: targetId, depType: type, lagDays }
    }).then(id => ({
      id: String(id ?? Math.random()),
      taskId,
      targetId,
      type,
      lagDays
    }))
  );
}

export function removeDependency(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/predecessor/${id}`, method: 'delete' }).then(() => true));
}

/* 评论（真实后端：/oa/task/comment） */

export function fetchComments(taskId: string): Promise<ApiResult<TaskComment[]>> {
  return realCall(
    taskReq(request<any>({ url: `/oa/task/comment/list/${taskId}`, method: 'get' })).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        parentId: v.parentId != null ? String(v.parentId) : undefined,
        content: v.content || v.comment || '',
        userId: v.userId != null ? String(v.userId) : '',
        userName: displayName(v.userId, v.userName),
        scope: v.scope === 'outer' ? 'EXTERNAL' : 'INTERNAL',
        createTime: v.createTime || '',
        likes: v.likeCount ?? 0,
        mentions: (v.atUsers || []).map((x: any) => ({ type: 'USER' as const, id: String(x) }))
      }))
    )
  );
}

export function addComment(
  taskId: string,
  content: string,
  payload?: { parentId?: string; scope?: TaskComment['scope']; mentions?: string[] }
): Promise<ApiResult<TaskComment>> {
  const parentId = payload?.parentId;
  const scope = payload?.scope ?? 'INTERNAL';
  const mentions = payload?.mentions ?? [];
  const dto = { taskId: Number(taskId), comment: content, userId: null as any, atUsers: mentions.map(Number) };
  const url = parentId ? `/oa/task/comment/reply/${parentId}` : '/oa/task/comment/create';
  return strictCall(
    request<number>({ url, method: 'post', data: dto }).then(id => ({
      id: String(id),
      taskId,
      parentId,
      content,
      userId: '',
      userName: '我',
      scope,
      createTime: '',
      likes: 0,
      mentions: mentions.map(uid => ({ type: 'USER' as const, id: uid }))
    }))
  );
}

export function likeComment(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/comment/like/${id}`, method: 'post' }).then(() => true));
}

/* 汇报（真实后端：/oa/task/report） */

/** 后端 reportType 兼容大小写（历史数据存 "daily"），未知值统一按自定义汇报展示 */
function toReportType(v?: string): ReportType {
  const key = String(v || '').toUpperCase();
  return (['DAILY', 'WEEKLY', 'MILESTONE', 'CUSTOM'] as ReportType[]).includes(key as ReportType)
    ? (key as ReportType)
    : 'CUSTOM';
}

/**
 * 富文本 → 单行摘要（列表「标题」列用）。
 * 后端汇报表没有 title 列，标题一律由正文首行推导，避免前后端两处存同一份内容而不同步。
 */
function plainSummary(html?: string): string {
  const text = String(html || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

/** 后端 OaTaskReportVO → 前端 TaskReport */
function mapReport(v: any): TaskReport {
  const submitterId = v.submitterId != null ? String(v.submitterId) : '';
  const finished = v.finished == null ? null : Number(v.finished) === 1 ? 1 : 0;
  return {
    id: String(v.id),
    taskId: String(v.taskId ?? v.orderId ?? ''),
    type: toReportType(v.reportType),
    title: plainSummary(v.content),
    content: v.content || '',
    submitterId,
    submitterName: displayName(submitterId, v.submitterName || v.reportUser?.name),
    submitTime: v.createDate || v.createTime || '',
    reviewed: Boolean(v.reviewed),
    reviewRemark: v.reviewComment,
    reviewUserId: v.reviewerId != null ? String(v.reviewerId) : undefined,
    likes: 0,
    reportCategory: v.reportCategory === 'OWNER' ? 'OWNER' : 'MEMBER',
    workItems: v.workItems || undefined,
    finished,
    finishProgress: v.finishProgress == null ? null : Number(v.finishProgress),
    actualHours: v.actualHours == null ? null : Number(v.actualHours),
    problems: v.problems || undefined,
    solutions: v.solutions || undefined,
    supports: v.supports || undefined,
    nextPlan: v.nextPlan || undefined,
    workDate: toPickerDate(v.workDate),
    reviewApproved: v.reviewApproved == null ? null : Boolean(v.reviewApproved),
    reviewerName: displayName(v.reviewerId, v.reviewerName) || undefined,
    reviewTime: v.reviewTime || undefined
  };
}

export function fetchReports(taskId?: string): Promise<ApiResult<TaskReport[]>> {
  const url = taskId ? `/oa/task/report/list/${taskId}` : '/oa/task/report/list';
  return realCall(taskReq(request<any[]>({ url, method: 'get' })).then(list => (list || []).map(mapReport)));
}

/**
 * 参与人提交完成情况汇报（后端归为 reportCategory=MEMBER，等负责人结项时逐条评价）。
 * 按后端 OaTaskReportCreateDTO 的 12 分量结构化上送（workItems/finished/finishProgress/actualHours/
 * problems/solutions/supports/nextPlan）；写接口走 strictCall，失败不伪装成功。
 */
export function submitReport(input: ReportInput): Promise<ApiResult<TaskReport>> {
  const dto = {
    taskId: Number(input.taskId),
    content: input.content,
    reportType: input.type || 'DAILY',
    workDate: input.workDate,
    workItems: input.workItems,
    finished: input.finished,
    finishProgress: input.finishProgress,
    actualHours: input.actualHours,
    problems: input.problems,
    solutions: input.solutions,
    supports: input.supports,
    nextPlan: input.nextPlan
  };
  return strictCall(
    request<number>({ url: '/oa/task/report/create', method: 'post', data: dto }).then(
      id => mapReport({ ...dto, id, submitterName: '我', createDate: '' }) as TaskReport
    ),
    '汇报已提交'
  );
}

/** 更新已有汇报（负责人退回后参与人修改，走同一 12 分量 DTO） */
export function updateReport(id: string, input: ReportInput): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({
      url: `/oa/task/report/update/${id}`,
      method: 'put',
      data: {
        taskId: Number(input.taskId),
        content: input.content,
        reportType: input.type || 'DAILY',
        workDate: input.workDate,
        workItems: input.workItems,
        finished: input.finished,
        finishProgress: input.finishProgress,
        actualHours: input.actualHours,
        problems: input.problems,
        solutions: input.solutions,
        supports: input.supports,
        nextPlan: input.nextPlan
      }
    }).then(() => true),
    '汇报已更新'
  );
}

/** 负责人评价单条汇报（approved=是否认可）；后端 DTO 要求 reviewComment + approved 两个字段，缺一即参数非法 */
export function reviewReport(id: string, remark: string, approved = true): Promise<ApiResult<boolean>> {
  return strictCall(
    request<void>({
      url: `/oa/task/report/review/${id}`,
      method: 'put',
      data: { reviewComment: remark, approved }
    }).then(() => true),
    '批阅完成'
  );
}

/** 汇报「整改要求」一键转检查项（后端同样要求 subTaskId 必传） */
export function convertReportToCheckItem(
  reportId: string,
  content: string,
  subTaskId: string
): Promise<ApiResult<string>> {
  return strictCall(
    request<number>({
      url: `/oa/task/report/convert/${reportId}/checklist`,
      method: 'post',
      params: { content, subTaskId: Number(subTaskId) }
    }).then(id => String(id)),
    '整改要求已转为检查项'
  );
}

/**
 * 成员汇报统计：是否有汇报、汇报了几次、是否完成、是否超时、还有几条未评价。
 * 全部由后端按 collab_task_report 聚合 + collab_task 到期时间推导，前端不再自行数数。
 */
export function fetchReportStats(taskId: string): Promise<ApiResult<MemberReportStat[]>> {
  return realCall(
    taskReq(request<any[]>({ url: `/oa/task/report/stats/${taskId}`, method: 'get' })).then(list =>
      (list || []).map((v: any) => ({
        userId: String(v.userId ?? ''),
        userName: displayName(v.userId, v.userName),
        role: v.role === 'OWNER' ? ('OWNER' as const) : ('PARTICIPANT' as const),
        reportCount: Number(v.reportCount ?? 0),
        lastReportTime: v.lastReportTime || undefined,
        finished: v.finished == null ? null : Number(v.finished) === 1 ? 1 : 0,
        finishProgress: v.finishProgress == null ? null : Number(v.finishProgress),
        overdue: Boolean(v.overdue),
        unreviewedCount: Number(v.unreviewedCount ?? 0)
      }))
    )
  );
}

/**
 * 负责人结项汇报：汇报内容 + 逐条认可评价 + 标记完成，一步提交。
 * 后端有硬门槛：存在未评价的参与人汇报时直接拒绝，故前端也应在按钮上先拦住并给出提示。
 */
export function submitClosingReport(input: ClosingReportInput): Promise<ApiResult<string>> {
  return strictCall(
    request<number>({
      url: '/oa/task/report/closing',
      method: 'post',
      data: {
        taskId: Number(input.taskId),
        content: input.content,
        finished: input.finished,
        // 后端 OaTaskClosingReportDTO 的分量名是 progress（区别于汇报本体的 finishProgress），
        // 这里必须按后端字段发送，否则 record 反序列化后 progress 为 null、完成百分比丢失。
        progress: input.finishProgress,
        reviews: input.reviews.map(r => ({
          reportId: Number(r.reportId),
          approved: r.approved,
          reviewComment: r.reviewComment
        }))
      }
    }).then(id => String(id)),
    input.finished === 1 ? '任务已结项' : '结项汇报已提交'
  );
}

/* 验收（真实后端：/oa/task/acceptance） */

export function fetchAcceptances(taskId: string): Promise<ApiResult<Acceptance[]>> {
  return realCall(
    taskReq(request<any>({ url: `/oa/task/acceptance/list/${taskId}`, method: 'get' })).then(list =>
      (list || []).map((v: any) => mapAcceptance(v, taskId))
    )
  );
}

export function submitAcceptance(
  taskId: string,
  input: Omit<Acceptance, 'id' | 'taskId' | 'acceptorId' | 'acceptorName' | 'acceptTime'>
): Promise<ApiResult<Acceptance>> {
  return strictCall(
    (async () => {
      // 先创建验收单（mode 小写 + acceptanceItems 明细），再按验收结果 approve/reject 落定；
      // 后端校验明细不能为空，故不能只发 {taskId,result,comment}。
      const id = await request<number>({
        url: '/oa/task/acceptance/create',
        method: 'post',
        data: {
          taskId: Number(taskId),
          mode: input.method.toLowerCase(),
          acceptanceItems: input.items.map(i => i.name)
        }
      });
      if (input.result === 'REJECT') {
        await request({
          url: `/oa/task/acceptance/reject/${id}`,
          method: 'put',
          params: { reason: input.rejectReason || input.comment || '验收驳回' }
        });
      } else {
        await request({
          url: `/oa/task/acceptance/approve/${id}`,
          method: 'put',
          params: { score: input.scores.total, comment: input.comment || '验收通过' }
        });
      }
      return { ...input, id: String(id), taskId, acceptorId: '', acceptorName: '我', acceptTime: '' };
    })()
  );
}

/** 后端验收 VO → 前端 Acceptance（缺省字段给安全默认值） */
function mapAcceptance(v: any, taskId: string): Acceptance {
  // 20261120-chenweihua 后端 VO 口径：mode 小写、result 0待验收1通过2驳回、
  // score 为综合分（无分项）、acceptanceItems 字符串明细、approveTime 验收时间
  let result: Acceptance['result'] = 'PENDING';
  if (v.result === 1) result = 'PASS';
  else if (v.result === 2) result = 'REJECT';
  return {
    id: String(v.id),
    taskId: String(v.taskId ?? taskId),
    method: String(v.mode || 'single').toUpperCase() as Acceptance['method'],
    result,
    rejectReason: result === 'REJECT' ? v.comment : undefined,
    items: (v.acceptanceItems || []).map((name: string) => ({ name, passed: result === 'PASS' })),
    scores: { quality: 0, timeliness: 0, cost: 0, total: v.score ?? 0 },
    comment: v.comment,
    acceptorId: String(v.approverId ?? ''),
    acceptorName: displayName(v.approverId, v.approverName),
    acceptTime: v.approveTime || v.createTime || ''
  };
}

/* 日志 / 风险 / 通知 */

export function fetchTaskLogs(taskId?: string): Promise<ApiResult<TaskLog[]>> {
  const url = taskId ? `/oa/task/log/task/${taskId}` : '/oa/task/log/list';
  return realCall(
    taskReq(request<any>({ url, method: 'get' })).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? ''),
        // 后端日志 VO 的字段是 actionType/actionDesc/beforeValue/afterValue（见 OaTaskLogVO），
        // actionDesc 为中文动作描述，直接用作展示文案，actionType 兜底。
        action: v.actionDesc || v.actionType || '',
        operatorId: String(v.operatorId ?? v.createBy ?? ''),
        operatorName: displayName(v.operatorId ?? v.createBy, v.operatorName),
        createTime: v.createTime || '',
        before: v.beforeValue,
        after: v.afterValue,
        reason: v.reason
      }))
    )
  );
}

export function fetchRiskEvents(taskId?: string): Promise<ApiResult<RiskEvent[]>> {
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
    )
  );
}

export function urgeTask(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/risk/urge/${id}`, method: 'post' }).then(() => true));
}

export function handleRisk(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/risk/resolve/${id}`, method: 'put' }).then(() => true));
}

export function fetchNotifies(): Promise<ApiResult<NotifyItem[]>> {
  return realCall(
    request<any>({ url: '/oa/task/notify/list', method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: v.taskId !== null && v.taskId !== undefined ? String(v.taskId) : undefined,
        title: v.title || '',
        content: v.content || '',
        level: v.level === 'STRONG' ? 'STRONG' : 'NORMAL',
        read: Boolean(v.read),
        createTime: v.createTime || ''
      }))
    )
  );
}

export function markNotifyRead(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/notify/read/${id}`, method: 'put' }).then(() => true));
}

/* 分享（真实后端：/oa/task/share） */

export function fetchShares(taskId?: string): Promise<ApiResult<ShareLink[]>> {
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
    )
  );
}

export function createShare(
  taskId: string,
  input: { perm: ShareLink['perm']; password?: string; expireAt?: string; watermark?: boolean }
): Promise<ApiResult<ShareLink>> {
  return strictCall(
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
    }))
  );
}

export function revokeShare(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/share/revoke/${id}`, method: 'delete' }).then(() => true));
}

/* 工时 / 成本 / 关联 */

export function fetchWorklogs(taskId: string): Promise<ApiResult<Worklog[]>> {
  return realCall(
    taskReq(request<any>({ url: `/oa/task/worklog/list/${taskId}`, method: 'get' })).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        userId: String(v.userId ?? ''),
        userName: displayName(v.userId, v.userName),
        workDate: v.workDate || '',
        hours: v.hours ?? 0,
        note: v.note || '',
        status: v.status || 'DRAFT'
      }))
    )
  );
}

export function addWorklog(
  taskId: string,
  input: Pick<Worklog, 'workDate' | 'hours' | 'note'>
): Promise<ApiResult<Worklog>> {
  return strictCall(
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
    }))
  );
}

export function fetchCosts(taskId: string): Promise<ApiResult<CostItem[]>> {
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
    )
  );
}

export function addCost(
  taskId: string,
  input: Pick<CostItem, 'type' | 'name' | 'estCost' | 'actualCost'>
): Promise<ApiResult<CostItem>> {
  return strictCall(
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
    }))
  );
}

export function fetchRelations(taskId: string): Promise<ApiResult<TaskRelation[]>> {
  return realCall(
    request<any>({ url: '/oa/task/relation/list', method: 'get', params: { taskId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        // 后端 OaTaskRelationVO 字段是 targetTaskId / relationType，此处兼容旧的 targetId / type
        targetId: v.targetTaskId != null ? String(v.targetTaskId) : v.targetId != null ? String(v.targetId) : undefined,
        targetTitle: v.targetTitle || undefined,
        type: (v.relationType || v.type || 'REFERENCE').toUpperCase(),
        refType: v.refType,
        refNo: v.refNo
      }))
    )
  );
}

/**
 * 新增任务关联（任务 → 任务）：「相关任务」无独立主表字段，统一落到 collab_task_relation，relationType 用 reference。
 * 写接口走 strictCall，失败直接上抛，避免「提示已保存、关联却没落库」。
 */
export function createTaskRelation(taskId: string, targetTaskId: string): Promise<ApiResult<number>> {
  return strictCall(
    request<number>({
      url: '/oa/task/relation/create',
      method: 'post',
      data: {
        createTaskId: Number(taskId),
        targetTaskId: Number(targetTaskId),
        targetType: 'task',
        relationType: 'reference'
      }
    }),
    '关联成功'
  );
}

/** 解除任务关联（把「相关任务」切空或换成其它任务时调用） */
export function deleteTaskRelation(relationId: string): Promise<ApiResult<void>> {
  return strictCall(request<void>({ url: `/oa/task/relation/delete/${relationId}`, method: 'delete' }), '已解除关联');
}

export function fetchProgressLogs(taskId: string): Promise<ApiResult<ProgressLog[]>> {
  return realCall(
    taskReq(request<any>({ url: `/oa/task/log/task/${taskId}`, method: 'get' })).then(list =>
      (list || [])
        .filter((v: any) => v.progress != null)
        .map((v: any) => ({
          id: String(v.id),
          taskId: String(v.taskId ?? taskId),
          progress: v.progress ?? 0,
          note: v.note || v.action || '',
          userId: String(v.operatorId ?? ''),
          userName: displayName(v.operatorId, v.operatorName),
          createTime: v.createTime || ''
        }))
    )
  );
}

/* 回收站（真实后端：/oa/task/recycle） */

export function fetchRecycleList(): Promise<ApiResult<Task[]>> {
  return realCall(
    taskReq(request<any>({ url: '/oa/task/recycle/page', method: 'get' })).then(page =>
      (page?.records || page || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))
    )
  );
}

export function restoreTask(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/recycle/restore/${id}`, method: 'put' }).then(() => true));
}

export function purgeTask(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<void>({ url: `/oa/task/recycle/delete/${id}`, method: 'delete' }).then(() => true));
}

/* 工时审批 / 阅读回执（P1-07 / P1-06） */

/** 工时审批通过 */
export function approveWorklog(id: string, comment?: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({ url: `/oa/task/worklog/approve/${id}`, method: 'put', params: { comment } }).then(() => true),
    '工时已通过'
  );
}

/** 工时审批驳回 */
export function rejectWorklog(id: string, comment?: string): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({ url: `/oa/task/worklog/reject/${id}`, method: 'put', params: { comment } }).then(() => true),
    '工时已驳回'
  );
}

/** 按人阅读回执清单 */
export function fetchReadReceipts(
  taskId: string
): Promise<ApiResult<{ userId: string; readFlag: number; readTime?: string }[]>> {
  return strictCall(
    request<any>({ url: `/oa/task/read/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        userId: String(v.userId ?? ''),
        readFlag: v.readFlag ?? 0,
        readTime: v.readTime || undefined
      }))
    )
  );
}

/** 标记任务已读（按人回执） */
export function markTaskRead(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/read/${id}`, method: 'put' }).then(() => true));
}

/** 个人提醒规则（P1-14：服务端持久化，提醒引擎消费 advanceDays/免打扰/合并） */
export interface NotifyRule {
  ruleId?: string;
  advanceDays: number;
  mergeFlag: number;
  enabled: number;
  dndStart?: string;
  dndEnd?: string;
}

export function fetchNotifyRules(): Promise<ApiResult<NotifyRule[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/notify/rule/list', method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        ruleId: v.id === null || v.id === undefined ? undefined : String(v.id),
        advanceDays: v.advanceDays ?? 3,
        mergeFlag: v.mergeFlag ?? 1,
        enabled: v.enabled ?? 1,
        dndStart: v.dndStart || undefined,
        dndEnd: v.dndEnd || undefined
      }))
    )
  );
}

export function saveNotifyRule(rule: NotifyRule): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({
      url: '/oa/task/notify/rule/save',
      method: 'post',
      data: {
        ruleId: rule.ruleId ? Number(rule.ruleId) : null,
        channel: 'system',
        advanceDays: rule.advanceDays,
        mergeFlag: rule.mergeFlag,
        enabled: rule.enabled,
        dndStart: rule.dndStart || null,
        dndEnd: rule.dndEnd || null
      }
    }).then(() => true),
    '提醒规则已保存'
  );
}

/* 权限作用域（P0-03/04：服务端下发，替代前端本地角色矩阵） */

/** 当前用户的任务权限作用域（角色/数据范围/评论范围）；失败上抛，调用方按最低权限兜底 */
export function fetchTaskPermScope(): Promise<ApiResult<TaskPermScope>> {
  return strictCall(
    request<any>({ url: '/oa/task/perm/scope', method: 'get' }).then(v => ({
      userId: String(v.userId ?? ''),
      role: (v.role === 'SYSTEM' || v.role === 'LEADER' ? v.role : 'MEMBER') as TaskPermScope['role'],
      dataScope: (['all', 'dept', 'deptAndChild', 'custom'].includes(v.dataScope)
        ? v.dataScope
        : 'self') as TaskPermScope['dataScope'],
      visibleFields: v.visibleFields || [],
      commentScope: (v.commentScope === 'all' ? 'all' : 'self') as TaskPermScope['commentScope']
    }))
  );
}

/* 批量操作（P0-13：服务端单事务原子批量，替代前端逐条循环） */

/** 批量改状态：后端 /status/batch 单事务，任一失败整体回滚 */
export function batchUpdateTaskStatus(ids: string[], status: Task['status']): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({
      url: '/oa/task/status/batch',
      method: 'put',
      params: { status: STATUS_ENUM[status as string] },
      data: ids.map(Number)
    }).then(() => true),
    '批量状态已更新'
  );
}

/** 批量删除（软删进回收站）：后端 /delete/batch 单事务 */
export function batchDeleteTasks(ids: string[]): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({ url: '/oa/task/delete/batch', method: 'delete', data: ids.map(Number) }).then(() => true),
    '批量删除成功'
  );
}
/* M3 企业级深度 API（P2-01~P2-15 / P3-08） */

const mapId = (v: any) => ({ ...v, id: v.id !== null && v.id !== undefined ? String(v.id) : undefined });

// 自定义字段（P2-01）
export function fetchFieldDefs(projectId?: string): Promise<ApiResult<TaskFieldDef[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/config/field/list', method: 'get', params: { projectId } }).then(list =>
      (list || []).map((v: any) => ({
        ...mapId(v),
        projectId: v.projectId !== null && v.projectId !== undefined ? String(v.projectId) : undefined
      }))
    )
  );
}

export function saveFieldDef(def: TaskFieldDef): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/config/field/save',
      method: 'post',
      data: { ...def, id: def.id ? Number(def.id) : null, projectId: def.projectId ? Number(def.projectId) : null }
    }).then(String)
  );
}

export function deleteFieldDef(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/config/field/${id}`, method: 'delete' }).then(() => true));
}

// 状态工作流（P2-02）
export function fetchStatusConfig(projectId?: string): Promise<ApiResult<TaskStatusConfig[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/config/status/list', method: 'get', params: { projectId } }).then(list =>
      (list || []).map((v: any) => ({ ...mapId(v), projectId: String(v.projectId ?? '0') }))
    )
  );
}

export function fetchNextStatuses(projectId: string | undefined, from: number): Promise<ApiResult<number[]>> {
  return strictCall(request<any>({ url: '/oa/task/config/status/next', method: 'get', params: { projectId, from } }));
}

export function saveStatusConfig(configs: TaskStatusConfig[]): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({
      url: '/oa/task/config/status/save',
      method: 'post',
      data: configs.map(c => ({ ...c, id: null, projectId: c.projectId ? Number(c.projectId) : 0 }))
    }).then(() => true)
  );
}

// 标签字典（P2-05）
export function fetchTags(): Promise<ApiResult<TaskTag[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/config/tag/list', method: 'get' }).then(list => (list || []).map(mapId))
  );
}

export function saveTag(tag: TaskTag): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/config/tag/save',
      method: 'post',
      data: { ...tag, id: tag.id ? Number(tag.id) : null }
    }).then(String)
  );
}

export function deleteTag(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/config/tag/${id}`, method: 'delete' }).then(() => true));
}

export function tagTask(taskId: string, tagIds: string[]): Promise<ApiResult<boolean>> {
  return strictCall(
    request<unknown>({ url: `/oa/task/config/tag/task/${taskId}`, method: 'post', data: tagIds.map(Number) }).then(
      () => true
    )
  );
}

export function fetchTaskTags(taskId: string): Promise<ApiResult<string[]>> {
  return strictCall(
    request<any>({ url: `/oa/task/config/tag/task/${taskId}`, method: 'get' }).then(list => (list || []).map(String))
  );
}

// 任务集（P2-06）
export function fetchTaskSets(projectId?: string): Promise<ApiResult<TaskSet[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/config/set/list', method: 'get', params: { projectId } }).then(list =>
      (list || []).map((v: any) => ({ ...mapId(v), projectId: String(v.projectId) }))
    )
  );
}

export function saveTaskSet(set: TaskSet): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/config/set/save',
      method: 'post',
      data: { ...set, id: set.id ? Number(set.id) : null, projectId: Number(set.projectId) }
    }).then(String)
  );
}

export function deleteTaskSet(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/config/set/${id}`, method: 'delete' }).then(() => true));
}

// 保存视图（P3-08）
export function fetchSavedViews(): Promise<ApiResult<TaskSavedView[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/config/view/list', method: 'get' }).then(list => (list || []).map(mapId))
  );
}

export function saveSavedView(view: TaskSavedView): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/config/view/save',
      method: 'post',
      data: { ...view, id: view.id ? Number(view.id) : null }
    }).then(String)
  );
}

export function deleteSavedView(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/config/view/${id}`, method: 'delete' }).then(() => true));
}

// 模板（P2-03）
export function fetchTemplates(projectId?: string): Promise<ApiResult<TaskTemplate[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/template/list', method: 'get', params: { projectId } }).then(list =>
      (list || []).map((v: any) => ({
        ...mapId(v),
        projectId: v.projectId !== null && v.projectId !== undefined ? String(v.projectId) : undefined
      }))
    )
  );
}

export function saveTemplateFromTask(taskId: string, name: string, description?: string): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: `/oa/task/template/save-from-task/${taskId}`,
      method: 'post',
      params: { name, description }
    }).then(String)
  );
}

export function instantiateTemplate(id: string): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({ url: `/oa/task/template/instantiate/${id}`, method: 'post' }).then(String),
    '已从模板创建任务'
  );
}

export function deleteTemplate(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/template/${id}`, method: 'delete' }).then(() => true));
}

// 度量（P2-10）
export function fetchBurndown(
  projectId?: string,
  days = 30
): Promise<ApiResult<{ date: string; remaining: number; remainingHours: number }[]>> {
  return strictCall(request<any>({ url: '/oa/task/metric/burndown', method: 'get', params: { projectId, days } }));
}

export function fetchCumulativeFlow(
  projectId?: string,
  days = 30
): Promise<ApiResult<{ date: string; done: number; inProgress: number; overdue: number; other: number }[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/metric/cumulative-flow', method: 'get', params: { projectId, days } })
  );
}

export function fetchCycleTime(
  projectId?: string
): Promise<ApiResult<{ count: number; avgDays: number; maxDays: number }>> {
  return strictCall(request<any>({ url: '/oa/task/metric/cycle-time', method: 'get', params: { projectId } }));
}

export function fetchOverdueDistribution(
  projectId?: string
): Promise<ApiResult<{ total: number; byOwner: Record<string, number>; byProject: Record<string, number> }>> {
  return strictCall(
    request<any>({ url: '/oa/task/metric/overdue-distribution', method: 'get', params: { projectId } })
  );
}

// 自动化（P2-12）
export function fetchAutomations(projectId?: string): Promise<ApiResult<TaskAutomation[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/automation/list', method: 'get', params: { projectId } }).then(list =>
      (list || []).map((v: any) => ({
        ...mapId(v),
        projectId: v.projectId !== null && v.projectId !== undefined ? String(v.projectId) : undefined
      }))
    )
  );
}

export function saveAutomation(rule: TaskAutomation): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/automation/save',
      method: 'post',
      data: { ...rule, id: rule.id ? Number(rule.id) : null, projectId: rule.projectId ? Number(rule.projectId) : null }
    }).then(String)
  );
}

export function deleteAutomation(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/automation/${id}`, method: 'delete' }).then(() => true));
}

export function fetchAutomationLogs(
  ruleId?: string,
  limit = 50
): Promise<
  ApiResult<{ id: string; ruleId: string; taskId: string; result: string; message?: string; createTime: string }[]>
> {
  return strictCall(
    request<any>({ url: '/oa/task/automation/logs', method: 'get', params: { ruleId, limit } }).then(list =>
      (list || []).map((v: any) => ({
        ...v,
        id: String(v.id),
        ruleId: String(v.ruleId),
        taskId: v.taskId !== null && v.taskId !== undefined ? String(v.taskId) : ''
      }))
    )
  );
}

// 收集表单（P2-15）
export function fetchForms(): Promise<ApiResult<TaskForm[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/config/form/list', method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        ...mapId(v),
        projectId: v.projectId !== null && v.projectId !== undefined ? String(v.projectId) : undefined
      }))
    )
  );
}

export function saveForm(form: TaskForm): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/config/form/save',
      method: 'post',
      data: { ...form, id: form.id ? Number(form.id) : null, projectId: form.projectId ? Number(form.projectId) : null }
    }).then(String)
  );
}

export function deleteForm(id: string): Promise<ApiResult<boolean>> {
  return strictCall(request<unknown>({ url: `/oa/task/config/form/${id}`, method: 'delete' }).then(() => true));
}

// 全文检索（P2-13）
export function searchTasks(keyword: string, limit = 30): Promise<ApiResult<Task[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/search', method: 'get', params: { keyword, limit } }).then(list =>
      (list || []).map((v: any) => mapTask(v))
    )
  );
}

// Excel（P2-04）：导出/模板走浏览器下载，导入走 multipart
export function taskExcelExportUrl(query: TaskQuery = {}): string {
  const q = toQuery(query);
  const params = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => {
    if (v !== undefined && v !== null) params.set(k, String(v));
  });
  return `/oa/task/excel/export?${params.toString()}`;
}

export const TASK_EXCEL_TEMPLATE_URL = '/oa/task/excel/template';

/** 导出 Excel（blob 下载，携带鉴权头；P2-04） */
export function downloadTaskExcel(query: TaskQuery = {}): Promise<Blob> {
  return request<Blob>({ url: '/oa/task/excel/export', method: 'get', params: toQuery(query), responseType: 'blob' });
}

/** 下载导入模板（blob） */
export function downloadTaskTemplate(): Promise<Blob> {
  return request<Blob>({ url: TASK_EXCEL_TEMPLATE_URL, method: 'get', responseType: 'blob' });
}

/** 触发浏览器下载 */
export function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function importTaskExcel(
  file: File
): Promise<ApiResult<{ total: number; success: number; failed: number; errors: { row: number; message: string }[] }>> {
  // 20261126-chenweihua：上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append('file', file);
  return strictCall(
    request<any>({
      url: '/oa/task/excel/import',
      method: 'post',
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  );
}
// 基线（P2-07）

export function fetchBaselines(projectId?: string): Promise<ApiResult<TaskBaseline[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/baseline/list', method: 'get', params: { projectId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        name: v.name,
        projectId: v.projectId !== null && v.projectId !== undefined ? String(v.projectId) : undefined,
        version: v.version,
        isCurrent: v.isCurrent,
        createTime: v.createTime
      }))
    )
  );
}

export function saveBaseline(name: string, projectId?: string): Promise<ApiResult<string>> {
  return strictCall(
    request<any>({
      url: '/oa/task/baseline/save',
      method: 'post',
      data: { name, projectId: projectId ? Number(projectId) : null }
    }).then(String),
    '基线已保存'
  );
}

export function fetchBaselineItems(id: string): Promise<ApiResult<TaskBaselineItem[]>> {
  return strictCall(
    request<any>({ url: `/oa/task/baseline/items/${id}`, method: 'get' }).then(list =>
      (list || []).map((v: any) => ({
        taskId: String(v.taskId),
        taskNo: v.taskNo,
        title: v.title,
        planStart: v.planStart ? String(v.planStart).slice(0, 10) : undefined,
        planEnd: v.planEnd ? String(v.planEnd).slice(0, 10) : undefined,
        progress: v.progress,
        status: v.status
      }))
    )
  );
}

export function compareBaselines(baseId: string, targetId: string): Promise<ApiResult<Record<string, unknown>[]>> {
  return strictCall(request<any>({ url: '/oa/task/baseline/compare', method: 'get', params: { baseId, targetId } }));
}


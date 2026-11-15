/**
 * 协同任务管理系统 - API 层（阶段二：对接真实后端）
 *
 * 设计说明（§13.4 Mock-First → 20261115 生产化收口，优化清单 P0-01/02）：
 * - 全部函数对接真实后端 /oa/task/* 接口（对应 §2.5 后端现状盘点）；
 * - 请求失败（未实现/网络异常/鉴权失败）一律上抛：全局拦截器报错 + 调用方空态，
 *   不再静默回退内存 Mock——旧兜底会在后端故障时展示「张伟/李娜」假任务且无提示，
 *   用户无法信任界面任何数字（写接口兜底更是「提示成功但库里没有」的假成功）；
 * - 演示数据仅当 .env 显式配置 VITE_COLLAB_TASK_DEMO=true 时启用（默认关闭）；
 * - 后端 VO 与前端模型存在字段差异，由下方映射层统一转换（状态/优先级整数→枚举、
 *   ownerId→assigneeId、MyBatis-Plus 分页 records/total→ 前端 list/total、人名 ID→展示名等）。
 */
import { request as flatRequest } from '@/service/request';
import { getAuthorization } from '@/service/request/shared';
import * as mock from '@/views/collab-task/mock/store';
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

/** 演示模式：仅 .env 显式 VITE_COLLAB_TASK_DEMO=true 启用（默认关闭，生产构建恒 false） */
const USE_MOCK = import.meta.env.VITE_COLLAB_TASK_DEMO === 'true';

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
  assertNoMockId(config);
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/**
 * 任务接口 URL 中允许出现的静态片段（其余非数字片段一律视为 ID）。
 * 取自本文件用到的全部 /oa/task/* 模板，新增接口时若引入了新的静态片段，
 * 需要同步登记，否则该接口会被假 ID 闸门误拦。
 */
const TASK_URL_STATIC_SEGMENTS = new Set([
  'acceptance',
  'add',
  'assign',
  'attachment',
  'batch',
  'checklist',
  'children',
  'closing',
  'comment',
  'convert',
  'copy',
  'cost',
  'create',
  'delete',
  'detail',
  'gantt',
  'kanban',
  'like',
  'list',
  'log',
  'no',
  'notify',
  'oa',
  'page',
  'predecessor',
  'progress',
  'read',
  'record',
  'recycle',
  'relation',
  'report',
  'resolve',
  'restore',
  'revoke',
  'review',
  'risk',
  'share',
  'stats',
  'status',
  'task',
  'team-summary',
  'toggle',
  'tree',
  'urge',
  'update',
  'upload',
  'view',
  'worklog'
]);

/**
 * 假 ID 闸门：请求既没被 Mock 拦住、又带着演示数据的 ID 时，直接本地失败。
 *
 * 为什么放在这一层：模块里近 80 个接口都从这里出去，逐个函数加判断既啰嗦又容易漏；
 * 而「Mock 列表 → 点开详情 → 请求 t211」这条链路正是后台报错刷屏的来源
 * （/oa/task/detail/t211、/oa/task/log/task/t211、/oa/task/children/t211…）。
 * 放在唯一出口后行为也自然：读接口抛错 → realCall 回退 Mock，页面照常显示；
 * 写接口抛错 → strictCall 上抛，用户看到明确提示，而不是「提示成功但库里没有」。
 *
 * 判据是「URL 路径里出现非数字、且不在静态片段白名单里的段」：
 * Mock 数据集的任务 ID 有两种形态——种子数据的 t1/t211/u1，以及运行时生成的 m1mf3k2j，
 * 只有按「白名单外非数字」来判才能两种都拦住；后端主键是 bigint，天然只有数字。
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

/**
 * 前端状态枚举 → 后端状态整数（供跨模块复用）
 *
 * 20261108-chenweihua：超级表单实例的「任务」tab 复用了任务列表页的查询条，
 * 筛选条件要原样交给后端做 SQL 过滤，而数据库 collab_task.status 存的是整数。
 * 这份映射只此一份，别处再写一遍必然对不上。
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

/**
 * 读请求通道：失败原样上抛（全局拦截器报错 + 调用方空态），绝不回退 Mock。
 * 20261115-chenweihua P0-01：原 catch→mockFn 的静默兜底已移除，理由见文件头。
 * mockFn 仅在显式演示模式（USE_MOCK）下消费。
 */
async function realCall<T>(promise: Promise<T>, mockFn: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  // 20261023-chenweihua 为什么先等姓名缓存：读接口的返回几乎都要把后端 userId 反查成姓名
  // （mapTask / mapReport / mapCheckRecord / 汇报统计…），而这份缓存原先只在详情面板挂载时按需拉取，
  // 列表首屏必然早于它完成，于是看板卡片上出现「用户1」。放在这个唯一出口处统一预热：
  // 入参 promise 已由调用方创建、请求已并发发出，故不会额外增加一帧等待；缓存命中时这里等同于
  // 已完成的 Promise，全站只会真正发出一次 /admin/userselector/list。fetchUsers 自身不走 realCall，
  // 不存在递归；其内部已 try/catch，绝不会 reject，因此预热失败也不会影响本请求。
  await ensureUserNames();
  if (USE_MOCK) return mockFn();
  return ok(await promise);
}

/**
 * 严格请求：失败直接上抛，绝不回退 Mock —— 所有写接口（新建/更新/删除/状态/进度/转派）必须走这里。
 *
 * 为什么：`realCall` 的兜底对读接口只是「少点数据」，对写接口却是「说谎」：
 * 后端 400/401/403/500 时它返回 Mock 里的一条假任务，调用方照常提示「任务已创建」，
 * 而库里根本没有这条记录；紧接着列表按真实后端刷新，用户就看到「新建完列表反而没数据」
 * 这种无法自查的假象。去掉兜底后失败会原样上抛，由全局拦截器 `showErrorMsg` 报出
 * 具体原因（HTTP 码 + 接口 + 后端 msg），调用方的成功提示也就不会被误触发。
 *
 * 20261023-chenweihua
 */
async function strictCall<T>(promise: Promise<T>, message?: string): Promise<ApiResult<T>> {
  return ok(await promise, message);
}

/**
 * 后端 OaTaskVO → 前端 Task
 * 说明：后端不返回姓名类字段（ownerName/creatorName），此处以传入的
 * nameResolver 从用户映射解析；解析不到时回退为「ID」占位，不影响功能。
 */
/**
 * 后端任务 VO → 前端 Task 契约。
 * 20261108-chenweihua：导出给超级表单实例详情页的「任务」tab 复用——
 * 状态枚举翻译、层级基数、日期截断这些转换必须只有一份实现，
 * 否则实例 tab 与原任务列表页会显示成两回事。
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
    // 20261023-chenweihua 为什么这么换算：前端契约里 level 是 0 基（0=一级任务，见 types/api/collab-task.ts），
    // 而数据库 collab_task.level 存的是 1 基（顶级=1、子任务=2）；同时后端 JSON 把该字段下发为字符串，
    // 直接透传会让展示层 `(task.level ?? 0) + 1` 变成字符串拼接（"1" + 1 = "11"），界面显示「第 11 级」。
    // 故在此处一次性归一：先转数字、再减 1 转回 0 基，非法值退化为顶级（0），保证展示层无需感知差异。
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
    // ownerId/creatorId 在后端是 Long，只接受数字串。
    // 旧版本把 Mock 用户（u1..u8）写进过「筛选方案」并持久化在 localStorage，
    // 这类历史值直接透传会绑定失败（400）；此处统一丢弃，等价于「没选人」。
    ownerId: numericParam(query.assigneeId),
    creatorId: numericParam(query.creatorId),
    tag: query.tag || undefined
  };
  if (query.status) q.status = STATUS_ENUM[query.status as string];
  if (query.priority) q.priority = query.priority;
  // 20261115-chenweihua P1-10：原被丢弃的筛选条件补齐上送（后端 QueryDTO 已支持）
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

/* ================= 用户 ================= */

/**
 * 用户列表（真实后端：/admin/userselector/list）
 * 同时作为任务姓名映射的缓存来源。
 *
 * 20261023-chenweihua 为什么换接口：原先调管理端 GET /system/user/list，
 * 该接口带 `@SaCheckPermission("system:user:list")`，普通成员（非超管）必然 403，
 * 于是任务参与人/抄送人/汇报人姓名全部退化为「用户N」——站内其它需要按 userId
 * 反查姓名的地方（store/modules/systemDesign 的 IM 通讯录）早在 20260910 就因同一
 * 问题改用了仅登录即可的用户选择器接口，本文件此前漏改。选择器接口与选人组件
 * UserSelector 同源，id 口径（userId）与姓名口径（nickName 优先、登录名兜底）天然一致。
 *
 * 为什么用 list 而不是 tree：tree 按部门分组，`deptId` 为空的用户不会挂在任何节点上，
 * 姓名映射会漏人；list 只按 status=0 过滤且不分部门，配合大 pageSize 一次取全。
 * 后端返回 R<{total, data: [{id, userId, username, nickname, name, avatar, deptId, deptName}]}>，
 * 经 request 解包（transform 命中 total 分支）后即为 {total, data} 本体。
 *
 * 为什么空列表不写缓存、也不再用 Mock 灌缓存：Mock 用户 id 是 u1..u8，与真实 userId
 * 永不相等，写入缓存既不能正确显示姓名，又会让 ensureUserNames 因「缓存非空」短路返回、
 * 失去下次重试机会（一次瞬时失败即永久污染整页会话）。保持缓存为空，交给 userNameOf
 * 统一回退「用户N」，下次进入面板仍会重新拉取。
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
  // 拉取失败/为空时返回空列表，不再回退 Mock 用户。
  // 为什么：Mock 用户 id 是 u1..u8，一旦被选人组件当成候选项，就会以 ownerId=u1
  // 之类的值发给后端 Long 字段，必然 400（见 GlobalExceptionHandler 报错）。
  // 空列表只会让「暂时选不了人」，不会产生脏请求。
  return ok([]);
}

/* ================= 任务基础（真实后端：/oa/task/page、/oa/task/detail 等） ================= */

/** 任务分页查询 */
export function fetchTaskPage(params: TaskQuery = {}): Promise<ApiResult<PageResult<Task>>> {
  if (USE_MOCK) {
    const { list, total } = mock.listTasks(params);
    return mockResolve({ list, total, page: params.page || 1, pageSize: params.pageSize || 50 });
  }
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

/**
 * 确保 userId→姓名 映射已就绪（详情/汇报/检查事项等展示位共用一份缓存）。
 *
 * 为什么导出：`userNameCache` 原本只在 `mapTask` 内部使用，组件要显示参与人、
 * 抄送人、汇报人姓名只能各自再拉一次 `/system/user/list` 全量用户；统一由此取用，
 * 已加载则直接命中缓存，不产生重复请求。
 *
 * 20261023-chenweihua
 */
/**
 * 在途预热请求：同一时刻多个读接口都要先拿姓名缓存（列表/详情/看板/甘特/各页签…），
 * 若各自独立触发 fetchUsers，会重复打出 N 次全量 1000 条的 /admin/userselector/list。
 * 这里让后来者复用同一个 Promise：既只发一次请求，又保证所有 await 方都在「缓存写入之后」
 * 才继续（返回的是同一个在途 Promise，而非缓存判空后的空转），从而彻底消除首屏竞态。
 * 请求失败时清空在途标记，下次调用可重试（fetchUsers 内部已 try/catch，不会 reject）。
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
 *
 * 20261023-chenweihua 为什么需要：后端把登录名（LoginHelper.getUsername()，如 admin）直接写进
 * collab_task_report.submitter_name / reviewer_name、collab_task_check_record.check_by_name，
 * 而任务基础信息用的是选人接口的昵称（疯狂的狮子Li）。同一个人会在「基础信息」和「汇报/检查事项」
 * 两个页签显示成两个名字。这里优先用共享缓存的昵称，缓存未命中（用户不在选择器列表等）才退回
 * 后端已存的名字，两者都取不到时才是「用户N」占位——既消除口径分裂，也不会因为缓存缺失而显示空白。
 */
export function displayName(id?: string | number | null, storedName?: string): string {
  if (id == null || id === '') return storedName || '';
  return userNameCache.get(String(id)) || storedName || mockName(String(id));
}

/**
 * 任务类请求：在响应被映射成前端模型之前，先保证 userId→姓名 缓存就绪。
 *
 * 20261023-chenweihua 为什么需要：`mapTask` 是「映射时」按 ownerId 反查姓名的，而这份缓存原先
 * 只在详情面板挂载时按需加载，列表/看板/甘特首屏一定早于它完成，于是卡片一律退化成「用户1」。
 * 这里把缓存预热挂在请求 Promise 之前：入参请求已经发出，两者并发进行，因此不增加任何额外等待；
 * 缓存命中时 `ensureUserNames` 直接返回，全站只会真正发一次 /admin/userselector/list。
 */
async function taskReq<T>(p: Promise<T>): Promise<T> {
  await ensureUserNames();
  return p;
}

/** 任务详情 */
export function fetchTaskDetail(id: string): Promise<ApiResult<Task>> {
  if (USE_MOCK) {
    const task = mock.getTask(id);
    return task ? mockResolve(task) : Promise.reject(new Error(`任务不存在: ${id}`));
  }
  return realCall(
    taskReq(request<any>({ url: `/oa/task/detail/${id}`, method: 'get' })).then(vo =>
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
    weight: input.weight,
    customFields: input.customFields,
    setId: input.setId ? Number(input.setId) : undefined
  };
  if (USE_MOCK) return mockResolve(mock.createTask(input), '创建成功');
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
    customFields: patch.customFields,
    setId: patch.setId ? Number(patch.setId) : undefined,
    deadlineChangeReason: reason
  };
  if (USE_MOCK) {
    const task = mock.updateTask(id, patch, reason);
    return task ? mockResolve(task, '更新成功') : Promise.reject(new Error('任务不存在'));
  }
  return strictCall(
    request<void>({ url: '/oa/task/update', method: 'put', data: dto }).then(
      () => ({ ...mapTask({ id: Number(id), ...dto }), id }) as Task
    ),
    '更新成功'
  );
}

/** 删除（软删进回收站） */
export function deleteTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.deleteTask(id), '已删除');
  return strictCall(
    request<void>({ url: `/oa/task/delete/${id}`, method: 'delete' }).then(() => true),
    '已删除'
  );
}

/* ================= 状态 / 进度 / 分配 ================= */

/** 状态流转 */
export function updateTaskStatus(id: string, status: Task['status'], reason?: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.setStatus(id, status, reason), '状态已更新');
  return strictCall(
    request<void>({
      url: `/oa/task/status/${id}`,
      method: 'put',
      params: { status: STATUS_ENUM[status as string], reason }
    }).then(() => true),
    '状态已更新'
  );
}

/** 进度填报 */
export function updateTaskProgress(id: string, progress: number, note?: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.setProgress(id, progress, note), '进度已更新');
  return strictCall(
    request<void>({ url: `/oa/task/progress/${id}`, method: 'put', params: { progress } }).then(() => true),
    '进度已更新'
  );
}

/** 阻塞标记（后端无独立接口，复用更新接口写入阻塞说明） */
export function markBlocked(id: string, reason: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.setBlocked(id, reason), '已标记阻塞');
  return strictCall(
    request<void>({ url: `/oa/task/update`, method: 'put', data: { id: Number(id), blockReason: reason } }).then(
      () => true
    ),
    '已标记阻塞'
  );
}

/** 分配负责人 */
export async function assignTask(id: string, assigneeId: string, reason?: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.updateTask(id, { assigneeId }, reason) !== undefined, '分配成功');
  // 20261023-chenweihua 为什么这里要预热：executorName 由前端取值后交给后端原样写入操作日志，
  // 缓存未就绪时落库的就是「用户1」这类占位名，且属于持久数据、日后刷新也纠正不了；
  // 读接口只是当次显示姓名，用 taskReq 并发预热即可，写接口这一次等待是必要的（缓存命中时零开销）。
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
  if (USE_MOCK) {
    const task = mock.copyTask(id);
    return task ? mockResolve(task, '复制成功') : Promise.reject(new Error('任务不存在'));
  }
  return strictCall(
    request<number>({ url: `/oa/task/copy/${id}`, method: 'post', params: { withChildren } }).then(newId =>
      mapTask({ id: newId })
    ),
    '复制成功'
  );
}

/* ================= 多视图（真实后端：/oa/task/view/list|kanban|gantt|tree） ================= */

/** 列表视图数据 */
export function fetchViewList(params: TaskQuery = {}): Promise<ApiResult<Task[]>> {
  if (USE_MOCK) return mockResolve(mock.listTasks(params).list);
  return realCall(
    taskReq(
      request<any>({
        url: '/oa/task/view/list',
        method: 'get',
        params: toQuery({ ...params, page: undefined, pageSize: undefined })
      })
    ).then((list: any[]) => (list || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))),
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
    taskReq(request<any>({ url: '/oa/task/view/kanban', method: 'get', params: toQuery(params) })).then(columns => {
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
    taskReq(request<any>({ url: '/oa/task/view/gantt', method: 'get', params: { projectId } })).then(list =>
      buildGanttTree(list || [])
    ),
    () => mockResolve(mock.getGanttTree(projectId))
  );
}

/** 上下级结构树（真实后端：/oa/task/view/tree） */
export function fetchViewTree(): Promise<ApiResult<GanttNode[]>> {
  if (USE_MOCK) return mockResolve(mock.getGanttTree());
  return realCall(
    taskReq(request<any>({ url: '/oa/task/view/tree', method: 'get' })).then(list => buildGanttTree(list || [])),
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

/* ================= 子任务（任务分解，真实后端：/oa/task/children） ================= */

/**
 * 任务分解：取某任务的直接子任务（collab_task.parent_id = taskId）。
 *
 * 为什么单独开接口：任务列表 `/oa/task/page` 不带 parentId 条件、树接口返回的是
 * 甘特用的 TaskTreeVO，均不含分解所需的完整任务字段；此前前端靠拉全量树再本地过滤，
 * 数据量大时既慢又会漏掉未挂上树的节点，故由后端按 parent_id 直查（走 idx 索引）。
 */
export function fetchSubTasks(taskId: string): Promise<ApiResult<Task[]>> {
  if (USE_MOCK) return mockResolve(mock.listTasks({ parentId: taskId }).list);
  return realCall(
    taskReq(request<any[]>({ url: `/oa/task/children/${taskId}`, method: 'get' })).then(list =>
      (list || []).map(vo => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))
    ),
    () => mockResolve(mock.listTasks({ parentId: taskId }).list)
  );
}

/* ================= 事项（真实后端：/oa/task/checklist） ================= */

/**
 * 后端 OaTaskCheckItemVO → 前端 CheckItem。
 *
 * 20261023-chenweihua：原实现只映射了 5 个字段且把 sort 写成数组下标，导致后端新增的
 * 子任务关联（subTaskId/subTaskTitle）与定时检查（checkCycle/nextCheckDate）全部丢失；
 * 这里按 VO 真实字段名（content/checked/sortOrder/assigneeId）完整映射。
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
    nextCheckDate: toPickerDate(v.nextCheckDate)
  };
}

export function fetchCheckItems(taskId: string): Promise<ApiResult<CheckItem[]>> {
  if (USE_MOCK) return mockResolve(mock.listCheckItems(taskId));
  return realCall(
    request<any[]>({ url: `/oa/task/checklist/list/${taskId}`, method: 'get' }).then(list =>
      (list || []).map(v => mapCheckItem(v, taskId))
    ),
    () => mockResolve(mock.listCheckItems(taskId))
  );
}

/**
 * 新建检查事项。
 *
 * 20261023-chenweihua：后端新增不变式——检查事项必须关联本任务的「直接子任务」，
 * 无子任务时拒绝创建；故 opts.subTaskId 必传，且写接口改走 strictCall，
 * 让「没建子任务就加检查项」这类业务错误真实暴露给使用者，而不是回退 Mock 假装成功。
 */
export function addCheckItem(
  taskId: string,
  title: string,
  opts: Partial<Pick<CheckItemInput, 'subTaskId' | 'assigneeId' | 'dueDate' | 'checkCycle' | 'nextCheckDate'>> = {}
): Promise<ApiResult<CheckItem>> {
  if (USE_MOCK) return mockResolve(mock.addCheckItem(taskId, title, opts.assigneeId, opts.dueDate), '已添加');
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
  if (USE_MOCK) {
    list.forEach(t => mock.addCheckItem(taskId, t));
    return mockResolve(true, '已添加');
  }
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
  if (USE_MOCK) return mockResolve(mock.updateCheckItem(id, patch), '已更新');
  if (patch.done !== undefined) {
    return strictCall(
      request<void>({ url: `/oa/task/checklist/toggle/${id}`, method: 'put', params: { isChecked: patch.done } }).then(
        () => true
      ),
      '已更新'
    );
  }
  return strictCall(
    request<void>({
      url: `/oa/task/checklist/update/${id}`,
      method: 'put',
      data: { id: Number(id), content: patch.title }
    }).then(() => true),
    '已更新'
  );
}

export function removeCheckItem(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.removeCheckItem(id), '已删除');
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
    ),
    () => mockResolve<CheckRecord[]>([])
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
  if (USE_MOCK) return mockResolve(mock.removeDependency(id), '依赖已删除');
  return strictCall(request<void>({ url: `/oa/task/predecessor/${id}`, method: 'delete' }).then(() => true));
}

/* ================= 评论（真实后端：/oa/task/comment） ================= */

export function fetchComments(taskId: string): Promise<ApiResult<TaskComment[]>> {
  if (USE_MOCK) return mockResolve(mock.listComments(taskId));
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
    ),
    () => mockResolve(mock.listComments(taskId))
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
  if (USE_MOCK) return mockResolve(mock.addComment(taskId, content, parentId, scope), '评论成功');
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
  if (USE_MOCK) return mockResolve(mock.likeComment(id), '已点赞');
  return strictCall(request<void>({ url: `/oa/task/comment/like/${id}`, method: 'post' }).then(() => true));
}

/* ================= 汇报（真实后端：/oa/task/report） ================= */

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
  if (USE_MOCK) return mockResolve(mock.listReports(taskId));
  const url = taskId ? `/oa/task/report/list/${taskId}` : '/oa/task/report/list';
  return realCall(
    taskReq(request<any[]>({ url, method: 'get' })).then(list => (list || []).map(mapReport)),
    () => mockResolve(mock.listReports(taskId))
  );
}

/**
 * 参与人提交完成情况汇报（后端归为 reportCategory=MEMBER，等负责人结项时逐条评价）。
 *
 * 20261023-chenweihua：改为按后端 OaTaskReportCreateDTO 的 12 分量结构化上送（工作事项 /
 * 是否完成 / 完成百分比 / 实际投入 / 问题 / 如何解决 / 需要的支持 / 下一步），
 * 原实现发送的 type、title 后端并不存在；写接口改走 strictCall，失败不再伪装成功。
 */
export function submitReport(input: ReportInput): Promise<ApiResult<TaskReport>> {
  if (USE_MOCK)
    return mockResolve(
      mock.submitReport(input.taskId, { type: input.type || 'DAILY', title: '', content: input.content }),
      '汇报已提交'
    );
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
  if (USE_MOCK) return mockResolve(true, '汇报已更新');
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

/**
 * 负责人评价单条汇报（approved=是否认可）。
 * 后端 DTO 要求 reviewComment + approved 两个字段，原实现只发 reviewRemark 会被判参数非法。
 */
export function reviewReport(id: string, remark: string, approved = true): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.reviewReport(id, remark), '批阅完成');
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
  if (USE_MOCK) return mockResolve(reportId, '已转为检查项');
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
    ),
    () => mockResolve<MemberReportStat[]>([])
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

/* ================= 验收（真实后端：/oa/task/acceptance） ================= */

export function fetchAcceptances(taskId: string): Promise<ApiResult<Acceptance[]>> {
  if (USE_MOCK) return mockResolve(mock.listAcceptances(taskId));
  return realCall(
    taskReq(request<any>({ url: `/oa/task/acceptance/list/${taskId}`, method: 'get' })).then(list =>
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
  return strictCall(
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
    }))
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
    acceptorName: displayName(v.acceptorId, v.acceptorName),
    acceptTime: v.acceptTime || v.createTime || ''
  };
}

/* ================= 日志 / 风险 / 通知 ================= */

export function fetchTaskLogs(taskId?: string): Promise<ApiResult<TaskLog[]>> {
  if (USE_MOCK) return mockResolve(mock.listLogs(taskId));
  const url = taskId ? `/oa/task/log/task/${taskId}` : '/oa/task/log/list';
  return realCall(
    taskReq(request<any>({ url, method: 'get' })).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? ''),
        // 20261023-chenweihua 后端日志VO的字段是 actionType/actionDesc/beforeValue/afterValue
        // （见 OaTaskLogVO），原先按 action/before/after 取值全部落空，日志页签只剩姓名和时间；
        // actionDesc 是后端写的中文动作描述，直接用它作为展示文案，actionType 兜底
        action: v.actionDesc || v.actionType || '',
        operatorId: String(v.operatorId ?? v.createBy ?? ''),
        operatorName: displayName(v.operatorId ?? v.createBy, v.operatorName),
        createTime: v.createTime || '',
        before: v.beforeValue,
        after: v.afterValue,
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
  return strictCall(request<void>({ url: `/oa/task/risk/urge/${id}`, method: 'post' }).then(() => true));
}

export function handleRisk(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.handleRisk(id), '已处理');
  return strictCall(request<void>({ url: `/oa/task/risk/resolve/${id}`, method: 'put' }).then(() => true));
}

export function fetchNotifies(): Promise<ApiResult<NotifyItem[]>> {
  if (USE_MOCK) return mockResolve(mock.listNotifies());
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
    ),
    () => mockResolve(mock.listNotifies())
  );
}

export function markNotifyRead(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.markNotifyRead(id), '已读');
  return strictCall(request<void>({ url: `/oa/task/notify/read/${id}`, method: 'put' }).then(() => true));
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
  if (USE_MOCK) return mockResolve(mock.revokeShare(id), '已撤销分享');
  return strictCall(request<void>({ url: `/oa/task/share/revoke/${id}`, method: 'delete' }).then(() => true));
}

/* ================= 工时 / 成本 / 关联 ================= */

export function fetchWorklogs(taskId: string): Promise<ApiResult<Worklog[]>> {
  if (USE_MOCK) return mockResolve(mock.listWorklogs(taskId));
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
    ),
    () => mockResolve(mock.listWorklogs(taskId))
  );
}

export function addWorklog(
  taskId: string,
  input: Pick<Worklog, 'workDate' | 'hours' | 'note'>
): Promise<ApiResult<Worklog>> {
  if (USE_MOCK) return mockResolve(mock.addWorklog(taskId, input), '工时已填报');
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
  if (USE_MOCK) return mockResolve(mock.listRelations(taskId));
  return realCall(
    request<any>({ url: '/oa/task/relation/list', method: 'get', params: { taskId } }).then(list =>
      (list || []).map((v: any) => ({
        id: String(v.id),
        taskId: String(v.taskId ?? taskId),
        // 20261107-chenweihua：后端 OaTaskRelationVO 的字段是 targetTaskId / relationType，
        // 原映射读的是 targetId / type（后端从未下发过），导致关联目标一直为空 —— 这里两者都兼容
        targetId: v.targetTaskId != null ? String(v.targetTaskId) : v.targetId != null ? String(v.targetId) : undefined,
        targetTitle: v.targetTitle || undefined,
        type: (v.relationType || v.type || 'REFERENCE').toUpperCase(),
        refType: v.refType,
        refNo: v.refNo
      }))
    ),
    () => mockResolve(mock.listRelations(taskId))
  );
}

/**
 * 新增任务关联（任务 → 任务）。
 *
 * 20261107-chenweihua：任务新建/编辑表单里的「相关任务」没有独立主表字段，
 * 统一落到 B-P4-03 的任务关联记录（collab_task_relation），relationType 用 reference。
 * 写接口走 strictCall，失败直接上抛，避免「提示已保存、关联却没落库」。
 */
export function createTaskRelation(taskId: string, targetTaskId: string): Promise<ApiResult<number>> {
  if (USE_MOCK) return mockResolve(0, '关联成功');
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
  if (USE_MOCK) return mockResolve(undefined, '已解除关联');
  return strictCall(request<void>({ url: `/oa/task/relation/delete/${relationId}`, method: 'delete' }), '已解除关联');
}

export function fetchProgressLogs(taskId: string): Promise<ApiResult<ProgressLog[]>> {
  if (USE_MOCK) return mockResolve(mock.listProgressLogs(taskId));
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
    ),
    () => mockResolve(mock.listProgressLogs(taskId))
  );
}

/* ================= 回收站（真实后端：/oa/task/recycle） ================= */

export function fetchRecycleList(): Promise<ApiResult<Task[]>> {
  if (USE_MOCK) return mockResolve(mock.listRecycle());
  return realCall(
    taskReq(request<any>({ url: '/oa/task/recycle/page', method: 'get' })).then(page =>
      (page?.records || page || []).map((vo: any) => mapTask(vo, v => userNameCache.get(v || '') || mockName(v)))
    ),
    () => mockResolve(mock.listRecycle())
  );
}

export function restoreTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.restoreTask(id), '已恢复');
  return strictCall(request<void>({ url: `/oa/task/recycle/restore/${id}`, method: 'put' }).then(() => true));
}

export function purgeTask(id: string): Promise<ApiResult<boolean>> {
  if (USE_MOCK) return mockResolve(mock.purgeTask(id), '已彻底删除');
  return strictCall(request<void>({ url: `/oa/task/recycle/delete/${id}`, method: 'delete' }).then(() => true));
}

/* ================= 工时审批 / 阅读回执（P1-07 / P1-06） ================= */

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

/* ================= 权限作用域（P0-03/04：服务端下发，替代前端本地角色矩阵） ================= */

/** 当前用户的任务权限作用域（角色/数据范围/评论范围）；失败上抛，调用方按最低权限兜底 */
export function fetchTaskPermScope(): Promise<ApiResult<TaskPermScope>> {
  return strictCall(
    request<any>({ url: '/oa/task/perm/scope', method: 'get' }).then(v => ({
      userId: String(v.userId ?? ''),
      role: (v.role === 'SYSTEM' || v.role === 'LEADER' ? v.role : 'MEMBER') as TaskPermScope['role'],
      dataScope: (['all', 'dept', 'deptAndChild', 'custom'].includes(v.dataScope) ? v.dataScope : 'self') as TaskPermScope['dataScope'],
      visibleFields: v.visibleFields || [],
      commentScope: (v.commentScope === 'all' ? 'all' : 'self') as TaskPermScope['commentScope']
    }))
  );
}

/* ================= 批量操作（P0-13：服务端单事务原子批量，替代前端逐条循环） ================= */

/** 批量改状态：后端 /status/batch 单事务，任一失败整体回滚 */
export function batchUpdateTaskStatus(ids: string[], status: Task['status']): Promise<ApiResult<boolean>> {
  if (USE_MOCK) {
    ids.forEach(id => mock.setStatus(id, status));
    return mockResolve(true, '状态已更新');
  }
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
  if (USE_MOCK) {
    ids.forEach(id => mock.deleteTask(id));
    return mockResolve(true, '已删除');
  }
  return strictCall(
    request<unknown>({ url: '/oa/task/delete/batch', method: 'delete', data: ids.map(Number) }).then(() => true),
    '批量删除成功'
  );
}
/* ================= M3 企业级深度 API（P2-01~P2-15 / P3-08） ================= */

const mapId = (v: any) => ({ ...v, id: v.id !== null && v.id !== undefined ? String(v.id) : undefined });

// ---- 自定义字段（P2-01） ----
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

// ---- 状态工作流（P2-02） ----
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

// ---- 标签字典（P2-05） ----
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

// ---- 任务集（P2-06） ----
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

// ---- 保存视图（P3-08） ----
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

// ---- 模板（P2-03） ----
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

// ---- 度量（P2-10） ----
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

// ---- 自动化（P2-12） ----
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

// ---- 收集表单（P2-15） ----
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

// ---- 全文检索（P2-13） ----
export function searchTasks(keyword: string, limit = 30): Promise<ApiResult<Task[]>> {
  return strictCall(
    request<any>({ url: '/oa/task/search', method: 'get', params: { keyword, limit } }).then(list =>
      (list || []).map((v: any) => mapTask(v))
    )
  );
}

// ---- Excel（P2-04）：导出/模板走浏览器下载，导入走 multipart ----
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
// ---- 基线（P2-07） ----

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
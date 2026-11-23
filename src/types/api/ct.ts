/**
 * ct 任务重构契约类型（20261116 T0-08）
 *
 * 口径（与后端 /oa/ct/* 对齐，吸取 OKR 契约教训）：
 * - 宿主 write-numbers-as-strings：所有数字（含 19 位雪花 id/total/progress）以字符串下发；
 *   id 永远按字符串处理，绝不 Number(id)；参与算术的数值在 map 层显式转 number，
 *   页面里禁止到处 Number(x) 打补丁。
 * - 状态为字符串码（DRAFT/TODO/DOING/SUBMITTED/AUDITING/DONE/PAUSED/CANCELLED/VOID），
 *   前后端同一套，无整数↔枚举换算。
 * - 日期为宿主 Jackson 口径 'yyyy-MM-dd HH:mm:ss'（双向，见 JacksonConfig.DATETIME_FORMAT），空为 null/undefined。
 */

/** 任务状态码（与 ct_status 种子一致；显示名/颜色 M1 起由配置接口下发） */
export type CtStatusCode =
  'DRAFT' | 'TODO' | 'DOING' | 'SUBMITTED' | 'AUDITING' | 'DONE' | 'PAUSED' | 'CANCELLED' | 'VOID';

export const CT_STATUS_LABEL: Record<CtStatusCode, string> = {
  DRAFT: '草稿',
  TODO: '待开始',
  DOING: '进行中',
  SUBMITTED: '待提交',
  AUDITING: '待验收',
  DONE: '已完成',
  PAUSED: '已暂停',
  CANCELLED: '已取消',
  VOID: '已作废'
};

export const CT_STATUS_COLOR: Record<CtStatusCode, string> = {
  DRAFT: '#909399',
  TODO: '#409EFF',
  DOING: '#E6A23C',
  SUBMITTED: '#F56C6C',
  AUDITING: '#B88230',
  DONE: '#67C23A',
  PAUSED: '#909399',
  CANCELLED: '#C0C4CC',
  VOID: '#C0C4CC'
};

export type CtProgressMode = 'MANUAL' | 'ROLLUP' | 'WORKLOG';
export type CtDepType = 'FS' | 'SS' | 'FF' | 'SF';

/** 后端 Task 聚合 JSON（wire：数字皆字符串） */
export interface CtTaskVO {
  id: string;
  taskNo: string;
  typeCode: string;
  title: string;
  description?: string | null;
  statusCode: CtStatusCode;
  priority: string;
  ownerId?: string | null;
  creatorId: string;
  parentId?: string | null;
  rootId?: string | null;
  level: string;
  setId?: string | null;
  projectId?: string | null;
  deptId?: string | null;
  planStart?: string | null;
  planEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  dueDate?: string | null;
  completeTime?: string | null;
  estHours: string;
  actualHours: string;
  progress: string;
  progressMode: CtProgressMode;
  weight: string;
  riskLevel: string;
  blockReason?: string | null;
  customFields?: string | null;
  sortOrder: string;
  version: string;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 前端领域模型（数值已显式转换） */
export interface CtTask {
  id: string;
  taskNo: string;
  typeCode: string;
  title: string;
  description: string;
  statusCode: CtStatusCode;
  priority: number;
  ownerId: string;
  creatorId: string;
  parentId: string;
  rootId: string;
  level: number;
  setId: string;
  projectId: string;
  deptId: string;
  planStart: string;
  planEnd: string;
  actualStart: string;
  actualEnd: string;
  dueDate: string;
  completeTime: string;
  estHours: number;
  actualHours: number;
  progress: number;
  progressMode: CtProgressMode;
  weight: number;
  riskLevel: number;
  blockReason: string;
  customFields: string;
  sortOrder: number;
  version: number;
  createTime: string;
  updateTime: string;
}

const num = (v: string | null | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: string | null | undefined): string => v ?? '';

export function mapCtTask(vo: CtTaskVO): CtTask {
  return {
    id: vo.id,
    taskNo: vo.taskNo,
    typeCode: vo.typeCode,
    title: vo.title,
    description: str(vo.description),
    statusCode: vo.statusCode,
    priority: num(vo.priority),
    ownerId: str(vo.ownerId),
    creatorId: vo.creatorId,
    parentId: str(vo.parentId),
    rootId: str(vo.rootId),
    level: num(vo.level),
    setId: str(vo.setId),
    projectId: str(vo.projectId),
    deptId: str(vo.deptId),
    planStart: str(vo.planStart),
    planEnd: str(vo.planEnd),
    actualStart: str(vo.actualStart),
    actualEnd: str(vo.actualEnd),
    dueDate: str(vo.dueDate),
    completeTime: str(vo.completeTime),
    estHours: num(vo.estHours),
    actualHours: num(vo.actualHours),
    progress: num(vo.progress),
    progressMode: vo.progressMode || 'MANUAL',
    weight: num(vo.weight),
    riskLevel: num(vo.riskLevel),
    blockReason: str(vo.blockReason),
    customFields: str(vo.customFields),
    sortOrder: num(vo.sortOrder),
    version: num(vo.version),
    createTime: str(vo.createTime),
    updateTime: str(vo.updateTime)
  };
}

/** 分页（wire → 领域） */
export interface CtPageVO<T> {
  total: string;
  rows: T[];
  pageNum: string;
  pageSize: string;
}
export interface CtPage<T> {
  total: number;
  rows: T[];
  pageNum: number;
  pageSize: number;
}
export function mapCtPage<T, R>(vo: CtPageVO<T>, mapRow: (row: T) => R): CtPage<R> {
  return {
    total: num(vo.total),
    rows: (vo.rows || []).map(mapRow),
    pageNum: num(vo.pageNum),
    pageSize: num(vo.pageSize)
  };
}

/** 统计 */
export interface CtStatsVO {
  total: string;
  done: string;
  inProgress: string;
  overdue: string;
}
export interface CtStats {
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
}
export function mapCtStats(vo: CtStatsVO): CtStats {
  return { total: num(vo.total), done: num(vo.done), inProgress: num(vo.inProgress), overdue: num(vo.overdue) };
}

/** 依赖 */
export interface CtDependencyVO {
  id: string;
  taskId: string;
  targetTaskId: string;
  depType: CtDepType;
  lagDays: string;
}
export interface CtDependency {
  id: string;
  taskId: string;
  targetTaskId: string;
  depType: CtDepType;
  lagDays: number;
}
export function mapCtDependency(vo: CtDependencyVO): CtDependency {
  return { id: vo.id, taskId: vo.taskId, targetTaskId: vo.targetTaskId, depType: vo.depType, lagDays: num(vo.lagDays) };
}

/** 甘特视图（CPM 字段真实下发） */
export interface CtGanttTaskVO {
  id: string;
  taskNo: string;
  title: string;
  statusCode: CtStatusCode;
  priority: string;
  ownerId?: string | null;
  ownerName?: string | null;
  parentId?: string | null;
  planStart?: string | null;
  planEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  dueDate?: string | null;
  progress: string;
  estHours: string;
  actualHours: string;
  blocked: boolean;
  blockReason?: string | null;
  durationDays: string;
  totalFloat: string;
  freeFloat: string;
  critical: boolean;
}
export interface CtGanttTask {
  id: string;
  taskNo: string;
  title: string;
  statusCode: CtStatusCode;
  priority: number;
  ownerId: string;
  ownerName: string;
  parentId: string;
  planStart: string;
  planEnd: string;
  actualStart: string;
  actualEnd: string;
  dueDate: string;
  progress: number;
  estHours: number;
  actualHours: number;
  blocked: boolean;
  blockReason: string;
  durationDays: number;
  totalFloat: number;
  freeFloat: number;
  critical: boolean;
}
export interface CtGanttViewVO {
  tasks: CtGanttTaskVO[];
  dependencies: CtDependencyVO[];
}
export interface CtGanttView {
  tasks: CtGanttTask[];
  dependencies: CtDependency[];
}
export function mapCtGanttTask(vo: CtGanttTaskVO): CtGanttTask {
  return {
    id: vo.id,
    taskNo: vo.taskNo,
    title: vo.title,
    statusCode: vo.statusCode,
    priority: num(vo.priority),
    ownerId: str(vo.ownerId),
    ownerName: str(vo.ownerName),
    parentId: str(vo.parentId),
    planStart: str(vo.planStart),
    planEnd: str(vo.planEnd),
    actualStart: str(vo.actualStart),
    actualEnd: str(vo.actualEnd),
    dueDate: str(vo.dueDate),
    progress: num(vo.progress),
    estHours: num(vo.estHours),
    actualHours: num(vo.actualHours),
    blocked: Boolean(vo.blocked),
    blockReason: str(vo.blockReason),
    durationDays: num(vo.durationDays),
    totalFloat: num(vo.totalFloat),
    freeFloat: num(vo.freeFloat),
    critical: Boolean(vo.critical)
  };
}
export function mapCtGanttView(vo: CtGanttViewVO): CtGanttView {
  return {
    tasks: (vo.tasks || []).map(mapCtGanttTask),
    dependencies: (vo.dependencies || []).map(mapCtDependency)
  };
}

/** 查询参数（多视图同源） */
export interface CtTaskQuery {
  keyword?: string;
  statusCodes?: CtStatusCode[];
  priorities?: number[];
  ownerId?: string;
  creatorId?: string;
  setId?: string;
  projectId?: string;
  parentId?: string;
  rootOnly?: boolean;
  typeCode?: string;
  overdueOnly?: boolean;
  blockedOnly?: boolean;
  involvedUserId?: string;
  dueFrom?: string;
  dueTo?: string;
  pageNum?: number;
  pageSize?: number;
  orderBy?: 'create_time' | 'update_time' | 'due_date' | 'priority' | 'plan_start' | 'sort_order';
  orderAsc?: boolean;
}

/** 创建命令（操作人/租户由服务端装配，不传） */
export interface CtTaskCreateCmd {
  title: string;
  description?: string;
  typeCode?: string;
  priority?: number;
  ownerId?: string;
  setId?: string;
  projectId?: string;
  parentId?: string;
  planStart?: string;
  planEnd?: string;
  dueDate?: string;
  estHours?: number;
  weight?: number;
  progressMode?: CtProgressMode;
  customFields?: string;
  participantIds?: string[];
  ccIds?: string[];
  tagIds?: string[];
}

/** 更新命令（null/缺省=不修改；状态/负责人走专用入口） */
export interface CtTaskUpdateCmd {
  id: string;
  title?: string;
  description?: string;
  priority?: number;
  setId?: string;
  projectId?: string;
  planStart?: string;
  planEnd?: string;
  dueDate?: string;
  estHours?: number;
  weight?: number;
  progressMode?: CtProgressMode;
  customFields?: string;
  sortOrder?: number;
  version?: number;
}

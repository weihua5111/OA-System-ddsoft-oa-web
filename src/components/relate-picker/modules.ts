/**
 * 关联数据选择器 —— 业务类型取数适配层
 *
 * 20261110-chenweihua:
 * OKR 的「目标 / KR 关联其他业务对象」要在 8 类业务数据里挑一条，但后端这 8 个接口
 * 的分页壳互不相同：数组字段有的叫 list（协作任务、OA 合同）、有的叫 rows（OKR、工作流、CRM）、
 * 有的压根没有壳（项目、日程直接返回数组）；页码字段名更是 page / pageNo / pageNum 三种各用各的。
 * 组件主体只该关心「第几页、每页几条、搜什么」，所以把差异全部收在本文件：
 * 每个类型一个 adapter，对外统一吃 { keyword, page, pageSize }，统一吐 { rows, total }。
 *
 * 分页字段名传错的后果是接口返回 200、列表却是空的（静默 bug，联调时最难查），
 * 因此下面每个 adapter 都单独写清它对接的是哪一种壳、页码字段叫什么，改动时请连同注释一起核对。
 */

import { fetchTaskPage } from '@/service/api/collab-task';
import { fetchKeyResultPage, fetchObjectivePage } from '@/service/api/okr';
import { fetchProjectList, fetchScheduleList } from '@/service/api/project';
import { crmCustomerApi } from '@/service/api/crms';
import { fetchContractList } from '@/service/api/oa';
import { fetchInstanceList } from '@/service/api/workflow/instance';

/** 可被关联的业务类型（与后端 relate_type 落库值一一对应，勿随意改名） */
export type RelateType =
  'task' | 'project' | 'keyResult' | 'objective' | 'schedule' | 'flowInstance' | 'contract' | 'customer';

/**
 * 选中项。
 * id 一律 string：后端雪花 ID 下发就是字符串，用 Number() 走一遍会在 2^53 之后丢精度，
 * 丢完再存回库里就变成「选中了 A 却关联到 B」，所以这里不给 number 留余地。
 */
export interface RelatePickedItem {
  type: RelateType;
  id: string;
  title: string;
  subtitle: string;
}

/** 组件传给 adapter 的查询参数（页码字段已归一成 page） */
export interface RelateFetchParams {
  keyword: string;
  page: number;
  pageSize: number;
}

/** adapter 统一吐出的结果 */
export interface RelateFetchResult {
  rows: RelatePickedItem[];
  total: number;
}

/** 表格列定义：只有标题列与辅助列两列，宽度按类型给（长文本的类型给宽一点） */
export interface RelateColumn {
  key: 'title' | 'subtitle';
  title: string;
  width: number;
}

export interface RelateModuleAdapter {
  type: RelateType;
  /** 左侧业务类型列显示的名字 */
  label: string;
  /** 搜索框占位文案；为 null 表示该类型的接口不支持关键字，组件据此禁用输入框 */
  searchPlaceholder: string | null;
  columns: RelateColumn[];
  fetch: (params: RelateFetchParams) => Promise<RelateFetchResult>;
}

/** 只用来读展示字段，故不复用各业务域的完整类型：接口壳随时会漂，按最小形状取值最不容易崩 */
interface LooseRecord {
  [key: string]: unknown;
}

interface PagedPayload {
  list: unknown[];
  total: number | null;
}

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

/** 辅助列把「编号 / 负责人 / 状态」这类零散字段拼成一行，空字段直接跳过不留孤零分隔符 */
function joinText(...parts: unknown[]): string {
  return parts
    .map(item => text(item))
    .filter(Boolean)
    .join(' / ');
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function countOrNull(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * 剥壳：把 { list } / { rows } / 裸数组 / null 四种返回统一成 { list, total }。
 * 后端同时存在 list 与 rows 两种数组字段名，这里两者都认，只取非空的那个；
 * total 取不到时返回 null，由调用方按自己的分页语义补默认值。
 */
function unwrap(payload: unknown): PagedPayload {
  if (Array.isArray(payload)) return { list: payload, total: null };
  const shell = (payload ?? {}) as LooseRecord;
  const fromList = asArray(shell.list);
  const fromRows = asArray(shell.rows);
  return { list: fromList.length ? fromList : fromRows, total: countOrNull(shell.total) };
}

/** 无分页壳的接口只能按「这一页装满没有」推断总数：没装满就是到底了，装满了至少还剩一条 */
function totalByPageLength(length: number, page: number, pageSize: number): number {
  return length < pageSize ? (page - 1) * pageSize + length : page * pageSize + 1;
}

/** 无壳数组的前端切片 */
function sliceByPage<T>(list: T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return list.slice(start, start + pageSize);
}

/** 展示字段映射：返回 id 为空的脏数据直接丢掉，否则表格 row-key 会重复、选中也会错位 */
function toItems(type: RelateType, list: unknown[], map: (row: LooseRecord) => RelatePickedItem): RelatePickedItem[] {
  const rows: RelatePickedItem[] = [];
  for (const item of list) {
    const row = map((item ?? {}) as LooseRecord);
    if (row.id) rows.push({ ...row, type });
  }
  return rows;
}

function columnsOf(titleName: string, subTitleName: string, titleWidth = 320): RelateColumn[] {
  return [
    { key: 'title', title: titleName, width: titleWidth },
    { key: 'subtitle', title: subTitleName, width: 280 }
  ];
}

const PROJECT_STATUS_LABEL: Record<string, string> = {
  planning: '规划中',
  in_progress: '进行中',
  completed: '已完成',
  paused: '已暂停'
};

const SCHEDULE_TYPE_LABEL: Record<string, string> = {
  meeting: '会议',
  task: '任务',
  reminder: '提醒',
  other: '其他'
};

const FLOW_INSTANCE_STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  pending: '待处理',
  running: '进行中',
  completed: '已完成',
  cancelled: '已取消',
  terminated: '已终止'
};

/** 状态码转中文，字典里没有就原样显示，避免后端加了新枚举时这里静默变空白 */
function labelOf(dict: Record<string, string>, value: unknown): string {
  const raw = text(value);
  return dict[raw] ?? raw;
}

/**
 * 协作任务。
 * 20261110-chenweihua：接口是 ApiResult<PageResult<Task>>，PageResult 的数组字段是 list、
 * 页码入参就叫 page（不是 pageNum），总数是 total。
 */
async function fetchTaskRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchTaskPage({ keyword, page, pageSize });
  const { list, total } = unwrap(res?.data);
  return {
    rows: toItems('task', list, row => ({
      type: 'task',
      id: text(row.id),
      title: text(row.title),
      subtitle: joinText(row.code, row.assigneeName)
    })),
    total: total ?? list.length
  };
}

/**
 * 项目。
 * 20261110-chenweihua：fetchProjectList 返回 ApiResult<Project[]>，data 直接是数组、没有分页壳，
 * 传 page/pageSize 也不会被后端裁剪，所以这里只按 keyword 取回过滤后的全量，再在前端切片分页，
 * total 就是过滤后的数组长度（这也是这种无壳接口唯一可靠的总数来源）。
 * 20261128-chenweihua：旧项目接口下线后，fetchProjectList 内部改调 PM 项目分页并归一化字段，
 * 返回值形态不变，本适配器无需改动。
 */
async function fetchProjectRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchProjectList({ keyword });
  const all = unwrap(res?.data).list;
  return {
    rows: toItems('project', sliceByPage(all, page, pageSize), row => ({
      type: 'project',
      id: text(row.id),
      // 项目 title 可能为空串，回退到 name，避免列表出现空白行
      title: text(row.title) || text(row.name),
      subtitle: joinText(labelOf(PROJECT_STATUS_LABEL, row.status), row.leaderName)
    })),
    total: all.length
  };
}

/**
 * 关键结果。
 * 20261110-chenweihua：OKR 用的是自己的 OkrQuery，页码字段是 pageNum（不是 page），
 * 返回 ApiResult<PageResult<OkrKeyResult>>，数组字段是 rows。失败时 okr.ts 会 throw，由组件兜。
 */
async function fetchKeyResultRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchKeyResultPage({ keyword, pageNum: page, pageSize });
  const { list, total } = unwrap(res?.data);
  return {
    rows: toItems('keyResult', list, row => ({
      type: 'keyResult',
      id: text(row.id),
      title: text(row.title),
      subtitle: joinText(row.krNo, row.ownerName)
    })),
    total: total ?? list.length
  };
}

/** 目标：与关键结果同一套 OKR 分页壳（rows + pageNum），只是展示字段换成 objectiveNo / ownerName */
async function fetchObjectiveRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchObjectivePage({ keyword, pageNum: page, pageSize });
  const { list, total } = unwrap(res?.data);
  return {
    rows: toItems('objective', list, row => ({
      type: 'objective',
      id: text(row.id),
      title: text(row.title),
      subtitle: joinText(row.objectiveNo, row.ownerName)
    })),
    total: total ?? list.length
  };
}

/**
 * 日程。
 * 20261110-chenweihua：ScheduleQuery 只有 startDate / endDate / type / page / pageSize，没有 keyword，
 * 所以这里不假装能搜：既不把 keyword 传下去，组件也会禁用搜索框并给出提示文案。
 * 返回同样是 ApiResult<Schedule[]> 无分页壳，但接口认 page/pageSize，故总数按「本页是否装满」推断。
 */
async function fetchScheduleRows({ page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchScheduleList({ page, pageSize });
  const { list, total } = unwrap(res?.data);
  return {
    rows: toItems('schedule', list, row => ({
      type: 'schedule',
      id: text(row.id),
      title: text(row.title),
      subtitle: joinText(row.date, labelOf(SCHEDULE_TYPE_LABEL, row.type))
    })),
    total: total ?? totalByPageLength(list.length, page, pageSize)
  };
}

/**
 * 流程实例。
 * 20261110-chenweihua：入参页码是 pageNum；返回体的数组字段在本仓类型里声明成 list、
 * 后端 PageResp 实际下发的是 rows（这个分歧正是「200 但空列表」的来源），
 * 所以 unwrap 里 list / rows 两者都认。展示字段用 starterName（不是 startUser）。
 */
async function fetchFlowInstanceRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchInstanceList({ keyword, pageNum: page, pageSize });
  const { list, total } = unwrap(res?.data);
  return {
    rows: toItems('flowInstance', list, row => ({
      type: 'flowInstance',
      id: text(row.id),
      title: text(row.title),
      subtitle: joinText(row.starterName, labelOf(FLOW_INSTANCE_STATUS_LABEL, row.status))
    })),
    total: total ?? list.length
  };
}

/**
 * 合同。
 * 20261110-chenweihua：ContractQuery 的页码字段是 pageNo（第三种写法，最容易传错），
 * 返回 ContractListResp { list, total }，故走 list 分支。
 */
async function fetchContractRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await fetchContractList({ keyword, pageNo: page, pageSize });
  const { list, total } = unwrap(res?.data);
  return {
    rows: toItems('contract', list, row => ({
      type: 'contract',
      id: text(row.id),
      // 合同标题可能为空串，回退到 name
      title: text(row.title) || text(row.name),
      subtitle: joinText(row.contractNo, row.signStatusName)
    })),
    total: total ?? list.length
  };
}

/**
 * 客户。
 * 20261110-chenweihua：crm 那套 request 已经在服务层拆过一层 data，
 * 这里拿到的是 CrmPageResult 本体（rows + total + pageNum + pageSize），不能再 .data；
 * 页码入参是 pageNum。
 */
async function fetchCustomerRows({ keyword, page, pageSize }: RelateFetchParams): Promise<RelateFetchResult> {
  const res = await crmCustomerApi.page({ keyword, pageNum: page, pageSize });
  const { list, total } = unwrap(res);
  return {
    rows: toItems('customer', list, row => ({
      type: 'customer',
      id: text(row.id),
      title: text(row.customerName),
      subtitle: joinText(row.customerNo, row.ownerName)
    })),
    total: total ?? list.length
  };
}

/** 8 类业务的取数与展示字典；组件按 modules prop 从这里取 adapter */
export const RELATE_MODULE_MAP: Record<RelateType, RelateModuleAdapter> = {
  task: {
    type: 'task',
    label: '任务',
    searchPlaceholder: '搜索任务标题 / 编号',
    columns: columnsOf('任务标题', '编号 / 负责人'),
    fetch: fetchTaskRows
  },
  project: {
    type: 'project',
    label: '项目',
    searchPlaceholder: '搜索项目名称',
    columns: columnsOf('项目名称', '负责人 / 状态'),
    fetch: fetchProjectRows
  },
  keyResult: {
    type: 'keyResult',
    label: '关键结果',
    searchPlaceholder: '搜索 KR 标题',
    columns: columnsOf('KR 标题', '编号 / 负责人'),
    fetch: fetchKeyResultRows
  },
  objective: {
    type: 'objective',
    label: '目标',
    searchPlaceholder: '搜索目标标题',
    columns: columnsOf('目标标题', '编号 / 负责人'),
    fetch: fetchObjectiveRows
  },
  schedule: {
    type: 'schedule',
    label: '日程',
    // null：接口无 keyword 字段，组件据此禁用搜索框
    searchPlaceholder: null,
    columns: columnsOf('日程标题', '日期 / 类型'),
    fetch: fetchScheduleRows
  },
  flowInstance: {
    type: 'flowInstance',
    label: '流程实例',
    searchPlaceholder: '搜索流程标题 / 发起人',
    columns: columnsOf('流程标题', '发起人 / 状态', 280),
    fetch: fetchFlowInstanceRows
  },
  contract: {
    type: 'contract',
    label: '合同',
    searchPlaceholder: '搜索合同名称 / 编号',
    columns: columnsOf('合同名称', '合同编号 / 签署状态'),
    fetch: fetchContractRows
  },
  customer: {
    type: 'customer',
    label: '客户',
    searchPlaceholder: '搜索客户名称 / 编号',
    columns: columnsOf('客户名称', '客户编号 / 负责人'),
    fetch: fetchCustomerRows
  }
};

/** 兜底 adapter：modules 传了字典里没有的值时不至于白屏 */
export const DEFAULT_RELATE_TYPE: RelateType = 'task';

/** 按调用方给的顺序取出一串合法 adapter，非法值丢弃；全非法时退回任务 */
export function resolveRelateModules(types: RelateType[]): RelateModuleAdapter[] {
  const adapters = types
    .map(type => RELATE_MODULE_MAP[type])
    .filter((adapter): adapter is RelateModuleAdapter => Boolean(adapter));
  return adapters.length ? adapters : [RELATE_MODULE_MAP[DEFAULT_RELATE_TYPE]];
}

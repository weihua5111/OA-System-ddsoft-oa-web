/**
 * 工单列表筛选模型与查询参数构造
 *
 * 20261027-chenweihua：筛选条件**逐条对齐原型《工单管理》**：
 * - 主筛选行 5 项：搜索关键词 / 工单状态 / 工单类型 / 紧急程度 / 等待时间；
 * - 高级搜索面板 12 项：输入搜索关键词 / 工单分类 / 发起时间 / 工单状态 /
 *   发起人员 / 发起部门 / 工单类型 / 处理人员 / 处理部门 / 处理时间 / 紧急程度 / 等待时间。
 *
 * <p>20261027-chenweihua：**只把后端真有入参的条件传给后端**，
 * 其余条件保留在模型里（页面能显示、能选中），但不参与查询 ——
 * 这样页面上控件位置与原型一致，又不会出现「选了没用」。
 * 哪些条件暂时不生效，在 {@link WORK_ORDER_UNSUPPORTED_FILTERS} 里列明。
 */
import type { CrmPriority, CrmWorkOrderQuery, CrmWorkOrderStatus, CrmWorkOrderType } from '@/types/api/crms';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';

/** 工单分类（对应页签 / 高级搜索的「工单分类」） */
export type WorkOrderCategory = 'all' | 'created' | 'handled' | 'cc';

/** 工单列表筛选态 */
export interface WorkOrderFilterValue {
  /** 关键词（主筛选行与高级搜索面板共用同一个输入框） */
  keyword: string;
  /** 工单分类 */
  category: WorkOrderCategory;
  /** 工单状态 */
  status: CrmWorkOrderStatus | null;
  /** 工单类型 */
  orderType: CrmWorkOrderType | null;
  /** 紧急程度 */
  priority: CrmPriority | null;
  /** 等待时间（小时数；后端暂无入参） */
  waitHours: string | null;
  /** 发起时间区间（映射到后端 create_time 的 dateStart/dateEnd） */
  createRange: [string, string] | null;
  /** 处理时间区间（后端暂无入参） */
  handleRange: [string, string] | null;
  /** 发起人员 */
  creatorId: string | null;
  /** 发起部门（映射到后端 dept_id） */
  creatorDeptId: string | null;
  /** 处理人员 */
  handlerId: string | null;
  /** 处理部门（后端暂无入参） */
  handlerDeptId: string | null;
}

/**
 * 后端暂时不支持的条件。
 *
 * 20261027-chenweihua：这些条件在原型里有、在页面上的控件也保留，
 * 但后端没有对应入参 —— 页面禁用它们并标注，避免用户以为是自己选错了。
 */
export const WORK_ORDER_UNSUPPORTED_FILTERS = [
  '等待时间（后端无等待时长入参）',
  '处理时间（后端只有创建时间区间）',
  '处理部门（工单表未存处理部门）',
  '抄送给我的（工单表未存抄送人）'
] as const;

/** 空筛选态 */
export function createWorkOrderFilters(): WorkOrderFilterValue {
  return {
    keyword: '',
    category: 'all',
    status: null,
    orderType: null,
    priority: null,
    waitHours: null,
    createRange: null,
    handleRange: null,
    creatorId: null,
    creatorDeptId: null,
    handlerId: null,
    handlerDeptId: null
  };
}

/** 分页入参 */
export interface WorkOrderPageInput {
  pageNum: number;
  pageSize: number;
}

/** 当前登录人（页签「我发起的 / 我处理的」与数据范围口径要用） */
export interface WorkOrderViewer {
  userId: string;
  /** 是否超管 / 管理员：决定「全部工单」这一档拿到的是 all 还是 mine */
  isSuperAdmin: boolean;
}

/**
 * 由筛选态拼出后端查询对象。
 *
 * @param filters 当前筛选态
 * @param page 分页参数
 * @param viewer 当前登录人（用于把「我发起的 / 我处理的」翻成 creatorId / handlerId，
 *               以及决定「全部工单」的数据范围）
 */
export function buildWorkOrderQuery(
  filters: WorkOrderFilterValue,
  page: WorkOrderPageInput,
  viewer?: WorkOrderViewer
): CrmWorkOrderQuery {
  const query: CrmWorkOrderQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    // 20261106-chenweihua（审计 C-2）：工单的归属有两个列（发起 / 处理），
    // 口径由后端按登录人算（creator_id 或 handler_id 命中即可见）；
    // 下面任一页签/筛选点名了某个人时，后端按「显式条件优先」放行收敛。
    scope: crmScopeWithoutTabs(viewer?.isSuperAdmin ?? false),
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.orderType) query.orderType = filters.orderType;
  if (filters.priority) query.priority = filters.priority;
  if (filters.creatorId) query.creatorId = filters.creatorId;
  if (filters.creatorDeptId) query.deptId = filters.creatorDeptId;
  if (filters.handlerId) query.handlerId = filters.handlerId;
  if (filters.createRange) {
    query.dateStart = filters.createRange[0];
    query.dateEnd = filters.createRange[1];
  }
  // 20261027-chenweihua：分类页签落到具体的发起人 / 处理人条件上 ——
  // 后端没有「工单分类」入参，但 creatorId / handlerId 有，语义等价。
  if (viewer?.userId) {
    if (filters.category === 'created') query.creatorId = viewer.userId;
    if (filters.category === 'handled') query.handlerId = viewer.userId;
  }
  return query;
}

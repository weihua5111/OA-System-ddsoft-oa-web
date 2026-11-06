/**
 * 客户关怀列表的筛选态与查询参数构造
 *
 * 20261028-chenweihua：原型的筛选行是 7天内过生日客户 / 客户状态 / 客户类型 / 客户星级 / 状态，
 * 后端 `CustomerCareQuery` 支持 keyword / status / careType / customerId / contactId 与日期区间，
 * 没有「客户状态 / 客户类型 / 客户星级 / 生日区间」入参 ——
 * 这三个字段都挂在客户档案上，生日区间也没有开放，所以：
 * - 「状态」对应后端的 status，能精确下发；
 * - 「客户状态 / 客户类型 / 客户星级」筛选位保留但禁用，取值抄 Axure 注释原文；
 * - 「7天内过生日客户」在前端对已加载的这一页过滤，页面上写明。
 *
 * <p>20261028-chenweihua 修正：原来「客户类型」这个下拉绑的是关怀类型 careType，
 * 与原型不符 —— 原型的客户类型是「企业客户 / 个人客户」，是客户档案上的维度。
 * 关怀类型改由页签自己定（客户生日查询档固定只看生日类），不再由筛选行控制。
 */
import type { CrmCareStatus, CrmCustomerCareQuery } from '@/types/api/crms';

/** 页面筛选态 */
export interface CustomerCareFilterValue {
  keyword: string;
  /** 7天内过生日客户：null = 不限 */
  birthdayWithinDays: number | null;
  /** 处理状态 */
  status: CrmCareStatus | null;
  /** 客户状态（后端无入参，禁用） */
  customerStatus: string | null;
  /** 客户类型（后端无入参，禁用） */
  customerType: string | null;
  /** 客户星级（后端无入参，禁用） */
  customerLevel: string | null;
}

/** 空筛选态 */
export function createCustomerCareFilters(): CustomerCareFilterValue {
  return {
    keyword: '',
    birthdayWithinDays: null,
    status: null,
    customerStatus: null,
    customerType: null,
    customerLevel: null
  };
}

/**
 * 由筛选态拼出后端查询对象。
 *
 * <p>20261106-chenweihua（审计 C-2）：关怀表本轮补了 owner_id / dept_id（冗余自客户），
 * 不发 scope 后端就按默认口径收敛到「我的」，管理员进来会以为关怀提醒全没了。
 * 这里不内置 scope（与 campaign / 群发同一做法：由调用方赋 `query.scope`），
 * 因为筛选态里没有角色信息，硬塞会让构造器多出一个只有口径用途的参数。
 */
export function buildCustomerCareQuery(
  filters: CustomerCareFilterValue,
  pageNum: number,
  pageSize: number
): CrmCustomerCareQuery {
  const query: CrmCustomerCareQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  return query;
}

/** 距离下一次生日还有几天（当天算 0 天） */
export function daysUntilBirthday(birthday?: string | null, now: Date = new Date()): number | null {
  if (!birthday) return null;
  const date = new Date(birthday);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let remain = (new Date(now.getFullYear(), date.getMonth(), date.getDate()).getTime() - today) / 86400000;
  if (remain < 0) remain += 365;
  return remain;
}

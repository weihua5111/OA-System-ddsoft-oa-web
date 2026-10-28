/**
 * 联系人域列表筛选模型与查询参数转换
 *
 * 20261027-chenweihua：联系人列表 / 联系人详情 / 客户详情页的联系人面板共用同一套筛选维度，
 * 把「视图模型 → 后端 Query」的转换收在一处 ——
 * 多处各拼一次参数，漏一个字段就会表现为「下拉选了但没生效」，联调时极难定位。
 *
 * <p><b>三个日期区间互不相同</b>，不能互相顶替：
 * ① 最后跟进 = 所属**客户**的最后跟进时间（跟进记录挂在客户 / 线索 / 商机 / 订单上，联系人名下没有跟进流水）；
 * ② 联系人生日 = 生日落在区间内（生日提醒场景）；
 * ③ 最后联系 = 联系人自己的动作流水（拨打 / 短信回写的 last_contact_time）。
 */
import type { CrmContactQuery } from '@/types/api/cmrs';
import type { CrmDictOption } from '@/views/cmrs/utils/dict';
import { CRM_CONTACT_ROLE_OPTIONS } from './contactColumns';

/** 联系人列表筛选视图模型 */
export interface CrmContactFilters {
  keyword: string;
  /** 联系人角色 code */
  role: string | null;
  /** 联系人分类：关键联系人 / 普通联系人（null = 不限） */
  category: string | null;
  /** 归属人员 id */
  ownerId: string | null;
  /** 归属部门 id */
  deptId: string | null;
  /** 最后跟进（所属客户）起（yyyy-MM-dd HH:mm:ss） */
  lastFollowupStart: string | null;
  /** 最后跟进（所属客户）止（yyyy-MM-dd HH:mm:ss） */
  lastFollowupEnd: string | null;
  /** 生日起（yyyy-MM-dd） */
  birthdayStart: string | null;
  /** 生日止（yyyy-MM-dd） */
  birthdayEnd: string | null;
  /** 最后联系起（yyyy-MM-dd HH:mm:ss） */
  lastContactStart: string | null;
  /** 最后联系止（yyyy-MM-dd HH:mm:ss） */
  lastContactEnd: string | null;
  /** 创建时间起（yyyy-MM-dd） */
  createStart: string | null;
  /** 创建时间止（yyyy-MM-dd） */
  createEnd: string | null;
}

/** 空筛选条件 */
export function createEmptyContactFilters(): CrmContactFilters {
  return {
    keyword: '',
    role: null,
    category: null,
    ownerId: null,
    deptId: null,
    lastFollowupStart: null,
    lastFollowupEnd: null,
    birthdayStart: null,
    birthdayEnd: null,
    lastContactStart: null,
    lastContactEnd: null,
    createStart: null,
    createEnd: null
  };
}

/** 角色选项（原型筛选栏的「角色」下拉） */
export const CRM_CONTACT_ROLE_SELECT_OPTIONS: CrmDictOption[] = CRM_CONTACT_ROLE_OPTIONS.map(option => ({
  label: option.label,
  value: option.value
}));

/** 联系人分类选项（高级搜索面板的「联系人分类」） */
export const CRM_CONTACT_CATEGORY_OPTIONS: CrmDictOption[] = [
  { label: '关键联系人', value: 'key' },
  { label: '普通联系人', value: 'normal' }
];

/** 筛选 → 后端查询参数；空值不落到请求里，避免后端把 null 当成过滤条件 */
export function toContactQuery(filters: CrmContactFilters): CrmContactQuery {
  const query: CrmContactQuery = { keyword: filters.keyword.trim() || null };
  if (filters.role) query.role = filters.role;
  if (filters.category === 'key') query.isKey = true;
  else if (filters.category === 'normal') query.isKey = false;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.deptId) query.deptId = filters.deptId;
  if (filters.lastFollowupStart) query.lastFollowupStart = filters.lastFollowupStart;
  if (filters.lastFollowupEnd) query.lastFollowupEnd = filters.lastFollowupEnd;
  if (filters.birthdayStart) query.birthdayStart = filters.birthdayStart;
  if (filters.birthdayEnd) query.birthdayEnd = filters.birthdayEnd;
  if (filters.lastContactStart) query.lastContactStart = filters.lastContactStart;
  if (filters.lastContactEnd) query.lastContactEnd = filters.lastContactEnd;
  if (filters.createStart) query.dateStart = filters.createStart;
  if (filters.createEnd) query.dateEnd = filters.createEnd;
  return query;
}

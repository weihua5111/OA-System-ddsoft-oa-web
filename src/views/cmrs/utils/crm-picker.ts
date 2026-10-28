/**
 * CMR 模块下拉选项装载（人员 / 客户）
 *
 * 20261026-chenweihua：
 * - 列表页与详情页都要用「负责人 / 协作人 / 客户」三类选项，各自实现一套会出现
 *   同一份数据在两个页面口径不一致（下拉里一个人两种写法），所以选项只从这里出。
 * - 人员走用户选择器接口而不是管理端 /system/user/list：后者带 system:user:list 权限，
 *   普通成员必然 403，负责人筛选会直接空掉。
 */
import { getUserSelectorList } from '@/service/api/im-contacts';
import { crmCustomerApi } from '@/service/api/cmrs';

/**
 * 下拉选项（value 一律字符串：雪花 ID 用 number 承载会丢精度）。
 *
 * 20261026-chenweihua：用 `type` 而不是 `interface` ——
 * Naive UI 的 `SelectBaseOption` 带索引签名，
 * TypeScript 只给类型别名隐式索引签名，interface 没有，
 * 用 interface 时赋给 `:options` 直接类型不兼容。
 */
export type CrmPickerOption = {
  label: string;
  value: string;
  /** 姓名（不含部门后缀）：转移命令要的是姓名本身，label 里带了部门 */
  name?: string;
  deptId?: string | null;
  deptName?: string | null;
};

/** 用户选择器返回行（只声明用得到的字段，其余一律忽略） */
interface UserSelectorRow {
  id?: string | number;
  userId?: string | number;
  name?: string;
  nickname?: string;
  username?: string;
  deptId?: string | number;
  deptName?: string;
}

/**
 * 从载荷里取行数组。
 *
 * 20261026-chenweihua：同一接口的返回形状有两种 —— 列表接口返回数组，
 * 而带 total 的分页包装返回 { total, data }；两种都出现过，故按形状分别取，
 * 不用「数组 or 对象」的联合断言糊过去。
 */
function extractRows(payload: unknown): UserSelectorRow[] {
  if (Array.isArray(payload)) return payload as UserSelectorRow[];
  if (payload && typeof payload === 'object') {
    const inner = (payload as { data?: unknown }).data;
    if (Array.isArray(inner)) return inner as UserSelectorRow[];
  }
  return [];
}

/**
 * 人员选项（负责人 / 协作人 / 转交目标）。
 *
 * 20261026-chenweihua：一次取全量（pageSize 1000），页面内多处复用同一份选项，
 * 每次展开下拉都重新拉一遍会把接口打满。
 */
export async function fetchCrmUserOptions(): Promise<CrmPickerOption[]> {
  const res = await getUserSelectorList({ pageNum: 1, pageSize: 1000 });
  // 失败必须冒出来：静默返回空数组会被当成「没有可选人员」，用户无从判断是接口挂了还是真没人
  if (res.error) throw res.error;
  return extractRows(res.data)
    .map(row => {
      const id = row.userId ?? row.id;
      if (id === undefined || id === null) return null;
      const name = row.name || row.nickname || row.username || String(id);
      return {
        label: row.deptName ? `${name}（${row.deptName}）` : name,
        value: String(id),
        name,
        deptId: row.deptId === undefined || row.deptId === null ? null : String(row.deptId),
        deptName: row.deptName ?? null
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

/**
 * 客户选项（客户筛选 / 客户选择）。
 *
 * @param keyword 客户名称或编号关键字，留空取默认列表（后端有上限，不会无限拉）
 */
export async function fetchCrmCustomerOptions(keyword?: string): Promise<CrmPickerOption[]> {
  const list = await crmCustomerApi.list(keyword ? { keyword } : {});
  return list.map(item => ({ label: item.customerName, value: item.id, name: item.customerName }));
}

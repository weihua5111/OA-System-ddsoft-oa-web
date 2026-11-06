/**
 * 财务域的「我的 / 全部 / 下属」页签
 *
 * 20261027-chenweihua：原型里费用管理、退款管理、全部报销单三个页面各有一组
 * 名字不同的同构页签（我的费用 / 全部费用 / 下属费用、我的退款 / 全部退款 / 下属退款、
 * 我的报销单 / 全部报销单 / 下属报销单）—— 结构一样，只是文案不同，
 * 所以页签定义与归属口径收在这里，三个页面各写一遍早晚会走样。
 *
 * 20261030-chenweihua（BP-11）：**「下属」这一档现在按部门收敛**。
 * 财务六张表都补了 dept_id 列，后端 CrmDataScopeResolver 的 subordinate 档
 * 按 dept_id = 当前登录人部门过滤 —— 页签名与实际口径终于对上了。
 *
 * 20261030-chenweihua（BP-11）：**「全部」这一档只有超管能真的看到全量**。
 * 非超管请求该档时后端降级为「我的」，前端也不给非超管显示这个页签。
 */
import type { CrmScope } from '@/store/modules/crms';
import type { CrmDataScope } from '@/types/api/crms';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';

/** 页签取值 */
export type FinanceScopeTabKey = 'mine' | 'all' | 'subordinate';

/** 页签定义 */
export interface FinanceScopeTab {
  label: string;
  value: FinanceScopeTabKey;
}

/** 三个页面的页签文案各不相同，这里由调用方给 */
export interface FinanceScopeTabLabels {
  mine: string;
  all: string;
  subordinate: string;
}

/**
 * 生成页签列表。
 *
 * @param labels 三个页签的文案（各页不同）
 * @param isSuper 是否超管（超管才显示「全部」）
 */
export function buildFinanceScopeTabs(labels: FinanceScopeTabLabels, isSuper: boolean): FinanceScopeTab[] {
  // 20261027-chenweihua：页签顺序按原型截图 —— 全部 / 我的 / 下属。
  // 早先写成「我的 / 全部 / 下属」，是照着别的模块的默认值猜的，
  // 与原型《费用管理》《退款管理》《全部报销单》三张截图的排列相反。
  const tabs: FinanceScopeTab[] = [
    { label: labels.all, value: 'all' },
    { label: labels.mine, value: 'mine' },
    { label: labels.subordinate, value: 'subordinate' }
  ];
  return isSuper ? tabs : tabs.filter(tab => tab.value !== 'all');
}

/**
 * 按页签算出「归属人」过滤值。
 *
 * @param tab 当前页签
 * @param currentUserId 当前登录人 id
 * @returns 传给后端的 ownerId / applicantId；undefined 表示不按归属过滤
 *
 * 20261030-chenweihua（BP-11）：「下属」这一档**不再按 owner_id 过滤** ——
 * 财务六张表都补了 dept_id 列，后端按 dept_id 收敛才是「本部门的单据」；
 * 继续按 owner_id 过滤的话，「下属」页签查出来的还是「我自己名下的」，
 * 页签名与实际口径不符。改由 {@link financeScopeQuery} 传 scope=subordinate。
 */
export function financeScopeOwnerId(tab: FinanceScopeTabKey, currentUserId: string | undefined): string | undefined {
  // 20261030-chenweihua（BP-11）：「全部」与「下属」都不按人过滤：
  // 「全部」靠 scope=all（超管可见全量），「下属」靠 scope=subordinate（按 dept_id 收敛）
  if (tab !== 'mine') return undefined;
  return currentUserId || undefined;
}

/**
 * 页签 → 后端数据范围入参（契约 §2.2）。
 *
 * 20261030-chenweihua（BP-11）：把页签口径显式传给后端，
 * 由后端统一收敛（前端与后端各写一份口径，迟早会分叉）。
 */
export function financeScopeQuery(tab: FinanceScopeTabKey): CrmDataScope {
  if (tab === 'all') return 'all';
  if (tab === 'subordinate') return 'subordinate';
  return 'mine';
}

/**
 * 没有页签的财务页（回款 / 回款计划 / 发票）的数据范围。
 *
 * 20261030-chenweihua（BP-11）：原型这三个页面没有「我的 / 全部 / 下属」页签，
 * 页面上就是一份列表。所以：
 * - 超管取「全部」—— 不然管理员进来只看到自己那几行，会以为数据丢了；
 * - 其他人取「我的」—— 与 CRM 其余域的默认口径一致。
 */
export function financeScopeWithoutTabs(isSuper: boolean): CrmDataScope {
  // 20261106-chenweihua：口径本体已抽到 utils/crm-scope（营销、办公域的无页签列表要用同一套），
  // 这里保留函数名是因为四个财务页面都在调它，改动面留在最小一侧。
  return crmScopeWithoutTabs(isSuper);
}

/** 「下属」口径的说明文案（页面口径卡里引用，保证三个页面说法一致） */
export const FINANCE_SUBORDINATE_NOTE =
  '「下属」这一档按**部门**收敛：后端按单据的 dept_id（归属部门）过滤，只看得到本部门的单据。';

/**
 * 页签 → 数据范围（store 口径）。
 *
 * 20261027-chenweihua：CRM 的 store 里有一份全局数据范围，切页签时同步它，
 * 这样从这一页跳到别的 CRM 页面时，范围口径是一致的。
 */
export function financeScopeToCrmScope(tab: FinanceScopeTabKey): CrmScope {
  if (tab === 'all') return 'all';
  if (tab === 'subordinate') return 'subordinate';
  return 'mine';
}

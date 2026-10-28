/**
 * 财务域的「我的 / 全部 / 下属」页签
 *
 * 20261027-chenweihua：原型里费用管理、退款管理、全部报销单三个页面各有一组
 * 名字不同的同构页签（我的费用 / 全部费用 / 下属费用、我的退款 / 全部退款 / 下属退款、
 * 我的报销单 / 全部报销单 / 下属报销单）—— 结构一样，只是文案不同，
 * 所以页签定义与归属口径收在这里，三个页面各写一遍早晚会走样。
 *
 * 20261027-chenweihua：**「全部」这一档只有超管能真的看到全量**。
 * 财务域的后端应用服务走的是自己的归属收敛（FinanceUserSupport + withOwnerScope），
 * 不走 CrmDataScopeResolver，也没有消费 scope 参数 ——
 * 非超管不显式传 ownerId 时后端会自动收敛到当前登录人，
 * 所以给普通用户看「全部」这一档只会得到一份名不副实的列表。
 * 与客户列表页同一口径：非超管不显示「全部」页签。
 *
 * 20261027-chenweihua：**「下属」这一档目前与「我的」同口径**。
 * 财务六张表都没有 dept_id 列，后端没有「按部门收敛」的入参，
 * 部门树端口也还没接入 —— 页签保留在原型位置，页面上写明当前口径，
 * 不把「下属」伪装成已经按部门过滤。
 */
import type { CrmScope } from '@/store/modules/cmrs';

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
 */
export function financeScopeOwnerId(tab: FinanceScopeTabKey, currentUserId: string | undefined): string | undefined {
  if (tab === 'all') return undefined;
  // 20261027-chenweihua：下属这一档当前与「我的」同口径（后端无部门收敛入参）
  return currentUserId || undefined;
}

/** 「下属」口径的说明文案（页面口径卡里引用，保证三个页面说法一致） */
export const FINANCE_SUBORDINATE_NOTE =
  '「下属」这一档当前与「我的」同口径：财务单据表没有部门列，后端还没有按部门收敛的入参（随 BP 包补齐）。';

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

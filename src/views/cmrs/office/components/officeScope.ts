/**
 * 办公域的「全部 / 我的 / 下属」页签
 *
 * 20261027-chenweihua：办公域有五个页面带同构页签（工作报告 / 移动签到 /
 * 员工绩效 / 业绩提成 / 文档管理），只是文案各不相同 ——
 * 页签定义与归属口径收在这里，各页只给文案。
 *
 * <p>20261027-chenweihua：**「全部」这一档只有超管能真的看到全量**。
 * 办公域后端走的是自己的归属收敛，非超管不显式传归属人时后端会自动收敛到当前登录人，
 * 所以给普通用户看「全部」只会得到一份名不副实的列表 ——
 * 与客户列表页、��务域同一口径：非超管不显示「全部」页签。
 *
 * <p>20261027-chenweihua：**「下属」这一档当前与「我的」同口径**。
 * 这些表都没有可用于部门收敛的入参（考勤 / 绩效 / 提成 / 文档域后端尚未开放接口），
 * 页签保留在原型位置，页面上写明当前口径，不把「下属」伪装成已经按部门过滤。
 */
import type { CrmScope } from '@/store/modules/cmrs';

/** 页签取值 */
export type OfficeScopeTabKey = 'all' | 'mine' | 'subordinate';

/** 页签定义 */
export interface OfficeScopeTab {
  label: string;
  value: OfficeScopeTabKey;
}

/** 各页的页签文案 */
export interface OfficeScopeTabLabels {
  mine: string;
  all: string;
  subordinate: string;
}

/**
 * 生成页签列表（顺序按原型：全部 / 我的 / 下属）。
 *
 * @param labels 三个页签的文案（各页不同）
 * @param isSuper 是否超管（超管才显示「全部」）
 */
export function buildOfficeScopeTabs(labels: OfficeScopeTabLabels, isSuper: boolean): OfficeScopeTab[] {
  const tabs: OfficeScopeTab[] = [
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
 * @returns 传给后端的归属人 id；undefined 表示不按归属过滤
 */
export function officeScopeOwnerId(tab: OfficeScopeTabKey, currentUserId: string | undefined): string | undefined {
  if (tab === 'all') return undefined;
  // 20261027-chenweihua：下属这一档当前与「我的」同口径（后端无部门收敛入参）
  return currentUserId || undefined;
}

/** 「下属」口径的说明文案（页面口径卡里引用，保证各页说法一致） */
export const OFFICE_SUBORDINATE_NOTE =
  '「下属」这一档当前与「我的」同口径：后端还没有按部门收敛的入参（随 BP 包补齐）。';

/**
 * 页签 → 数据范围（store 口径）。
 *
 * 20261027-chenweihua：CRM 的 store 里有一份全局数据范围，切页签时同步它，
 * 这样从这一页跳到别的 CRM 页面时，范围口径是一致的。
 */
export function officeScopeToCrmScope(tab: OfficeScopeTabKey): CrmScope {
  if (tab === 'all') return 'all';
  if (tab === 'subordinate') return 'subordinate';
  return 'mine';
}

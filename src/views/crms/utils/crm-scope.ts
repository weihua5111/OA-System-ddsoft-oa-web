/**
 * CRM 数据范围（契约 §2.2）在前端的落点
 *
 * 20261026-chenweihua：页面上用短码做 Tab（sub / collab / subCollab），
 * 契约里用完整 code（subordinate / collaborated）—— 两套码并存时，
 * 后端匹配不上 scope 就会静默按「我的」处理，
 * 页面表现为「切了下属还是自己的数据」，极难定位。
 * 故把映射收在这一处，页面只管传自己的分类值。
 *
 * 20261106-chenweihua：「没有页签的列表页怎么取 scope」原本写死在财务目录的
 * `financeScopeWithoutTabs` 里，其他域要复用只能复制一份 —— 复制的结果是两处口径各自漂移，
 * 表现为「同一个人在财务页看得到全部、在营销页只看到自己那几行」。
 * 两个口径收在同一个文件，是因为它们是同一个契约条文的两种落地。
 */
import type { CrmDataScope } from '@/types/api/crms';

/** 分类值 → 契约 code */
const CATEGORY_TO_SCOPE: Record<string, CrmDataScope> = {
  mine: 'mine',
  sub: 'subordinate',
  subordinate: 'subordinate',
  collab: 'collaborated',
  collaborated: 'collaborated',
  // 下属协作 = 下属 ∪ 我协作的；后端没有并集口径，
  // 而两档在服务端都降级为「本部门可见」，取其一结果相同
  subCollab: 'subordinate',
  sub_collab: 'subordinate',
  public: 'public',
  all: 'all'
};

/**
 * 把页面分类值翻译成契约数据范围 code。
 *
 * @param category 页面上的分类值（如 sub / collab）
 * @returns 契约 code；分类为空或无法识别时返回 undefined（不传 scope，由后端按默认口径处理）
 */
export function toCrmDataScope(category?: string | null): CrmDataScope | undefined {
  if (!category) {
    return undefined;
  }
  return CATEGORY_TO_SCOPE[category];
}

/**
 * 没有「我的 / 下属 / 全部」页签的列表页的数据范围。
 *
 * - 超管取 `all`：不然管理员进来只看到自己名下那几行，会以为数据丢了；
 * - 其他人取 `mine`：与 CRM 其余域的默认口径（不传 scope 即「我的」）一致。
 *
 * @param isSuper 当前登录人是否超管 / 管理员
 */
export function crmScopeWithoutTabs(isSuper: boolean): CrmDataScope {
  return isSuper ? 'all' : 'mine';
}

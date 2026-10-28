/**
 * 页面分类 → 契约数据范围 code 的映射
 *
 * 20261026-chenweihua：页面上用短码做 Tab（sub / collab / subCollab），
 * 契约里用完整 code（subordinate / collaborated）—— 两套码并存时，
 * 后端匹配不上 scope 就会静默按「我的」处理，
 * 页面表现为「切了下属还是自己的数据」，极难定位。
 * 故把映射收在这一处，页面只管传自己的分类值。
 */
import type { CrmDataScope } from '@/types/api/cmrs';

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

/**
 * CRM 产品主数据权限码
 *
 * 20261123-chenweihua：产品主数据页（/crms/config/product）的权限点。
 * 后端 `ProductController` 只有两个权限串：`crm:product:list`（列表/分类树）
 * 与 `crm:product:edit`（新建/修改/删除都走它）—— 页面严格按这两条门控，
 * 不自己编第三个码（编了后端不认，等于永远 403）。
 */

/** 权限点 */
export interface CrmProductPerm {
  /** 权限码 */
  code: string;
  /** 权限名称 */
  label: string;
}

export const CRM_PRODUCT_PERMS = {
  list: { code: 'crm:product:list', label: '产品查询' } satisfies CrmProductPerm,
  edit: { code: 'crm:product:edit', label: '产品维护' } satisfies CrmProductPerm
};

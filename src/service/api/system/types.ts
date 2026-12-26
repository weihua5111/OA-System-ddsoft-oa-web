/**
 * 系统管理模块服务层补齐类型。
 *
 * 全局 `Api.System`（src/typings/api/system.api.d.ts，本分区禁改）目前只覆盖了
 * 字典数据/岗位/租户等部分成员，dict / post / tenant / tenant-package / menu /
 * social 等 service 文件引用的 DictType*、Post*、Tenant*、MenuList、Social 等
 * 成员尚未声明。这里按各 API 文件的真实请求/响应契约在 service 层补齐，
 * 仅做类型声明，不包含运行时代码；后续主控若把同名类型补进 src/typings，
 * 可平滑删除本文件并改回全局引用。
 */

/* ---------------------------------- 字典类型 ---------------------------------- */

/** 字典类型（sys_dict_type） */
export interface DictType {
  dictId?: number | string;
  dictName?: string;
  dictType?: string;
  status?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  remark?: string;
  [key: string]: unknown;
}

/** 字典类型查询参数 */
export type DictTypeSearchParams = Partial<Pick<DictType, 'dictName' | 'dictType' | 'status'>> & {
  pageNum?: number;
  pageSize?: number;
  [key: string]: unknown;
};

/** 字典类型分页列表（TableDataInfo 形状） */
export interface DictTypeList {
  rows: DictType[];
  total: number;
  code?: number;
  msg?: string;
  [key: string]: unknown;
}

/** 字典类型新增/修改参数 */
export type DictTypeOperateParams = Partial<DictType> & {
  dictId?: number | string;
};

/* ----------------------------------- 岗位 ----------------------------------- */

/** 岗位（sys_post） */
export interface Post {
  postId?: number | string;
  postCode?: string;
  postName?: string;
  postSort?: number;
  status?: string;
  remark?: string;
  createTime?: string;
  [key: string]: unknown;
}

/** 岗位查询参数 */
export type PostSearchParams = {
  postCode?: string;
  postName?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
  [key: string]: unknown;
};

/** 岗位分页列表 */
export interface PostList {
  rows: Post[];
  total: number;
  code?: number;
  msg?: string;
  [key: string]: unknown;
}

/** 岗位新增/修改参数 */
export type PostOperateParams = Partial<Post> & {
  postId?: number | string;
};

/* ----------------------------------- 租户 ----------------------------------- */

/** 租户（sys_tenant） */
export interface Tenant {
  tenantId?: string;
  companyName?: string;
  contactUserName?: string;
  contactPhone?: string;
  domain?: string;
  packageId?: number | string;
  expireTime?: string;
  accountCount?: number;
  status?: string;
  address?: string;
  licenseNumber?: string;
  intro?: string;
  remark?: string;
  createTime?: string;
  [key: string]: unknown;
}

/** 租户查询参数 */
export type TenantSearchParams = Partial<
  Pick<Tenant, 'companyName' | 'contactUserName' | 'contactPhone' | 'status'>
> & {
  pageNum?: number;
  pageSize?: number;
  [key: string]: unknown;
};

/** 租户分页列表 */
export interface TenantList {
  rows: Tenant[];
  total: number;
  code?: number;
  msg?: string;
  [key: string]: unknown;
}

/** 租户新增/修改参数 */
export type TenantOperateParams = Partial<Tenant> & {
  tenantId?: string;
};

/** 同步租户套餐参数 */
export interface TenantPackageSyncParams {
  tenantId: string | number;
  packageId?: string | number;
  [key: string]: unknown;
}

/* ---------------------------------- 租户套餐 ---------------------------------- */

/** 租户套餐（sys_tenant_package） */
export interface TenantPackage {
  packageId?: number | string;
  packageName?: string;
  menuIds?: Array<string | number>;
  status?: string;
  remark?: string;
  createTime?: string;
  [key: string]: unknown;
}

/** 租户套餐查询参数 */
export type TenantPackageSearchParams = {
  packageName?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
  [key: string]: unknown;
};

/** 租户套餐分页列表 */
export interface TenantPackageList {
  rows: TenantPackage[];
  total: number;
  code?: number;
  msg?: string;
  [key: string]: unknown;
}

/** 租户套餐下拉元素 */
export interface TenantPackageSelectList {
  packageId: number | string;
  packageName: string;
  [key: string]: unknown;
}

/** 租户套餐新增/修改/状态参数 */
export type TenantPackageOperateParams = Partial<TenantPackage> & {
  packageId?: number | string;
};

/* ----------------------------------- 菜单 ----------------------------------- */

/** 菜单列表（RuoYi /system/menu/list 与 treeselect 的载荷均为菜单数组） */
export type MenuList = Api.System.Menu[];

/** 租户套餐关联菜单树选择响应 */
export interface TenantPackageMenuTreeSelect {
  menus?: Api.System.Menu[];
  checkedKeys?: Array<string | number>;
  [key: string]: unknown;
}

/* ---------------------------------- 社交账号 ---------------------------------- */

/** 社会化关系（sys_social） */
export interface Social {
  id?: string | number;
  userId?: string | number;
  source?: string;
  openId?: string;
  unionId?: string;
  userName?: string;
  nickName?: string;
  avatar?: string;
  accessToken?: string;
  expireIn?: number;
  createTime?: string;
  [key: string]: unknown;
}

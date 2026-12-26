/**
 * 服务层共享类型
 *
 * 历史上 `#/global`（tsconfig 未配置该别名）与 system/login.ts 的 `../types`
 * 都指向一个缺失的共享类型模块。本文件在 `src/service` 内补齐这些契约类型，
 * 仅做类型声明，不包含任何运行时代码。
 *
 * 注意：`@/service/request` 的 `request` 基于 createFlatRequest，
 * 实际 resolve 值为 `FlatResponseData<unknown, T>`（`{ data, error, response }`）；
 * 本文件的 `ApiResult<T>` 描述后端 `R<T>` 外壳，仅用于请求泛型或历史标注，
 * 不要把它误当成 request 的直接返回类型。
 */

/** 后端统一响应外壳 R<T>（字段 msg 在前端归一为 message） */
export interface ApiResult<T = unknown> {
  code: number;
  message?: string;
  msg?: string;
  data: T;
}

/**
 * 分页结果。
 * 不同后端分页外壳字段不一致（MyBatis-Plus 用 rows，部分新接口用 list/records），
 * 这里全部声明为可选，由各 API 层按真实契约收窄。
 */
export interface PageResult<T = unknown> {
  total: number;
  rows?: T[];
  list?: T[];
  records?: T[];
  pageNum?: number;
  pageSize?: number;
  pageNo?: number;
  pages?: number;
}

/** 历史命名别名（部分 CMS/设置接口使用 PageResp） */
export type PageResp<T = unknown> = PageResult<T>;

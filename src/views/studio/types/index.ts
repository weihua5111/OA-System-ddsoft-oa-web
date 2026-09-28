/**
 * 20260916-chenweihua
 * 类型层统一出口。外部模块只从 '@/views/studio/types' 引入，不直接深入子文件，
 * 便于后续拆分或重命名子文件时不牵连调用方。
 *
 * 依赖：types/schema.ts、types/paint.ts、types/geometry.ts、types/material.ts
 * 被依赖：studio 模块内所有层
 * 约束：本文件只有类型导出（export type *），编译后不产生运行时代码
 */

export type * from './schema';
export type * from './paint';
export type * from './geometry';
export type * from './material';
export type * from './layout';
export type * from './component';
export type * from './token';
export type * from './datasource';
export type * from './breakpoints';
export type * from './textStyle';

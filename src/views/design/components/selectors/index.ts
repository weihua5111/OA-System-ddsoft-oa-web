/**
 * 设计器选择器组件统一导出
 * 20260528-陈伟华-新增 Element Plus 版本选择器组件
 */

export { default as FormSelector } from '../FormSelector/index.vue';
export { default as RoleSelector } from '../RoleSelector/index.vue';
export { default as DepartmentSelector } from '../DepartmentSelector/index.vue';
export { default as PositionSelector } from '../PositionSelector/index.vue';
export { default as UserSelector } from '../UserSelector/index.vue';
export { default as SelectorDemo } from './SelectorDemo.vue';

// 类型导出
export interface FormItem {
  id: string;
  name: string;
  code: string;
  version: number;
  createByName?: string;
  createTime?: string;
}

export interface RoleItem {
  id: string | number;
  name: string;
  code?: string;
  status?: number;
}

export interface DeptItem {
  id: string | number;
  name: string;
  parentId?: string | number;
  count?: number;
  children?: DeptItem[];
}

export interface PositionItem {
  label: string;
  value: string;
}

export interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
  gender?: number;
  enabledMark?: number;
  position?: string;
  dept?: string;
  onTheJob?: string;
  isfav?: boolean;
  photo?: string;
}

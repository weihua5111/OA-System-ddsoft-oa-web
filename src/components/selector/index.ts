/**
 * 高性能选择器组件库
 * 功能完全对齐前端旧版，同时遵循Vue3高性能开发规范。
 *
 * 使用示例: import { DeptSelectorModal, RoleSelectorModal, UserSelectorModal, IconSelector } from '@/components/selector';
 */
export { default as DeptSelectorModal } from '../DeptSelectorModal.vue';
export { default as RoleSelectorModal } from '../RoleSelectorModal.vue';
export { default as UserSelectorModal } from '../UserSelectorModal.vue';
export { default as IconSelector } from './IconSelector.vue';
export { default as SelectorDemo } from './SelectorDemo.vue';

// 类型导出
export type { DeptItem } from '../DeptSelectorModal.vue';
export type { RoleItem } from '../RoleSelectorModal.vue';
export type { UserItem } from '../UserSelectorModal.vue';
export type { IconItem, IconType } from './IconSelector.vue';

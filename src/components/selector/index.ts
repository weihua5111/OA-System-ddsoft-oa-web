/**
 * 高性能选择器组件库
 * 功能完全对齐前端旧版，同时遵循 Vue3 高性能开发规范。
 *
 * 使用示例:
 *   import { DeptSelectorModal, UserSelectorModal, AppSelectorModal, ArticleSelectorModal }
 *   from '@/components/selector';
 *
 * 所有选择器遵循统一签名:
 *   - Props: visible / modelValue / single / limit / zIndex / variant?
 *   - Event: update:visible / update:modelValue / confirm / cancel
 *   - 用法：父组件 v-model:visible + v-model:selectedItems，confirm 时拿到最终数组
 */
export { default as DeptSelectorModal } from '../DeptSelectorModal.vue';
export { default as RoleSelectorModal } from '../RoleSelectorModal.vue';
export { default as UserSelectorModal } from '../UserSelectorModal.vue';
export { default as AppSelectorModal } from '../AppSelectorModal.vue';
export { default as ArticleSelectorModal } from '../ArticleSelectorModal.vue';
export { default as IconSelector } from './IconSelector.vue';
export { default as SelectorDemo } from './SelectorDemo.vue';

// 类型导出
export type { DeptItem } from '../DeptSelectorModal.vue';
export type { RoleItem } from '../RoleSelectorModal.vue';
export type { UserItem } from '../UserSelectorModal.vue';
export type { AppItem } from '../AppSelectorModal.vue';
export type { ArticleItem } from '../ArticleSelectorModal.vue';
export type { IconItem, IconType } from './IconSelector.vue';

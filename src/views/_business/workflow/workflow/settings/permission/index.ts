/**
 * permission - 流程权限配置模块导出
 *
 * 导出所有流程权限配置相关的组件和类型
 */

// 类型导出
export * from './types';

// 主组件导出
export { default as PermissionConfig } from './index.vue';

// 子组件导出
export { default as UserPermission } from './components/UserPermission.vue';
export { default as RolePermission } from './components/RolePermission.vue';
export { default as DeptPermission } from './components/DeptPermission.vue';
export { default as ExpressionPermission } from './components/ExpressionPermission.vue';

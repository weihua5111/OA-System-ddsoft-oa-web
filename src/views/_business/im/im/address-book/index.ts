/**
 * FlowEngine 通讯录模块入口文件
 * 企业级通讯录/人员管理模块
 * @author chenweihua
 * @version 1.0.0
 */

// 组件导出
export { default as AddressBook } from './index.vue';

// 子组件导出
export { default as OrganizationTree } from './components/OrganizationTree.vue';
export { default as UserTable } from './components/UserTable.vue';
export { default as UserList } from './components/UserList.vue';
export { default as UserDetail } from './components/UserDetail.vue';
export { default as UserDetailDrawer } from './components/UserDetailDrawer.vue';
export { default as UserFilters } from './components/UserFilters.vue';
export { default as AddUserModal } from './components/AddUserModal.vue';
export { default as EditUserModal } from './components/EditUserModal.vue';
export { default as UserQRCode } from './components/UserQRCode.vue';
export { default as ImportUsers } from './components/ImportUsers.vue';
export { default as ExportUsers } from './components/ExportUsers.vue';
export { default as UserManagement } from './components/UserManagement.vue';
export { default as UserInfo } from './components/UserInfo.vue';

// API导出
export * as addressBookApi from './api/index';

// 类型导出
export type * from './types';

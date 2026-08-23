/**
 * FlowEngine IM 模块入口文件
 * 高性能企业级即时通讯模块
 * @author chenweihua
 * @version 1.0.0
 */

// 组件导出
export { default as IMContainer } from './index.vue';
export { default as IMLayout } from './IMLayout.vue';
export { default as SessionList } from './components/SessionList.vue';
export { default as MessageArea } from './components/MessageArea.vue';
export { default as SendBox } from './components/SendBox.vue';
export { default as ImFloatButton } from './components/ImFloatButton.vue';
export { default as ImDialog } from './components/ImDialog.vue';
export { default as UserCard } from './components/UserCard.vue';
export { default as GroupPanel } from './components/GroupPanel.vue';
export { default as CreateGroupDialog } from './components/CreateGroupDialog.vue';
export { default as ForwardDialog } from './components/ForwardDialog.vue';
export { default as EmojiPicker } from './components/EmojiPicker.vue';
export { default as SmartAssistant } from './components/SmartAssistant.vue';
export { default as ReadReceipt } from './components/ReadReceipt.vue';
export { default as VirtualMessageList } from './components/VirtualMessageList.vue';

// 通讯录组件导出
export { default as AddressBook } from './address-book/index.vue';
export { default as OrganizationTree } from './address-book/components/OrganizationTree.vue';
export { default as UserTable } from './address-book/components/UserTable.vue';
export { default as UserDetailDrawer } from './address-book/components/UserDetailDrawer.vue';
export { default as AddUserModal } from './address-book/components/AddUserModal.vue';

// Store导出
export { useImStore } from './store/im';

// API导出
export * as imApi from './api/index';
export * as addressBookApi from './address-book/api/index';

// WebSocket服务导出
export { imWebSocket } from '@/utils/im-websocket';

// 类型导出
export type * from './types/im';
export type * from './address-book/types/index';

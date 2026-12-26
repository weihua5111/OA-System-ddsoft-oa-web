/**
 * FlowEngine IM 模块入口文件
 * 统一引擎：systemDesign + useImWebSocket；统一 UI 入口：/wecom
 * 悬浮球为第二入口（跳转 /wecom），不再挂载 ImDialog 浮窗壳
 * @author chenweihua
 * @version 2.0.0
 */

// 组件导出（生产路径使用）
export { default as SessionList } from './components/SessionList.vue';
export { default as MessageArea } from './components/MessageArea.vue';
export { default as MessageBubbleContent } from './components/MessageBubbleContent.vue';
export { default as MessageListItem } from './components/MessageListItem.vue';
export { default as VirtualMessageList } from './components/VirtualMessageList.vue';
export { default as SendBox } from './components/SendBox.vue';
export { default as ImFloatButton } from './components/ImFloatButton.vue';
export { default as UserCard } from './components/UserCard.vue';
export { default as GroupPanel } from './components/GroupPanel.vue';
export { default as CreateGroupDialog } from './components/CreateGroupDialog.vue';
export { default as ForwardDialog } from './components/ForwardDialog.vue';
export { default as EmojiPicker } from './components/EmojiPicker.vue';
export { default as SmartAssistant } from './components/SmartAssistant.vue';
export { default as ReadReceipt } from './components/ReadReceipt.vue';

// 通讯录组件导出
export { default as AddressBook } from './address-book/index.vue';
export { default as OrganizationTree } from './address-book/components/OrganizationTree.vue';
export { default as UserTable } from './address-book/components/UserTable.vue';
export { default as UserDetailDrawer } from './address-book/components/UserDetailDrawer.vue';
export { default as AddUserModal } from './address-book/components/AddUserModal.vue';

// 运行时
export { bootstrapImRuntime, resetImBootstrap } from './composables/useImBootstrap';
export * as imApi from './api/index';
export * as addressBookApi from './address-book/api/index';
export { outboxPut, outboxList, outboxDelete, outboxClear, outboxIdOf } from './utils/im-outbox';
export {
  startImTabLeadership,
  stopImTabLeadership,
  isImTabLeader,
  isImTabLeadershipStarted,
  isImForceSelfConnect,
  getImTabLeadershipStats,
  relayImMessageToFollowers
} from './utils/im-tab-leader';
export { dispatchRealtimePayload, isHeartbeatMessage } from './utils/im-realtime-ingest';

// 类型导出
export type * from './types/im';
export type * from './address-book/types/index';
// 两个类型模块均导出 UserInfo，star 重导出会产生 TS2308 歧义：
// 显式指定 IM 主类型为桶导出的 UserInfo，通讯录版本以别名保留。
export type { UserInfo } from './types/im';
export type { UserInfo as AddressBookUserInfo } from './address-book/types/index';

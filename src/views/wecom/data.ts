/**
 * 企业微信 - 前端展示类型定义
 * 20261106-chenweihua（T6）：
 * - 原「纯前端静态数据」（currentUser/chatList/deptTree/contactList/groupList/workbenchCategories/
 *   quickAppList/materialList/todoList/noticeList/profileSettingGroups）已全部清除：
 *   用户可见页面（工作台/应用页/我的）改接真实接口（/workflow/task/counts、/workflow 待办列表、
 *   sys/appClassify、登录用户信息）；设计器/Studio 编辑器预览所需的静态目录迁至
 *   src/views/design/components/BusinessContainer/workbenchDemoData.ts 与
 *   src/views/studio/components/panels/biz-configs/workbenchCatalog.ts（自包含静态数据）。
 * - 本文件仅保留仍被真实逻辑（store 转换后的会话/联系人结构）使用的类型。
 */

/* ──────────── 消息类型枚举 ──────────── */
export type MessageType = 'text' | 'image' | 'file' | 'voice' | 'video' | 'link' | 'system' | 'recall';
export type OnlineStatus = 'online' | 'busy' | 'away' | 'offline';

/* ──────────── 消息条目 ──────────── */
export interface MessageItem {
  id: number;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  senderColor: string;
  /** 消息类型 */
  type: MessageType;
  content: string;
  time: string;
  isSelf: boolean;
  /** 是否已读（仅他人消息） */
  read?: boolean;
  /** 图片/文件/语音/链接卡片扩展字段 */
  fileInfo?: { name: string; size: string; icon: string };
  linkInfo?: { title: string; desc: string; url: string; image?: string };
  voiceInfo?: { duration: number };
}

/* ──────────── 会话项 ──────────── */
export interface ChatItem {
  /** 会话唯一标识（字符串，与 store.messageList 中 sessionId / id 对应） */
  id: string | number;
  type: 'group' | 'single';
  name: string;
  avatar: string;
  avatarColor: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  pinned: boolean;
  muted: boolean;
  members?: number;
  /** 群公告 */
  groupNotice?: string;
  /** 在线状态（单聊） */
  onlineStatus?: OnlineStatus;
  messages: MessageItem[];
  /** 正在输入中的人名列表 */
  typingUsers?: string[];
}

/* ──────────── 联系人 ──────────── */
export interface ContactItem {
  /** 【2026-08-08 修复】支持字符串 id（后端 user.id 可能是 UUID/"u-101"） */
  id: string | number;
  name: string;
  avatar: string;
  avatarColor: string;
  pinyin: string;
  gender: 'male' | 'female' | 'unknown';
  dept: string;
  position: string;
  email: string;
  phone: string;
  wecomId: string;
  onlineStatus: OnlineStatus;
  /** 是否已添加到通讯录 */
  added: boolean;
  isExternal: boolean;
  companyName?: string;
  tags?: string[];
  /** 所属部门ID（对应 DeptNode.id） */
  deptId: string | number;
}

/* ──────────── 群聊项 ──────────── */
export interface GroupItem {
  /** 【2026-08-08 修复】支持字符串 id */
  id: string | number;
  name: string;
  avatar: string;
  avatarColor: string;
  memberCount: number;
  lastMessage: string;
  lastTime: string;
  ownerName: string;
  type: 'internal' | 'external' | 'project';
  pinned?: boolean;
  muted?: boolean;
}

/* ──────────── 部门树节点 ──────────── */
export interface DeptNode {
  /** 【2026-08-08 修复】支持字符串 id（后端 deptData 通常是 UUID/"dept-101"） */
  id: string | number;
  name: string;
  count: number;
  children?: DeptNode[];
  expanded?: boolean;
  /** 【2026-09-11 新增】本部门直属成员原始列表（兼容 list/users/userList），点击节点时直接扁平化 */
  users?: any[];
}

/* ──────────── 待办归属维度 ──────────── */
/**
 * 20261013-待办归属维度：用于工作台日历卡片下方的占比饼图。
 * created=我新建（我发起的）/ handle=我办理（需要我处理的）/ cc=抄送我的。
 * 20261106-T6：计数改接 /workflow/task/counts 真实字段（myApplyCount/todoCount/ccCount）。
 */
export type TodoOrigin = 'created' | 'handle' | 'cc';

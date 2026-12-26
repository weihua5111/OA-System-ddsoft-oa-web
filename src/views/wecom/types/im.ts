/**
 * IM 模块 TypeScript 类型定义
 * 对接 RuoYi-Vue-Plus-5.X flowengine-im 模块 DTO
 */

// 后端 DTO 原始类型

/** 会话（ChatSessionDTO） */
export interface ImSession {
  id: string;
  sessionId: string;
  userId: string;
  userName: string;
  userPhoto: string;
  toUserId: string;
  toUserName: string;
  toUserPhoto: string;
  type: 'friend' | 'group';
  groupId: string;
  createTime: string;
  topingTime: string | null;
  lastChatTime: string;
  isTop: boolean;
  unRead: number;
  notDisturb: boolean;
  duration: string;
  isShow: boolean;
  lastMessageContent: string;
  lastMessageType: string;
}

/** 消息（MessageDTO） */
export interface ImMessage {
  msgId: string;
  cid: string;
  fromId: string;
  fromUserId: string;
  fromUsername: string;
  fromUserPhoto: string;
  toUserId: string;
  toUserName: string;
  msgSourceId: string;
  type: 'friend' | 'group';
  content: string;
  contentType: string;
  url: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  timestamp: number;
  sendTime: string;
  readState: number;
  msgReceiveType: number;
  msgSourceType: number;
  isShow: string;
  username: string;
  avatar: string;
  mine: boolean;
  createDate: string;
  replyCid: string;
  replyContent: string;
  replyInfo: any;
  isWithdrawn: string;
  /** 兼容字段（content 已在上方声明为必填 string，不再重复声明） */
  fromid?: string;
  id?: string;
}

/** 群组（GroupDTO） */
export interface ImGroup {
  groupId: string;
  groupName: string;
  groupAvatar: string;
  groupNum: string;
  createUser: string;
  createTime: string;
  groupStatus: string;
  start: boolean;
  /** 群应用 JSON（新建群时选择的应用，形如 [{"id":"1","name":"审批"}]） */
  appListJson?: string;
  /** 群应用编码串（逗号分隔） */
  apps?: string;
  /** 群文件夹ID（未配置为 null） */
  folderId?: string;
  /** 群文件夹名称（未配置为 null） */
  folderName?: string;
  members: ImGroupMember[];
}

/** 群公告（AnnouncementDTO） */
export interface AnnouncementItem {
  id: string;
  groupId: string;
  content: string;
  publisherId: string;
  publisherName: string;
  publishTime: string;
}

/** 群成员（GroupMemberDTO） */
export interface ImGroupMember {
  groupId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  position: string; // 1-群主 2-管理员 3-普通成员
  isEstoppel: boolean;
}

/** 群邀请链接（GroupInviteDTO）：扫码/打开链接后可自助入群，20261206-chenweihua */
export interface ImGroupInvite {
  /** 邀请令牌，前端拼成 /wecom?inviteToken=xxx */
  token: string;
  groupId: string;
  groupName: string;
  groupAvatar?: string;
  memberCount: number;
  /** 邀请人生成时的名称 */
  inviterName?: string;
  /** 过期时间（此后链接不可用） */
  expireTime?: string;
  /** 最大使用次数，0 表示不限 */
  maxUses?: number;
  usedCount?: number;
}

/** 群文件条目（GroupFileDTO）：群聊消息附件归档到群文件夹后的展示数据 */
export interface GroupFileItem {
  id: number;
  /** 来源消息ID：未绑定群文件夹的群用聊天记录当群文件，此时没有 id，用它作为列表 key */
  msgId?: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  fileSuffix: string;
  fileHref: string;
  createBy: string;
  createTime: string;
}

/** 群文件分页结果（GroupFilePageDTO） */
export interface GroupFilePage {
  list: GroupFileItem[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 发送消息请求（SendMessageCommand） */
export interface SendMessageCommand {
  fromId?: string;
  toUserId: string;
  content: string;
  contentType?: string;
  type?: string;
  cid?: string;
  msgId?: string;
  msgSourceType?: number;
  replyCid?: string;
  replyContent?: string;
  replyInfo?: any;
  fileName?: string;
  fileSize?: number;
  fileUrl?: string;
  extendData?: string;
}

/** 通讯录联系人 */
export interface ImContact {
  id: string;
  username: string;
  avatar: string;
  status: string;
  sign: string;
  deptName?: string;
  position?: string;
}

/** 部门树 */
export interface ImDeptNode {
  id: string;
  name: string;
  parentId: string;
  children: ImDeptNode[];
  memberCount?: number;
}

/** 通讯录数据 */
export interface ImContactData {
  departments: ImDeptNode[];
  contacts: ImContact[];
}

/** 用户详情 */
export interface ImUserInfo {
  userId: string;
  userName: string;
  avatar: string;
  name: string;
  deptName: string;
  position: string;
  phone: string;
  email: string;
  status: string;
  sign: string;
}

// WebSocket 消息类型

export interface WsMessage {
  type: 'friend' | 'group' | 'open' | 'user_login' | 'user_logout' | 'msg_state' | 'ack' | 'heartbeat' | 'error';
  id?: string;
  cid?: string;
  msgId?: string;
  fromid?: string;
  fromId?: string;
  username?: string;
  avatar?: string;
  content?: string;
  contentType?: string;
  timestamp?: number;
  userId?: string;
  status?: string;
  message?: string;
  /** 群聊消息：id 为群 ID */
  groupId?: string;
}

// 前端展示类型

/** 聊天会话（前端展示格式） */
export interface Conversation {
  id: string;
  name: string;
  avatar: string;
  avatarColor: string;
  lastMsg: string;
  lastTime: string;
  unread: number;
  pinned: boolean;
  muted: boolean;
  type: 'friend' | 'group';
  onlineStatus: string;
  typingUsers: string[];
  groupId?: string;
  rawSession?: ImSession;
}

/** 聊天消息（前端展示格式） */
export interface ChatMessage {
  id: string;
  msgId: string;
  type: 'text' | 'image' | 'file' | 'system' | 'voice' | 'link';
  content: string;
  time: string;
  isSelf: boolean;
  isRead: boolean;
  senderName: string;
  senderAvatar: string;
  fileInfo?: {
    name: string;
    size: number;
    url: string;
  };
  replyInfo?: {
    cid: string;
    content: string;
  };
  isWithdrawn: boolean;
  rawMessage?: ImMessage;
}

// API 响应通用类型

export interface ImApiResponse<T> {
  code: number;
  msg: string;
  data: T;
}

/**
 * FlowEngine IM 模块类型定义
 * 高性能企业级即时通讯模块
 * @author chenweihua
 * @version 1.0.0
 */

/** 消息内容类型 */
export type MessageContentType =
  | 'TEXT'
  | 'IMAGE'
  | 'FILE'
  | 'DATA'
  | 'SYS_HELPER'
  | 'article'
  | 'null'
  | 'VOICE'
  | 'VIDEO'
  | 'MERGE_FORWARD'
  | 'LOCATION';

/** 聊天类型 */
export type ChatType = 'friend' | 'group';

/** 消息已读状态 */
export type ReadState = 0 | 1;

/** 群成员角色 */
export type GroupPosition = '1' | '2' | '3'; // 1-群主 2-管理员 3-成员

/** 消息来源类型 */
export type MsgSourceType = 1 | 2 | 3; // 1-正常 2-系统 3-小助手

/** 消息状态 */
export type MessageStatus = 'sending' | 'ok' | 'error';

/** P0-1: 消息详细状态（状态机） */
export type MessageDetailStatus = 'SENDING' | 'SENT' | 'DELIVERED' | 'READ';

/** P0-1: 消息撤回信息 */
export interface MessageWithdrawInfo {
  /** 撤回时间 */
  withdrawTime?: string;
  /** 撤回操作人ID */
  withdrawUserId?: number;
  /** 撤回原因 */
  withdrawReason?: string;
}

/** P0-1: 消息已读统计 */
export interface MessageReadStats {
  /** 已读人数 */
  readCount?: number;
  /** 已读用户ID列表 */
  readUserIds?: string;
  /** 最后已读时间 */
  lastReadTime?: string;
}

/** 联系人分类 */
export type ContactCategory = '$dept' | '$often' | '$favorite';

/** 会话操作类型 */
export type SessionAction = 'pin' | 'unpin' | 'delete' | 'notDisturb';

/** 搜索类型 */
export type SearchType = 1 | 2 | 3; // 1-消息 2-群聊 3-联系人

/** ========== 消息相关类型 ========== */

/** 消息基础信息 */
export interface MessageBase {
  /** 消息ID */
  msgId: string;
  /** 发送者ID */
  fromId: string;
  /** 接收者ID */
  toUserId: string;
  /** 消息源ID（群ID或用户ID） */
  msgSourceId: string;
  /** 聊天类型 */
  type: ChatType;
  /** 消息内容 */
  content: string;
  /** 消息类型 */
  contentType: MessageContentType;
  /** 时间戳 */
  timestamp: number;
  /** 已读状态 */
  readState: ReadState;
  /** 消息接收类型 */
  msgReceiveType: number;
  /** 消息来源类型 */
  msgSourceType: MsgSourceType;
  /** 是否撤回 */
  isWithdraw: string;
}

/** 消息详情 */
export interface Message extends MessageBase {
  /** 发送者名称 */
  fromName?: string;
  /** 发送者头像 */
  fromAvatar?: string;
  /** 是否是自己的消息 */
  mine: boolean;
  /** 创建时间 */
  createDate?: string;
  /** 消息状态 */
  status?: MessageStatus;
  /** P0-1: 消息详细状态（状态机） */
  detailStatus?: MessageDetailStatus;
  /** 客户端消息ID（遗留只读；新消息只用 msgId） */
  cid?: string;
  /** 回复信息 */
  replyInfo?: ReplyInfo;
  /** 文件信息 */
  fileName?: string;
  /** 文件大小 */
  fileSize?: string;
  /** 文件URL */
  fileUrl?: string;
  /** 媒体预览 URL（与 fileUrl 同义，渲染兜底） */
  url?: string;
  /** 文件类型 */
  fileType?: string;
  /** 文件上传状态 */
  fileStatus?: MessageStatus;
  /** 上传进度 */
  percent?: number;
  /** 下载速度 */
  speed?: string;
  /** 已读用户数 */
  readNum?: number;
  /** P0-1: 消息撤回信息 */
  withdrawInfo?: MessageWithdrawInfo;
  /** P0-1: 消息已读统计 */
  readStats?: MessageReadStats;
  /** 语音时长（秒） */
  duration?: number | string;
  /** 未读用户数 */
  num?: number;
  /** 已读用户信息 */
  readUserInfo?: string;
  /** 是否点赞 */
  isLike?: number;
  /** 是否点踩 */
  isNoLike?: number;
  /** 是否日程 */
  isRiCheng?: boolean;
  /** 日程链接 */
  contenturl?: string;
  /** 消息内容（数组格式，用于某些消息类型） */
  contentArr?: MessageContentItem[];
  /** 20261106-新增：被@的用户 ID 列表（仅群聊消息有值） */
  atUserIds?: string[];
  /** 是否@所有人 */
  atAll?: boolean;
  /**
   * 「@到了我」——前端按 D3 用本人 ID 现算，后端推送体不带这个字段：
   * 同一条消息的 payload 是构建一次后群发给全体成员的，服务端无法知道当前收件人是谁。
   */
  mentionMe?: boolean;
}

/** 回复信息 */
export interface ReplyInfo {
  /** 被回复消息ID */
  msgId: string;
  /** 被回复用户名称 */
  username: string;
  /** 被回复内容 */
  content: string;
  /** 被回复消息类型 */
  contentType: MessageContentType;
}

/** 消息内容项（用于SYS_HELPER类型） */
export interface MessageContentItem {
  /** 文字内容 */
  wordContent?: string;
  /** 应用列表 */
  applactions?: AppInfo[];
  /** 数据列表 */
  datas?: DataInfo[];
  /** 文章列表 */
  articles?: ArticleInfo[];
  /** 流程列表 */
  flows?: FlowInfo[];
  /** 菜单列表 */
  menus?: MenuInfo[];
  /** 文件列表 */
  files?: FileInfo[];
  /** ID */
  id?: string;
  /** 日志ID */
  logId?: string;
  /** 统计开关 */
  statisticsSwitch?: number;
}

/** 应用信息 */
export interface AppInfo {
  /** 应用ID */
  id: string;
  /** 应用名称 */
  appName: string;
  /** 应用图标 */
  webIcon: string;
  /** 应用简介 */
  appNoun?: string;
}

/** 数据信息 */
export interface DataInfo {
  /** 模块名称 */
  moduleName: string;
  /** 数据内容 */
  dataContent: string;
}

/** 文章信息 */
export interface ArticleInfo {
  /** 文章ID */
  id: string;
  /** 文章名称 */
  name: string;
}

/** 流程信息 */
export interface FlowInfo {
  /** 流程ID */
  id: string;
  /** 流程名称 */
  name: string;
  /** 步骤ID */
  stepid?: string;
  /** 表单ID */
  formid?: string;
  /** 表单版本 */
  frmver?: string;
}

/** 菜单信息 */
export interface MenuInfo {
  /** 菜单ID */
  id: string;
  /** 菜单名称 */
  name: string;
}

/** 文件信息 */
export interface FileInfo {
  /** 文件路径 */
  fileHref: string;
  /** 文件显示名 */
  fileShowName: string;
  /** 文件大小 */
  fileSize: string;
  /** 文件类型 */
  fileType: string;
}

/** ========== 会话相关类型 ========== */

/** 会话信息 */
export interface Session {
  /** 会话ID */
  id: string;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 用户头像 */
  userPhoto: string;
  /** 目标用户ID */
  toUserId: string;
  /** 目标用户名称 */
  toUserName: string;
  /** 目标用户头像 */
  toUserPhoto: string;
  /** 聊天类型 */
  type: ChatType;
  /** 群ID */
  groupId?: string;
  /** 创建时间 */
  createTime?: string;
  /** 置顶时间 */
  topingTime?: string;
  /** 最后聊天时间 */
  lastChatTime?: string;
  /** 是否置顶 */
  isTop: boolean;
  /** 未读数 */
  unRead: number;
  /** 是否免打扰 */
  notDisturb: boolean;
  /** 持续时间 */
  duration?: number;
  /** 是否显示 */
  isShow?: boolean;
  /** 消息列表 */
  message: Message[];
  /** 名称 */
  name?: string;
  /** 头像 */
  avatar?: string;
  /** 角标数 */
  badge?: number;
  /**
   * 20261106-新增：本会话内「提及我且未读」的条数，服务端 `im_session.mention_unread` 透传。
   * 与 unRead/badge 相互独立：普通未读清零不影响它，进入会话才由 /mention/read 清零。
   */
  mentionUnread?: number;
  /** URL类型 */
  urlType?: number;
  /** URL内容 */
  urlContent?: string;
}

/** 会话查询参数 */
export interface SessionQueryParams {
  /** 目标用户ID */
  toUserId?: string;
  /** 类型 */
  type?: ChatType;
  /** 每页数量 */
  pageSize?: number;
  /** 页码 */
  pageNum?: number;
}

/** ========== 群组相关类型 ========== */

/** 群信息 */
export interface Group {
  /** 群ID */
  groupId: string;
  /** 群名称 */
  groupName: string;
  /** 群头像 */
  groupAvatar: string;
  /** 群号 */
  groupNum?: string;
  /** 创建人 */
  createUser?: string;
  /** 创建时间 */
  createTime?: string;
  /** 群状态 */
  groupStatus?: string;
  /** 应用列表JSON */
  appListJson?: string;
  /** 应用列表 */
  apps?: AppInfo[];
  /** 是否开启 */
  start?: boolean;
  /** 租户ID */
  tenantId?: string;
  /** 群成员列表 */
  members: GroupMember[];
}

/** 群成员 */
export interface GroupMember {
  /** 群ID */
  groupId: string;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 用户头像 */
  userAvatar: string;
  /** 角色 */
  position: GroupPosition;
  /** 是否禁言 */
  isEstoppel: boolean;
  /** 禁言时间 */
  estoppelTime?: string;
  /** 禁言次数 */
  estoppelNum?: number;
}

/** 创建群参数 */
export interface CreateGroupParams {
  /** 群名称 */
  groupName: string;
  /** 群头像 */
  groupAvatar?: string;
  /** 群号 */
  groupNum?: string;
  /** 成员ID列表（逗号分隔） */
  ids?: string;
  /** 用户名称 */
  userName?: string;
  /** 用户头像 */
  userAvatar?: string;
}

/** ========== 联系人相关类型 ========== */

/** 联系人信息 */
export interface Contact {
  /** 用户ID */
  id: string;
  /** 用户名称 */
  name: string;
  /** 用户头像 */
  photo: string;
  /** 部门 */
  dept?: string;
  /** 职位 */
  position?: string;
  /** 公司 */
  company?: string;
  /** 状态 */
  status?: 'online' | 'offline';
  /** 是否收藏 */
  isfav?: boolean;
}

/** 联系人分类数据 */
export interface ContactCategoryData {
  /** 分类名称 */
  name: string;
  /** 用户列表 */
  list: Contact[];
}

/** ========== 小助手相关类型 ========== */

/** 小助手设置 */
export interface AssistantSetting {
  /** 小助手ID */
  imAssistantSettingId: string;
  /** 小助手名称 */
  name: string;
  /** 背景图片类型 */
  backgroundImageType?: number;
  /** 背景图片 */
  backgroundImage?: string;
  /** 背景颜色 */
  backgroundColour?: string;
  /** 左侧气泡颜色 */
  leftBubbleColour?: string;
  /** 左侧气泡文字颜色 */
  leftBubbleCharacters?: string;
  /** 右侧气泡颜色 */
  rightBubbleColour?: string;
  /** 右侧气泡文字颜色 */
  rightBubbleCharacters?: string;
  /** Logo地址 */
  logoImageAddress?: string;
  /** 机器人头像地址 */
  robotImageAddress?: string;
  /** 接待列表 */
  receptionList?: string;
  /** 帮助信息 */
  help?: string;
  /** 选中的应用 */
  selectedApp?: string;
  /** 选中的应用名称 */
  selectedAppName?: string;
  /** 来源标识 */
  originMarking?: string;
  /** 是否开启专栏 */
  isOpenColumn?: boolean;
  /** 专栏ID */
  columnId?: string;
  /** 是否显示历史 */
  isHistory?: boolean;
  /** 是否不登录 */
  isNoLogin?: boolean;
}

/** ========== 系统消息相关类型 ========== */

/** 系统消息 */
export interface SysMessage {
  /** 消息ID */
  msgId: string;
  /** 用户ID */
  userId: string;
  /** 目标用户ID */
  toUserId: string;
  /** 标题ID */
  titleId: string;
  /** 标题 */
  title: string;
  /** 内容 */
  content: string;
  /** 内容链接 */
  contentUrl?: string;
  /** 内容类型 */
  contentType?: string;
  /** 时间戳 */
  timestamp: number;
  /** 已读状态 */
  readState: ReadState;
  /** 日志ID */
  logId?: string;
}

/** ========== API 相关类型 ========== */

/** IM 初始化数据（LayIM 聚合结构遗留；V2 无对应接口，勿再依赖） */
export interface IMInitData {
  /** 当前用户 */
  mine: UserInfo;
  /** 好友分组列表 */
  friend: FriendGroup[];
  /** 群列表 */
  group: GroupListItem[];
  /** 聊天记录 */
  chatlog: ChatLogItem[];
  /** 系统消息 */
  systemmsg: SystemMsgItem[];
}

/** 用户信息（IM内） */
export interface UserInfo {
  /** 用户ID */
  id: string;
  /** 用户名 */
  username: string;
  /** 头像 */
  avatar: string;
  /** 签名 */
  sign?: string;
  /** 状态 */
  status: 'online' | 'offline';
}

/** 好友分组 */
export interface FriendGroup {
  /** 分组名称 */
  groupname: string;
  /** 分组ID */
  id: string;
  /** 好友列表 */
  list: UserInfo[];
}

/** 群列表项 */
export interface GroupListItem {
  /** 群ID */
  id: string;
  /** 群名称 */
  groupname: string;
  /** 群头像 */
  avatar: string;
  /** 状态 */
  status: 'online' | 'offline';
}

/** 聊天记录项 */
export interface ChatLogItem {
  /** 用户ID */
  id: string;
  /** 用户名 */
  username: string;
  /** 头像 */
  avatar: string;
}

/** 系统消息项 */
export interface SystemMsgItem {
  /** 系统ID */
  id: string;
  /** 内容 */
  content: string;
}

/** ========== 发送消息参数 ========== */

/** 发送消息参数 */
export interface SendMessageParams {
  /** 发送者ID */
  fromId: string;
  /** 接收者ID */
  toUserId: string;
  /** 消息内容 */
  content: string;
  /** 聊天类型 */
  type: ChatType;
  /** 消息类型 */
  contentType: MessageContentType;
  /** 消息来源ID */
  msgSourceId?: string;
  /** 消息来源类型 */
  msgSourceType?: MsgSourceType;
  /** 客户端消息ID（遗留只读；新消息只用 msgId） */
  cid?: string;
  /** 回复信息 */
  replyInfo?: ReplyInfo;
}

/** ========== 搜索相关类型 ========== */

/** 搜索提示项 */
export interface SearchTip {
  /** 提示ID */
  id: string;
  /** 提示消息 */
  msg: string;
  /** 用户名 */
  userName?: string;
  /** 用户ID */
  userId?: string;
}

/** ========== 评价相关类型 ========== */

/** 评价参数 */
export interface RatingParams {
  /** 目标类型 */
  targetType: string;
  /** 目标ID */
  targetId: string;
  /** 评价类型：1-点赞，2-反对 */
  ratingType: 1 | 2;
  /** 评价内容 */
  ratingContent?: string;
}

/** ========== 已读记录 ========== */

/** 已读记录 */
export interface ReadRecord {
  /** 记录ID */
  id: string;
  /** 消息ID */
  msgId: string;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 用户头像 */
  userAvatar: string;
  /** 阅读时间 */
  readTime: string;
}

/** ========== WebSocket 相关类型 ========== */

/** WebSocket 消息 */
export interface WSMessage {
  /** 消息类型 */
  type: 'chat' | 'system' | 'ack' | 'heartbeat';
  /** 消息数据 */
  data: unknown;
  /** 时间戳 */
  timestamp?: number;
}

/** ========== 组件 Props 类型 ========== */

/** IM 主组件 Props */
export interface IMProps {
  /** 是否可关闭 */
  closable?: boolean;
  /** 是否可拖拽 */
  draggable?: boolean;
}

/** 会话列表项 Props */
export interface SessionItemProps {
  /** 会话数据 */
  session: Session;
  /** 是否选中 */
  active?: boolean;
}

/** 消息气泡 Props */
export interface MessageBubbleProps {
  /** 消息数据 */
  message: Message;
  /** 是否为我的消息 */
  mine?: boolean;
}

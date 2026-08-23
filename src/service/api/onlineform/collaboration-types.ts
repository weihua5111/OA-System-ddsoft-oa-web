/**
 * 在线表格实时协作类型定义
 * @description 用于 WebSocket 实时协作功能的类型定义
 * @author chenweihua
 */

/**
 * 协作消息类型
 */
export type CollaborationMessageType =
  | 'join'
  | 'leave'
  | 'ping'
  | 'pong'
  | 'cellUpdate'
  | 'cursorMove'
  | 'selectionChange'
  | 'scroll'
  | 'insertRow'
  | 'insertColumn'
  | 'deleteRow'
  | 'deleteColumn'
  | 'lock'
  | 'unlock'
  | 'lockDenied'
  | 'sync'
  | 'onlineUsers'
  | 'userJoined'
  | 'userLeft'
  | 'error';

/**
 * 更改类型
 */
export type ChangeType =
  | 'cellUpdate'
  | 'insertRow'
  | 'deleteRow'
  | 'insertColumn'
  | 'deleteColumn'
  | 'conflict';

/**
 * 在线用户信息
 */
export interface OnlineUser {
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 用户头像 */
  userAvatar?: string;
  /** 光标颜色 */
  color: string;
  /** 当前光标行 */
  cursorRow?: number;
  /** 当前光标列 */
  cursorCol?: number;
  /** 最后活跃时间 */
  lastActiveTime?: string;
  /** 连接状态: online/offline */
  status?: 'online' | 'offline';
  /** 表单ID */
  formId?: string;
  /** 客户端IP */
  clientIp?: string;
}

/**
 * 单元格更新数据
 */
export interface CellUpdateData {
  /** 行索引 */
  row: number;
  /** 列索引 */
  column: number;
  /** 旧值 */
  oldValue?: unknown;
  /** 新值 */
  newValue?: unknown;
  /** 更新颜色 */
  color?: string;
  /** 工作表名称 */
  sheetName?: string;
  /** 所属用户ID */
  userId?: string;
  /** 所属用户名 */
  userName?: string;
}

/**
 * 光标位置
 */
export interface CursorPosition {
  /** 行 */
  row: number;
  /** 列 */
  column: number;
  /** 焦点行 */
  rowFocus?: number;
  /** 焦点列 */
  columnFocus?: number;
  /** 颜色 */
  color?: string;
  /** 工作表名称 */
  sheetName?: string;
  /** 选区范围标识 */
  selectionRange?: string;
}

/**
 * 协作消息
 */
export interface CollaborationMessage {
  /** 消息类型 */
  type: CollaborationMessageType;
  /** 表单ID */
  formId?: string;
  /** 发送者用户ID */
  userId?: string;
  /** 发送者用户名 */
  userName?: string;
  /** 发送者头像 */
  userAvatar?: string;
  /** 时间戳 */
  timestamp?: number;
  /** 消息数据 */
  data?: unknown;
  /** 单元格更新数据 */
  cellUpdate?: CellUpdateData;
  /** 光标位置 */
  cursor?: CursorPosition;
  /** 在线用户列表 */
  onlineUsers?: OnlineUser[];
  /** 目标用户ID */
  targetUserId?: string;
  /** 是否广播 */
  broadcast?: boolean;
  /** 消息来源 sessionId */
  sessionId?: string;
  /** 错误信息 */
  error?: string;
  /** 是否成功 */
  success?: boolean;
}

/**
 * 单元格锁信息
 */
export interface LockInfo {
  /** 行索引 */
  row: number;
  /** 列索引 */
  column: number;
  /** 锁持有者用户ID */
  userId: string;
  /** 锁持有者用户名 */
  userName: string;
  /** 锁颜色 */
  color: string;
}

/**
 * 更改历史记录
 */
export interface ChangeHistory {
  /** 记录ID */
  id: string;
  /** 表单ID */
  formId: string;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 更改类型 */
  changeType: ChangeType;
  /** 更改数据 JSON */
  changeData: string;
  /** 行索引 */
  rowIndex?: number;
  /** 列索引 */
  columnIndex?: number;
  /** 旧值 */
  oldValue?: string;
  /** 新值 */
  newValue?: string;
  /** 更改时间 */
  changeTime: string;
  /** 是否冲突 */
  isConflict?: boolean;
  /** 冲突描述 */
  conflictDesc?: string;
}

/**
 * 协作配置选项
 */
export interface CollaborationOptions {
  /** 表单ID */
  formId: string;
  /** WebSocket 基础URL */
  wsBaseUrl?: string;
  /** 心跳间隔（毫秒） */
  heartbeatInterval?: number;
  /** 断线重连间隔（毫秒） */
  reconnectInterval?: number;
  /** 最大重连次数 */
  maxReconnectAttempts?: number;
  /** 是否自动连接 */
  autoConnect?: boolean;
}

/**
 * 协作统计信息
 */
export interface CollaborationStats {
  /** 在线人数 */
  onlineCount: number;
  /** 活跃用户数 */
  activeUserCount: number;
  /** 最近变改数 */
  recentChangeCount: number;
}

/**
 * 远程用户光标信息
 */
export interface RemoteCursor extends CursorPosition {
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
}

/**
 * 协作 Hook 返回值
 */
export interface UseCollaborationReturn {
  /** 连接状态 */
  connected: import('vue').Ref<boolean>;
  /** 连接中状态 */
  connecting: import('vue').Ref<boolean>;
  /** 在线用户列表 */
  onlineUsers: import('vue').Ref<OnlineUser[]>;
  /** 远程用户光标位置 Map<userId, cursor> */
  remoteCursors: import('vue').Ref<Map<string, CursorPosition>>;
  /** 远程用户选区 Map<userId, cursor> */
  remoteSelections: import('vue').Ref<Map<string, CursorPosition>>;
  /** 单元格锁 Map<row:col, lockInfo> */
  cellLocks: import('vue').Ref<Map<string, LockInfo>>;
  /** 方法: 连接 */
  connect: () => void;
  /** 方法: 断开连接 */
  disconnect: () => void;
  /** 方法: 发送消崖 */
  send: (data: Record<string, unknown>) => void;
  /** 方法: 更新单元格 */
  updateCell: (row: number, column: number, newValue: unknown, oldValue?: unknown) => boolean;
  /** 方法: 移动光标 */
  moveCursor: (row: number, column: number, rowFocus?: number, columnFocus?: number) => void;
  /** 方法: 改变选区 */
  changeSelection: (row: number, column: number, rowFocus: number, columnFocus: number) => void;
  /** 方法: 发送滚动 */
  sendScroll: (scrollLeft: number, scrollTop: number) => void;
  /** 方法: 锁定单元格 */
  lockCell: (row: number, column: number) => void;
  /** 方法: 解锁单元格 */
  unlockCell: (row: number, column: number) => void;
  /** 方法: 检查单元格是否被锁定 */
  isCellLocked: (row: number, column: number) => LockInfo | null;
  /** 方法: 获取远程用户光标 */
  getRemoteCursor: (userId: string) => CursorPosition | undefined;
  /** 方法: 获取远程用户选区 */
  getRemoteSelection: (userId: string) => CursorPosition | undefined;
  /** 方法: 获取当前用户颜色 */
  getUserColor: () => string;
  /** 方法: 请求全部同步 */
  requestSync: () => void;
  /** 方法: 注册消崖处理回调 */
  onMessage: (type: string, handler: (msg: CollaborationMessage) => void) => void;
  /** 方法: 移除消崖处理回调 */
  offMessage: (type: string, handler: (msg: CollaborationMessage) => void) => void;
  /** 方法: 设置冲突回调 */
  onConflict: (callback: (lockInfo: LockInfo) => void) => void;
}

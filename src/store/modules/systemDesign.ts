/**
 * FlowEngine Pinia Store - systemDesign
 * 旧jees-系统 IM 模块状态管理（从 Vuex 迁移到 Pinia）
 * @author chenweihua
 */
import { defineStore } from 'pinia';
import {
  addFavorite,
  addMsg,
  cancelMsgTop,
  clearChatHistory,
  delMsg,
  disbandGroup,
  getFavoriteList,
  getGroupChatList,
  getMsgList,
  getPersistConfig,
  getPersistDebugInfo,
  getSessionList,
  markMessageRead,
  markSessionUnread as markSessionUnreadApi,
  recallMessage,
  removeFavorite,
  sendMsg,
  setMsgTop,
  setNotDisturb,
  setUnread,
  uploadImFile
} from '@/service/api/im-api';
import { deleteImMessage, readMention, uploadVideoFile, uploadVoiceFile } from '@/service/api/im-message';
import { getUserSelectorTree as fetchUserSelectorTree, getUserSelectorList } from '@/service/api/systemDesign';
import {
  getImAppList as fetchImAppList,
  getImMsgSettingByUserId,
  getImTopLeftCornerCustomByUserId
} from '@/service/api/im-app';
import { request } from '@/service/request';
import { useAuthStore } from '@/store/modules/auth';
// 20261121-chenweihua：助手私聊已读 → 对齐铃铛内存 OA 未读并广播（通知页角标实时递减）
import { useNoticeStore } from '@/store/modules/notice';
import { emitNoticeRead } from '@/utils/notice-read-sync';
import { getLocale } from '@/utils/format';
import { extractList, extractTotal, isOk } from '@/utils/response';
import { fetchChatHistoryCompat } from '@/views/_business/im/im/api';
import {
  type ImPersistMeta,
  PERSIST_META_VERSION,
  persistIdbClear,
  persistIdbGet,
  persistIdbPut,
  stripSessionMessages
} from '@/views/_business/im/im/utils/im-persist-idb';
import { resolveImAvatarUrl } from '@/views/_business/im/im/utils/media-url';
import {
  getImMessagePreview,
  normalizeImMessage,
  sortImMessagesChronological
} from '@/views/_business/im/im/utils/message-normalize';
import { messageKey, sessionPeerId } from '@/views/_business/im/im/utils/im-ids';

/**
 * 用户映射与通讯录两个 action 都读 /admin/userselector/tree（同一份数据）。
 * 初始化时二者并行发起，这里只合并「进行中」的请求： settled 后即清空，
 * 后续主动刷新仍能拿到最新组织结构。
 */
let userSelectorTreePending: ReturnType<typeof fetchUserSelectorTree> | null = null;
function getUserSelectorTree() {
  if (!userSelectorTreePending) {
    const task = fetchUserSelectorTree();
    userSelectorTreePending = task;
    const clear = () => {
      if (userSelectorTreePending === task) userSelectorTreePending = null;
    };
    task.then(clear, clear);
  }
  return userSelectorTreePending;
}

/**
 * 历史 IM 接口响应多形态兼容类型。
 * 统一请求层扁平返回 { data, error, response }，但旧 action 仍按后端信封
 * （顶层 code/msg/message/list）或 { data: { list } } 读取。以下 helper 仅做
 * 类型断言，运行时取值表达式与原代码逐字一致，不改变任何分支与兜底。
 */
interface LegacyEnvelope {
  code?: number | string;
  msg?: string;
  message?: string;
  list?: any[];
  data?: any;
}

function asLegacyEnvelope(res: unknown): LegacyEnvelope {
  return (res ?? {}) as LegacyEnvelope;
}

/** 复刻 `res?.data || res?.list || (Array.isArray(res) ? res : [])` 的运行时取值 */
function pickLegacyList(res: unknown): any {
  const env = res as LegacyEnvelope | null | undefined;
  return env?.data || env?.list || (Array.isArray(res) ? res : []);
}

/** 复刻 `pickLegacyMsg(res)` 的运行时取值 */
function pickLegacyMsg(res: unknown): string | undefined {
  const env = res as LegacyEnvelope | null | undefined;
  return env?.msg || env?.message;
}

/** addMsg 创建会话返回的会话数据（旧代码读取大量可选扩展字段） */
interface ImCreatedSessionData {
  toUserId?: string | number;
  sessionId?: string | number;
  id?: string | number;
  type?: string;
  toUserName?: string;
  toUserPhoto?: string;
  toUserSex?: string | number;
  groupId?: string | number;
  [key: string]: unknown;
}

/** sendMsg 成功/失败返回的消息 DTO（旧代码在 object 上读取大量可选字段） */
interface ImMessageDTO {
  msgId?: string | number;
  id?: string | number;
  fileUrl?: string;
  url?: string;
  content?: string;
  fileName?: string;
  fileSize?: number | string;
  filesize?: number | string;
  size?: number | string;
  fileLength?: number | string;
  file_length?: number | string;
  duration?: number | string;
  contentType?: string;
  msg?: string;
  message?: string;
  [key: string]: unknown;
}

interface State {
  imModalVisible: boolean;
  websockState: boolean | null;
  tabValue: string;
  selectMsgIndex: string | null;
  selectMsgType: string | null;
  /**
   * 20261205-chenweihua：首屏自动恢复展示、用户并没有主动进入的会话。
   * 这类会话会把消息直接画在聊天区，但不能算「阅读」——可视置读对它一律跳过，
   * 未读数保持用户刚看到的值，不会出现「1 → 0」的跳动。
   */
  passiveReadSessionId: string | null;
  /**
   * 20261205-chenweihua：可视已读的「重新判定」信号。
   * 用户显式操作（点开会话、右键标为未读）后自增，聊天区据此重新上报可见消息，
   * 否则 IntersectionObserver 在可见状态没变化时不会回调，点了也不会有任何回写。
   */
  visibleReadEpoch: number;
  messageList: any[];
  groupChatList: any[];
  selectGroupChatIndex: string | null;
  searchValue: string;
  deptData: any[];
  oftenData: any[];
  favData: any[];
  imAppList: any[];
  imAppListOld: any[];
  selectIds: string[];
  selectUsers: any[];
  isLeader: boolean;
  isDisableIm: boolean;
  isJinYan: boolean;
  groupUserList: any[];
  groupAppList: any[];
  articleList: any[];
  imSize: Record<string, string>;
  isLeftCustom: boolean;
  leftCustomObj: any;
  leftCustomList: any[];
  permissionsBtn: any[];
  totalUnread: number;
  isRobot: boolean;
  /** 联系人数据是否已加载（用于触发 SessionList.contactCount 响应式更新） */
  contactsLoaded: boolean;
  /** 消息收藏列表 */
  favoriteList: FavoriteItem[];
  /** 收藏加载状态 */
  favoriteLoading: boolean;
  /** IM 用户头像/性别映射：key=userId */
  imUserProfileMap: Record<string, ImUserProfile>;
  /** IM 用户映射加载状态 */
  imUserProfileLoaded: boolean;
  /** 20260526-新增：在线用户列表（用于联系人列表显示在线状态） */
  onlineUserList: string[];
  /**
   * 正在输入：sessionKey -> fromUserId -> 过期时间戳
   * sessionKey 一般为对方用户ID（私聊）或群ID（群聊）
   */
  typingUsersMap: Record<string, Record<string, number>>;
  /** 用户显式状态：userId -> online|busy|away|offline */
  userPresenceStatusMap: Record<string, string>;
}

interface ImUserProfile {
  sex: string;
  avatar: string;
  nickName?: string;
  realName?: string;
  deptName?: string;
  postName?: string;
  positionName?: string;
  phonenumber?: string;
  phoneNumber?: string;
  mobile?: string;
  roleName?: string;
}

/**
 * 取当前登录用户资料，身份统一以 auth store 为准。
 *
 * 为什么不直接读 localStorage：USER_ID / USER_NAME / USER_PHOTO / user_id
 * 这几个键在 access token 迁出localStorage 后就已无人写入，裸读恒为空串；
 * 继续依赖它们会让「取不到身份」被误当成「用户没有名字/头像」。
 * sso_user 是唯一还被写入的身份键，但它是跨应用交接用的快照，
 * 仅在 store 尚未填充时作为兜底，不作为真源。
 */
function resolveCurrentUser(): { userId: string; name: string; avatar: string } | null {
  const empty = { userId: '', name: '', avatar: '' };

  try {
    const authStore = useAuthStore();
    const user = authStore?.userInfo?.user;
    if (user?.userId) {
      return {
        userId: String(user.userId),
        name: String(user.name || user.username || ''),
        avatar: String(user.avatar || '')
      };
    }
  } catch {
    // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
    // store 未就绪（单元测试 / 应用启动早期）时退回下面的 sso_user 兜底
  }

  // 兜底：SSO 跨应用交接时写入的非凭据快照
  try {
    const ssoUser = JSON.parse(localStorage.getItem('sso_user') || 'null');
    if (ssoUser?.userId) {
      return {
        userId: String(ssoUser.userId),
        name: String(ssoUser.name || ssoUser.username || ''),
        avatar: String(ssoUser.avatar || '')
      };
    }
  } catch {
    // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
    /* sso_user 损坏或不存在，按未登录处理 */
  }

  return Object.keys(empty).length ? empty : null;
}

/** 清理不可持久化的本地临时消息字段 */
function sanitizeMsg(msg: any) {
  const m = { ...msg };
  if (typeof m.url === 'string' && m.url.startsWith('blob:')) m.url = '';
  if (typeof m.fileUrl === 'string' && m.fileUrl.startsWith('blob:')) m.fileUrl = '';
  if (typeof m.content === 'string' && m.content.startsWith('blob:')) m.content = '';
  return m;
}

/** 合并消息列表：保留两端都有或独有的消息，按 msgId/cid 去重
 *  - 用于 getUserChatlog（初次加载）/ getMoreMessage（分页）/ WS 推送，避免重复消息触发 Vue 的 Duplicate keys 警告
 *  - 后端历史记录是 source of truth，本地独占消息（如发送占位 local_xxx、状态字段 status）合并保留
 *  - 20260808-加强：dedup 在数组级别也做一遍，即便 incoming 自身有重复 key（服务端下发 bug / 重复请求）也保证 result 唯一。
 */
function mergeMessageList(existing: any[], incoming: any[]): any[] {
  const keyOf = (m: any) => String(m?.msgId || m?.id || m?.cid || '');
  const existingMap = new Map<string, any>();
  for (const m of existing || []) {
    const k = keyOf(m);
    if (k && !existingMap.has(k)) existingMap.set(k, m);
  }
  // 先追加 incoming（后续消息覆盖前面的），保证服务端最新字段生效
  for (const m of incoming || []) {
    const k = keyOf(m);
    if (k) existingMap.set(k, m);
  }
  // 注意：保留顺序——existing 在前，incoming 中新增的追加在尾部
  const result: any[] = [];
  const seen = new Set<string>();
  for (const m of existing || []) {
    const k = keyOf(m);
    if (!k) {
      result.push(m);
      continue;
    }
    const merged = existingMap.get(k) || m;
    if (!seen.has(k)) {
      result.push(merged);
      seen.add(k);
    }
  }
  for (const m of incoming || []) {
    const k = keyOf(m);
    if (!k) {
      result.push(m);
      continue;
    }
    if (!seen.has(k)) {
      result.push(existingMap.get(k) || m);
      seen.add(k);
    }
  }
  // 20260911：合并后按时间升序，保证两端浏览器顺序一致（服务端历史多为 DESC）
  return sortImMessagesChronological(result);
}

/**
 * 单会话内存消息上限（企业级：防长会话 / 群聊无限堆积拖垮主线程）。
 * 更早历史走分页上翻 API，不在内存常驻。
 */
export const MAX_SESSION_MESSAGES_IN_MEMORY = 300;

/** 对会话的 message 数组做最终去重，按 msgId/cid 保留第一条；
 *  作为 store 层最后一道防线（即便 mergeMessageList 出现漏网之鱼，也保证渲染时不会重复）。
 *  Vue 的 v-for :key 与 messages computed 内部用同一套 keyOf 公式。
 */
function dedupeSessionMessages(messages: any[] | undefined): any[] {
  if (!Array.isArray(messages)) return [];
  const seen = new Set<string>();
  const out: any[] = [];
  for (const m of messages) {
    if (!m) continue;
    const k = String(m?.msgId || m?.id || m?.cid || '');
    if (k && seen.has(k)) continue;
    if (k) seen.add(k);
    out.push(m);
  }
  return out;
}

/** 去重后按时间升序，再截断为最近 N 条（窗口尾部 = 最新） */
function trimSessionMessages(messages: any[] | undefined): any[] {
  const sorted = sortImMessagesChronological(dedupeSessionMessages(messages));
  if (sorted.length <= MAX_SESSION_MESSAGES_IN_MEMORY) return sorted;
  return sorted.slice(-MAX_SESSION_MESSAGES_IN_MEMORY);
}

/** 清理会话中的不可恢复消息内容 */
function sanitizeSession(session: any) {
  return {
    ...session,
    message: Array.isArray(session?.message) ? session.message.map(sanitizeMsg) : []
  };
}

/** 兼容后端布尔字段返回 1/0、"1"/"0"、true/false */
function toBool(value: any): boolean {
  if (value === true || value === 1 || value === '1') return true;
  if (value === false || value === 0 || value === '0' || value === null || value === undefined) return false;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return Boolean(value);
}

/**
 * 将历史/HTTP 消息数组归一为结构化 Message（非 LayIM）。
 */
function normalizeMessageResponse(res: any, chatType: 'friend' | 'group' = 'friend'): any[] {
  let list: any[] = [];
  if (Array.isArray(res)) list = res;
  else if (Array.isArray(res?.data)) list = res.data;
  else if (Array.isArray(res?.data?.list)) list = res.data.list;
  else if (Array.isArray(res?.list)) list = res.list;
  else if (Array.isArray(res?.records)) list = res.records;
  else if (Array.isArray(res?.data?.data)) list = res.data.data;

  // 用户身份只认 store：USER_ID / USER_NAME / USER_PHOTO 这几个键早已无人写入，
  // 裸读必然拿到空串，属于改造 localStorage 时留下的死路径。
  const currentUserId = String(resolveCurrentUser()?.userId || '');
  return list
    .map((raw: any) => {
      const normalized = normalizeImMessage(raw, { currentUserId, chatType });
      if (normalized) return normalized;
      // 保底：至少保留原始结构化字段，避免历史丢消息
      return sanitizeMsg(raw);
    })
    .filter(Boolean);
}

/**
 * 获取会话对应的真实聊天目标 ID。
 * 会话表 id 是会话记录主键，历史消息接口需要的是 toUserId/groupId，传错会导致后端按错误 sessionId 查询为空。
 */
function getSessionTargetId(session: any): string {
  return sessionPeerId(session);
}

/** P1-3：从本地视频文件探测时长（秒） */
function probeVideoDurationSeconds(file: File): Promise<number | undefined> {
  return new Promise(resolve => {
    if (typeof document === 'undefined' || !file) {
      resolve(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const done = (value?: number) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
      resolve(value);
    };
    video.onloadedmetadata = () => {
      const d = Number(video.duration);
      done(Number.isFinite(d) && d > 0 ? Math.round(d) : undefined);
    };
    video.onerror = () => done(undefined);
    window.setTimeout(() => done(undefined), 5000);
    video.src = url;
  });
}

/** 获取消息表 session_id；聊天记录查询和消息区渲染统一使用该值作为会话键。 */
function getMessageSessionId(session: any): string {
  if (!session) return '';
  return String(session.sessionId || session.msgSessionId || session.chatSessionId || getSessionTargetId(session));
}

/** 按多种可能的键定位会话（sessionId / 记录主键 / toUserId），避免历史拉到后挂不回去。 */
function findSessionByAnyId(list: any[] | undefined, id: string | number | null | undefined): any | null {
  if (!list?.length || id == null || id === '') return null;
  const key = String(id);
  return (
    list.find((s: any) => {
      const candidates = [
        getMessageSessionId(s),
        s?.id,
        s?.sessionId,
        s?.msgSessionId,
        s?.chatSessionId,
        getSessionTargetId(s),
        s?.groupId,
        s?.toUserId,
        s?.targetUserId,
        s?.fromId,
        s?.fromid,
        s?.userId
      ];
      return candidates.some(c => c != null && String(c) === key);
    }) || null
  );
}

/**
 * 20261027-chenweihua：会话列表刷新防抖句柄。
 * 新会话首次触达时可能短时间内连续来多条实时消息，占位会话只需建一次、
 * 服务端列表也只需拉一次，避免每来一条消息就打一次 /fe/im/session/list。
 */
let sessionListRefreshTimer: number | null = null;
const SESSION_LIST_REFRESH_DELAY_MS = 2000;

/** 20261204-chenweihua：页面是否可见。后台标签页收到的消息不能算「正在看」，否则不会有未读红点 */
function isPageVisible(): boolean {
  return typeof document === 'undefined' || !document.hidden;
}

/**
 * 20261204-chenweihua：本页已上报过「可视已读」的消息（sessionId -> msgId 集合）。
 * 滚动时同一批消息会反复进入视口，没有这个集合就会重复请求、并把本地角标减多。
 */
const reportedVisibleReadMap = new Map<string, Set<string>>();

/** 20261027-chenweihua：取字符串字段并 trim，缺省给空串（集中一处，避免每个字段都写 || 分支） */
function pickStr(value: any): string {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

/**
 * 20261027-chenweihua：用实时消息自带字段就地拼一个会话项（占位）。
 * 背景：session 列表只在 IM 挂载 / 重连时拉取（见 getMessageList），对方第一次发消息时
 * 后端刚建立会话，前端 messageList 里还没有它 —— 原先 addMessageToSession 直接丢弃该消息，
 * 新会话永远不出现在列表里，只能手动刷新页面。
 * 做法：先用消息里的对端 ID 建一个空会话把消息挂住，名称/头像先用消息自带字段凑，
 * 随后由 scheduleSessionListRefresh 拉服务端元数据覆盖（合并时按对端 ID 别名继承 message）。
 */
function buildLocalSessionFromMessage(message: any, peerId: string): any | null {
  const id = pickStr(peerId);
  if (!id) return null;

  const src = message || {};
  const isGroup = src.type === 'group';
  const ts = Number(src.timestamp) || Date.now();

  // 群聊的 fromName/fromAvatar 是发送者而不是群，不能当会话名/头像；
  // 私聊且非本人发送时，fromName/fromAvatar 才是对端资料；本人发送时退到发消息占位消息里的 toName。
  let name = '';
  let avatar = '';
  if (!isGroup && !src.mine) {
    name = pickStr(src.fromName);
    avatar = pickStr(src.fromAvatar);
  }
  if (!isGroup && !name) name = pickStr(src.toName);
  if (!name) name = isGroup ? `群聊${id}` : `用户${id}`;

  return {
    // sessionId 只能用对端 ID：实时推送的 payload 不含消息表 session_id，
    // 后端 session_id 的口径（单聊可能是复合键）这里拿不到，等列表刷新时再对齐。
    sessionId: id,
    msgSessionId: id,
    chatSessionId: id,
    type: isGroup ? 'group' : 'friend',
    groupId: isGroup ? id : '',
    toUserId: id,
    fromId: id,
    name,
    avatar,
    message: [],
    badge: 0,
    unRead: 0,
    createTime: ts,
    lastChatTime: ts,
    lastMessageContent: String(src.content ?? ''),
    lastMessageType: pickStr(src.contentType),
    // 标记：本地占位会话，sessionId 与服务端口径可能不同，setMessageList 合并时要走对端别名匹配
    localPlaceholder: true
  };
}

/**
 * 20261027-chenweihua：会话缺失时建占位会话并挂回 messageList，返回挂好的会话（失败返回 null）。
 * 单独抽出来是为了不把分支堆进 addMessageToSession（该方法本身已接近 lint 复杂度上限）。
 */
function ensureLocalSessionForMessage(store: any, message: any, targetId: string): any | null {
  const placeholder = buildLocalSessionFromMessage(message, targetId);
  if (!placeholder) {
    console.warn('[IM Store] addMessageToSession 未找到会话且无法新建，跳过:', {
      targetId,
      msgId: message?.msgId
    });
    return null;
  }
  // 最新消息的会话排在最前，与服务端按最后聊天时间排序的观感一致
  store.messageList.unshift(placeholder);
  scheduleSessionListRefresh(store);
  return placeholder;
}

/**
 * 20261027-chenweihua：在本地会话缓存里找与服务端会话对应的那一项（用于继承 message 数组）。
 * 占位会话的 sessionId 只能用对端 ID，与服务端口径可能不同，故再按「类型 + 对端 ID」别名兜底；
 * 别名带类型前缀，避免「好友 2」和「群 2」互相覆盖。
 */
function findLocalSessionForMerge(localMap: Map<string, any>, key: string, serverSession: any): any {
  return (
    localMap.get(key) ||
    localMap.get(`pl:friend:${String(serverSession?.toUserId || '')}`) ||
    localMap.get(`pl:group:${String(serverSession?.groupId || '')}`)
  );
}

/**
 * 20261027-chenweihua：占位会话建好后，防抖刷新一次服务端会话列表，把正式名称/头像/未读合并进来。
 * 失败不影响已挂上的消息：占位会话仍在内存与本地持久化里，等下次重连 / 刷新再合并。
 */
function scheduleSessionListRefresh(store: any) {
  if (sessionListRefreshTimer !== null) return;
  sessionListRefreshTimer = window.setTimeout(() => {
    sessionListRefreshTimer = null;
    Promise.resolve(store.getMessageList({ preloadHistory: false })).catch(() => {
      /* 拉取失败保留占位会话，不阻断消息展示 */
    });
  }, SESSION_LIST_REFRESH_DELAY_MS);
}

/** 规范化会话消息（去重截断 + sending→success + 校正 mine） */
function normalizePersistedSessions(list: any[] | undefined): any[] {
  // 20261204-chenweihua：缓存不限登录用户，mine 可能是上一个账号算出的结果，
  // 恢复时按 fromId 重算；应用启动极早期拿不到当前用户时保留原值，
  // 渲染侧（MessageArea.isMine）还会再以 fromId 为准校正一次左右。
  const currentUserId = String(resolveCurrentUser()?.userId || '');
  return (Array.isArray(list) ? list : []).map((s: any) => ({
    ...s,
    message: trimSessionMessages(
      (Array.isArray(s?.message) ? s.message : []).map((m: any) => {
        if (!m) return m;
        let next = m;
        const fromId = m.fromId || m.userId || m.fromid || m.userid || m.uid || '';
        if (currentUserId && fromId) {
          const mine = String(fromId) === currentUserId;
          if (next.mine !== mine) next = { ...next, mine };
        }
        // 刷新后不存在进行中的发送；旧 status=sending 统一 success，避免转圈残留
        if (next.status === 'sending') return { ...next, status: 'success' };
        return next;
      })
    )
  }));
}

/**
 * 同步从 localStorage 恢复（首屏）。
 * v2 meta 仅有会话壳，完整消息由 hydratePersistFromIdb 异步补齐；
 * 旧版全量 JSON 仍可读，并在下次保存时迁到 IndexedDB。
 */
function loadStateFromStorage(): Partial<State> {
  try {
    const saved = localStorage.getItem(persistConfig.storageKey);
    if (!saved) return {};
    const parsed = JSON.parse(saved) as ImPersistMeta & Record<string, any>;
    const isMetaV2 = Number(parsed.v) >= PERSIST_META_VERSION;
    const rawSessions = isMetaV2 ? parsed.messageListShell || parsed.messageList || [] : parsed.messageList || [];
    const rawGroups = isMetaV2 ? parsed.groupChatListShell || parsed.groupChatList || [] : parsed.groupChatList || [];
    // 20261204-chenweihua：本地壳属于其他登录用户时不恢复，避免串号与 mine 左右全反。
    // 启动早期拿不到当前用户（空串）时不拦截，等 hydrate 阶段再判一次。
    const currentUid = String(resolveCurrentUser()?.userId || '');
    if (parsed.ownerUserId && currentUid && String(parsed.ownerUserId) !== currentUid) {
      debugLog('本地会话壳属于其他用户，跳过恢复:', { snapshotUser: parsed.ownerUserId, currentUid });
      return {};
    }
    debugLog('从本地存储恢复状态:', {
      v: parsed.v || 1,
      messageListCount: (rawSessions as any[]).length,
      groupChatListCount: (rawGroups as any[]).length,
      selectMsgIndex: parsed.selectMsgIndex,
      metaOnly: isMetaV2,
      savedAt: parsed._savedAt
    });
    return {
      messageList: normalizePersistedSessions(rawSessions as any[]),
      groupChatList: Array.isArray(rawGroups) ? rawGroups : [],
      selectMsgIndex: parsed.selectMsgIndex || null,
      selectMsgType: parsed.selectMsgType || null,
      tabValue: parsed.tabValue || '1'
    };
  } catch (e) {
    console.error('[IM-Persist] 恢复本地状态失败:', e);
  }
  return {};
}

/** 防抖写盘（热路径高频 save） */
let persistSaveTimer: ReturnType<typeof setTimeout> | null = null;
const PERSIST_SAVE_DEBOUNCE_MS = 400;

/** 收藏消息项 */
interface FavoriteItem {
  id: string;
  msgId: string;
  content: string;
  contentType: string;
  sessionId: string;
  sessionType?: string;
  sessionName: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  createTime: string;
}

/** IM 持久化配置（由后端提供） */
interface PersistConfig {
  /** 是否启用 localStorage 持久化 */
  enabled: boolean;
  /** 是否启用调试日志 */
  debug: boolean;
  /** localStorage 存储的最大会话数 */
  maxSessions: number;
  /** 存储 key */
  storageKey: string;
}

/** 默认持久化配置 */
const IM_DEBUG = import.meta.env.DEV && localStorage.getItem('imDebug') === '1';

function imLog(...args: any[]) {}

function imError(...args: any[]) {
  if (IM_DEBUG) console.error(...args);
}

function imWarn(...args: any[]) {
  if (IM_DEBUG) console.warn(...args);
}

const DEFAULT_PERSIST_CONFIG: PersistConfig = {
  enabled: true,
  debug: false,
  maxSessions: 100,
  storageKey: 'flowengine_im_state'
};

/** 当前持久化配置（运行时从后端获取） */
let persistConfig: PersistConfig = { ...DEFAULT_PERSIST_CONFIG };

/** 调试日志函数 */
function debugLog(...args: any[]) {}

export const useSystemDesignStore = defineStore('systemDesign', {
  state: (): State => {
    // 从 localStorage 恢复数据
    const savedState = loadStateFromStorage();
    return {
      imModalVisible: Boolean(savedState.messageList && savedState.messageList.length > 0), // 如果有会话列表则自动打开
      websockState: null,
      tabValue: savedState.tabValue || '1',
      selectMsgIndex: savedState.selectMsgIndex || null,
      selectMsgType: savedState.selectMsgType || null,
      passiveReadSessionId: null,
      visibleReadEpoch: 0,
      messageList: savedState.messageList || [],
      groupChatList: savedState.groupChatList || [],
      selectGroupChatIndex: null,
      searchValue: '',
      deptData: [],
      oftenData: [],
      favData: [],
      imAppList: [],
      imAppListOld: [],
      selectIds: [],
      selectUsers: [],
      isLeader: false,
      isDisableIm: false,
      isJinYan: true,
      groupUserList: [],
      groupAppList: [],
      articleList: [],
      imSize: { width: '1140px', height: 'auto' },
      isLeftCustom: false,
      leftCustomObj: {},
      leftCustomList: [],
      permissionsBtn: [],
      totalUnread: 0,
      isRobot: false,
      contactsLoaded: false,
      favoriteList: [],
      favoriteLoading: false,
      imUserProfileMap: {},
      imUserProfileLoaded: false,
      onlineUserList: [], // 20260526-新增：在线用户列表
      typingUsersMap: {},
      userPresenceStatusMap: {}
    };
  },

  getters: {
    imBadgeSum(): number {
      return this.messageList.reduce((sum: number, item: any) => sum + (item.badge || 0), 0);
    },
    /** 当前会话正在输入的用户ID列表（已过滤过期） */
    currentTypingUserIds(): string[] {
      const session = this.currentSession;
      const peer = sessionPeerId(session);
      const candidates = [
        peer,
        this.selectMsgIndex,
        session?.sessionId,
        session?.msgSessionId,
        session?.toUserId,
        session?.targetUserId,
        session?.groupId,
        session?.fromId
      ]
        .map(x => String(x || '').trim())
        .filter(Boolean);
      const now = Date.now();
      const ids = new Set<string>();
      for (const key of candidates) {
        const bucket = this.typingUsersMap[key];
        if (!bucket) continue;
        for (const [uid, exp] of Object.entries(bucket)) {
          if ((exp || 0) > now) ids.add(uid);
        }
      }
      return [...ids];
    },
    /** 当前会话正在输入文案 */
    currentTypingHint(): string {
      const ids = this.currentTypingUserIds;
      if (!ids.length) return '';
      const names = ids.map(id => {
        const profile = this.imUserProfileMap?.[id];
        return profile?.nickName || profile?.realName || id;
      });
      if (names.length === 1) return `${names[0]} 正在输入...`;
      if (names.length === 2) return `${names[0]}、${names[1]} 正在输入...`;
      return `${names[0]} 等 ${names.length} 人正在输入...`;
    },
    currentSession(): any {
      if (!this.selectMsgIndex) return null;
      return (
        this.messageList.find(
          (s: any) => getMessageSessionId(s) === this.selectMsgIndex || s.id === this.selectMsgIndex
        ) || null
      );
    },
    currentSessionMessages(): any[] {
      if (!this.selectMsgIndex) return [];
      // 支持多种匹配方式：sessionId, msgSessionId, id
      const session = this.messageList.find(
        (s: any) => getMessageSessionId(s) === this.selectMsgIndex || String(s.id) === String(this.selectMsgIndex)
      );
      return session?.message || [];
    }
  },

  actions: {
    // 保存状态：IndexedDB 存全量，localStorage 仅 meta 壳（防抖）
    saveStateToStorage() {
      if (!persistConfig.enabled) {
        debugLog('保存被跳过: 持久化未启用');
        return;
      }
      if (persistSaveTimer) clearTimeout(persistSaveTimer);
      persistSaveTimer = setTimeout(() => {
        persistSaveTimer = null;
        void this.flushStateToStorage();
      }, PERSIST_SAVE_DEBOUNCE_MS);
    },

    /** 立即落盘（防抖到期 / 清理配额时） */
    async flushStateToStorage() {
      if (!persistConfig.enabled) return;
      try {
        const now = Date.now();
        const messageList = this.messageList.slice(0, persistConfig.maxSessions);
        const groupChatList = this.groupChatList.slice(0, persistConfig.maxSessions);
        await persistIdbPut({
          messageList,
          groupChatList,
          selectMsgIndex: this.selectMsgIndex,
          selectMsgType: this.selectMsgType,
          tabValue: this.tabValue,
          savedAt: now,
          ownerUserId: String(resolveCurrentUser()?.userId || '')
        });
        const meta: ImPersistMeta = {
          v: PERSIST_META_VERSION,
          selectMsgIndex: this.selectMsgIndex,
          selectMsgType: this.selectMsgType,
          tabValue: this.tabValue,
          messageListShell: stripSessionMessages(messageList),
          groupChatListShell: stripSessionMessages(groupChatList),
          ownerUserId: String(resolveCurrentUser()?.userId || ''),
          _savedAt: now,
          _savedAtStr: new Date(now).toLocaleString(getLocale())
        };
        const jsonStr = JSON.stringify(meta);
        localStorage.setItem(persistConfig.storageKey, jsonStr);
        debugLog('状态已保存(IDB+meta):', {
          messageListCount: messageList.length,
          groupChatListCount: groupChatList.length,
          selectMsgIndex: meta.selectMsgIndex,
          metaSize: `${(jsonStr.length / 1024).toFixed(2)} KB`,
          savedAt: meta._savedAtStr
        });
      } catch (e: any) {
        console.error('[IM-Persist] 保存状态失败:', e);
        if (e?.name === 'QuotaExceededError') {
          console.warn('[IM-Persist] localStorage 空间不足，尝试清理旧数据...');
          this.cleanupOldSessions();
        }
      }
    },

    /**
     * 从 IndexedDB 异步补齐会话消息（首屏 localStorage 可能只有壳）。
     * 兼容：IDB 空时从旧版 localStorage 全量迁移一次。
     */
    async hydratePersistFromIdb() {
      try {
        let snap = await persistIdbGet();
        if (!snap) {
          const raw = localStorage.getItem(persistConfig.storageKey);
          if (raw) {
            const parsed = JSON.parse(raw) as ImPersistMeta & Record<string, any>;
            const legacyList = parsed.messageList;
            if (
              Array.isArray(legacyList) &&
              legacyList.some((s: any) => Array.isArray(s?.message) && s.message.length)
            ) {
              snap = {
                id: persistConfig.storageKey,
                messageList: legacyList,
                groupChatList: Array.isArray(parsed.groupChatList) ? parsed.groupChatList : [],
                selectMsgIndex: parsed.selectMsgIndex || null,
                selectMsgType: parsed.selectMsgType || null,
                tabValue: parsed.tabValue || '1',
                savedAt: Number(parsed._savedAt) || Date.now()
              };
              await persistIdbPut({
                messageList: snap.messageList,
                groupChatList: snap.groupChatList,
                selectMsgIndex: snap.selectMsgIndex,
                selectMsgType: snap.selectMsgType,
                tabValue: snap.tabValue,
                savedAt: snap.savedAt
              });
              // 立刻写成 v2 meta，释放 LS 配额
              await this.flushStateToStorage();
              debugLog('已从旧 localStorage 迁移到 IndexedDB');
            }
          }
        }
        if (!snap) return;
        // 20261204-chenweihua：快照属于其他登录用户时直接忽略。
        // 否则会把上一个账号的会话与 message.mine 带进来（串号，且左右气泡全反）。
        // 老版本快照没有 ownerUserId，放行并由 normalizePersistedSessions 重算 mine。
        const currentUid = String(resolveCurrentUser()?.userId || '');
        if (snap.ownerUserId && currentUid && String(snap.ownerUserId) !== currentUid) {
          debugLog('IndexedDB 快照属于其他用户，跳过恢复:', { snapshotUser: snap.ownerUserId, currentUid });
          return;
        }
        const nextMessages = normalizePersistedSessions(snap.messageList as any[]);
        const nextGroups = Array.isArray(snap.groupChatList) ? snap.groupChatList : [];
        // 仅当 IDB 消息明显更完整时覆盖，避免空快照冲掉内存
        const localMsgCount = this.messageList.reduce(
          (n: number, s: any) => n + (Array.isArray(s?.message) ? s.message.length : 0),
          0
        );
        const idbMsgCount = nextMessages.reduce(
          (n: number, s: any) => n + (Array.isArray(s?.message) ? s.message.length : 0),
          0
        );
        if (idbMsgCount >= localMsgCount) {
          this.messageList = nextMessages;
          if (nextGroups.length) this.groupChatList = nextGroups as any[];
          if (snap.selectMsgIndex != null && !this.selectMsgIndex) {
            this.selectMsgIndex = snap.selectMsgIndex;
            this.selectMsgType = snap.selectMsgType;
          }
          if (snap.tabValue) this.tabValue = snap.tabValue;
        }
        debugLog('IndexedDB hydrate 完成:', { idbMsgCount, localMsgCount });
      } catch (e) {
        console.error('[IM-Persist] IndexedDB hydrate 失败:', e);
      }
    },

    // 清理旧会话，保留最新的
    cleanupOldSessions() {
      if (this.messageList.length > persistConfig.maxSessions / 2) {
        this.messageList = this.messageList.slice(0, persistConfig.maxSessions / 2);
        void this.flushStateToStorage();
        debugLog('已清理旧会话，保留数量:', this.messageList.length);
      }
    },

    // 清除本地持久化（LS + IDB）
    clearStorage() {
      if (persistSaveTimer) {
        clearTimeout(persistSaveTimer);
        persistSaveTimer = null;
      }
      localStorage.removeItem(persistConfig.storageKey);
      void persistIdbClear();
      debugLog('已清除本地存储');
    },

    // 获取当前持久化配置
    getPersistConfig(): PersistConfig {
      return { ...persistConfig };
    },

    // 更新持久化配置
    updatePersistConfig(config: Partial<PersistConfig>) {
      persistConfig = { ...persistConfig, ...config };
      debugLog('持久化配置已更新:', persistConfig);
    },
    // 切换 IM 窗口显隐
    changeModalVisible(data: { type: string; flag: boolean; check?: boolean }) {
      if (data.type === 'im') {
        this.imModalVisible = data.flag;
        if (!data.flag) {
          this.selectMsgIndex = null;
          this.selectMsgType = null;
          this.saveStateToStorage();
        } else if (!data.check) {
          if (this.messageList.length > 0) {
            const first = this.messageList[0];
            this.selectMsgIndex = getMessageSessionId(first) || first.id;
            this.selectMsgType = first.type;
            first.badge = 0;
            this.saveStateToStorage();
          }
        } else {
          this.isLeftCustom = false;
        }
      }
    },

    // 返回默认聊天窗口
    backMsg() {
      if (this.messageList.length > 0) {
        const first = this.messageList[0];
        this.selectMsgIndex = getMessageSessionId(first) || first.id;
        this.selectMsgType = first.type;
      }
    },

    // 切换 Tab
    changeTab(val: string) {
      this.tabValue = val;
      this.searchValue = '';
      this.saveStateToStorage();
    },

    // 选择联系人（在联系人列表中点击联系人）
    selectContactsUser(data: any) {
      this.selectMsgIndex = data.id || data.toUserId || data.fromId || data.fromid;
      this.selectMsgType = 'friend';
      this.saveStateToStorage();
    },

    // 点击联系人发起会话
    async clickChat(data: any) {
      const targetId = String(data.id || data.toUserId || '');
      if (!targetId) return;
      // 用户主动发起/进入会话 → 不再是「被动展示」，可视置读恢复正常
      this.passiveReadSessionId = null;

      // 检查是否已存在于会话列表（使用标准化字符串 ID 匹配，因为同一个人只能有一个会话）
      const existingIndex = this.messageList.findIndex((m: any) => {
        // 私聊：匹配 toUserId
        if ((data.type || 'friend') === 'friend') {
          return String(m.toUserId || m.fromId || m.fromid || '') === targetId;
        }
        // 群聊：兼容服务端会话只带 sessionId/id 的情况，逐一匹配所有可能承载群 ID 的字段
        return [m.groupId, m.id, m.sessionId, m.toUserId, m.fromId, m.fromid].some(
          v => v !== undefined && v !== null && String(v) === targetId
        );
      });

      if (existingIndex >= 0) {
        // 已存在，选中它
        const existingSession = this.messageList[existingIndex];
        this.selectMsgIndex = getMessageSessionId(existingSession) || existingSession.id;
        this.selectMsgType = existingSession.type || data.type || 'friend';
        return;
      }

      // 群聊会话不存在：/fe/im/session/userInfo 只支持用户，不能用来给群建会话。
      // 直接根据群列表里的群资料在本地补一条群会话，保证点群后既进入群聊、群也出现在聊天列表中。
      if ((data.type || 'friend') === 'group') {
        const group: any = (this.groupChatList || []).find((g: any) => String(g.id) === targetId) || {};
        const groupName = group.name || group.groupName || data.name || `群聊${targetId}`;
        const newSession = {
          id: targetId,
          sessionId: targetId,
          toUserId: targetId,
          fromId: targetId,
          groupId: targetId,
          type: 'group',
          name: groupName,
          avatar: data.avatar || group.avatar || groupName.charAt(0),
          badge: 0,
          memberCount: group.memberCount ?? group.groupUserCount ?? 0,
          message: []
        };
        this.messageList.unshift(newSession);
        // 走统一选会话流程：设置当前会话并按群拉取历史消息，避免进入群聊后一片空白
        await this.selectMessage({ id: targetId, type: 'group' });
        return;
      }

      // 私聊会话不存在，先调用后端 API 创建会话
      try {
        const res = await addMsg({ toUserId: targetId, type: data.type || 'friend' });
        const sessionData = (res?.data || res) as unknown as ImCreatedSessionData;
        // 使用后端返回的完整会话数据
        const peerId = sessionData.toUserId || targetId;
        const newSession = {
          id: sessionData.sessionId || sessionData.id || targetId,
          sessionId: sessionData.sessionId || sessionData.id || targetId,
          toUserId: peerId,
          fromId: peerId,
          type: sessionData.type || data.type || 'friend',
          // 20260515-陈伟华-修复：使用后端返回的 toUserName，而不是 data.name
          name: sessionData.toUserName || data.name || `用户${targetId}`,
          avatar: sessionData.toUserPhoto || data.avatar || '',
          sex: sessionData.toUserSex ?? data.sex ?? data.gender ?? data.userSex ?? null,
          toUserSex: sessionData.toUserSex ?? data.sex ?? data.gender ?? data.userSex ?? null,
          badge: 0,
          message: [],
          dept: data.dept,
          position: data.position,
          company: data.company,
          userState: data.userState,
          groupId: sessionData.groupId
        };
        this.messageList.unshift(newSession);
        // sessionId 运行时可能为 number，selectMsgIndex 历史声明为 string|null；断言保留原值不做 String 转换
        this.selectMsgIndex = newSession.sessionId as string;
        this.selectMsgType = newSession.type;
        this.saveStateToStorage();
      } catch (e) {
        console.error('[clickChat] 创建会话失败:', e);
      }
    },

    // 选择会话：同步切到该会话，并强制从服务端拉最新历史（无痕/新设备无 localStorage 时必需）
    async selectMessage(data: { id: string; type: string; isRobot?: boolean }) {
      this.selectMsgIndex = data.id;
      this.selectMsgType = data.type;
      this.isRobot = data.isRobot || false;
      this.isLeftCustom = false;
      this.leftCustomObj = {};
      // 用户主动点开会话 → 解除「被动展示」，之后可视置读正常回写已读
      this.passiveReadSessionId = null;
      // 20261205-chenweihua：点击会话要能重新判定已读 ——
      // ① 清掉「本页已上报」缓存：右键标为未读后这些 msgId 早被记过，不清就再也不会重报；
      // ② 自增判定信号：可见状态没变时 IntersectionObserver 不会回调，必须主动触发一次上报。
      reportedVisibleReadMap.clear();
      this.visibleReadEpoch += 1;
      this.saveStateToStorage();

      try {
        await this.getUserChatlog({
          id: data.id,
          type: data.type || 'friend',
          limit: 50
        });
      } catch (e) {
        imWarn('[selectMessage] 拉取会话历史失败:', data.id, e);
      }
    },

    // 设置会话列表
    /**
     * 20261205-chenweihua：登记「被动展示」的会话（首屏自动恢复/预选，用户没主动进来）。
     * 这类会话消息会直接渲染在聊天区，但不算阅读：可视置读跳过它，未读数不会刚出现就被抹成 0。
     * 用户点开会话、在消息区滚动或发消息时传 null 解除。
     */
    setPassiveReadSession(sessionId: string | null) {
      this.passiveReadSessionId = sessionId ? String(sessionId) : null;
    },

    /** 按会话 badge 重算全局未读（避免各处手写 reduce） */
    recomputeTotalUnread() {
      this.totalUnread = (this.messageList || []).reduce(
        (sum: number, s: any) => sum + (Number(s?.badge) || Number(s?.unRead) || 0),
        0
      );
      return this.totalUnread;
    },

    setMessageList(list: any[]) {
      const serverList = Array.isArray(list) ? list : [];
      // 先合并会话，再统一重算未读（见下方 recompute）

      // 20260808-修复：原代码直接覆盖 messageList，会把本地缓存的聊天记录（session.message 数组）整个丢掉。
      // 后端 `/fe/im/session/list` 只返回会话元数据（toUserName/avatar/lastChatTime 等），不返回聊天记录。
      // 若直接覆盖，刷新后点开会话时右侧 MessageArea 看不到任何消息。
      // 修复：用会话键（sessionId/targetId）匹配，把本地缓存的 `message` 数组继承到新会话项上。
      const localMap = new Map<string, any>();
      for (const s of this.messageList || []) {
        const key = getMessageSessionId(s) || String(s.id || '');
        if (key) localMap.set(key, s);
        // 20261027-chenweihua：addMessageToSession 就地新建的占位会话，sessionId 只能用对端 ID
        // （实时推送不带消息表 session_id），与服务端口径可能不同。这里额外按「类型 + 对端 ID」
        // 建独立命名空间的别名，保证服务端列表回来时能命中占位会话并继承 message 数组。
        // 加类型前缀是为了避免「好友 2」与「群 2」的别名互相覆盖。
        if (s.localPlaceholder) {
          const aliasId = s.type === 'group' ? s.groupId : s.toUserId;
          if (aliasId) localMap.set(`pl:${s.type === 'group' ? 'group' : 'friend'}:${aliasId}`, s);
        }
      }
      this.messageList = serverList.map((s: any) => {
        const key = getMessageSessionId(s) || String(s.id || '');
        const local = findLocalSessionForMerge(localMap, key, s);

        // 20260808-修复：以服务端返回的字段作为基础（保证 lastChatTime/badge/avatar 等业务字段最新）。
        // 再按"本地有而服务端无"的原则继承用户偏好（置顶/免打扰）。
        // 修复前：只继承 `message` 数组和 lastMessage*，导致用户右键"置顶/设为静音"后
        //         下次 `setMessageList` 被服务端数据覆盖 → 状态丢失 → "刷新后置顶不见了"。
        // 修复后：local.top/isTop/notDisturb/isDisturb 在服务端未返回时继续生效。
        const merged: any = { ...s };

        if (local) {
          // 1) 聊天记录：本地有就保留（服务端 `/fe/im/session/list` 不下发 message 字段）。
          if (Array.isArray(local.message) && local.message.length > 0) {
            merged.message = dedupeSessionMessages(local.message);
          }
          // 2) lastMessage 元数据
          if (local.lastMessageContent) merged.lastMessageContent = local.lastMessageContent;
          if (local.lastMessageType) merged.lastMessageType = local.lastMessageType;
          if (local.lastChatTime) merged.lastChatTime = local.lastChatTime;
          // 3) 用户偏好（置顶 / 免打扰）：服务端未返回时沿用本地。
          //    注意：服务端字段为 true 时无条件尊重；只有服务端"没明确表态"才用本地兜底。
          const serverTop = Boolean(s.top || s.isTop);
          const localTop = Boolean(local.top || local.isTop);
          if (!serverTop && localTop) {
            merged.top = true;
            merged.isTop = true;
          }
          const serverDisturb = Boolean(s.notDisturb || s.isDisturb);
          const localDisturb = Boolean(local.notDisturb || local.isDisturb);
          if (!serverDisturb && localDisturb) {
            merged.notDisturb = true;
            merged.isDisturb = true;
          }
          // 4) 标记未读：用户右键"标为未读"把本地 badge=1；如果服务端没有更新，沿用本地。
          const serverBadge = Number(s.badge ?? s.unRead ?? -1);
          const localBadge = Number(local.badge ?? local.unRead ?? 0);
          if (serverBadge < 0 && localBadge > 0) {
            merged.badge = localBadge;
            merged.unRead = localBadge;
          }
        }

        return merged;
      });
      // 最后一道防线：对整张 messageList 做一次全量去重（旧 localStorage 残留的重复消息会被清理掉）。
      this.messageList = this.messageList.map((s: any) => ({
        ...s,
        message: dedupeSessionMessages(s.message)
      }));
      this.recomputeTotalUnread();
      this.saveStateToStorage();
    },

    // 设置群聊列表
    setGroupChatList(list: any[]) {
      this.groupChatList = list || [];
      this.saveStateToStorage();
    },

    // 选择群聊
    selectGroupChat(data: { id: string; type: string }) {
      this.selectGroupChatIndex = data.id;
      this.selectMsgType = data.type;
    },

    // 搜索消息
    searchMessageList(value: string) {
      this.searchValue = value;
    },

    // 设置机构数据
    setDeptData(data: { deptData: any[]; oftenData: any[]; favData: any[] }) {
      this.deptData = data.deptData || [];
      this.oftenData = data.oftenData || [];
      this.favData = data.favData || [];
    },

    /** 设置联系人数据加载状态（触发 SessionList.contactCount 响应式更新） */
    setContactsLoaded(loaded: boolean) {
      this.contactsLoaded = loaded;
    },

    /** 根据 userId 获取 IM 用户头像/性别映射 */
    getImUserProfileById(userId: unknown) {
      if (userId === undefined || userId === null || userId === '') return null;
      return this.imUserProfileMap[String(userId)] || null;
    },

    /** 获取 IM 用户列表并构建 userId -> sex/avatar 映射 */
    async fetchImUserProfileMapAction() {
      try {
        // 20260910：不再调管理端 GET /system/user/list（需 system:user:list，普通用户 403）。
        // 改用仅登录即可的通讯录树 GET /admin/userselector/tree。
        const res: any = await getUserSelectorTree();
        const dataArr = Array.isArray(res) ? res : res?.data || [];
        const rows: any[] = [];
        const pickUserArray = (node: any): any[] => {
          if (Array.isArray(node?.users)) return node.users;
          if (Array.isArray(node?.userList)) return node.userList;
          if (Array.isArray(node?.list)) return node.list;
          return [];
        };
        const walk = (nodes: any[]) => {
          if (!Array.isArray(nodes)) return;
          nodes.forEach((node: any) => {
            rows.push(...pickUserArray(node));
            if (Array.isArray(node?.children)) walk(node.children);
          });
        };
        walk(dataArr);

        const nextMap: Record<string, ImUserProfile> = {};

        rows.forEach((user: any) => {
          const id = user?.userId ?? user?.id ?? user?.userid ?? user?.uid;
          if (id === undefined || id === null || id === '') return;

          // 20261204-chenweihua：sys_user.avatar 是 bigint 附件 ID，不是图片地址；
          // 只有路径/完整链接/带图片扩展名才当头像地址，否则留空由界面用姓名首字，避免破图。
          const rawAvatar = String(user?.avatar || user?.photo || '').trim();
          const avatar = /^(https?:\/\/|\/)|\.[a-z0-9]{2,5}$/i.test(rawAvatar) ? resolveImAvatarUrl(rawAvatar) : '';

          const sexRaw = user?.sex ?? user?.gender ?? user?.userSex;
          const sex = sexRaw == null ? '' : String(sexRaw);

          nextMap[String(id)] = {
            sex,
            avatar,
            nickName: user?.nickName || user?.nickname || user?.userName || '',
            realName: user?.realName || user?.name || '',
            deptName: user?.deptName || user?.dept?.deptName || '',
            postName: user?.postName || user?.post?.postName || '',
            positionName: user?.positionName || '',
            phonenumber: user?.phonenumber || '',
            phoneNumber: user?.phoneNumber || '',
            mobile: user?.mobile || '',
            roleName: Array.isArray(user?.roles)
              ? user.roles
                  .map((r: any) => r?.roleName || r?.name || '')
                  .filter(Boolean)
                  .join('、')
              : user?.roleName || ''
          };
        });

        this.imUserProfileMap = nextMap;
        this.imUserProfileLoaded = Object.keys(nextMap).length > 0;
      } catch (e) {
        console.error('获取 IM 用户映射失败', e);
        this.imUserProfileMap = {};
        this.imUserProfileLoaded = false;
      }
    },

    // 设置 IM 应用列表
    setImAppList(list: any[]) {
      this.imAppListOld = list || [];
      const top: any[] = [];
      const rightTop: any[] = [];
      const rightCenter: any[] = [];
      const rightBottom: any[] = [];
      (list || []).forEach((item: any) => {
        const apps = (item.appList || []).map((app: any) => ({ ...app, num: app.num || 0 }));
        if (item.content === 'top') top.push(...apps);
        else if (item.content === 'rightTop') rightTop.push(...apps);
        else if (item.content === 'rightCenter') rightCenter.push(...apps);
        else if (item.content === 'rightBottom') rightBottom.push(...apps);
      });
      this.imAppList = [
        { content: 'top', appList: top },
        { content: 'rightTop', appList: rightTop },
        { content: 'rightCenter', appList: rightCenter },
        { content: 'rightBottom', appList: rightBottom }
      ];
    },

    setImSize(size: { width?: string; height?: string }) {
      this.imSize = { ...this.imSize, ...size };
    },

    setLeftCustom(data: any) {
      this.isLeftCustom = true;
      this.leftCustomObj = data;
    },

    setLeftCustomList(list: any[]) {
      this.leftCustomList = list || [];
    },

    setGroupUserList(list: any[]) {
      this.groupUserList = list || [];
    },

    setGroupAppList(list: any[]) {
      this.groupAppList = list || [];
    },

    setArticleList(list: any[]) {
      this.articleList = list || [];
    },

    setPermissionsBtn(list: any[]) {
      this.permissionsBtn = list || [];
    },

    setWebsockState(val: boolean) {
      this.websockState = val;
    },

    // 添加新消息。返回 true=已挂到会话；false=未找到会话（调用方勿提前记入去重缓存）。
    addMessageToSession(message: any): boolean {
      const targetId = message.sessionId || message.toUserId || message.fromId || message.fromid;
      // 当前 IM 已统一用消息表 session_id 作为会话键，发送占位消息也必须按 session_id 匹配会话。
      // 多端同步时 payload.toUserId 可能是对端用户 ID，需宽松匹配 sessionId / 记录主键 / toUserId。
      let session =
        findSessionByAnyId(this.messageList, targetId) ||
        this.messageList.find((s: any) => getMessageSessionId(s) === targetId || s.id === targetId);
      if (!session) {
        // 20261027-chenweihua：原先这里直接 return false，实时消息被丢掉、新会话也不会出现在列表。
        // 会话列表只在 IM 挂载 / 重连时拉取，对方首次发消息时前端必然还没这个会话，
        // 所以就地建占位会话先挂住消息，再防抖拉一次服务端列表合并正式元数据。
        session = ensureLocalSessionForMessage(this, message, targetId);
      }
      if (!session) return false;
      if (!session.message) session.message = [];
      // 20260808-修复：原本 push 可能把同一条消息加两次（WS 广播 + 本地发送回执 + 服务端历史下发的同一消息），
      // 触发 Vue Duplicate keys 警告。改为按 msgId/cid 去重后再 push。
      const keyOf = (m: any) => String(m?.msgId || m?.id || m?.cid || '');
      const newKey = keyOf(message);
      if (newKey) {
        let existingIdx = session.message.findIndex((m: any) => keyOf(m) === newKey);
        // 发信端：本地 local_* 占位与服务端回显（同 client cid / 同内容近时刻）合并，避免双气泡
        if (existingIdx < 0 && message.mine) {
          existingIdx = session.message.findIndex((m: any) => {
            const k = keyOf(m);
            if (!k.startsWith('local_')) return false;
            if (
              m.clientMsgId &&
              (m.clientMsgId === newKey || m.clientMsgId === message.msgId || m.clientMsgId === message.cid)
            )
              return true;
            const sameContent = String(m.content || '') === String(message.content || '');
            const mt = Number(m.timestamp || 0);
            const nt = Number(message.timestamp || 0);
            return sameContent && Math.abs(mt - nt) < 15000;
          });
        }
        if (existingIdx >= 0) {
          // 已存在同 key 的消息，合并：保留旧消息里已有的本地字段（如 status/fileStatus/parcent），
          // 用服务端字段覆盖其他内容字段
          session.message[existingIdx] = {
            ...session.message[existingIdx],
            ...message,
            status: message.status || 'ok'
          };
        } else {
          session.message.push(message);
        }
      } else {
        // 没有稳定 key 的消息（极少数边界情况），直接 push
        session.message.push(message);
      }
      // 去重 + 按时间排序 + 内存窗口截断，防止长会话无限增长、两端顺序不一致
      session.message = trimSessionMessages(session.message);
      session.updateTime = message.timestamp || Date.now();
      session.lastMessageContent = message.content;
      session.lastMessageType = message.contentType;
      session.lastChatTime = message.timestamp || Date.now();
      if (!session.lastMsg) session.lastMsg = {};
      session.lastMsg.content = message.content;
      session.lastMsg.contentType = message.contentType;
      // 自己发的 / 当前正打开的会话：不加未读。selectMsgIndex 可能是 sessionId 或 toUserId。
      // 20261204-chenweihua：页面不可见时用户并没有在看，不能当作 viewing，否则后台标签页永远不出未读红点。
      const viewing =
        message.mine === true ||
        (isPageVisible() &&
          Boolean(
            findSessionByAnyId([session], this.selectMsgIndex) ||
            String(this.selectMsgIndex) === String(targetId) ||
            String(getMessageSessionId(session)) === String(this.selectMsgIndex) ||
            String(session.id) === String(this.selectMsgIndex)
          ));
      if (!viewing) {
        session.badge = (session.badge || 0) + 1;
        // 20261106-新增：「有人@我」与未读同口径——正打开的会话不计数
        if (message.mentionMe) session.mentionUnread = Number(session.mentionUnread || 0) + 1;
        this.recomputeTotalUnread();
      } else if (!message.mine) {
        // 20261204-chenweihua：正停在这个会话里时不再「整会话回写已读」。
        // 现在由聊天区的可视检测（IntersectionObserver）按真正出现在视口里的消息逐条置读，
        // 打开会话但没滚到的历史消息保持未读，回写口径与用户看到的完全一致。
        if (message.mentionMe) {
          // 正在看这个会话时收到 @我：服务端已经计了一次 mention_unread，
          // 本地不显示又会在下次刷新时突然冒出来。这里直接清零并调 /mention/read，让两端状态一致。
          session.mentionUnread = 0;
          readMention({
            toUserId: String(getSessionTargetId(session) || targetId),
            type: session.type || session.sessionType || 'friend'
          }).catch((err: any) => console.warn('[IM] 提及清零请求异常:', err));
        }
      }
      this.saveStateToStorage();
      return true;
    },

    // 删除会话（含后端持久化）
    // 20260808-修复：原 actions 块里有两份 deleteMessage 定义（line 781 和 line 1600），JS 对象字面量重复 key 会让后定义的覆盖前定义的，
    // 等价于第一份完全无效，且维护时容易误改第一份导致线上行为不变。删除第一份（保留 line 1600 的实现，但内部已升级为用 getSessionTargetId），
    // 只留一个权威实现避免误导。
    // 20260912：clearSessionMessages / setMessageIsTop 同样只保留下方带后端持久化的一份（勿在此再写同名 key）。

    // 免打扰/取消免打扰（含后端持久化）
    async setMessageIsDisturb(payload: { id: string; isDisturb: boolean }) {
      if (!payload?.id) return false;
      const session = this.messageList.find(
        (s: any) => getMessageSessionId(s) === payload.id || String(s.id) === String(payload.id)
      );
      if (!session) return false;

      const prev = Boolean(session.notDisturb || session.isDisturb);
      session.notDisturb = payload.isDisturb;
      session.isDisturb = payload.isDisturb;
      this.saveStateToStorage();

      try {
        const toUserId = String(getSessionTargetId(session) || payload.id);
        const res = await setNotDisturb({ toUserId, isDisturb: payload.isDisturb });
        const ok = isOk(res);
        if (!ok) throw new Error(pickLegacyMsg(res) || '免打扰状态更新失败');
        return true;
      } catch (e) {
        session.notDisturb = prev;
        session.isDisturb = prev;
        this.saveStateToStorage();
        throw e;
      }
    },

    updateSessionMessages(payload: { sessionId: string; messages: any[]; prepend?: boolean }) {
      const session = findSessionByAnyId(this.messageList, payload.sessionId);
      if (session) {
        // 20260808-修复：原本是直接 prepend 或 replace，导致同一消息被服务端重复下发时会触发
        // Vue Duplicate keys 警告（key = msgId/cid）。改为按 msgId 去重合并。
        const incoming = Array.isArray(payload.messages) ? payload.messages : [];
        if (payload.prepend) {
          // 加载更早的历史：先合并 incoming（去重），再与现有合并后统一按时间排序
          session.message = mergeMessageList(session.message || [], incoming);
        } else {
          session.message = mergeMessageList(session.message || [], incoming);
        }
        // 最后一道防线：去重 + 时间排序 + 截断
        session.message = trimSessionMessages(session.message);
        this.saveStateToStorage();
      }
    },

    /**
     * 更新显式在线状态（busy/away/online/offline）
     */
    updateUserPresenceStatus(payload: { userId: string; status: string }) {
      const userId = String(payload.userId || '').trim();
      if (!userId) return;
      const status = String(payload.status || 'online').toLowerCase();
      this.userPresenceStatusMap = {
        ...this.userPresenceStatusMap,
        [userId]: status
      };
      // 同步会话 onlineStatus 展示
      const mapped =
        status === 'offline' ? 'offline' : status === 'busy' ? 'busy' : status === 'away' ? 'away' : 'online';
      for (const session of this.messageList) {
        if (session?.type !== 'friend') continue;
        const keys = [
          session.toUserId,
          session.targetUserId,
          session.fromId,
          session.userId,
          session.sessionId,
          session.id
        ]
          .map(x => String(x || '').trim())
          .filter(Boolean);
        if (keys.includes(userId)) {
          session.onlineStatus = mapped;
          session.userState = status !== 'offline';
        }
      }
    },

    /**
     * 更新正在输入状态（WS typing 推送）
     * sessionId：私聊=对方用户ID；群聊=群ID
     */
    updateTypingStatus(payload: { fromUserId: string; sessionId: string; isTyping: boolean; ttlMs?: number }) {
      const fromUserId = String(payload.fromUserId || '').trim();
      const sessionId = String(payload.sessionId || '').trim();
      if (!fromUserId || !sessionId) return;

      const ttl = payload.ttlMs ?? 5000;
      if (!this.typingUsersMap[sessionId]) {
        this.typingUsersMap[sessionId] = {};
      }
      const bucket = this.typingUsersMap[sessionId];
      if (payload.isTyping) {
        bucket[fromUserId] = Date.now() + ttl;
        // 到期后清掉，驱动 UI 自动消失
        window.setTimeout(() => {
          const b = this.typingUsersMap[sessionId];
          if (!b) return;
          if ((b[fromUserId] || 0) <= Date.now()) {
            delete b[fromUserId];
            if (Object.keys(b).length === 0) {
              delete this.typingUsersMap[sessionId];
            }
          }
        }, ttl + 50);
      } else {
        delete bucket[fromUserId];
        if (Object.keys(bucket).length === 0) {
          delete this.typingUsersMap[sessionId];
        }
      }
    },

    /** 更新用户在线状态（WebSocket user_login 消息触发） */
    updateUserOnlineStatus(payload: { userId: string; status: 'online' | 'offline' }) {
      const userId = String(payload.userId || '').trim();
      if (!userId) {
        if (IM_DEBUG) console.warn('[IM Store] updateUserOnlineStatus: userId 为空，跳过');
        return;
      }

      const isOnline = payload.status === 'online';

      // O(1)：好友会话按 toUserId / sessionId / id 建索引，避免逐会话多重试探刷屏
      const friendByTarget = new Map<string, any>();
      for (const session of this.messageList) {
        if (session?.type !== 'friend') continue;
        const keys = [
          session.toUserId,
          session.targetUserId,
          session.fromid,
          session.fromId,
          session.userId,
          session.uid,
          session.sessionId,
          session.id
        ];
        for (const k of keys) {
          if (k == null || k === '') continue;
          const sk = String(k).trim();
          if (sk) friendByTarget.set(sk, session);
        }
      }

      let matchCount = 0;
      const hit = friendByTarget.get(userId);
      if (hit) {
        hit.onlineStatus = payload.status;
        hit.userState = isOnline;
        matchCount = 1;
      } else {
        // sessionId 形如 a_b 时兜底后缀/前缀匹配（极少）
        for (const session of this.messageList) {
          if (session?.type !== 'friend' || !session.sessionId) continue;
          const sessionIdStr = String(session.sessionId).trim();
          if (sessionIdStr.endsWith(`_${userId}`) || sessionIdStr.startsWith(`${userId}_`)) {
            session.onlineStatus = payload.status;
            session.userState = isOnline;
            matchCount++;
            break;
          }
        }
      }

      if (IM_DEBUG) {
        if (matchCount === 0) {
          console.warn('[IM Store] 警告: 没有匹配到任何会话！请检查 userId 格式和会话列表');
        }
      }

      if (!Array.isArray(this.onlineUserList)) {
        this.onlineUserList = [];
      }

      if (isOnline) {
        if (!this.onlineUserList.includes(userId)) {
          this.onlineUserList.push(userId);
        }
      } else {
        const index = this.onlineUserList.indexOf(userId);
        if (index > -1) {
          this.onlineUserList.splice(index, 1);
        }
      }

      this.saveStateToStorage();
    },

    // Async Actions

    // 获取后端持久化配置
    async fetchPersistConfig() {
      try {
        const res = await getPersistConfig();
        if (isOk(res)) {
          const config = res.data || res;
          if (config.enabled !== undefined) {
            this.updatePersistConfig({
              enabled: config.enabled,
              debug: config.debug ?? false,
              maxSessions: config.maxSessions ?? 100,
              storageKey: config.storageKey ?? 'flowengine_im_state'
            });
            debugLog('已从后端获取持久化配置:', this.getPersistConfig());
          }
        }
      } catch (e) {
        imError('[IM-Persist] 获取后端配置失败，使用默认配置:', e);
      }
    },

    // 获取持久化调试信息
    async fetchPersistDebugInfo() {
      try {
        const res = await getPersistDebugInfo();
        if (isOk(res)) {
          const debug = res.data || res;
          imLog('[IM-Persist] 调试信息:', debug);
          return debug;
        }
      } catch (e) {
        imError('[IM-Persist] 获取调试信息失败:', e);
      }
      return null;
    },

    /**
     * 20260515-陈伟华-修改：优先使用持久化接口加载会话列表
     * 从后端加载持久化的会话列表，刷新后会话不丢失
     */
    /**
     * 20260822-性能优化：新增 options.preloadHistory 开关（默认 true，保持旧行为）。
     * 挂载阶段只需要会话列表（未读角标/会话面板），聊天历史预热
     * （1~6 个并发请求）推迟到 IM 重型数据延迟加载阶段执行。
     */
    async getMessageList(options?: { preloadHistory?: boolean }) {
      try {
        // 优先使用新的持久化接口
        const res = await getSessionList();
        const serverList = pickLegacyList(res);

        imLog('[getMessageList] 后端返回原始数据:', res);
        imLog('[getMessageList] 解析后的会话列表:', serverList);

        // 20250515-陈伟华-修复：将后端字段映射到前端期望的格式
        const mappedList = (serverList || []).map((session: any) => {
          imLog('[getMessageList] 映射会话:', {
            sessionId: session.sessionId,
            toUserId: session.toUserId,
            toUserName: session.toUserName,
            type: session.type,
            原始session: session
          });

          const mapped = sanitizeSession(session);

          // 20260515-陈伟华-修复：优先使用后端返回的 toUserName（对方用户姓名）
          // 会话名称规则：
          // 1. 私聊：使用 toUserName（对方用户姓名）
          // 2. 群聊：使用 toUserName（群名）或 groupname
          if (session.type === 'group' || session.sessionType === 'group') {
            // 群聊
            mapped.name = session.toUserName || session.groupname || session.name || `群聊${session.groupId}`;
          } else {
            // 私聊：优先使用 toUserName
            mapped.name = session.toUserName || session.name || `用户${session.toUserId}`;
          }

          imLog('[getMessageList] 映射后的会话名称:', mapped.name);

          // 其他字段映射
          mapped.avatar = session.toUserPhoto || session.avatar || '';
          mapped.sex = session.toUserSex ?? session.sex ?? session.gender ?? session.userSex ?? null;
          mapped.toUserSex = session.toUserSex ?? mapped.sex;
          mapped.fromId = session.toUserId || session.fromId || session.fromid || '';
          mapped.toUserId = session.toUserId || session.fromId || session.fromid || '';
          mapped.badge = session.unRead || session.badge || 0;
          // 20261106-新增：「有人@我」计数由服务端 im_session.mention_unread 透传，前端不自造
          mapped.mentionUnread = Number(session.mentionUnread || 0);
          mapped.type = session.type || session.sessionType || 'friend';
          mapped.groupId = session.groupId || session.groupid || '';
          if (mapped.type === 'group') {
            mapped.fromId = mapped.groupId || mapped.fromId;
          }
          mapped.lastMessageContent = session.lastMessageContent;
          mapped.lastMessageType = session.lastMessageType;
          mapped.lastChatTime = session.lastChatTime;
          mapped.isTop = toBool(session.isTop ?? session.top);
          mapped.top = mapped.isTop;
          mapped.notDisturb = toBool(session.notDisturb ?? session.isDisturb);
          mapped.isDisturb = mapped.notDisturb;

          return mapped;
        });

        this.setMessageList(mappedList);
        await this.restoreSelectedSessionFromServer();

        // 20260808-新增：自动预热会话历史（首次启动 / localStorage 缓存为空时）
        // 20260822-性能优化：受 preloadHistory 选项控制，登录挂载阶段可跳过（延迟到对话框数据加载阶段）
        if (options?.preloadHistory !== false) {
          await this.preloadRecentSessionHistory();
        }
      } catch (e) {
        imError('获取会话列表失败', e);
        // 如果新接口失败，尝试使用旧接口兜底
        try {
          const res = await getMsgList();
          const serverList = pickLegacyList(res);
          this.setMessageList(serverList || []);
        } catch (fallbackError) {
          imError('旧接口也失败了', fallbackError);
        }
      }
    },

    /**
     * 预热最近会话历史：始终向服务端拉取并合并，不能因本地有缓存就跳过。
     * 多浏览器/多设备场景下，另一端新发的消息只在服务端；本地缓存不是权威源。
     */
    async preloadRecentSessionHistory(limit: number = 5) {
      if (this.messageList.length === 0) {
        return;
      }
      const sorted = [...this.messageList].sort((a: any, b: any) => {
        return (Number(b.lastChatTime) || 0) - (Number(a.lastChatTime) || 0);
      });
      const toPreload = sorted.slice(0, limit);
      await Promise.allSettled(
        toPreload.map((s: any) => {
          const id = getMessageSessionId(s) || getSessionTargetId(s);
          if (!id) return Promise.resolve();
          return this.getUserChatlog({
            id,
            type: s.type || s.sessionType || 'friend',
            limit: 50
          }).catch(err => {
            imWarn('[preloadRecentSessionHistory] 预热失败:', id, err);
          });
        })
      );
      imLog('[preloadRecentSessionHistory] 已从服务端合并最近', toPreload.length, '个会话历史');
    },

    /**
     * 重连后缺口补拉：对当前选中会话 + 最近活跃会话。
     * 本地有最后一条 msgId 时走 direction=after；否则退化为最近 N 条 merge。
     */
    async catchUpAfterReconnect(limitSessions: number = 5) {
      if (!this.messageList.length) {
        try {
          await this.getMessageList({ preloadHistory: false });
        } catch {
          return;
        }
      }

      const sorted = [...this.messageList].sort(
        (a: any, b: any) =>
          (Number(b.lastChatTime) || Number(b.updateTime) || 0) - (Number(a.lastChatTime) || Number(a.updateTime) || 0)
      );

      const picked: any[] = [];
      const seen = new Set<string>();
      const pushSession = (s: any) => {
        if (!s) return;
        const id = String(getMessageSessionId(s) || getSessionTargetId(s) || s.id || '');
        if (!id || seen.has(id)) return;
        seen.add(id);
        picked.push(s);
      };

      pushSession(findSessionByAnyId(this.messageList, this.selectMsgIndex));
      for (const s of sorted) {
        if (picked.length >= limitSessions) break;
        pushSession(s);
      }

      await Promise.allSettled(
        picked.map(async (s: any) => {
          const id = getMessageSessionId(s) || getSessionTargetId(s);
          if (!id) return;
          const chatType = (s.type || s.sessionType || 'friend') as 'friend' | 'group';
          const msgs = Array.isArray(s.message) ? s.message : [];
          const last = msgs.length > 0 ? msgs[msgs.length - 1] : null;
          const afterMsgId = String(last?.msgId || last?.id || last?.cid || '');

          try {
            if (afterMsgId) {
              const targetId = getSessionTargetId(s) || id;
              const res = await fetchChatHistoryCompat({
                toUserId: targetId,
                type: chatType,
                msgId: afterMsgId,
                limit: 100,
                direction: 'after'
              });
              const serverMessages = normalizeMessageResponse(res, chatType);
              if (serverMessages.length) {
                s.message = trimSessionMessages(mergeMessageList(s.message || [], serverMessages.map(sanitizeMsg)));
                this.saveStateToStorage();
              }
            } else {
              await this.getUserChatlog({ id, type: chatType, limit: 40 });
            }
          } catch (err) {
            imWarn('[catchUpAfterReconnect] 补拉失败:', id, err);
          }
        })
      );
      imLog('[catchUpAfterReconnect] 已补拉', picked.length, '个会话');
    },

    /** 刷新后按当前选中会话从后端恢复聊天记录 */
    async restoreSelectedSessionFromServer() {
      if (this.messageList.length === 0) {
        this.selectMsgIndex = null;
        this.selectMsgType = null;
        this.saveStateToStorage();
        return;
      }

      let target = findSessionByAnyId(this.messageList, this.selectMsgIndex);

      if (!target) {
        target = this.messageList[0];
      }

      const sessionId = getMessageSessionId(target);
      const sessionType = target.type || target.sessionType || 'friend';
      this.selectMsgIndex = sessionId || target.id;
      this.selectMsgType = sessionType;

      if (this.selectMsgIndex) {
        await this.getUserChatlog({
          id: this.selectMsgIndex,
          type: sessionType,
          limit: 50
        });
        // 20261204-chenweihua：恢复会话后不再整会话回写已读。
        // 消息区渲染出来后会由可视检测按「真正看到的消息」逐条回写，没滚到的保持未读。
      }
    },

    // 合并会话列表（仅用于 WebSocket/临时状态合并，后端会话列表加载不再由本地缓存覆盖）
    mergeSessionList(localList: any[], serverList: any[]): any[] {
      const map = new Map();
      serverList.forEach((s: any) => {
        map.set(s.id, sanitizeSession(s));
      });
      localList.forEach((s: any) => {
        if (map.has(s.id)) {
          const server = map.get(s.id);
          map.set(s.id, {
            ...server,
            badge: s.badge || server.badge || server.unRead || 0,
            message: server.message || []
          });
        }
      });
      return Array.from(map.values());
    },

    async getGroupChatList() {
      try {
        const res = await getGroupChatList();
        const serverList = pickLegacyList(res);
        this.setGroupChatList(serverList || []);
      } catch (e) {
        console.error('获取群聊列表失败', e);
      }
    },

    // 合并群聊列表
    mergeGroupList(localList: any[], serverList: any[]): any[] {
      const map = new Map();
      serverList.forEach((g: any) => {
        map.set(g.id, { ...g });
      });
      localList.forEach((g: any) => {
        if (map.has(g.id)) {
          const server = map.get(g.id);
          map.set(g.id, { ...server, badge: g.badge || 0 });
        } else {
          map.set(g.id, g);
        }
      });
      return Array.from(map.values());
    },

    async getImAppList() {
      try {
        const res = await fetchImAppList();
        if (isOk(res)) {
          this.setImAppList(extractList(res));
        }
      } catch (e) {
        console.error('获取IM应用列表失败', e);
      }
    },

    async getImMsgSetting() {
      try {
        const res = await getImMsgSettingByUserId();
        if (isOk(res)) return res?.data ?? res;
      } catch (e) {
        imError('获取IM设置失败', e);
      }
    },

    async getLeftCustom() {
      try {
        const res = await getImTopLeftCornerCustomByUserId();
        if (isOk(res)) {
          const list = extractList(res).map((item: any) => ({
            ...item,
            urlContent: item.urlContent ? JSON.parse(item.urlContent) : []
          }));
          this.setLeftCustomList(list);
          return list;
        }
      } catch (e) {
        imError('获取左上角自定义失败', e);
      }
    },

    async getDeptUserDataAction() {
      try {
        // 调用 /admin/userselector/tree 获取部门树
        const treeRes = await getUserSelectorTree();
        imLog('[IM联系人] treeRes:', treeRes);

        // 拦截器已解构，treeRes 可能是数组或 { code, data } 对象
        const dataArr = Array.isArray(treeRes) ? treeRes : treeRes?.data || treeRes;
        const deptNode = (dataArr || []).find((item: any) => item.key === '$dept');
        imLog('[IM联系人] deptNode:', deptNode);

        const deptDataRaw = deptNode?.children || [];

        // 转换数据格式：兼容多种后端字段名
        // - j前端/老 IM：dept.users（数组）
        // - 芋道新版 DeptTreeUserRespVO：dept.userList（数组）
        // - 一些自定义接口：dept.list
        const pickUserArray = (dept: any): any[] => {
          if (Array.isArray(dept?.users)) return dept.users;
          if (Array.isArray(dept?.userList)) return dept.userList;
          if (Array.isArray(dept?.list)) return dept.list;
          return [];
        };
        const deptData = deptDataRaw.map((dept: any) => ({
          ...dept,
          list: pickUserArray(dept)
        }));

        // 调用 /admin/userselector/list 获取常用联系人 ($often) 和收藏 ($favorite)
        const [oftenRes, favRes] = await Promise.all([
          getUserSelectorList({ id: '$often', pageSize: 9999 }),
          getUserSelectorList({ id: '$favorite', pageSize: 9999 })
        ]);

        // 拦截器已解构，直接取 data 或根级别
        // 【2026-08-08 防御】/admin/userselector/list 返回 R<{total, data: 数组}>，
        // 经 request transform 后是 {total, data: 数组}；但当后端结构变更/拦截器分支不命中时
        // 也可能拿到整个 R 对象 {code, msg, data: {...}}。强制兜底为数组，避免 wecom-contact.vue
        // recentContacts 计算属性调用 .map 时报 "is not a function"。
        const extractList = (res: any): any[] => {
          if (Array.isArray(res)) return res;
          if (Array.isArray(res?.data)) return res.data;
          if (Array.isArray(res?.rows)) return res.rows;
          if (Array.isArray(res?.data?.data)) return res.data.data;
          if (Array.isArray(res?.data?.rows)) return res.data.rows;
          if (Array.isArray(res?.data?.list)) return res.data.list;
          return [];
        };
        const oftenList = extractList(oftenRes);
        const favList = extractList(favRes);

        this.setDeptData({
          deptData,
          oftenData: oftenList,
          favData: favList
        });
      } catch (e) {
        imError('获取机构数据失败', e);
      }
    },

    async sendMessageAction(
      params: {
        content: string;
        contentType?: string;
        file?: File;
        msgId?: string;
        replyInfo?: any;
        /** 视频/语音时长（秒） */
        duration?: number;
        /** 20261106-新增：被@的用户 ID 列表（仅群聊有效，后端会过滤非群成员） */
        atUserIds?: string[];
        /** @所有人（仅群主/管理员可用） */
        atAll?: boolean;
      },
      options?: {
        /** 20261228-chenweihua：L4 全代理后台代发指定目标会话的 session_id；不传则使用当前选中会话 */
        sessionId?: string;
        /** 20261228-chenweihua：后台代发的会话类型（friend/group），避免依赖当前选中的 selectMsgType */
        sessionType?: 'friend' | 'group';
      }
    ) {
      // 20261228-chenweihua：提升到 try 外，供 finally 之外的 catch 分支定位本地占位消息
      let localMsgId = '';
      try {
        // 20261228-chenweihua：支持指定目标会话发送（L4 自动回复不要求用户停留在该会话）
        const targetSessionId = String(options?.sessionId || this.selectMsgIndex || '');
        // 确保有目标用户和会话类型
        if (!targetSessionId) {
          throw new Error('请先选择会话');
        }
        // 仅在当前会话主动发消息时解除「被动展示」；后台代发不影响用户当前浏览状态
        if (!options?.sessionId) {
          this.passiveReadSessionId = null;
        }

        // 20261228-chenweihua：按目标 session_id 定位会话，异步过程里会话列表可能刷新，统一通过函数实时查找
        const resolveTargetSession = () =>
          findSessionByAnyId(this.messageList, targetSessionId) ||
          this.messageList.find(
            (s: any) => getMessageSessionId(s) === targetSessionId || String(s.id) === targetSessionId
          );
        const targetSessionAtStart = resolveTargetSession();

        // 获取当前用户信息（统一走 resolveCurrentUser，store 为准、sso_user 兜底）
        const current = resolveCurrentUser();
        const currentUserId = current?.userId || '';
        const currentUserName = current?.name || '';
        const currentUserAvatar = current?.avatar || '';
        const now = Date.now();

        // 先添加消息到会话（所有类型的消息都需要）
        localMsgId = `local_${now}`;
        const placeholderMsg: any = {
          msgId: localMsgId,
          clientMsgId: localMsgId,
          fromId: currentUserId,
          fromName: currentUserName,
          fromAvatar: currentUserAvatar,
          mine: true,
          toUserId: getSessionTargetId(targetSessionAtStart) || targetSessionId,
          toName: targetSessionAtStart?.name || '',
          content: params.content || '',
          contentType: params.contentType || 'TEXT',
          timestamp: now,
          createTime: now,
          sessionId: getMessageSessionId(targetSessionAtStart) || targetSessionId,
          status: 'sending',
          replyInfo: params.replyInfo,
          // 20261106-新增：本地占位就带上提及语义，气泡立刻高亮，不用等后端回包
          atUserIds: params.atUserIds || [],
          atAll: params.atAll === true
        };
        // 文件消息额外字段
        if (params.file) {
          placeholderMsg.parcent = 0;
          placeholderMsg.fileStatus = 'sending';
          placeholderMsg.fileName = params.file.name;
          placeholderMsg.fileSize = params.file.size;

          // 本地预览兜底：后端未及时返回 content/url 时，仍可显示
          if ((params.contentType || '').toUpperCase() === 'IMAGE') {
            placeholderMsg.url = URL.createObjectURL(params.file);
          }
          if ((params.contentType || '').toUpperCase() === 'FILE') {
            placeholderMsg.content = params.file.name;
          }
          if ((params.contentType || '').toUpperCase() === 'VOICE') {
            placeholderMsg.url = URL.createObjectURL(params.file);
            placeholderMsg.fileUrl = placeholderMsg.url;
            const voiceDuration = Number(params.content);
            if (Number.isFinite(voiceDuration) && voiceDuration > 0) {
              placeholderMsg.duration = Math.round(voiceDuration);
            }
          }
          if ((params.contentType || '').toUpperCase() === 'VIDEO') {
            placeholderMsg.url = URL.createObjectURL(params.file);
            placeholderMsg.fileUrl = placeholderMsg.url;
            placeholderMsg.content = placeholderMsg.url;
            const videoDuration = Number((params as any).duration);
            if (Number.isFinite(videoDuration) && videoDuration > 0) {
              placeholderMsg.duration = Math.round(videoDuration);
            }
          }
        }
        this.addMessageToSession(placeholderMsg);

        // 20260901-修复：V2 消息接口不接收 multipart 文件，需要先上传拿到 fileUrl 再发消息。
        // VOICE → /fe/im/voice/upload；VIDEO → /fe/im/video/upload；其它走统一 uploadImFile。
        let uploadedFile: { fileName: string; fileSize: number; fileUrl: string } | undefined;
        if (params.file) {
          try {
            const ct = String(params.contentType || '').toUpperCase();
            const upRes: any =
              ct === 'VOICE'
                ? await uploadVoiceFile(params.file)
                : ct === 'VIDEO'
                  ? await uploadVideoFile(params.file)
                  : await uploadImFile(params.file);
            const upData = upRes?.data || upRes;
            if (upData && (upData.url || upData.fileUrl)) {
              uploadedFile = {
                fileName: upData.name || params.file.name,
                fileSize: Number(upData.size ?? params.file.size) || 0,
                fileUrl: upData.url || upData.fileUrl
              };
            } else {
              throw new Error(upRes?.error?.message || upRes?.msg || upRes?.message || '文件上传失败');
            }
          } catch (e: any) {
            // 上传失败：把占位消息标记为失败
            const failSession = resolveTargetSession();
            if (failSession && Array.isArray(failSession.message)) {
              const failMsg = failSession.message.find((m: any) => m.msgId === localMsgId);
              if (failMsg) {
                failMsg.status = 'error';
                failMsg.fileStatus = 'error';
              }
            }
            throw e;
          }
        }

        const contentTypeUpper = String(params.contentType || 'TEXT').toUpperCase();
        // P1-2/P1-3：媒体 content 存 URL；时长走 duration（VOICE 兼容旧 content=秒数）
        let sendContent = params.content || uploadedFile?.fileUrl || '';
        let sendDuration: number | undefined;
        if (contentTypeUpper === 'VOICE') {
          const maybeDuration = Number(params.content);
          if (
            Number.isFinite(maybeDuration) &&
            maybeDuration > 0 &&
            /^\d{1,4}(\.\d+)?$/.test(String(params.content || '').trim())
          ) {
            sendDuration = Math.round(maybeDuration);
          }
          sendContent = uploadedFile?.fileUrl || params.content || '';
        }
        if (contentTypeUpper === 'VIDEO') {
          sendContent = uploadedFile?.fileUrl || params.content || '';
          let d = Number(params.duration);
          if (!(Number.isFinite(d) && d > 0) && params.file) {
            d = Number(await probeVideoDurationSeconds(params.file));
          }
          if (Number.isFinite(d) && d > 0) {
            sendDuration = Math.round(d);
          }
        }

        // 20261228-chenweihua：后台代发的目标会话可能在异步上传期间发生变化，发送前重新解析一次
        const sendTargetSession = resolveTargetSession() || targetSessionAtStart;
        const res = await sendMsg({
          content: sendContent,
          contentType: params.contentType || 'TEXT',
          // 发送接口需要目标用户/群 ID（session_id 不能直接当 toUserId 发送）。
          toUserId: getSessionTargetId(sendTargetSession) || targetSessionId,
          // 20261228-chenweihua：正常发送仍保持原 selectMsgType 口径；后台代发由调用方明确指定 friend/group
          type: options?.sessionType || this.selectMsgType || sendTargetSession?.type || 'friend',
          msgId: localMsgId,
          replyInfo: params.replyInfo,
          // 20260901-修复：把上传结果一并回传给 sendMsg
          fileName: uploadedFile?.fileName,
          fileSize: uploadedFile?.fileSize,
          fileUrl: uploadedFile?.fileUrl,
          duration: sendDuration,
          // 20261106-新增：@提及随消息一起提交，后端在同事务里落 im_message_mention
          atUserIds: params.atUserIds,
          atAll: params.atAll === true ? true : undefined
        });
        // 20260515-陈伟华-修复：请求拦截器 transform 可能返回包装对象 {data, error, response}，需要解构
        const messageDTO = (res?.data || res) as unknown as ImMessageDTO | undefined;
        // 20260511-修复：后端 R.ok() 返回 code=200，但 request transform 只返回 data 字段
        // 成功时 res 是 MessageDTO 对象，失败时 request 抛异常
        if (messageDTO && typeof messageDTO === 'object') {
          // 更新消息状态
          const currentSession = resolveTargetSession();
          if (currentSession && currentSession.message) {
            const msgObj = currentSession.message.find((m: any) => m.msgId === localMsgId);
            if (msgObj) {
              // 20260515-陈伟华-释放本地 blob URL，避免内存泄漏
              if (msgObj.url && typeof msgObj.url === 'string' && msgObj.url.startsWith('blob:')) {
                try {
                  URL.revokeObjectURL(msgObj.url);
                } catch {
                  /* 已释放或非 blob URL：忽略，避免中断消息清理流程 */
                }
              }
              if (msgObj.fileUrl && typeof msgObj.fileUrl === 'string' && msgObj.fileUrl.startsWith('blob:')) {
                try {
                  URL.revokeObjectURL(msgObj.fileUrl);
                } catch {
                  /* 已释放或非 blob URL：忽略，避免中断消息清理流程 */
                }
              }
              // 20260515-陈伟华-修复图片消息不显示：后端返回的 fileUrl/url 必须同步到 content，MessageArea.getMediaUrl 优先取 fileUrl/url，但兜底会取 content
              const serverUrl = messageDTO?.fileUrl || messageDTO?.url || messageDTO?.content || '';
              msgObj.msgId = messageDTO?.msgId || localMsgId;
              msgObj.content = serverUrl || params.content;
              msgObj.url = serverUrl;
              msgObj.fileUrl = serverUrl;
              msgObj.fileName = messageDTO?.fileName || msgObj.fileName;
              msgObj.fileSize = Number(
                messageDTO?.fileSize ??
                  messageDTO?.filesize ??
                  messageDTO?.size ??
                  messageDTO?.fileLength ??
                  messageDTO?.file_length ??
                  msgObj.fileSize ??
                  params.file?.size ??
                  0
              );
              const durationVal = Number(messageDTO?.duration ?? msgObj.duration ?? sendDuration ?? 0);
              if (Number.isFinite(durationVal) && durationVal > 0) {
                msgObj.duration = Math.round(durationVal);
              }
              msgObj.contentType = messageDTO?.contentType || params.contentType || 'TEXT';
              msgObj.status = 'success';
              msgObj.fileStatus = 'ok';
              msgObj.parcent = 100;
              // 20260911-修复：发送成功后立即持久化一次，否则占位消息的 status='sending'
              // 会停留在上一次 saveStateToStorage 的旧值里，刷新页面最后一条已发送的消息
              // 仍被 MessageArea 当成"发送中"，一直显示转圈图标。
              this.saveStateToStorage();
            }
          }

          // 更新会话的最后消息信息
          const targetSession = resolveTargetSession();
          if (targetSession) {
            const ct = String(params.contentType || 'TEXT').toUpperCase();
            const preview =
              ct === 'IMAGE'
                ? '[图片]'
                : ct === 'FILE'
                  ? `[文件]${uploadedFile?.fileName || params.file?.name || ''}`
                  : ct === 'VIDEO'
                    ? '[视频]'
                    : ct === 'VOICE'
                      ? '[语音]'
                      : params.content || '';
            targetSession.lastMessageContent = preview;
            targetSession.lastMessageType = params.contentType || 'TEXT';
            targetSession.lastChatTime = now;
            targetSession.updateTime = now;
          }

          return messageDTO;
        }
        // 业务错误，抛出异常让调用方处理。
        // 此分支运行时对应 messageDTO 为空/非对象；TS 因 ImMessageDTO 为对象类型把该 const 收窄为 never，
        // 经 unknown 读取历史信封字段 msg/message，运行时取值与原来一致。
        const errorEnvelope = messageDTO as unknown as { msg?: string; message?: string } | undefined;
        throw new Error(errorEnvelope?.msg || errorEnvelope?.message || '发送消息失败');
      } catch (e: any) {
        console.error('发送消息失败', e);
        // 上传失败时更新消息状态
        const currentSession = resolveTargetSession();
        if (currentSession && currentSession.message) {
          const msgObj =
            currentSession.message.find((m: any) => m.msgId === localMsgId) ||
            currentSession.message.find((m: any) => m.msgId?.startsWith('local_'));
          if (msgObj) {
            msgObj.status = 'error';
            msgObj.fileStatus = 'error';
          }
        }
        throw e;
      }
    },

    /** 撤回消息 */
    async recallMessageAction(msgId: string) {
      // 20261228 修复：local_ 前缀是客户端本地占位 ID，服务端主键不是它；此时发送请求尚未回包，
      // 直接撤回会被后端判「消息不存在」，在前端先拦截并提示。
      if (!msgId) return false;
      if (String(msgId).startsWith('local_')) {
        window.$message?.warning('消息发送中，请稍候再撤回');
        return false;
      }
      try {
        const res = await recallMessage({ msgId });
        const code = asLegacyEnvelope(res).code;
        const explicitFail = code === 500 || code === '500' || code === 400 || code === '400';
        const success = !explicitFail;

        if (!success) {
          throw new Error(pickLegacyMsg(res) || '撤回失败');
        }

        const currentSession = this.messageList.find(
          (s: any) => getMessageSessionId(s) === this.selectMsgIndex || String(s.id) === String(this.selectMsgIndex)
        );
        if (currentSession && Array.isArray(currentSession.message)) {
          const msg = currentSession.message.find((m: any) => m.msgId === msgId || m.id === msgId || m.cid === msgId);
          if (msg) {
            const mine = msg.mine === true || msg.mine === 'true' || msg.mine === 1;
            const operatorName = mine
              ? '你'
              : msg.fromName || msg.fromUsername || msg.username || msg.fromUserName || msg.fromusername || '对方';
            msg.contentType = 'withdraw';
            msg.content = `${operatorName}撤回了一条消息`;
            msg.msgContent = msg.content;
            msg.isWithdraw = '1';
          }
          // 20261027-修复：撤回的消息若为该会话时间序尾条，同步会话列表预览，
          // 避免列表残留被撤回的原文（与 im-realtime-ingest 接收方修复同口径）
          const tailMsg =
            currentSession.message.length > 0 ? currentSession.message[currentSession.message.length - 1] : null;
          if (tailMsg && String(tailMsg.msgId || tailMsg.id || '') === msgId) {
            currentSession.lastMessageContent = '[撤回消息]';
            currentSession.lastMessageType = 'withdraw';
            if (currentSession.lastMsg) {
              currentSession.lastMsg.content = '[撤回消息]';
              currentSession.lastMsg.contentType = 'withdraw';
            }
          }
        }

        this.saveStateToStorage();
        return true;
      } catch (e: any) {
        imError('撤回消息失败', e);
        throw e;
      }
    },

    async getMoreMessage(params: { toUserId: string; type: string; page?: number; limit?: number; msgId?: string }) {
      try {
        // 历史消息走 V2 /fe/im/message/history，并归一为结构化 Message
        const res = await fetchChatHistoryCompat({
          toUserId: params.toUserId,
          type: (params.type as 'friend' | 'group') || 'friend',
          msgId: params.msgId,
          limit: params.limit || 20
        });
        const chatType = ((params.type as 'friend' | 'group') || 'friend') as 'friend' | 'group';
        const messages = normalizeMessageResponse(res, chatType);
        this.updateSessionMessages({
          sessionId: params.toUserId,
          messages: messages.map(sanitizeMsg),
          prepend: true
        });
        return res;
      } catch (e) {
        imError('获取历史消息失败', e);
      }
    },

    // 获取指定用户/群聊的聊天记录（对齐j前端 leftSider.vue）
    async getUserChatlog(params: { id: string; type?: string; page?: number; limit?: number }) {
      try {
        // params.id 可能是 sessionRecordId / session_id(1_3) / toUserId，需宽松匹配到会话对象。
        // 匹配失败时仍按 params.id 请求后端；匹配成功后把结果写回该会话的 message 数组。
        let targetSession = findSessionByAnyId(this.messageList, params.id);
        const targetId = targetSession ? getSessionTargetId(targetSession) : params.id;
        if (!targetId) {
          console.warn('[getUserChatlog] 无法解析目标ID，params.id=', params.id);
          return;
        }

        const chatType = ((params.type as 'friend' | 'group') ||
          targetSession?.type ||
          targetSession?.sessionType ||
          'friend') as 'friend' | 'group';

        const res = await fetchChatHistoryCompat({
          toUserId: targetId,
          type: chatType,
          limit: params.limit || 50
        });
        const serverMessages = normalizeMessageResponse(res, chatType);

        // 若第一次没匹配到会话，用 targetId 再找一次（预热时只传了 toUserId）
        if (!targetSession) {
          targetSession = findSessionByAnyId(this.messageList, targetId);
        }

        if (targetSession) {
          // 服务端历史为准合并：保留本地发送中占位，其余用服务端字段覆盖
          targetSession.message = mergeMessageList(targetSession.message || [], serverMessages.map(sanitizeMsg));
          targetSession.message = trimSessionMessages(targetSession.message);
          this.saveStateToStorage();
        } else {
          console.warn('[getUserChatlog] 历史已拉取但未找到会话挂载点:', {
            paramsId: params.id,
            targetId,
            count: serverMessages.length
          });
        }
        return res;
      } catch (e) {
        imError('获取聊天记录失败', e);
      }
    },

    /**
     * 清空指定会话聊天记录（POST /fe/im/message/clear?toUserId&type）。
     * 20261106-T5 语义核实：后端 softDeleteBySessionIdForUser 对该会话下「我参与」的每一行置 del_flag='2'，
     * 而一条消息只有一行、收发双方共用 —— 所以清空后对方也看不到这些消息，且没有恢复入口。
     * 会话本身保留（区别于 /fe/im/session/delete 的删除会话）。
     */
    async clearSessionMessages(sessionId: string) {
      if (!sessionId) return;
      const session = this.messageList.find(
        (s: any) => getMessageSessionId(s) === sessionId || String(s.id) === String(sessionId)
      );
      if (!session) return;

      const type = session.type || session.sessionType || 'friend';
      // 20260808-修复：clearChatHistory（现走 /fe/im/message/clear）后端需要 toUserId（真实聊天目标 ID）。
      // 原代码传 { sessionId, type }，导致 toUserId 缺失，Spring 抛
      // "Required request parameter 'toUserId' is not present"。
      const toUserId = String(getSessionTargetId(session) || sessionId);
      if (!toUserId) {
        console.warn('[clearSessionMessages] 无法解析目标ID，sessionId=', sessionId);
        return;
      }
      const res = await clearChatHistory({ toUserId, type });
      // 20261206-chenweihua：必须确认后端真的清成功再清本地。
      // flatRequest 只在「业务码失败」时抛错，超时/断网/HTTP 5xx 会 resolve 成 { data: null, error }，
      // 原来直接 await 后清空本地，接口失败也把界面清空了；刷新后历史全部回来，
      // 用户会以为「清空没生效」甚至以为消息被误删。失败时抛错，由调用方提示并保留本地消息。
      if (res?.error || !isOk(res?.data)) {
        throw res?.error instanceof Error ? res.error : new Error('清空聊天记录失败');
      }

      session.message = [];
      session.lastMessageContent = '';
      session.lastMessageType = 'TEXT';
      this.saveStateToStorage();
    },

    /**
     * 删除单条消息（DELETE /fe/im/message/delete?msgId）。
     * 20261106-T5 语义核实：im_message 是「一条消息一行」，后端 deleteById 走 del_flag 逻辑删除，
     * 删除对收发双方同时生效且不可恢复 —— 不是「只从我这边隐藏」，所以确认文案由调用方按该口径写。
     * 本地按服务端结果同步移除并刷新列表预览，界面与刷新后从服务端拉到的数据保持一致。
     */
    async removeMessageById(msgId: string) {
      const id = String(msgId || '');
      if (!id) return false;

      await deleteImMessage(id);

      this.messageList.forEach((s: any) => {
        if (!Array.isArray(s.message)) return;
        const before = s.message as any[];
        const next = before.filter((m: any) => messageKey(m) !== id);
        if (next.length === before.length) return;
        s.message = next;

        // 删掉的正是尾条时同步会话列表预览，否则列表仍显示已删除的内容
        const removedWasTail = String(messageKey(before[before.length - 1])) === id;
        if (!removedWasTail) return;
        const tail = next[next.length - 1] || null;
        s.lastMessageContent = tail ? getImMessagePreview(tail) : '';
        s.lastMessageType = tail?.contentType || 'TEXT';
        if (s.lastMsg) {
          s.lastMsg.content = tail?.content ?? '';
          s.lastMsg.contentType = tail?.contentType ?? 'TEXT';
        }
      });

      this.saveStateToStorage();
      return true;
    },

    /** 会话置顶/取消置顶（唯一实现：经 messageList 解析 + getSessionTargetId） */
    async setMessageIsTop(session: any) {
      if (!session) return false;

      const sessionId = String(getMessageSessionId(session) || session.id || '');
      const target = this.messageList.find(
        (s: any) => getMessageSessionId(s) === sessionId || String(s.id) === String(sessionId)
      );
      if (!target) return false;

      const previousTop = Boolean(target.top || target.isTop);
      const nextTop = !previousTop;
      target.top = nextTop;
      target.isTop = nextTop;
      this.saveStateToStorage();

      try {
        const toUserId = String(getSessionTargetId(target) || sessionId);
        if (!toUserId) return false;
        const res = nextTop ? await setMsgTop({ toUserId }) : await cancelMsgTop({ toUserId });
        const ok = isOk(res);
        if (!ok) throw new Error(pickLegacyMsg(res) || '置顶状态更新失败');
        return true;
      } catch (e) {
        target.top = previousTop;
        target.isTop = previousTop;
        this.saveStateToStorage();
        throw e;
      }
    },

    /** 标记会话已读 */
    async markSessionRead(sessionId: string) {
      if (!sessionId) return false;
      // 兼容 sessionId / 记录主键 / groupId / toUserId，避免开群只传群 ID 时找不到会话
      const session =
        findSessionByAnyId(this.messageList, sessionId) ||
        this.messageList.find((s: any) => getMessageSessionId(s) === sessionId || String(s.id) === String(sessionId));
      if (!session) return false;

      const prevBadge = Number(session.badge || session.unRead || 0);
      const prevMentionUnread = Number(session.mentionUnread || 0);
      session.badge = 0;
      session.unRead = 0;
      // 20261106-新增：进入会话即清「有人@我」。服务端清零挂在 /fe/im/message/read 的副作用里
      // （任务书 §5.6：markAsRead 同步调用提及清零），所以这里不再额外发一次 /mention/read。
      session.mentionUnread = 0;
      this.recomputeTotalUnread();
      this.saveStateToStorage();

      try {
        // 20261202-chenweihua-修复：原调用漏传 type，setUnread 内部兜底为 'friend'，
        // 后端 clearUnread 按 type 决定查 FRIEND/GROUP 会话——群会话拿着群 ID 按 friend 查
        // 必然落空，DB 的 unread_count 没清，刷新后角标"复活"（与 markSessionUnread 传 type 对齐）。
        const toUserId = String(getSessionTargetId(session) || sessionId);
        const chatType = session.type || session.sessionType || 'friend';
        const res = await setUnread({ toUserId, badge: 0, type: chatType });
        const ok = isOk(res);
        if (!ok) throw new Error(pickLegacyMsg(res) || '标记已读失败');
        // 20260902-修复【已读回执】：
        // clearUnread 只清会话未读数，不落 im_message.is_read 也不推回执。
        // 这里补调 /fe/im/message/read，后端 markAsRead 会置 is_read 并向对方推 msg_state，
        // 让对方界面上能看到「已读」。回执失败只记日志，不阻断标记已读主流程。
        markMessageRead({ fromUserId: toUserId, type: chatType })
          .then((r: any) => {
            if (!isOk(r)) {
              console.warn('[IM] 已读回执发送失败:', r?.msg || r?.message);
              return;
            }
            // 20261121-chenweihua：私聊已读成功后，后端已镜像读掉该发送人的 OA 流程通知（待办/抄送）。
            // 这里对齐铃铛角标的内存 OA 未读，并广播让通知页（含其他标签页）从后端刷新角标。
            if (chatType === 'friend') {
              useNoticeStore().syncAssistantOaRead(toUserId);
              emitNoticeRead();
            }
          })
          .catch((err: any) => console.warn('[IM] 已读回执发送异常:', err));
        return true;
      } catch (e) {
        session.badge = prevBadge;
        session.unRead = prevBadge;
        session.mentionUnread = prevMentionUnread;
        this.recomputeTotalUnread();
        this.saveStateToStorage();
        throw e;
      }
    },

    /**
     * 20261204-chenweihua：可视即已读（精确到 msgId）。
     * 聊天区用 IntersectionObserver 汇报「真正出现在可视区域」的消息 ID，只有这些才算已读：
     * 打开会话但没滚到的历史消息保持未读，与服务端 is_read、会话未读数同口径。
     * 服务端按 msgId 精确置读并返回剩余未读数，本地角标以它为准（不靠本地估算累积）。
     */
    async markVisibleMessagesRead(sessionId: string, msgIds: string[]) {
      if (!sessionId || !msgIds?.length) return false;
      const session = findSessionByAnyId(this.messageList, sessionId);
      if (!session) return false;

      // 首屏自动恢复 / 右键标为未读的会话只是「展示」出来，用户并没有主动进来看，不能替他清未读。
      // 会话标识有好几种写法（会话主键 / sessionId / msgSessionId），任一命中都算同一个会话。
      if (this.passiveReadSessionId) {
        const passive = String(this.passiveReadSessionId);
        if (
          passive === String(sessionId) ||
          passive === String(session.id || '') ||
          passive === String(getMessageSessionId(session) || '')
        ) {
          return false;
        }
      }

      // 本页已上报过的消息不再重复请求：滚动会让同一批消息反复进出视口
      let reported = reportedVisibleReadMap.get(sessionId);
      if (!reported) {
        reported = new Set<string>();
        reportedVisibleReadMap.set(sessionId, reported);
      }
      const fresh = msgIds.map(String).filter(id => id && !reported.has(id));
      if (!fresh.length) return false;
      for (const id of fresh) reported.add(id);

      // 先在本地把这批消息标成已读并乐观扣减角标，请求回来再用服务端剩余数覆盖
      const freshSet = new Set(fresh);
      const prevBadge = Number(session.badge || session.unRead || 0);
      const messages = Array.isArray(session.message) ? session.message : [];
      let localRead = 0;
      for (const m of messages) {
        if (!m || m.mine) continue;
        if (!freshSet.has(messageKey(m))) continue;
        m.isRead = true;
        localRead += 1;
      }
      if (localRead > 0) {
        session.badge = Math.max(0, prevBadge - localRead);
        session.unRead = session.badge;
        if (session.badge === 0) session.mentionUnread = 0;
        this.recomputeTotalUnread();
        this.saveStateToStorage();
      }

      const chatType = session.type || session.sessionType || 'friend';
      const toUserId = String(getSessionTargetId(session) || sessionId);
      try {
        const res = await markMessageRead({ fromUserId: toUserId, type: chatType, msgIds: fresh });
        if (!isOk(res)) throw new Error(pickLegacyMsg(res) || '可视已读回写失败');
        // 服务端按库口径算出剩余未读，直接覆盖本地角标，避免「减一」式的长期漂移。
        // 20261205-chenweihua：request 拦截器已把 R 解包成 data，res 本身就是剩余未读数字；
        // 但后端 data 为空时返回的是整个 R 对象。两种形态都要能读出数字，
        // 否则永远拿不到服务端值 —— 角标只靠本地乐观扣减，刷新后又会回到库里的真实未读。
        const unpacked = res && typeof res === 'object' && 'data' in (res as any) ? (res as any).data : res;
        const remaining = unpacked === null || unpacked === undefined || unpacked === '' ? -1 : Number(unpacked);
        if (Number.isFinite(remaining) && remaining >= 0) {
          session.badge = remaining;
          session.unRead = remaining;
          if (remaining === 0) session.mentionUnread = 0;
          this.recomputeTotalUnread();
          this.saveStateToStorage();
        }
        // 与后端同口径：只有全部读完才镜像读掉该发送人的 OA 流程通知（通知中心角标同步下降）
        if (chatType === 'friend' && remaining === 0) {
          useNoticeStore().syncAssistantOaRead(toUserId);
          emitNoticeRead();
        }
        return true;
      } catch (e) {
        // 失败回滚角标并放开去重，下次滚动会重试
        for (const id of fresh) reported.delete(id);
        session.badge = prevBadge;
        session.unRead = prevBadge;
        this.recomputeTotalUnread();
        this.saveStateToStorage();
        throw e;
      }
    },

    /** 标记会话未读 */
    async markSessionUnread(sessionId: string) {
      if (!sessionId) return false;
      const session = this.messageList.find(
        (s: any) => getMessageSessionId(s) === sessionId || String(s.id) === String(sessionId)
      );
      if (!session) return false;

      const prevBadge = Number(session.badge || session.unRead || 0);
      const nextBadge = prevBadge > 0 ? prevBadge : 1;
      session.badge = nextBadge;
      session.unRead = nextBadge;
      this.recomputeTotalUnread();
      this.saveStateToStorage();

      // 20261205-chenweihua：右键标为未读是用户显式意图，要保证「点开会话就能重新变已读」：
      // ① 这批消息本页可能早已上报过已读，去重缓存必须清掉，否则点开也永远不会再上报；
      // ② 消息此刻就在可视区，按「可视即已读」会立刻把红点抹掉，所以先按「被动展示」锁住，
      //    等用户点开会话、在消息区滚动或发消息时再解除（解除后立即重新判定）。
      // 20261207-chenweihua：这两步必须在发请求之前同步完成。请求期间用户点开会话会解除锁定，
      // 若等响应回来再上锁，就会把刚解除的锁定重新加上，红点从此永远清不掉。
      reportedVisibleReadMap.clear();
      this.passiveReadSessionId = getMessageSessionId(session) || String(sessionId);

      try {
        // 20260808-修复：原代码调用 setUnread（实际是 /fe/im/session/clearUnread 接口），
        // 后端会把 unread_count 置 0，与【标为未读】语义相反，导致刷新后红点消失。
        // 改为调用后端新增的 /fe/im/session/markUnread 持久化设置 unread_count。
        const toUserId = String(getSessionTargetId(session) || sessionId);
        const res = await markSessionUnreadApi({
          toUserId,
          badge: nextBadge,
          type: session.type || session.sessionType || 'friend'
        });
        const ok = isOk(res);
        if (!ok) throw new Error(pickLegacyMsg(res) || '标记未读失败');
        return true;
      } catch (e) {
        session.badge = prevBadge;
        session.unRead = prevBadge;
        this.recomputeTotalUnread();
        this.saveStateToStorage();
        throw e;
      }
    },

    /**
     * 点击会话时的未读兜底清理（20261207-chenweihua）。
     *
     * 问题：右键「标为未读」只把 im_session.unread_count 置 1，并不会把 im_message.is_read
     * 改回 0；而「可视即已读」只能回写真正 is_read=0 的消息行 —— 没有可回写的行，
     * 红点就永远清不掉，表现就是「点这个会话也无法变为已读」。
     *
     * 处理：只有「会话消息已加载出来、且本地一条未读都没有」时才按会话级已读清理（纯计数角标）；
     * 只要还存在真正未读的消息就保持原设计，交给消息区可视置读，不整会话清。
     */
    async clearSyntheticUnread(sessionId: string) {
      if (!sessionId) return;
      const session = findSessionByAnyId(this.messageList, sessionId);
      if (!session) return;
      if (Number(session.badge || session.unRead || 0) <= 0) return;
      const list: any[] = Array.isArray(session.message) ? session.message : [];
      // 消息还没加载出来（如网络失败）时无法判断，宁可不清，避免误清真正的未读
      if (list.length === 0) return;
      if (list.some((m: any) => m && !m.mine && m.isRead !== true)) return;
      await this.markSessionRead(sessionId);
    },

    /** 删除会话 */
    async deleteMessage(sessionId: string) {
      if (!sessionId) return false;
      const index = this.messageList.findIndex(
        (s: any) => getMessageSessionId(s) === sessionId || String(s.id) === String(sessionId)
      );
      if (index < 0) return false;

      const [removed] = this.messageList.splice(index, 1);
      if (
        this.selectMsgIndex &&
        (String(this.selectMsgIndex) === String(sessionId) ||
          String(this.selectMsgIndex) === String(getMessageSessionId(removed)))
      ) {
        this.selectMsgIndex = this.messageList[0]
          ? String(getMessageSessionId(this.messageList[0]) || this.messageList[0].id)
          : null;
        this.selectMsgType = this.messageList[0]?.type || null;
      }
      this.saveStateToStorage();

      try {
        // 20260808-修复：原先 toUserId = String(removed?.toUserId || ... || removed?.id || sessionId)，
        // 当服务端 ChatSessionDTO 不返回 toUserId 但有 id（数字索引）时，会拿一个无效 ID（如 "0"）发给后端，
        // 后端查到空会话没问题但日志难看；更糟的是当所有字段都空时 String(undefined||...||undefined)='undefined'，
        // axios qs 会把 toUserId=undefined 整个丢掉，URL 变成 ?type=friend，后端抛 "Required request parameter 'toUserId'"。
        // 改为统一走 getSessionTargetId，与 store 内其他 action（markSessionRead 等）保持一致。
        const targetId = String(getSessionTargetId(removed) || sessionId);
        if (!targetId || targetId === 'undefined' || targetId === 'null') {
          throw new Error(`无法解析目标用户ID (sessionId=${sessionId})`);
        }
        const res = await delMsg({ toUserId: targetId });
        const ok = isOk(res);
        if (!ok) throw new Error(pickLegacyMsg(res) || '删除会话失败');
        return true;
      } catch (e) {
        this.messageList.splice(index, 0, removed);
        this.saveStateToStorage();
        throw e;
      }
    },

    // 收藏相关 Actions（P1-6）

    /** 添加收藏 */
    async addFavoriteAction(params: { msgId: string; sessionId?: string; content?: string; contentType?: string }) {
      try {
        const { data, error } = await addFavorite({ msgId: params.msgId });
        if (error) {
          console.error('添加收藏失败', error);
          return false;
        }
        if (isOk(data) || data == null) {
          await this.getFavoriteListAction();
          return true;
        }
        return false;
      } catch (e) {
        console.error('添加收藏失败', e);
        return false;
      }
    },

    /** 取消收藏（按记录 id，或按 msgId） */
    async removeFavoriteAction(params: { id?: string; msgId?: string }) {
      try {
        const { data, error } = await removeFavorite(params);
        if (error) {
          console.error('取消收藏失败', error);
          return false;
        }
        if (isOk(data) || data == null) {
          this.favoriteList = this.favoriteList.filter(
            item =>
              (params.id ? item.id !== params.id : true) &&
              (params.msgId ? String(item.msgId) !== String(params.msgId) : true)
          );
          return true;
        }
        return false;
      } catch (e) {
        console.error('取消收藏失败', e);
        return false;
      }
    },

    /** 获取收藏列表 */
    async getFavoriteListAction(params?: { page?: number; pageSize?: number }) {
      try {
        this.favoriteLoading = true;
        const { data, error } = await getFavoriteList(params);
        if (error) {
          console.error('获取收藏列表失败', error);
          return;
        }
        const list = Array.isArray(data) ? data : extractList(data);
        this.favoriteList = list.map((item: any) => ({
          id: item.id,
          msgId: item.msgId,
          content: item.content,
          contentType: item.contentType,
          sessionId: item.sessionId,
          sessionType: item.sessionType || 'friend',
          sessionName: item.sessionName,
          senderId: item.senderId,
          senderName: item.senderName,
          senderAvatar: item.senderAvatar,
          createTime: item.createTime
        }));
      } catch (e) {
        console.error('获取收藏列表失败', e);
      } finally {
        this.favoriteLoading = false;
      }
    },

    /** 检查消息是否已收藏 */
    isMessageFavorited(msgId: string): boolean {
      return this.favoriteList.some(item => String(item.msgId) === String(msgId));
    },

    // 群管理相关 Actions

    /** 创建群聊 */
    async createGroupAction(params: {
      groupName: string;
      memberIds: string[];
      userName?: string;
      userAvatar?: string;
    }) {
      try {
        // 20260807-迁移到 V2：/admin/mmLayIMData/saveGroup → POST /fe/im/group/create
        // 参数修复：V2 用 memberIds/memberNames 逗号分隔字符串，旧接口用 ids 字段，这里改为 V2 字段名。
        const res = await request({
          url: '/fe/im/group/create',
          method: 'post',
          data: {
            groupName: params.groupName,
            memberIds: params.memberIds.join(','),
            memberNames: ''
          }
        });
        if (isOk(res)) {
          await this.getGroupChatList();
          return res.data;
        }
        return null;
      } catch (e) {
        console.error('创建群聊失败', e);
        return null;
      }
    },

    /** 更新群信息 */
    async updateGroupAction(params: { groupId: string; groupName?: string; groupAvatar?: string }) {
      try {
        // 20260807-迁移到 V2：/admin/mmLayIMData/updateLayimGroup → PUT /fe/im/group/update
        // 参数修复：V2 的 groupId/groupName/groupAvatar 都在 query 上，不是 body；字段名 groupName/groupAvatar（非 name/avatar）。
        const res = await request({
          url: '/fe/im/group/update',
          method: 'put',
          params: {
            groupId: params.groupId,
            groupName: params.groupName,
            groupAvatar: params.groupAvatar
          }
        });
        if (isOk(res)) {
          await this.getGroupChatList();
          return true;
        }
        return false;
      } catch (e) {
        console.error('更新群信息失败', e);
        return false;
      }
    },

    /** 添加群成员 */
    async addGroupMemberAction(params: { groupId: string; memberIds: string[] }) {
      try {
        // 20260807-迁移到 V2：/admin/mmLayIMData/appendGroupUser → POST /fe/im/group/addMember
        // 参数修复：V2 用 memberIds 逗号分隔字符串（非 groupid/addIds 字段）。
        const res = await request({
          url: '/fe/im/group/addMember',
          method: 'post',
          data: {
            groupId: params.groupId,
            memberIds: params.memberIds.join(','),
            memberNames: ''
          }
        });
        if (isOk(res)) {
          return true;
        }
        return false;
      } catch (e) {
        console.error('添加群成员失败', e);
        return false;
      }
    },

    /** 移除群成员 */
    async removeGroupMemberAction(params: { groupId: string; targetUserId: string }) {
      try {
        // 20260807-迁移到 V2：/admin/mmLayIMData/deleteGroupUser(GET) → POST /fe/im/group/removeMember
        // 参数修复：V2 字段名是 targetUserId（非 userId），且改为 body 提交。
        const res = await request({
          url: '/fe/im/group/removeMember',
          method: 'post',
          data: {
            groupId: params.groupId,
            targetUserId: params.targetUserId
          }
        });
        if (isOk(res)) {
          return true;
        }
        return false;
      } catch (e) {
        console.error('移除群成员失败', e);
        return false;
      }
    },

    /** 退出群聊 */
    async quitGroupAction(params: { groupId: string }) {
      try {
        // 20260807-迁移到 V2：/admin/mmLayIMData/deleteGroupUser(GET) → POST /fe/im/group/leave
        // 参数修复：V2 退出群聊只需 groupId（body），不再需要 userId（后端从登录态取当前用户）。
        const res = await request({
          url: '/fe/im/group/leave',
          method: 'post',
          data: {
            groupId: params.groupId
          }
        });
        if (isOk(res)) {
          await this.getGroupChatList();
          return true;
        }
        return false;
      } catch (e) {
        console.error('退出群聊失败', e);
        return false;
      }
    },

    /** 解散群聊 */
    async disbandGroupAction(params: { groupId: string }) {
      try {
        const res = await disbandGroup({ groupId: params.groupId });
        if (isOk(res)) {
          await this.getGroupChatList();
          return true;
        }
        return false;
      } catch (e) {
        console.error('解散群聊失败', e);
        return false;
      }
    },

    /** 获取群成员列表 */
    async getGroupMembersAction(params: { groupId: string }) {
      try {
        // 20260807-迁移到 V2：/admin/mmLayIMData/getGroupUserAll?id → GET /fe/im/group/members?groupId
        // 参数修复：V2 query 字段名为 groupId（非 id）。
        const res = await request({
          url: '/fe/im/group/members',
          method: 'get',
          params: { groupId: params.groupId }
        });
        if (isOk(res)) {
          return extractList(res);
        }
        return [];
      } catch (e) {
        console.error('获取群成员列表失败', e);
        return [];
      }
    }
  }
});

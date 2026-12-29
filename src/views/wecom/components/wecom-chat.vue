<script setup lang="ts">
/**
 * 企业微信 - 消息模块（v2.0 — 共享引擎版）
 *
 * 核心改动：聊天区域复用浮动 IM 的 MessageArea.vue + SendBox.vue
 * → 自动获得：消息撤回、转发（单条/合并）、回复、语音/视频/文件消息、
 *            已读回执、表情/GIF选择、截图、多选模式、右键菜单 等全套能力
 *
 * 数据流：
 *   useWecomIm (桥接层) → useSystemDesignStore (共享 Store)
 *   → MessageArea / SendBox 直接从 Store 读写 → 与浮动 IM 数据同步
 *
 * 左侧会话列表保持 wecom UI 风格，数据从共享 Store 获取
 */
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NModal } from 'naive-ui';
import CarbonIcon from '@/components/icon/CarbonIcon.vue';
import { $t } from '@/locales';
// ↓↓↓ 复用浮动 IM 的核心聊天组件（功能完备的生产级实现）
import MessageArea from '@/views/_business/im/im/components/MessageArea.vue';
import SendBox from '@/views/_business/im/im/components/SendBox.vue';
import SearchDialog from '@/views/_business/im/im/components/SearchDialog.vue';
import HistoryMessage from '@/views/_business/im/im/components/HistoryMessage.vue';
import FavoriteList from '@/views/_business/im/im/components/FavoriteList.vue';
import MentionListPanel from '@/views/_business/im/im/components/MentionListPanel.vue';
import ForwardDialog from '@/views/_business/im/im/components/ForwardDialog.vue';
import OfflineBanner from '@/views/_business/im/im/components/OfflineBanner.vue';
import ImAiNativeBar from '@/views/_business/im/im/components/ImAiNativeBar.vue';
import { useImNetworkStatus } from '@/views/_business/im/im/composables/useImNetworkStatus';
import { resolveImAvatarUrl } from '@/views/_business/im/im/utils/media-url';
import type { ChatItem } from '../data';
// 20260809-新增：右侧浮动的聊天对象信息卡片（仿医联体医生主页样式）
// ↓↓↓ 桥接层：连接 /wecom 与共享 Pinia Store
import { type WecomChatItem, useWecomIm } from '../composables/useWecomIm';
import SessionInfoPanel from './SessionInfoPanel.vue';
import WecomIcon from './WecomIcon.vue';

/* ────────── Props & Emits ────────── */
// chatList prop 保留仅用于兼容父组件传参，实际数据来源于 useWecomIm → Store
const props = defineProps<{
  chatList: ChatItem[];
  /** 20261228-chenweihua：是否在会话列表首位固定虚拟「AI 助手」入口（点击后在主聊天区域整块显示 AI 助手） */
  showAiEntry?: boolean;
  /** 20261228-chenweihua：外层消息浮层是否处于可见态（打开时默认回到 AI 助手视图，右侧面板页签复位） */
  modalActive?: boolean;
}>();

const emit = defineEmits<{
  (e: 'total-unread', count: number): void;
  /** 20261227-chenweihua：AI 面板内跳转模型配置等需要先关闭外层 IM 浮层 */
  (e: 'close'): void;
}>();

/** 20261228-chenweihua：虚拟「AI 助手」会话标识，不写入 IM 真实会话数据 */
const AI_ENTRY_ID = '__ai_assistant__';
/** AI 对话面板异步加载，避免未启用 AI 入口时也拉取 AI chunk */
const AiAssistantPanel = defineAsyncComponent(() => import('@/components/AiFloatingAssistant/AiAssistantPanel.vue'));
/** 20261227-chenweihua：/audit 页面的 AI 首项承接审计 Copilot（与直接打开审计 Copilot 界面一致），非审计页不加载该 chunk */
const AuditCopilotPanel = defineAsyncComponent(() => import('@/views/audit/components/copilot/AuditCopilotPanel.vue'));

/* ────────── 共享 Store 接入 ────────── */
const im = useWecomIm();
const { isOffline } = useImNetworkStatus();
/**
 * 20261016-修复「消息收取中…」常驻：
 * 原来是 `websockState === true`，把三态压成了两态 —— websockState 初始为 null（尚未收到
 * 任何连接状态广播），`null === true` 得到 false，于是 OfflineBanner 里那条
 * 「wsConnected 为 null 视为未初始化、不显示」的逃生口永远进不去，
 * 页面刚挂载、连接状态还没广播到就先判成「已断开」并常驻提示。
 *
 * 这里原样透传三态：null=未初始化（不提示）、true=已连通、false=确实断开。
 */
const wsConnected = computed(() => im.store.websockState);

/* ────────── 本地 UI 状态 ────────── */
const keyword = ref('');
const route = useRoute();
// 20261227-chenweihua：内控审计子系统（含匿名演示路径）的 AI 对话统一使用审计 Copilot 面板
const isAuditRoute = computed(() => route.path === '/audit' || route.path.startsWith('/audit/'));
/**
 * 20261228-chenweihua：右侧面板页签。
 * 【AI助理】为默认页签，只展示 AI 投影条 + 快捷指令；【群信息 / 联系人信息】展示会话资料。
 * 完整 AI 对话面板仍走左侧虚拟「AI 助手」入口，在主聊天区域整块显示，不放进右侧 aside。
 */
type RightPanelTab = 'ai' | 'info';
const rightPanelTab = ref<RightPanelTab>('ai');
// 20261228-chenweihua：浮层每次打开、或切换到其它会话时都回到默认【AI助理】
watch(
  () => props.modalActive,
  active => {
    if (active) rightPanelTab.value = 'ai';
  },
  { immediate: true }
);
watch(
  () => im.store.selectMsgIndex,
  value => {
    if (value) rightPanelTab.value = 'ai';
  }
);

/* ────────── 20261228-chenweihua：虚拟「AI 助手」入口状态 ────────── */
// 是否选中虚拟「AI 助手」：选中后主聊天区域整块显示 AI 助手，右侧 aside 隐藏
const aiEntryActive = ref(Boolean(props.showAiEntry && props.modalActive === undefined));
const aiPanelMounted = ref(false);
/** 虚拟「AI 助手」会话条目，固定置顶展示，不占用真实 IM 会话列表 */
const aiEntryChat = computed<WecomChatItem>(() => ({
  id: AI_ENTRY_ID,
  type: 'single',
  name: 'AI助手',
  avatar: 'AI',
  avatarColor: 'rgb(var(--primary-color))',
  lastMessage: '问答、检索与当前页面操作',
  lastTime: '',
  unread: 0,
  pinned: true,
  muted: false,
  messages: [],
  mentionUnread: 0,
  draftText: ''
}));
watch(
  () => aiEntryActive.value,
  active => {
    if (active && props.showAiEntry) aiPanelMounted.value = true;
  },
  { immediate: true }
);
/** 打开 IM 浮层时默认回到 AI 助手视图（IM 会话仍可在列表中点选） */
watch(
  () => props.modalActive,
  active => {
    if (!active || !props.showAiEntry) return;
    aiEntryActive.value = true;
  },
  { immediate: true }
);
/** 外部切到真实 IM 会话时退出 AI 助手视图；初始化加载期间的自动恢复会话不打断默认 AI 视图 */
watch(
  () => im.store.selectMsgIndex,
  value => {
    if (!value || !aiEntryActive.value) return;
    if (im.loading.value) return;
    aiEntryActive.value = false;
  }
);
const contextMenuVisible = ref(false);
const contextMenuChatId = ref<string | null>(null);
const contextMenuPos = ref({ x: 0, y: 0 });

// 搜索弹窗
const searchDialogVisible = ref(false);
const searchType = ref<'all' | 'session'>('all');

// 历史消息弹窗
const historyVisible = ref(false);

// 收藏列表弹窗
const favoriteVisible = ref(false);

// 20261106-新增：「@我」弹窗（数据源是服务端 im_message_mention，不是前端猜正文）
const mentionVisible = ref(false);

// 20260901-新增：SendBox 引用，用于父组件直接调用 setReplyMessage 进入"回复 X"模式
const sendBoxRef = ref<{
  setReplyMessage?: (msg: any) => void;
  cancelReply?: () => void;
  setDraftText?: (text: string) => void;
} | null>(null);

// MessageArea：搜索/历史跳转定位
const messageAreaRef = ref<{ scrollToMessage?: (msgId: string) => Promise<boolean> | boolean } | null>(null);

// 转发弹窗（MessageArea emit 触发）
const forwardDialogVisible = ref(false);
const forwardMessages = ref<any[]>([]);
const forwardMode = ref<'single' | 'merge'>('single');

/* ────────── 从 Store 获取当前会话信息（用于头部显示）──────────── */
/**
 * 20260812-增强：从 imUserProfileMap 合并联系人详细资料（手机/邮箱/部门/职位/工号），
 * 让 SessionInfoPanel 能直接展示真实数据而不显示占位符 "—" 。
 * imUserProfileMap 由 store.fetchImUserProfileMapAction() 预热，key 为 toUserId。
 */
const activeSessionData = computed(() => {
  if (!im.store.selectMsgIndex) return null;
  const session =
    im.store.messageList.find((s: any) => {
      const sid = s.sessionId || s.msgSessionId || s.chatSessionId;
      return String(sid) === String(im.store.selectMsgIndex) || String(s.id) === String(im.store.selectMsgIndex);
    }) || null;
  if (!session) return null;

  const isGroupSession = String(session.type || session.sessionType || 'friend').toLowerCase() === 'group';
  // 从 imUserProfileMap 取出联系人详细资料
  const toUserId = session.toUserId || session.userId;
  const profile =
    !isGroupSession && toUserId
      ? im.store.imUserProfileMap?.[String(toUserId)] || im.store.imUserProfileMap?.[Number(toUserId)] || null
      : null;
  // ImUserProfile 未声明 dept/title/lastLoginTime/loginTime 等通讯录扩展字段（运行时合并），按宽松结构访问
  const profileExtra = profile as (NonNullable<typeof profile> & Record<string, any>) | null;

  // 20261204-chenweihua：会话快照里的名称常是「用户<ID>」兜底串（后端建会话时写死），
  // 通讯录里有真名时以真名为准，单聊头部/信息卡片才看得出聊的是谁。
  const profileName = profile?.realName || profile?.nickName || '';
  const rawName = session.name || session.toUserName || session.username || '';
  const displayName = isGroupSession ? rawName : profileName || rawName;

  return {
    ...session,
    // 20261228-chenweihua：系统助手账号在头部同样统一展示为「消息助手」
    name: displayName === '助手' ? '消息助手' : displayName,
    // 头像只认路径/URL（sys_user.avatar 是附件 ID，不是地址），空则渲染名首字
    toUserPhoto: session.toUserPhoto || session.userPhoto || profile?.avatar || '',
    // 合并 imUserProfileMap 详细资料（优先用 profile，兜底 session 原值）
    phone: profile?.phonenumber || profile?.phoneNumber || profile?.mobile || session.phone || '',
    email: session.email || '', // email 不在 imUserProfileMap 中，从 session 原值取
    dept: profileExtra?.deptName || profileExtra?.dept || session.dept || '',
    title: profileExtra?.positionName || profileExtra?.postName || profileExtra?.title || session.position || '',
    companyName: session.company || session.companyName || '',
    jobNo: session.jobNo || session.workNo || session.employeeNo || '',
    lastLoginTime:
      profileExtra?.lastLoginTime || profileExtra?.loginTime || session.lastLoginTime || session.loginTime || ''
  };
});

/* ────────── 20260808-新增：从 ChatList 查找当前会话 ────────── */
/**
 * 头部头像的颜色和文字应该与会话列表完全一致。
 * store.messageList 是原始 session，没有 avatarColor 字段（导致头部回落到硬编码 #07c160 绿色），
 * 而 im.chatList.value 是 useWecomIm 转换后的 ChatItem[]，包含 avatarColor/avatar。
 * 因此单独查一次 chatList，让头部和左列保持同步。
 */
const activeChatItem = computed<ChatItem | null>(() => {
  const sid = String(im.store.selectMsgIndex || '');
  if (!sid) return null;
  return im.chatList.value.find((c: ChatItem) => String(c.id) === sid) || null;
});

const activeSessionName = computed(() => {
  const s = activeSessionData.value;
  return s?.name || s?.toUserName || s?.username || '';
});

/**
 * 头部真实头像地址（20261204-chenweihua）。
 * 只认路径/完整链接：sys_user.avatar 是 bigint 附件 ID，纯数字当图片地址会破图。
 */
const headerAvatarUrl = computed(() => {
  const raw = String(activeSessionData.value?.toUserPhoto || '').trim();
  return /^(https?:\/\/|\/)/.test(raw) ? resolveImAvatarUrl(raw) : '';
});

/** 头像图片加载失败后回落到首字，避免显示破图 */
const headerAvatarLoadFailed = ref(false);

/**
 * 头部头像文字（无真实头像时）：会话列表给的 avatar 可能是图片路径，
 * 路径不能当文字渲染，这里过滤掉后回落到姓名首字。
 */
const headerAvatarText = computed(() => {
  const raw = String(activeChatItem.value?.avatar || activeSessionData.value?.avatar || '').trim();
  const looksLikePath = /^(https?:\/\/|\/)/.test(raw) || /\.[a-z0-9]{2,5}$/i.test(raw);
  if (raw && !looksLikePath) return raw;
  return activeSessionName.value?.charAt(0) || '?';
});

watch(headerAvatarUrl, () => {
  headerAvatarLoadFailed.value = false;
});

const activeSessionType = computed<'group' | 'friend' | undefined>(() => {
  return (im.store.selectMsgType as 'group' | 'friend' | undefined) || 'friend';
});

/** 20261226-chenweihua：AI 投影必须使用真实会话 ID；selectMsgIndex 在部分入口为会话对象，需解包。 */
const activeAiSessionId = computed(() => {
  const raw: any = im.activeSessionId;
  if (raw && typeof raw === 'object') {
    const unpacked = String(raw.sessionId || raw.msgSessionId || raw.chatSessionId || raw.id || '');
    if (unpacked && unpacked !== '[object Object]') return unpacked;
  }
  const session: any = activeSessionData.value;
  if (session) {
    return String(session.sessionId || session.msgSessionId || session.chatSessionId || session.id || '');
  }
  return raw ? String(raw) : '';
});

const activeSessionOnline = computed(() => {
  const s = activeSessionData.value;
  if (!s || s.type === 'group') return '';
  const peerId = String(s.toUserId || s.userId || s.targetUserId || '');
  const presence = peerId ? im.store.userPresenceStatusMap?.[peerId] : '';
  if (presence) return presence;
  return s.onlineStatus || (s.userState ? 'online' : '');
});

const typingHint = computed(() => im.store.currentTypingHint || '');

/* ────────── 过滤排序后的会话列表（含渲染窗口，避免超大会话列表卡顿） ────────── */
const SESSION_RENDER_WINDOW = 80;
const SESSION_RENDER_STEP = 40;
const sessionRenderLimit = ref(SESSION_RENDER_WINDOW);

const sortedChats = computed<WecomChatItem[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  let list = im.chatList.value;
  if (kw) {
    list = list.filter(c => c.name.toLowerCase().includes(kw) || c.lastMessage.toLowerCase().includes(kw));
  }
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.unread !== b.unread) return b.unread - a.unread;
    return 0;
  });
});

/** 头部「@我」按钮的红点计数：各会话 mention_unread 之和（与未读数相互独立） */
const totalMentionUnread = computed(() =>
  im.chatList.value.reduce((sum: number, c: WecomChatItem) => sum + Number(c.mentionUnread || 0), 0)
);

const displayChats = computed(() => {
  const list = sortedChats.value;
  const visibleList = list.length <= sessionRenderLimit.value ? list : list.slice(0, sessionRenderLimit.value);
  // 20261228-chenweihua：启用 AI 入口时，在会话列表顶部固定虚拟「AI 助手」条目
  return props.showAiEntry ? [aiEntryChat.value, ...visibleList] : visibleList;
});

const hasMoreSessions = computed(() => sortedChats.value.length > sessionRenderLimit.value);

function onSessionListScroll(e: Event) {
  const el = e.target as HTMLElement;
  if (!el || !hasMoreSessions.value) return;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
    sessionRenderLimit.value = Math.min(sortedChats.value.length, sessionRenderLimit.value + SESSION_RENDER_STEP);
  }
}

/* ────────── 会话列表下拉刷新 ──────────
 * 仅在列表滚动到顶部 + 鼠标拖拽时触发（触屏用原生滚动，避免抢占手势）：
 * 向下拖动 → 顶部出现提示条 → 松手超过阈值即重新拉取会话/群列表。
 */
const PULL_THRESHOLD = 48;
const pullDistance = ref(0);
const pullRefreshing = ref(false);
let pullStartY = 0;
let pullTracking = false;
let pullMoved = false;
/** 拖拽结束后抑制一次点击，避免"下拉"被误判为点开会话 */
let suppressSelectClick = false;

function onPullStart(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || pullRefreshing.value) return;
  const el = e.currentTarget as HTMLElement;
  if (!el || el.scrollTop > 0) return;
  pullStartY = e.clientY;
  pullTracking = true;
  pullMoved = false;
}

function onPullMove(e: PointerEvent) {
  if (!pullTracking) return;
  const el = e.currentTarget as HTMLElement;
  if (!el || el.scrollTop > 0) {
    pullDistance.value = 0;
    return;
  }
  const delta = e.clientY - pullStartY;
  if (delta <= 0) {
    pullDistance.value = 0;
    return;
  }
  // 0.45 的阻尼让拖拽有"拉橡皮筋"手感，同时限制最大位移避免撑破布局
  pullDistance.value = Math.min(delta * 0.45, 64);
  if (pullDistance.value > 6) pullMoved = true;
}

function onPullEnd() {
  if (!pullTracking) return;
  pullTracking = false;
  if (pullMoved) {
    suppressSelectClick = true;
    window.setTimeout(() => {
      suppressSelectClick = false;
    }, 300);
  }
  if (pullDistance.value >= PULL_THRESHOLD) {
    refreshSessions();
  } else {
    pullDistance.value = 0;
  }
}

/** 重新拉取会话列表与群列表（下拉刷新的实际动作） */
async function refreshSessions() {
  pullRefreshing.value = true;
  pullDistance.value = PULL_THRESHOLD;
  try {
    await Promise.all([im.store.getMessageList({ preloadHistory: false }), im.store.getGroupChatList()]);
    sessionRenderLimit.value = SESSION_RENDER_WINDOW;
  } catch (err) {
    console.error('[wecom-chat] 下拉刷新会话失败:', err);
  } finally {
    pullRefreshing.value = false;
    pullDistance.value = 0;
  }
}

watch(keyword, () => {
  sessionRenderLimit.value = SESSION_RENDER_WINDOW;
});

/* ────────── 向父组件同步未读数 ────────── */
watch(
  () => im.totalUnread.value,
  val => {
    emit('total-unread', val);
  },
  { immediate: true }
);

/* ────────── 会话操作 ────────── */

/** 选中会话 → 设置 Store 的 selectMsgIndex（触发 MessageArea/SendBox 切换） */
/** 会话条目点击：虚拟「AI 助手」切到 AI 对话视图，其余走原 IM 会话选择 */
function onChatItemClick(chatId: string | number) {
  if (suppressSelectClick) return;
  if (props.showAiEntry && String(chatId) === AI_ENTRY_ID) {
    aiEntryActive.value = true;
    return;
  }
  aiEntryActive.value = false;
  selectChat(chatId);
}

function selectChat(chatId: string | number) {
  // 下拉刷新的拖拽刚结束时不响应点击，避免误开被拖过的会话
  if (suppressSelectClick) return;
  const targetId = String(chatId);
  // 20260808-修复：chatId 现在是字符串（统一 session_id），原代码 Number(session.id) 把它转成了数字
  // 当后端 id 是 "abc123" 这种非数字字符串时转 NaN，导致点击不切换。
  // 改为遍历匹配 store.messageList 中任意形式的 id。
  const session = im.store.messageList.find((s: any) => {
    const sid = s.sessionId || s.msgSessionId || s.chatSessionId || s.id;
    return String(sid) === targetId;
  });
  if (session) {
    const sid = session.sessionId || session.msgSessionId || session.chatSessionId || session.id;
    const stype = session.type || session.sessionType || 'friend';
    // 20261207-chenweihua：点击会话是明确的阅读意图。
    // 打开会话后补一次兜底：右键「标为未读」只置会话计数、没有对应的未读消息行，
    // 可视置读无从回写，红点会一直留着；有真正未读消息时该方法内部会跳过，不影响原设计。
    im.selectSession(String(sid), stype)
      .then(() => im.store.clearSyntheticUnread(String(sid)))
      .catch((e: any) => console.warn('[wecom-chat] 打开会话失败:', e));
  } else {
    console.warn('[wecom-chat] selectChat 未找到 session:', targetId);
  }
}

/** 搜索/历史：切到目标会话并滚动定位消息 */
async function handleJumpToMessage(data: { sessionId?: string; sessionType?: string; msgId: string; peerId?: string }) {
  searchDialogVisible.value = false;
  historyVisible.value = false;
  mentionVisible.value = false;
  if (!data?.msgId) return;

  const sessionType = data.sessionType === 'group' ? 'group' : 'friend';
  const findSession = (key: string) =>
    im.store.messageList.find((s: any) => {
      const candidates = [
        s.sessionId,
        s.msgSessionId,
        s.chatSessionId,
        s.id,
        s.groupId,
        s.toUserId,
        s.targetUserId,
        s.fromId,
        s.userId
      ];
      return candidates.some(c => c != null && String(c) === key);
    }) || null;

  const keys = [data.sessionId, data.peerId].filter(Boolean).map(String);
  let session: any = null;
  for (const key of keys) {
    session = findSession(key);
    if (session) break;
  }

  try {
    if (session) {
      const sid = session.sessionId || session.msgSessionId || session.chatSessionId || session.id;
      await im.selectSession(String(sid), session.type || session.sessionType || sessionType);
    } else if (data.peerId) {
      await im.startChat({ id: data.peerId, type: sessionType });
    } else if (data.sessionId) {
      await im.selectSession(String(data.sessionId), sessionType);
    }
  } catch (e) {
    console.warn('[wecom-chat] jump session failed:', e);
  }

  await nextTick();
  let ok = false;
  for (let i = 0; i < 12; i++) {
    ok = Boolean(await messageAreaRef.value?.scrollToMessage?.(String(data.msgId)));
    if (ok) break;
    await new Promise(r => setTimeout(r, 120));
  }
  if (!ok) {
    window.$message?.warning($t('wecom.msgLocateFailed'));
  }
}

async function handleFavoriteJump(data: { sessionId?: string; sessionType?: string; msgId: string; peerId?: string }) {
  favoriteVisible.value = false;
  await handleJumpToMessage(data);
}

/* ────────── 发送消息 ────────── */

/**
 * 20260808-新增：监听 SendBox 的 @send 事件，调用 store.sendMessageAction 发送。
 * 修复"输入消息后点发送，聊天对话框不显示"的 bug。
 * 20261106：SendBox 的载荷改成单对象（含 @提及字段），这里原样透传。
 */
async function handleSend(payload: {
  content: string;
  contentType: string;
  file?: File;
  replyInfo?: any;
  atUserIds?: string[];
  atAll?: boolean;
}) {
  if (!im.activeSessionId.value) {
    console.warn('[wecom-chat] handleSend：未选中会话');
    return;
  }
  try {
    await im.sendMessage(payload);
  } catch (e) {
    console.error('[wecom-chat] 发送失败:', e);
  }
}

/** 20261226-chenweihua：AI 草稿只回填输入框，发送仍走原有 handleSend。 */
function handleAiDraft(text: string) {
  sendBoxRef.value?.setDraftText?.(text);
}

/** 20261227-chenweihua：L2/L3 接管下人工确认发送 AI 草稿，复用原有 handleSend 保持发送逻辑一致。 */
function handleAiSendDraft(text: string) {
  const content = (text || '').trim();
  if (!content) return;
  handleSend({ content, contentType: 'text' });
}

/**
 * 20261227-chenweihua：AI 工作台点击未读/未回复会话时切到真实会话。
 * 复用 selectChat 的点选逻辑（含清除合成未读红点），找不到会话只提示不报错。
 */
function handleAiSelectSession(payload: { sessionId: string; type?: string }) {
  const sid = String(payload?.sessionId || '').trim();
  if (!sid) return;
  const session = im.store.messageList.find((s: any) => {
    const key = s.sessionId || s.msgSessionId || s.chatSessionId || s.id;
    return String(key) === sid;
  });
  if (!session) {
    window.$message?.warning('该会话不在当前列表，可能已被删除或尚未同步');
    return;
  }
  aiEntryActive.value = false;
  selectChat(sid);
}

/** 20261226-chenweihua：转人工时把会话、已填要点、规则结果与 traceId 回填原输入框，由人工继续办理。 */
function handleImAiHandoff(payload: {
  sessionId: string;
  sessionType: string;
  action: string;
  traceId?: string;
  context: Array<{ label: string; text: string }>;
}) {
  const details = payload.context.map(item => `${item.label}：${item.text}`).join('；');
  const lines = [
    `【人工接手】会话 ${payload.sessionId}${payload.traceId ? ` · traceId ${payload.traceId}` : ''}`,
    details || 'AI 投影暂不可用，请直接输入消息'
  ];
  sendBoxRef.value?.setDraftText?.(lines.join('\n'));
}

/* ────────── 20260901-新增：监听 MessageArea 的右键菜单事件（撤回/转发/回复/多选转发） ────────── */
/**
 * 之前 wecom-chat 直接 <MessageArea /> 没有监听 emit，导致右键"撤回/转发/回复/多选转发"点了没反应。
 * 现在接通：监听 forward/recall/reply 事件，真正调用 store 行为。
 */

async function handleMessageRecall(msg: any) {
  const msgId = msg?.msgId || msg?.cid || msg?.id;
  if (!msgId) return;
  try {
    await im.store.recallMessageAction(msgId);
  } catch (e) {
    console.error('[wecom-chat] 撤回失败:', e);
  }
}

function handleMessageReply(msg: any) {
  // 通过 SendBox 引用的 setReplyMessage 进入"回复 X"模式；
  // SendBox 内部会把 replyMessage 设置后，回车发送时会自动带 replyInfo 给 sendMessageAction。
  sendBoxRef.value?.setReplyMessage?.(msg);
}

/** 单条/多选/合并转发统一进转发弹窗 */
function handleMessageForward(payload: any) {
  if (!payload) return;
  if (Array.isArray(payload)) {
    forwardMessages.value = payload;
    forwardMode.value = 'single';
  } else if (payload.messages) {
    forwardMessages.value = payload.messages;
    forwardMode.value = payload.mode || 'single';
  } else {
    forwardMessages.value = [payload];
    forwardMode.value = 'single';
  }
  forwardDialogVisible.value = true;
}

/* ────────── 右键菜单 ────────── */
function showContextMenu(chatId: string | number, e: MouseEvent) {
  // 20261228-chenweihua：虚拟「AI 助手」会话不支持置顶/免打扰/删除等 IM 操作
  if (String(chatId) === AI_ENTRY_ID) return;
  contextMenuChatId.value = String(chatId);
  contextMenuPos.value = { x: e.clientX, y: e.clientY };
  contextMenuVisible.value = true;
}

function hideContextMenu() {
  contextMenuVisible.value = false;
  contextMenuChatId.value = null;
}

function onDocumentClick() {
  hideContextMenu();
}
onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  // 20261128-chenweihua：收藏列表从「挂载即拉 100 条」改为空闲时再拉。
  // 该请求响应体大、后端慢（实测 download 近 10s），首屏 20+ 请求时它长期占住浏览器连接，
  // 把后面的请求全挤进等待队列；而收藏数据只服务两处——右键菜单判断「已收藏/取消收藏」、
  // 收藏面板首次展示（收藏面板自身 onMounted 还会再拉一次），都不属于首屏可见内容。
  // 用 requestIdleCallback 挪到主线程空闲后，无该 API 的环境兜底 1.5s 后取。
  const loadFavoritesWhenIdle = () => {
    im.store.getFavoriteListAction({ page: 1, pageSize: 100 }).catch(() => {});
  };
  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  };
  if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(loadFavoritesWhenIdle, { timeout: 3000 });
  else setTimeout(loadFavoritesWhenIdle, 1500);
});
onUnmounted(() => document.removeEventListener('click', onDocumentClick));

async function contextTogglePin() {
  if (!contextMenuChatId.value) return;
  const session = im.store.messageList.find(
    (s: any) => String(s.id) === contextMenuChatId.value || String(s.sessionId) === contextMenuChatId.value
  );
  if (session) await im.togglePin(session);
  hideContextMenu();
}

async function contextMarkUnread() {
  if (!contextMenuChatId.value) return;
  const session = im.store.messageList.find(
    (s: any) => String(s.id) === contextMenuChatId.value || String(s.sessionId) === contextMenuChatId.value
  );
  if (session) {
    const sid = session.sessionId || session.msgSessionId || session.chatSessionId || session.id;
    await im.markUnread(String(sid));
  }
  hideContextMenu();
}

async function contextToggleMute() {
  if (!contextMenuChatId.value) return;
  const session = im.store.messageList.find(
    (s: any) => String(s.id) === contextMenuChatId.value || String(s.sessionId) === contextMenuChatId.value
  );
  if (session) {
    const sid = session.sessionId || session.msgSessionId || session.chatSessionId || session.id;
    const isDisturb = !(session.notDisturb || session.isDisturb);
    await im.toggleMute(String(sid), isDisturb);
  }
  hideContextMenu();
}

async function contextDelete() {
  if (!contextMenuChatId.value) return;
  const session = im.store.messageList.find(
    (s: any) => String(s.id) === contextMenuChatId.value || String(s.sessionId) === contextMenuChatId.value
  );
  if (session) {
    const sid = session.sessionId || session.msgSessionId || session.chatSessionId || session.id;
    await im.removeSession(String(sid));
  }
  hideContextMenu();
}

/* ────────── 在线状态颜色映射 ────────── */
/**
 * 20261016-「在线」改为固定绿色。
 * 原先 online 用 rgb(var(--primary-color))，颜色跟着主题主色走 —— 蓝色主题下
 * 在线状态显示为蓝色，与微信「在线=绿」的既有认知不符，也看不出在线/离线的区别度。
 * 在线态是固定语义色，不应随主题变化，故改为微信同款 #07c160。
 */
const statusColorMap: Record<string, string> = {
  online: '#07c160',
  busy: '#faad14',
  away: '#ff7a45',
  offline: '#d1d5db'
};
const statusLabelMap: Record<string, string> = {
  online: $t('wecom.statusOnline'),
  busy: $t('wecom.statusBusy'),
  away: $t('wecom.statusAway'),
  offline: $t('wecom.statusOffline')
};
</script>

<template>
  <div class="wecom-chat">
    <OfflineBanner :ws-connected="wsConnected" />

    <div class="wecom-chat-body">
      <!-- ═══ 左侧：会话列表（wecom 风格） ═══ -->
      <div class="chat-sidebar">
        <!-- 搜索栏 -->
        <div class="search-bar">
          <WecomIcon name="search" :size="14" color="#bbb" />
          <input v-model="keyword" type="text" :placeholder="$t('common.search')" class="search-input" />
        </div>

        <!-- 会话列表 -->
        <div
          class="chat-list"
          @scroll="onSessionListScroll"
          @pointerdown="onPullStart"
          @pointermove="onPullMove"
          @pointerup="onPullEnd"
          @pointerleave="onPullEnd"
          @pointercancel="onPullEnd"
        >
          <!-- 下拉刷新提示（高度随拖拽距离变化） -->
          <div class="pull-refresh" :style="{ height: `${pullDistance}px` }">
            <span v-if="pullRefreshing">{{ $t('wecom.pullRefreshing') }}</span>
            <span v-else-if="pullDistance >= 48">{{ $t('wecom.pullRelease') }}</span>
            <span v-else-if="pullDistance > 0">{{ $t('wecom.pullToRefresh') }}</span>
          </div>
          <div
            v-for="chat in displayChats"
            :key="chat.id"
            class="chat-item"
            :class="{
              active:
                (props.showAiEntry && String(chat.id) === AI_ENTRY_ID && aiEntryActive) ||
                (!aiEntryActive &&
                  (String(im.activeSessionId) === String(chat.id) ||
                    String(im.store.selectMsgIndex) === String(chat.id))),
              pinned: chat.pinned,
              muted: chat.muted
            }"
            role="button"
            tabindex="0"
            @click="onChatItemClick(chat.id)"
            @contextmenu.prevent="showContextMenu(chat.id, $event)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <!-- 头像区域 -->
            <div class="avatar-wrap">
              <div class="avatar" :style="{ backgroundColor: chat.avatarColor }">
                {{ chat.avatar }}
              </div>
              <span
                v-if="chat.type === 'single' && chat.onlineStatus"
                class="status-dot"
                :style="{ backgroundColor: statusColorMap[chat.onlineStatus] || '#d1d5db' }"
              ></span>
            </div>

            <!-- 内容区 -->
            <div class="chat-info">
              <div class="chat-top">
                <span class="chat-name">
                  <WecomIcon
                    v-if="chat.pinned"
                    name="pin"
                    :size="11"
                    color="rgb(var(--primary-color))"
                    style="vertical-align: middle; margin-right: 2px"
                  />
                  {{ chat.name }}
                  <span v-if="chat.type === 'group'" class="member-count">({{ chat.members }})</span>
                </span>
                <span class="chat-time">{{ chat.lastTime }}</span>
              </div>
              <div class="chat-bottom">
                <span class="chat-preview" :class="{ unread: chat.unread > 0 }">
                  <!-- 20261106-新增：mention_unread>0 显示「有人@我」；本机草稿优先于最后一条消息（D8/D9） -->
                  <span v-if="chat.mentionUnread > 0" class="mention-flag">{{ $t('wecom.mentionMe') }}</span>
                  <span v-if="chat.draftText" class="draft-flag">{{ $t('wecom.draftTag') }}</span>
                  <WecomIcon
                    v-if="chat.muted"
                    name="mute"
                    :size="11"
                    color="#bbb"
                    style="vertical-align: middle; margin-right: 3px"
                  />
                  {{ chat.draftText || chat.lastMessage }}
                </span>
                <span v-if="chat.unread > 0" class="unread-num" :class="{ 'is-many': chat.unread > 99 }">
                  {{ chat.unread > 99 ? '99+' : chat.unread }}
                </span>
              </div>
            </div>
          </div>

          <!-- 空状态 -->
          <div v-if="displayChats.length === 0" class="empty-state">
            <WecomIcon name="search" :size="32" color="rgb(var(--primary-color))" />
            <p>{{ $t('wecom.noSearchResult') }}</p>
          </div>
          <div v-else-if="hasMoreSessions" class="session-more-hint">{{ $t('wecom.scrollLoadMore') }}</div>
        </div>

        <!-- 右键菜单 -->
        <div
          v-if="contextMenuVisible && contextMenuChatId !== null"
          class="context-menu"
          :style="{ top: contextMenuPos.y + 'px', left: contextMenuPos.x + 'px' }"
          @click.stop
        >
          <div
            class="ctx-item"
            role="button"
            tabindex="0"
            @click="contextTogglePin"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <WecomIcon name="pin" :size="13" color="#666" />
            <span>
              {{
                im.store.messageList.find(
                  (s: any) => String(s.id) === contextMenuChatId || String(s.sessionId) === contextMenuChatId
                )?.top
                  ? $t('wecom.unpin')
                  : $t('wecom.pin')
              }}
            </span>
          </div>
          <div
            class="ctx-item"
            role="button"
            tabindex="0"
            @click="contextMarkUnread"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <WecomIcon name="bell" :size="13" color="#666" />
            <span>{{ $t('wecom.markUnread') }}</span>
          </div>
          <div
            class="ctx-item"
            role="button"
            tabindex="0"
            @click="contextToggleMute"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <WecomIcon name="mute" :size="13" color="#666" />
            <span>
              {{
                im.store.messageList.find(
                  (s: any) => String(s.id) === contextMenuChatId || String(s.sessionId) === contextMenuChatId
                )?.notDisturb
                  ? $t('wecom.unmute')
                  : $t('wecom.mute')
              }}
            </span>
          </div>
          <div class="ctx-divider"></div>
          <div
            class="ctx-item delete"
            role="button"
            tabindex="0"
            @click="contextDelete"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <WecomIcon name="trash-2" :size="13" color="#ff4d4f" />
            <span style="color: #ff4d4f">{{ $t('wecom.deleteChat') }}</span>
          </div>
        </div>
      </div>

      <!-- ═══ 右侧：对话窗口（浮动 IM 引擎驱动） ═══ -->
      <div class="chat-main">
        <!--
          20261228-chenweihua：虚拟「AI 助手」会话视图。
          点击左侧会话列表顶部「AI助手」入口后，在主聊天区域整块显示 AI 对话面板；
          首次选中后常驻挂载、仅用 v-show 隐藏，切到 IM 会话再切回不丢失 AI 对话上下文。
        -->
        <div v-if="showAiEntry && aiPanelMounted" v-show="aiEntryActive" class="ai-entry-wrap">
          <AuditCopilotPanel v-if="isAuditRoute" :active="aiEntryActive" embedded @close="emit('close')" />
          <AiAssistantPanel v-else @close="emit('close')" />
        </div>

        <!-- 未选中会话 / 数据未加载 -->
        <div v-if="!aiEntryActive && (!im.activeSessionId || sortedChats.length === 0)" class="no-chat-selected">
          <div class="no-chat-icon-wrap"><WecomIcon name="message" :size="48" color="#d0d4dc" /></div>
          <h3>{{ $t('wecom.selectSessionToChat') }}</h3>
          <p>{{ $t('wecom.chooseContactOrGroup') }}</p>
        </div>

        <!-- 会话已选中 → 浮动 IM 组件接管 -->
        <template v-else-if="!aiEntryActive">
          <!-- 左侧：头部 + 消息区 + 输入框 -->
          <div class="left-chat">
            <!-- 头部信息栏（保持 wecom 风格） -->
            <div class="chat-header">
              <div class="header-left">
                <div
                  class="header-avatar"
                  :style="{
                    backgroundColor:
                      activeChatItem?.avatarColor || activeSessionData?.avatarColor || 'rgb(var(--primary-color))'
                  }"
                >
                  <!-- 20261204-chenweihua：有真实头像才渲染图片，否则用姓名首字 -->
                  <img
                    v-if="headerAvatarUrl && !headerAvatarLoadFailed"
                    :src="headerAvatarUrl"
                    class="header-avatar-img"
                    alt=""
                    @error="headerAvatarLoadFailed = true"
                  />
                  <template v-else>{{ headerAvatarText }}</template>
                </div>
                <div class="header-info">
                  <h4 class="header-name">
                    {{ activeSessionName }}
                    <span v-if="activeSessionType === 'group'" class="group-badge">
                      {{
                        $t('wecom.memberCount', {
                          n: activeSessionData?.memberCount || activeSessionData?.groupUserCount || ''
                        })
                      }}
                    </span>
                  </h4>
                  <span v-if="typingHint" class="header-status header-typing">{{ typingHint }}</span>
                  <span
                    v-else-if="activeSessionOnline"
                    class="header-status"
                    :style="{ color: statusColorMap[activeSessionOnline] }"
                  >
                    ● {{ statusLabelMap[activeSessionOnline] }}
                  </span>
                </div>
              </div>
              <div class="header-right">
                <!-- 右上角按钮：搜索 / 聊天记录 / 语音 / 视频 -->
                <!--
 20260809-方案 B：改用 CarbonIcon 组件（@vicons/carbon），脱离 UnoCSS preset-icons 依赖，
                 避免 iconify mask 不显示问题。
-->
                <NButton
                  quaternary
                  size="small"
                  :title="$t('wecom.searchMessages')"
                  @click="
                    searchType = 'session';
                    searchDialogVisible = true;
                  "
                >
                  <CarbonIcon name="search" :size="18" />
                </NButton>
                <NButton quaternary size="small" :title="$t('wecom.chatHistory')" @click="historyVisible = true">
                  <CarbonIcon name="time" :size="18" />
                </NButton>
                <!-- 20261106-新增：「@我」入口，红点为各会话 mention_unread 之和 -->
                <NButton quaternary size="small" :title="$t('wecom.mentionEntry')" @click="mentionVisible = true">
                  <span class="header-icon-wrap">
                    <CarbonIcon name="at" :size="18" />
                    <span v-if="totalMentionUnread > 0" class="header-mention-dot" />
                  </span>
                </NButton>
                <NButton quaternary size="small" :title="$t('wecom.myFavorites')" @click="favoriteVisible = true">
                  <CarbonIcon name="star" :size="18" />
                </NButton>
                <NButton quaternary size="small" :title="$t('wecom.voiceCall')">
                  <CarbonIcon name="phone" :size="18" />
                </NButton>
                <NButton quaternary size="small" :title="$t('wecom.videoCall')">
                  <CarbonIcon name="video" :size="18" />
                </NButton>
              </div>
            </div>

            <!-- MessageArea: 消息列表（含撤回/转发/回复/多选/右键菜单/已读回执等全套功能） -->
            <div class="message-area-wrapper">
              <MessageArea
                ref="messageAreaRef"
                height="100%"
                @recall="handleMessageRecall"
                @reply="handleMessageReply"
                @forward="handleMessageForward"
              />
            </div>

            <!-- SendBox: 输入框（含表情/GIF/文件/图片/语音录制/截图/@成员等全套功能） -->
            <div class="sendbox-wrapper">
              <SendBox
                ref="sendBoxRef"
                :disabled="!im.activeSessionId || isOffline"
                :session-type="activeSessionType"
                @send="handleSend"
              />
            </div>
          </div>

          <!--
            20261228-chenweihua：右侧面板（分段器切换）。
            顶部固定分段器：默认【AI助理】只展示 AI 投影条 + 快捷指令（完整 AI 对话仍在主区域，通过左侧入口进入），
            另一段展示原会话资料卡片：群聊为【群信息】，单聊为【联系人信息】。
          -->
          <aside class="chat-right-panel">
            <!-- 20261229-chenweihua：分段页签改为与 AI 工作台 .dashboard-tabs 同款胶囊样式 -->
            <div class="right-panel-tabs" role="tablist" aria-label="右侧面板">
              <button
                type="button"
                role="tab"
                class="right-panel-tab"
                :class="{ 'is-active': rightPanelTab === 'ai' }"
                :aria-selected="rightPanelTab === 'ai'"
                @click="rightPanelTab = 'ai'"
              >
                AI助理
              </button>
              <button
                type="button"
                role="tab"
                class="right-panel-tab"
                :class="{ 'is-active': rightPanelTab === 'info' }"
                :aria-selected="rightPanelTab === 'info'"
                @click="rightPanelTab = 'info'"
              >
                {{ activeSessionType === 'group' ? '群信息' : '联系人信息' }}
              </button>
            </div>
            <div class="right-panel-body">
              <!-- 【AI助理】：仅放 AI 投影条与快捷指令，展示当前会话的投影/草稿/接管/智能体等能力 -->
              <div v-show="rightPanelTab === 'ai'" class="right-panel-ai">
                <!-- 20261226-chenweihua：AI 投影条只展示投影与回填草稿，不接管发送 -->
                <ImAiNativeBar
                  :session-id="activeAiSessionId"
                  :session-type="activeSessionType"
                  :disabled="isOffline"
                  @draft="handleAiDraft"
                  @handoff="handleImAiHandoff"
                  @send-draft="handleAiSendDraft"
                  @select-session="handleAiSelectSession"
                />
              </div>
              <!-- 【群信息 / 联系人信息】：原右侧资料卡片内容不变，关闭按钮由分段器替代 -->
              <div v-show="rightPanelTab === 'info'" class="right-panel-info">
                <SessionInfoPanel :session="activeSessionData" hide-close />
              </div>
            </div>
          </aside>
        </template>
      </div>
    </div>

    <!-- ═══ 浮动 IM 弹窗组件（按需显示） ═══ -->
    <!-- 搜索弹窗 -->
    <SearchDialog
      v-model:visible="searchDialogVisible"
      :initial-search-type="searchType"
      @jump-to-message="handleJumpToMessage"
    />

    <!-- 历史消息弹窗 -->
    <HistoryMessage
      v-model:visible="historyVisible"
      :session-name="activeSessionName"
      :session-id="String(im.activeSessionId || '')"
      :session-type="activeSessionType"
      @jump-to-message="handleJumpToMessage"
    />

    <!-- 收藏列表 -->
    <NModal
      v-model:show="favoriteVisible"
      preset="card"
      :title="$t('wecom.myFavorites')"
      :style="{ width: '560px', maxWidth: '92vw' }"
      :mask-closable="true"
    >
      <div style="height: 520px">
        <FavoriteList @jump-to-message="handleFavoriteJump" />
      </div>
    </NModal>

    <!-- 20261106-新增：「@我」列表（服务端 im_message_mention），点击条目进入会话并定位消息 -->
    <NModal
      v-model:show="mentionVisible"
      preset="card"
      :title="$t('wecom.mentionTitle')"
      :style="{ width: '620px', maxWidth: '92vw' }"
      :mask-closable="true"
    >
      <div style="height: 520px">
        <MentionListPanel @jump-to-message="handleJumpToMessage" />
      </div>
    </NModal>

    <!-- 20260901-新增：转发弹窗（MessageArea 的"转发 / 多选逐条 / 多选合并"emit 触发） -->
    <!--
 20261206-chenweihua：session-name 传原会话对方名称（合并转发标题要用），
         from-name 不传，由弹窗内部按登录态取当前用户名（原来错误地把对方名称当成了发送者）。 
-->
    <ForwardDialog
      v-model:visible="forwardDialogVisible"
      :messages="forwardMessages"
      :mode="forwardMode"
      :session-name="activeSessionName"
    />
  </div>
</template>

<style scoped>
/* ─── 主布局 ─── */
.wecom-chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 12px;
  overflow: hidden;
}
.wecom-chat-body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
/* 左侧会话列表 */
.chat-sidebar {
  width: 265px;
  min-width: 265px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
  display: flex;
  flex-direction: column;
}
.search-bar {
  display: flex;
  align-items: center;
  margin: 12px 14px 8px;
  padding: 0 12px;
  height: 36px;
  background: var(--fill-2);
  border-radius: 10px;
  gap: 8px;
}
.search-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-1);
}
.search-input::placeholder {
  color: var(--text-4);
}
.chat-list {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 4px 8px 8px;
  /* 下拉刷新用鼠标拖拽，避免拖拽时选中文字 */
  user-select: none;
}
/* 下拉刷新提示条：高度由拖拽距离驱动，内容居中淡出 */
.pull-refresh {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3, #999);
}
.chat-list::-webkit-scrollbar {
  width: 4px;
}
.chat-list::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}
.session-more-hint {
  text-align: center;
  padding: 8px;
  font-size: 12px;
  color: var(--text-3);
}
.chat-item {
  display: flex;
  align-items: center;
  padding: 10px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
  margin-bottom: 2px;
  position: relative;
}
.chat-item:hover {
  background: var(--hover-bg-color);
}
.chat-item.active {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
}
.chat-item.pinned .chat-name {
  font-weight: 600;
}
.avatar-wrap {
  position: relative;
  margin-right: 11px;
  flex-shrink: 0;
}
.avatar {
  width: 46px;
  height: 46px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 17px;
  font-weight: 600;
}
.status-dot {
  position: absolute;
  bottom: 1px;
  right: 1px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid #fff;
}
.chat-info {
  flex: 1;
  min-width: 0;
}
.chat-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 3px;
}
.chat-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 170px;
}
.member-count {
  font-size: 11px;
  color: var(--text-3);
  font-weight: 400;
}
.chat-time {
  font-size: 11px;
  color: var(--text-4);
  flex-shrink: 0;
}
.chat-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.chat-preview {
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 190px;
}
.chat-preview.unread {
  color: var(--text-1);
  font-weight: 500;
}
/* 20261106-新增：会话列表的「有人@我」与「[草稿]」标记 */
.mention-flag {
  color: #ff4d4f;
  font-weight: 500;
  margin-right: 4px;
}
.draft-flag {
  color: #ff4d4f;
  margin-right: 2px;
}
.header-icon-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.header-mention-dot {
  position: absolute;
  top: -2px;
  right: -3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ff4d4f;
}
.unread-num {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  border-radius: 9px;
  line-height: 1;
  flex-shrink: 0;
}
.unread-num.is-many {
  padding: 0 4px;
  font-size: 9px;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 0;
  gap: 10px;
  color: var(--text-3);
}
.empty-state p {
  font-size: 13px;
  color: var(--text-3);
}
/* 右侧对话窗口 */
.chat-main {
  flex: 1;
  display: flex;
  flex-direction: row;
  background: rgb(var(--container-bg-color));
  min-width: 0;
  overflow: hidden;
  position: relative;
}
/* 20260809-重构：左侧消息区 + 输入框，作为 chat-main 的 flex-sibling 与右侧 SessionInfoPanel 并排 */
.left-chat {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
/* 20261228-chenweihua：虚拟「AI 助手」在主聊天区域整块展示的外层容器，v-show 隐藏时保留组件状态 */
.ai-entry-wrap {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  overflow: hidden;
}
/* 20261228-chenweihua：右侧面板（AI助理 / 群信息 / 联系人信息 顶部分段器切换） */
.chat-right-panel {
  width: 360px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin: 0 8px 0 0;
  border: 1px solid var(--line-color);
  background: transparent;
  overflow: hidden;
}
/* 20261229-chenweihua：顶部分段页签，样式与 AI 工作台 .dashboard-tabs/.dashboard-tab 一致 */
.right-panel-tabs {
  flex: 0 0 auto;
  align-self: flex-start;
  display: inline-flex;
  gap: 4px;
  margin: 8px 10px 0;
  padding: 3px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.1);
  border-radius: 9px;
}
.right-panel-tab {
  padding: 4px 12px;
  font-size: 13px;
  color: rgb(var(--base-text-color, 31 41 55));
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
  transition:
    color 0.15s ease,
    background 0.15s ease;
}
.right-panel-tab:hover {
  background: rgb(var(--primary-color, 47 124 246) / 0.08);
}
.right-panel-tab.is-active {
  font-weight: 600;
  color: #fff;
  background: rgb(var(--primary-color, 47 124 246));
}
.right-panel-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
/* 【AI助理】页签：只放 AI 投影条与快捷指令，内容超出面板高度时自身滚动 */
.right-panel-ai {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.right-panel-ai :deep(.im-ai-native-bar) {
  border-top: none;
}
/* 【群信息 / 联系人信息】页签：滚动交给外层，资料卡片自身撑满面板 */
.right-panel-info {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.right-panel-info :deep(.session-info-panel) {
  width: 100%;
  margin: 0;
  padding-left: 0;
  border: none;
  height: auto;
  flex-shrink: 0;
  overflow-y: visible;
  align-self: auto;
}
.message-area-wrapper {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.sendbox-wrapper {
  flex-shrink: 0;
}
.no-chat-selected {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}
.no-chat-selected h3 {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 6px;
  color: var(--text-3);
}
.no-chat-selected p {
  font-size: 13px;
  color: var(--text-4);
}
/* 头部 */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 15px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
  min-height: 62px;
  flex-shrink: 0;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.header-avatar {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  overflow: hidden; /* 真实头像图片按圆角裁切 */
}

/* 20261204-chenweihua：头部真实头像图片 */
.header-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
}
.header-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.header-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
.group-badge {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-3);
  background: var(--fill-3);
  padding: 1px 6px;
  border-radius: 8px;
}
.header-status {
  font-size: 11px;
  font-weight: 500;
}
.header-typing {
  color: rgb(var(--primary-color));
}
.header-right {
  display: flex;
  align-items: center;
  gap: 0;
}
/* 20260808-调整：与 SendBox 底部 .toolbar-right 按钮风格完全一致 */
.header-right > :deep(.n-button) {
  color: var(--text-1);
  padding: 4px 6px;
}
.header-right > :deep(.n-button:hover) {
  color: rgb(var(--primary-color));
}
/* 右键菜单 */
.context-menu {
  position: fixed;
  z-index: 1000;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow:
    0 6px 24px rgba(0, 0, 0, 0.12),
    0 0 0 1px rgba(0, 0, 0, 0.04);
  padding: 6px 0;
  min-width: 160px;
  font-size: 13px;
  user-select: none;
  animation: ctx-fade-in 0.15s ease;
}
@keyframes ctx-fade-in {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  cursor: pointer;
  transition: background 0.15s;
  color: var(--text-1);
}
.ctx-item:hover {
  background: var(--fill-2);
}
.ctx-item.delete:hover {
  background: #fff1f0;
}
.ctx-divider {
  height: 1px;
  background: #eeeef3;
  margin: 4px 0;
}
</style>

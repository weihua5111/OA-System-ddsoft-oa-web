<script setup lang="ts">
/**
 * FlowEngine IM 消息区域组件
 * 完整实现：消息展示、已读回执、发送状态、Rich Content、系统消息类型
 * 与j前端 content.vue 100% 对齐
 * @author chenweihua
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { NButton, NImage, NImagePreview, NInput, NModal, NScrollbar, NSelect, NSpace, useDialog } from 'naive-ui';
import { submitMessageReport } from '@/service/api/im-social';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getLocale } from '@/utils/format';
import { getDefaultAvatarBySex, normalizeSexValue } from '@/utils/avatar';
import { copyText } from '@/utils/clipboard';
import { decodeHtmlEntities } from '@/utils/htmlEntities';
import { openFilePreview } from '@/components/file-viewer';
import type { Message } from '../types/im';
import { useImGroupRole } from '../composables/useImGroupRole';
import { resolveImStaticUrl } from '../utils/media-url';
import { looksLikeDurationOnly, sortImMessagesChronological } from '../utils/message-normalize';
import { messageFromId, messageKey } from '../utils/im-ids';
import { getCurrentUserId, getCurrentUserName, getSsoUser } from '../utils/user-cache';
import { isImVirtualListEnabled } from '../utils/im-virtual-list-flag';
import ImEmpty from './ImEmpty.vue';
import MessageListItem from './MessageListItem.vue';
import VirtualMessageList from './VirtualMessageList.vue';
import '../styles/im-module.scss';

interface Props {
  height?: string;
}

const props = withDefaults(defineProps<Props>(), {
  height: ''
});

const emit = defineEmits<{
  (e: 'reply', message: Message): void;
  (e: 'recall', message: Message): void;
  (e: 'forward', payload: Message | Message[] | { messages: Message[]; mode: 'single' | 'merge' }): void;
  (e: 'preview', url: string): void;
  (e: 'download', message: Message): void;
  // P0-1: 新增撤回相关事件
  (e: 'withdraw', message: Message): void;
  (e: 'withdrawSuccess', message: Message): void;
  (e: 'withdrawFailed', message: Message, error: any): void;
}>();

const previewImages = ref<string[]>([]);
const previewIndex = ref(0);

const systemDesignStore = useSystemDesignStore();
const dialog = useDialog();

const currentSessionId = computed(() => systemDesignStore.selectMsgIndex || null);
const currentSessionType = computed(() => systemDesignStore.selectMsgType || 'friend');
const currentSession = computed(() => {
  if (!currentSessionId.value) return null;
  const list = systemDesignStore.messageList || [];
  // 选中 ID 统一为消息表 session_id；兼容旧数据中仍使用会话主键 id 的情况。
  return (
    list.find((s: any) => {
      const messageSessionId = s.sessionId || s.msgSessionId || s.chatSessionId;
      return (
        String(messageSessionId) === String(currentSessionId.value) || String(s.id) === String(currentSessionId.value)
      );
    }) || null
  );
});
const messages = computed(() => {
  const session = currentSession.value;
  const msgs = Array.isArray(session?.message) ? session.message : [];
  // 20260808-修复：按 msgId/cid/id 去重，避免同一条消息在 store 中存在多份
  // （常见于发送后乐观插入 + 服务端回显再次插入）导致 Vue 报 Duplicate keys 并重复渲染
  //
  // 关键：keyOf 必须和 v-for :key 完全一致（messageKey 的 fallback 路径），
  // 否则这里"已去重"但 v-for 那边仍会算出同样的 key，出现重复警告。
  // 20260911：再按时间升序，保证与另一端浏览器完全一致的渲染顺序。
  const seen = new Set<string>();
  const result: any[] = [];
  for (const m of msgs) {
    const key = messageKey(m);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    result.push(m);
  }
  return sortImMessagesChronological(result);
});

const currentUserId = computed(() => getCurrentUserId());
const typingHint = computed(() => systemDesignStore.currentTypingHint || '');

/** 群内我的角色（与 SendBox 的「@所有人」同一判定）：群主/管理员可代撤回他人消息 */
const { isGroupManager } = useImGroupRole(() => currentSessionType.value === 'group');

const FRONT_DEFAULT_AVATAR_MARKERS = ['im-avatar-male.svg', 'im-avatar-female.svg', 'soybean.jpg'];

function isFrontDefaultAvatar(url: string): boolean {
  return FRONT_DEFAULT_AVATAR_MARKERS.some(marker => url.includes(marker));
}

/** 当前用户头像 */
const currentUserAvatar = computed(() => {
  const userStr = localStorage.getItem('sso_user');
  if (userStr) {
    try {
      const user = JSON.parse(userStr);
      const avatar = user?.avatar || '';
      if (!avatar) return '';
      const normalized = resolveImStaticUrl(avatar);
      // 前端内置默认头像不作为“已上传头像”处理，统一回退到按性别默认图
      if (isFrontDefaultAvatar(normalized)) return '';
      return normalized;
    } catch {
      /* sso_user 不是合法 JSON：按无头像处理，落到下方 return '' */
    }
  }
  return '';
});

const currentUserSex = computed(() => {
  const userStr = localStorage.getItem('sso_user');
  if (userStr) {
    try {
      const user = JSON.parse(userStr);
      const sex = user?.sex ?? user?.gender ?? user?.userSex;
      return sex == null ? '' : String(sex);
    } catch {
      /* sso_user 不是合法 JSON：按未知性别处理 */
    }
  }
  return '';
});

const messageContainerRef = ref<any>(null);
const virtualListRef = ref<any>(null);
const bottomAnchorRef = ref<HTMLElement | null>(null);
const isAtBottom = ref(true);
const hasMoreHistory = ref(true);
const isLoadingHistory = ref(false);
const newMsgNum = ref(0);
const showNewMsgTip = ref(false);
const contextMenuVisible = ref(false);
const contextMenuPosition = ref({ x: 0, y: 0 });
const contextMenuMessage = ref<Message | null>(null);

/* ────────── 举报消息（20261206-chenweihua） ──────────
 * 只允许举报他人发送的消息；被举报人与会话由后端按 msgId 反查落库，
 * 前端只提交「消息 + 原因 + 补充说明」，不传 targetUserId，避免伪造举报对象。
 */
const reportVisible = ref(false);
const reportMessage = ref<Message | null>(null);
const reportReason = ref('spam');
const reportDesc = ref('');
const reportSubmitting = ref(false);

/** 举报原因码与后端 ImMessageReportServiceImpl.REASONS 保持一致 */
const REPORT_REASON_OPTIONS = [
  { label: '垃圾广告', value: 'spam' },
  { label: '色情低俗', value: 'porn' },
  { label: '辱骂攻击', value: 'abuse' },
  { label: '违法违规', value: 'illegal' },
  { label: '侵犯隐私', value: 'privacy' },
  { label: '其他', value: 'other' }
];
const showMultiSelect = ref(false);
const selectedMessageIds = ref<string[]>([]);

/**
 * DOM 渲染窗口：长会话不全量挂载气泡（媒体混排暂不用固定行高虚拟列表）。
 * 滚到顶先扩窗口，窗口已覆盖内存数据再请求历史。
 */
const DOM_RENDER_WINDOW = 80;
const DOM_RENDER_STEP = 40;
const renderWindow = ref(DOM_RENDER_WINDOW);

const displayMessages = computed(() => {
  const all = messages.value;
  if (all.length <= renderWindow.value) return all;
  return all.slice(-renderWindow.value);
});

const hasHiddenLocalMessages = computed(() => messages.value.length > displayMessages.value.length);

/** C2：localStorage imVirtualList=1 时走 VirtualMessageList（全量 messages） */
const useVirtualList = computed(() => isImVirtualListEnabled());
const listMessages = computed(() => (useVirtualList.value ? messages.value : displayMessages.value));

function formatTime(timestamp: string | number | undefined): string {
  if (timestamp === undefined || timestamp === null || timestamp === '') return '';
  let value: string | number = timestamp;
  // 兼容：持久化后毫秒时间戳可能变成纯数字字符串（如 "1757..."），先转回数字再解析
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  let date = new Date(value);
  // 兼容后端 "YYYY-MM-DD HH:mm:ss"（空格分隔）格式：补上 T 使其可被 new Date 解析
  if (
    Number.isNaN(date.getTime()) &&
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
  ) {
    date = new Date(String(value).replace(' ', 'T'));
  }
  // 解析不了的时间不再渲染 "Invalid Date"，直接置空
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function renderTextContent(content: string): string {
  if (!content) return '';
  let html = content;

  // GIF 表情 key 到 Unicode emoji 的映射
  // GIF 图片不存在时，用最接近的 Unicode emoji 替代
  const gifEmojiMap: Record<string, string> = {
    '0': '🙂',
    '1': '😕',
    '2': '😍',
    '3': '😶',
    '4': '😎',
    '5': '😭',
    '6': '😊',
    '7': '🤐',
    '8': '😴',
    '9': '😭',
    '10': '😰',
    '11': '😡',
    '12': '😜',
    '13': '😁',
    '14': '😲',
    '15': '😢',
    '16': '😎',
    '17': '😰',
    '18': '🤯',
    '19': '🤢',
    '20': '😏',
    '21': '😍',
    '22': '🙄',
    '23': '😤',
    '24': '🤤',
    '25': '😪',
    '26': '😨',
    '27': '😅',
    '28': '😄',
    '29': '😡',
    '30': '💪',
    '31': '🤬',
    '32': '🤔',
    '33': '🤫',
    '34': '😵',
    '35': '😩',
    '36': '😱',
    '37': '💀',
    '38': '👊',
    '39': '👋',
    '40': '💦',
    '41': '🤌',
    '42': '👏',
    '43': '😅',
    '44': '😏',
    '45': '😝',
    '46': '😝',
    '47': '😪',
    '48': '😒',
    '49': '😣',
    '50': '😿',
    '51': '😘',
    '52': '😱',
    '53': '😿',
    '54': '🔪',
    '55': '🍉',
    '56': '🍺',
    '57': '🏀',
    '58': '🏓',
    '59': '☕',
    '60': '🍚',
    '61': '🐷',
    '62': '🌹',
    '63': '🥀',
    '64': '💋',
    '65': '❤️',
    '66': '💔',
    '67': '🎂',
    '68': '⚡',
    '69': '💣',
    '70': '🗡️',
    '71': '⚽',
    '72': '🐛',
    '73': '💩',
    '74': '🌙',
    '75': '☀️',
    '76': '🎁',
    '77': '🤗',
    '78': '💪',
    '79': '💪',
    '80': '🤝',
    '81': '✌️',
    '82': '🤜',
    '83': '😘',
    '84': '👊',
    '85': '👎',
    '86': '👌',
    '87': '❤️',
    '88': '❤️',
    '89': '😘',
    '90': '💎',
    '91': '🍬',
    '92': '💊',
    '93': '🧼',
    '94': '📝',
    '95': '🎵',
    '96': '✌️',
    '97': '⏰',
    '98': '🎁',
    '99': '🎵'
  };

  // 处理 [emoji]xxx[/emoji] 格式（旧格式 GIF 表情）
  // 直接用 Unicode emoji 替代显示，无需加载图片
  html = html.replace(/\[emoji\]([^[]*)\[\/emoji\]/g, (match, key) => {
    return gifEmojiMap[key] || `[E${key}]`;
  });

  // 原生 emoji 直接保留（浏览器原生支持）
  return html;
}

function formatFileSize(bytes: string | number): string {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) return '未知大小';
  if (size === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  return `${(size / 1024 ** i).toFixed(2)} ${units[i]}`;
}

/** 从消息对象中提取真实文件字节数（优先取上传时落库的 size，兜底取文件对象 size） */
function getMessageFileSize(msg: any): string | number {
  const candidates = [
    msg?.fileSize,
    msg?.filesize,
    msg?.size,
    msg?.file_length,
    msg?.fileLength,
    msg?.fileByteSize,
    msg?.file?.size,
    msg?.rawFile?.size
  ];

  for (const value of candidates) {
    const size = Number(value);
    if (Number.isFinite(size) && size >= 0) return size;
  }

  return 0;
}

const resolvingFileSizeSet = new Set<string>();

async function resolveFileSizeByUrl(msg: any) {
  const url = getMediaUrl(msg);
  if (!url || resolvingFileSizeSet.has(url)) return;

  const currentSize = Number(getMessageFileSize(msg));
  if (Number.isFinite(currentSize) && currentSize > 0) return;

  resolvingFileSizeSet.add(url);
  try {
    const response = await fetch(url, { method: 'HEAD' });
    const contentLength = response.headers.get('content-length');
    const resolvedSize = Number(contentLength);
    if (Number.isFinite(resolvedSize) && resolvedSize > 0) {
      msg.fileSize = resolvedSize;
    }
  } catch (error) {
  } finally {
    resolvingFileSizeSet.delete(url);
  }
}

function syncFileMessageSize(messages: any[]) {
  messages.forEach(msg => {
    if (getContentType(msg) !== 'FILE') return;
    const size = Number(getMessageFileSize(msg));
    if (Number.isFinite(size) && size > 0) return;
    resolveFileSizeByUrl(msg);
  });
}

/** 20260515-陈伟华-根据文件扩展名获取对应的 SVG 图标路径 */
function getFileIcon(fileName: string): string {
  if (!fileName) return '/icons/file-types/default.svg';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  // 文档类
  if (['doc', 'docx'].includes(ext)) return '/icons/file-types/word.svg';
  if (['xls', 'xlsx'].includes(ext)) return '/icons/file-types/excel.svg';
  if (['ppt', 'pptx'].includes(ext)) return '/icons/file-types/ppt.svg';
  if (['pdf'].includes(ext)) return '/icons/file-types/pdf.svg';
  if (['txt', 'md'].includes(ext)) return '/icons/file-types/txt.svg';

  // 压缩包
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '/icons/file-types/zip.svg';

  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'mp3', 'mp4', 'avi', 'mov'].includes(ext))
    return '/icons/file-types/image.svg';

  // 默认
  return '/icons/file-types/default.svg';
}

function isSystemMessage(msg: any): boolean {
  const ct = msg.contentType || '';
  const sysTypes = [
    'withdraw',
    'groupOutUserText',
    'groupAddUserText',
    'groupUpdataName',
    'groupUpdataAvatar',
    'endConsultation'
  ];
  return sysTypes.includes(ct);
}

function getSystemMessageText(msg: any): string {
  const ct = msg.contentType || '';
  const textMap: Record<string, string> = {
    withdraw: '[撤回消息]',
    groupOutUserText: msg.content || '[用户离开群聊]',
    groupAddUserText: msg.content || '[用户加入群聊]',
    groupUpdataName: msg.content || '[群名变更]',
    groupUpdataAvatar: '[群头像变更]',
    endConsultation: msg.content || '[结束咨询]'
  };
  return textMap[ct] || msg.content || '';
}

/**
 * 判断消息是否由当前登录用户发出（决定气泡左右）。
 * 20261204-chenweihua：只要 fromId 和当前用户 ID 都存在，就以 fromId 比较为准。
 * 原因：mine 字段可能是「上一个登录用户」写进 localStorage/IndexedDB 缓存的旧值
 * （持久化不限用户），直接信 mine 会让对方消息也渲染到右侧，表现为左右不分。
 */
function isMine(msg: any): boolean {
  const fromId = messageFromId(msg);
  const selfId = currentUserId.value;
  if (fromId && selfId) return fromId === selfId;
  if (msg.mine !== undefined) {
    return msg.mine === true || msg.mine === 'true' || msg.mine === 1;
  }
  return false;
}

/**
 * 撤回入口是否可见：自己的消息，或（群聊中）群主/管理员代撤回他人消息。
 * 权限口径以后端 ImMessageWithdrawService.hasWithdrawPermission 为准，这里只决定入口显示；
 * 时间窗口后端同样会校验，超窗点下去会收到失败提示。
 */
function canWithdrawMessage(msg: any): boolean {
  if (isMine(msg)) return true;
  return currentSessionType.value === 'group' && isGroupManager.value;
}

function getContentType(msg: any): string {
  const raw = msg.contentType ?? msg.mtype ?? msg.type ?? msg.msgType ?? 'TEXT';
  const value = String(raw).trim().toUpperCase();

  // 合并转发消息特殊处理
  if (value === 'MERGE_FORWARD') return 'MERGE_FORWARD';

  // 兼容后端数字类型：0-文本 1-图片 2-文件 3-语音 4-视频 5-合并转发 6-位置
  if (value === '0') return 'TEXT';
  if (value === '1') return 'IMAGE';
  if (value === '2') return 'FILE';
  if (value === '3') return 'VOICE';
  if (value === '4') return 'VIDEO';
  if (value === '5') return 'MERGE_FORWARD';
  if (value === '6') return 'LOCATION';

  if (
    value === 'TEXT' ||
    value === 'IMAGE' ||
    value === 'FILE' ||
    value === 'VOICE' ||
    value === 'VIDEO' ||
    value === 'MERGE_FORWARD' ||
    value === 'LOCATION'
  ) {
    return value;
  }

  return 'TEXT';
}

/** 检测消息是否为合并转发类型 */
function isMergeForwardMessage(msg: any): boolean {
  const contentType = getContentType(msg);

  // 1. 直接是 MERGE_FORWARD 类型
  if (contentType === 'MERGE_FORWARD') return true;

  // 2. TEXT 类型但内容以 [MERGE_FORWARD] 开头（旧格式）
  if (contentType === 'TEXT') {
    const content = getMessageText(msg);
    if (content) {
      // 旧格式：带 [MERGE_FORWARD] 前缀
      if (content.startsWith(MERGE_FORWARD_PREFIX)) return true;
      // 新格式：纯 JSON，以 {"title": 开头（微信格式）
      const trimmed = content.trim();
      if (trimmed.startsWith('{"title":')) return true;
    }
  }

  return false;
}

function getReplyContentType(reply: any): string {
  return getContentType(reply);
}

function isReplyImage(reply: any): boolean {
  return getReplyContentType(reply) === 'IMAGE';
}

function isReplyFile(reply: any): boolean {
  return getReplyContentType(reply) === 'FILE';
}

/** 取第一个有值的文本（简化多级 || 兜底，避免函数复杂度过高） */
function firstText(...values: any[]): string {
  const hit = values.find(v => v !== undefined && v !== null && String(v) !== '');
  return hit === undefined ? '' : String(hit);
}

/**
 * 发送者显示名（仅对方消息）。
 * 20261204-chenweihua：单聊也要能看出是谁发的 ——
 * 历史消息的 fromUsername 落库的是 user_name（如 admin），可读性差，
 * 这里优先取通讯录真名；单聊再回落到对端会话名（与聊天头部同一来源）。
 */
function getSenderName(msg: any): string {
  if (isMine(msg)) return '';
  const direct = firstText(msg.fromName, msg.fromUsername, msg.username, msg.fromUserName, msg.fromusername);
  const fromId = messageFromId(msg);
  const profile = fromId ? systemDesignStore.getImUserProfileById(fromId) : null;
  const realName = firstText(profile?.realName, profile?.nickName);

  if (currentSessionType.value === 'group') return firstText(direct, realName);
  return firstText(realName, direct, currentSession.value?.toUserName, currentSession.value?.name);
}

function getMessageText(msg: any): string {
  const raw = msg?.content ?? msg?.msgContent ?? msg?.message ?? msg?.text ?? '';
  return raw == null ? '' : String(raw);
}

const MERGE_FORWARD_PREFIX = '[MERGE_FORWARD]';

// 合并转发相关
const mergeDetailVisible = ref(false);
const mergeDetailPayload = ref<any>(null);

/** 获取合并转发消息的标题 */
function getMergeForwardTitle(payload: any): string {
  if (!payload) return '聊天记录';

  // 新格式：直接使用 title（可能是 "xxx与xxx的聊天记录"）
  if (payload.title && payload.title !== '聊天记录') {
    return payload.title;
  }

  // 旧格式：尝试从 from 和 to 组合标题
  if (payload.from || payload.to) {
    const from = payload.from || '我';
    const to = payload.to || '好友';
    return `${from}与${to}的聊天记录`;
  }

  return '聊天记录';
}

/** 解析合并转发消息内容 */
function parseMergeForwardPayload(rawContent: string): any | null {
  if (!rawContent) return null;

  let jsonText = rawContent.trim();

  // 去掉 [MERGE_FORWARD] 前缀
  if (jsonText.startsWith(MERGE_FORWARD_PREFIX)) {
    jsonText = jsonText.slice(MERGE_FORWARD_PREFIX.length).trim();
  }

  if (!jsonText) return null;

  // 移除常见的无效字符：BOM、零宽字符、控制字符等
  jsonText = jsonText
    .replace(/[\uFEFF\uFFFE\u200B\u200C\u200D\u2060]/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

  if (!jsonText) return null;

  // 解码 HTML 实体
  jsonText = decodeHtmlEntities(jsonText);

  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed) return null;

    // 查找 items 数组
    let items: any[] | null = null;

    if (Array.isArray(parsed)) {
      items = parsed;
    } else if (Array.isArray(parsed.items)) {
      items = parsed.items;
    } else if (Array.isArray(parsed.msgList)) {
      items = parsed.msgList;
    } else if (Array.isArray(parsed.messages)) {
      items = parsed.messages;
    }

    if (!items || items.length === 0) return null;

    return {
      title: parsed.title || '聊天记录',
      from: parsed.from,
      to: parsed.to,
      createdAt: parsed.createdAt,
      items
    };
  } catch (e) {
    console.error('[MessageArea] 解析合并转发消息失败:', e, '| 内容前100字符:', jsonText.substring(0, 100));
    return null;
  }
}

function getMergeForwardPayload(msg: any): any | null {
  const contentType = getContentType(msg);
  const raw = getMessageText(msg);

  if (contentType === 'MERGE_FORWARD') {
    return parseMergeForwardPayload(raw);
  }

  if (contentType === 'TEXT' && raw) {
    const trimmed = raw.trim();
    if (trimmed.startsWith(MERGE_FORWARD_PREFIX) || trimmed.startsWith('{"title":')) {
      return parseMergeForwardPayload(raw);
    }
  }

  return null;
}

function getMergeForwardPreviewText(item: any): string {
  const type = String(item?.type || 'TEXT').toUpperCase();
  if (type === 'TEXT') return item?.text || '';
  if (type === 'IMAGE') return '[图片]';
  if (type === 'FILE') return `[文件]${item?.fileName ? ` ${item.fileName}` : ''}`;
  if (type === 'VOICE') return '[语音]';
  if (type === 'VIDEO') return '[视频]';
  if (type === 'LOCATION') return '[位置]';
  return item?.text || item?.fileName || '[消息]';
}

function openMergeForwardDetail(payload: any) {
  if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) return;
  mergeDetailPayload.value = payload;
  mergeDetailVisible.value = true;
}

function closeMergeForwardDetail() {
  mergeDetailVisible.value = false;
}

function getFilePreviewUrl(url: string): string {
  return resolveImStaticUrl(url);
}

function handleImagePreview(url: string) {
  emit('preview', url);
}

function downloadMergeForwardFile(item: any) {
  if (!item?.fileUrl) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const url = getFilePreviewUrl(item.fileUrl);
  const a = document.createElement('a');
  a.href = url;
  a.download = item.fileName || '下载文件';
  a.click();
}

function formatMergeForwardItemTime(time?: string | number): string {
  if (!time) return '';
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(getLocale(), {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getReplyChain(replyInfo: any): any[] {
  const chain: any[] = [];
  let current = replyInfo;
  let guard = 0;
  while (current && guard < 5) {
    chain.push(current);
    current = current.replyInfo;
    guard += 1;
  }
  return chain;
}

function getReplyMediaUrlByReply(reply: any): string {
  if (!reply) return '';
  const raw = reply?.fileUrl ?? reply?.url ?? reply?.content ?? reply?.msgContent ?? '';
  if (!raw) return '';
  return resolveImStaticUrl(String(raw));
}

function getReplyMediaUrl(msg: any): string {
  return getReplyMediaUrlByReply(msg?.replyInfo);
}

function getReplyFileNameByReply(reply: any): string {
  if (!reply) return '文件';
  return reply?.fileName || reply?.filename || getFileNameFromPath(reply?.content) || '文件';
}

function getFileNameFromPath(path: string | undefined | null): string {
  if (!path) return '';
  const parts = path.split('/');
  return parts.pop() || '';
}

function getReplyFileName(msg: any): string {
  return getReplyFileNameByReply(msg?.replyInfo);
}

function getReplyPreviewByReply(reply: any): string {
  if (!reply) return '';
  const type = String(reply?.contentType || 'TEXT').toUpperCase();
  if (type === 'IMAGE') return '';
  if (type === 'FILE') return '';
  if (type === 'VIDEO') return '[视频]';
  if (type === 'VOICE') return '[语音]';
  if (type === 'LOCATION') return '[位置]';
  const content = reply?.content == null ? '' : String(reply.content);
  return content || '[消息]';
}

function getReplyPreview(msg: any): string {
  return getReplyPreviewByReply(msg?.replyInfo);
}

function getMediaUrl(msg: any): string {
  const ct = String(msg?.contentType || '').toUpperCase();
  for (const raw of [msg?.fileUrl, msg?.url, msg?.content, msg?.msgContent]) {
    if (raw == null || raw === '') continue;
    const s = String(raw).trim();
    if (!s) continue;
    if ((ct === 'VOICE' || ct === '3') && looksLikeDurationOnly(s)) continue;
    return resolveImStaticUrl(s);
  }
  return '';
}

/**
 * 头像值转图片地址（20261204-chenweihua）。
 * sys_user.avatar 存的是 bigint 附件 ID，纯数字当图片地址会破图，只有路径/链接才转。
 */
function toAvatarSrc(raw: any): string {
  const value = String(raw ?? '').trim();
  return /^(https?:\/\/|\/)/.test(value) ? resolveImStaticUrl(value) : '';
}

function getAvatarUrl(msg: any): string {
  const fromId = messageFromId(msg);
  const mapped = systemDesignStore.getImUserProfileById(fromId);
  const mappedSrc = toAvatarSrc(mapped?.avatar);
  if (mappedSrc) return mappedSrc;

  const ownSrc = toAvatarSrc(msg.avatar || msg.fromAvatar || msg.fromuserPhoto || msg.fromUserPhoto);
  if (ownSrc) return ownSrc;

  // 20261204-chenweihua：历史消息不带发送者头像（im_message 无该列），
  // 单聊回落到对端会话头像，避免两边都显示成默认图、分不清谁是谁。
  if (currentSessionType.value !== 'group') {
    const peerSrc = toAvatarSrc(currentSession.value?.toUserPhoto || currentSession.value?.userPhoto);
    if (peerSrc) return peerSrc;
  }
  return '';
}

function resolveMessageSex(msg: any): string {
  const directSex = normalizeSexValue(msg);
  if (directSex === '0' || directSex === '1') return directSex;

  const fromId = messageFromId(msg);
  const mapped = systemDesignStore.getImUserProfileById(fromId);
  const mappedSex = normalizeSexValue(mapped);
  if (mappedSex === '0' || mappedSex === '1') return mappedSex;

  const sessionSex = normalizeSexValue(currentSession.value);
  if (sessionSex === '0' || sessionSex === '1') return sessionSex;

  if (fromId !== undefined && fromId !== null && fromId !== '') {
    const allSessions = Array.isArray(systemDesignStore.messageList) ? systemDesignStore.messageList : [];
    const matched = allSessions.find((s: any) => {
      const ids = [s?.toUserId, s?.fromId, s?.fromid, s?.userId, s?.userid, s?.uid, s?.targetUserId];
      return ids.some(id => id !== undefined && id !== null && String(id) === String(fromId));
    });
    const matchedSex = normalizeSexValue(matched);
    if (matchedSex === '0' || matchedSex === '1') return matchedSex;
  }

  return '';
}

function getDefaultAvatarBySexForMessage(source: any): string {
  return getDefaultAvatarBySex({ sex: resolveMessageSex(source) });
}

/** 获取头像首字母 */
function getAvatarInitial(msg: any): string {
  let name = msg.fromName || msg.fromUsername || msg.username || msg.name || msg.fromUserName || msg.fromusername || '';

  // Fallback: try from user profile cache using fromId
  if (!name) {
    const fromId = messageFromId(msg);
    if (fromId) {
      const profile = systemDesignStore.getImUserProfileById(fromId);
      name = profile?.name || profile?.nickName || profile?.userName || '';
    }
  }

  return name.charAt(0).toUpperCase();
}

/** 获取我的头像URL */
function getMyDefaultAvatar(): string {
  const mapped = systemDesignStore.getImUserProfileById(currentUserId.value);
  return getDefaultAvatarBySex({ sex: mapped?.sex ?? currentUserSex.value });
}

/** 获取登录用户姓名 */
function getLoginUserName(): string {
  return getCurrentUserName();
}

function resolveOtherAvatar(msg: any): string {
  return getAvatarUrl(msg) || getDefaultAvatarBySexForMessage(msg);
}

function resolveMyAvatar(): string {
  return currentUserAvatar.value || getMyDefaultAvatar();
}

function scrollToBottom(smooth = true) {
  nextTick(() => {
    if (useVirtualList.value) {
      try {
        virtualListRef.value?.scrollToBottom?.(smooth !== false);
      } catch {
        /* ignore */
      }
      isAtBottom.value = true;
      showNewMsgTip.value = false;
      newMsgNum.value = 0;
      return;
    }
    // 单路径滚动，减少多次重排带来的闪烁
    try {
      messageContainerRef.value?.scrollTo?.({ top: Number.MAX_SAFE_INTEGER, behavior: smooth ? 'smooth' : 'auto' });
    } catch {
      bottomAnchorRef.value?.scrollIntoView({ block: 'end', behavior: smooth ? 'smooth' : 'auto' });
    }

    isAtBottom.value = true;
    showNewMsgTip.value = false;
    newMsgNum.value = 0;
  });
}

function flashLocatedMessage(msgId: string) {
  nextTick(() => {
    const el =
      document.querySelector(`[data-msg-id="${CSS.escape(msgId)}"]`) ||
      document.querySelector(`[data-id="${CSS.escape(msgId)}"]`);
    if (!el) return;
    el.classList.add('msg-locate-flash');
    window.setTimeout(() => el.classList.remove('msg-locate-flash'), 1600);
  });
}

/** 定位到指定消息（搜索/历史跳转）；必要时扩 DOM 窗口并上拉历史 */
async function scrollToMessage(msgId: string): Promise<boolean> {
  const id = String(msgId || '');
  if (!id) return false;

  let idx = messages.value.findIndex(m => messageKey(m) === id);
  if (idx < 0) {
    for (let i = 0; i < 6 && hasMoreHistory.value; i++) {
      await loadMoreHistory();
      idx = messages.value.findIndex(m => messageKey(m) === id);
      if (idx >= 0) break;
    }
  }
  if (idx < 0) return false;

  if (!useVirtualList.value) {
    const fromEnd = messages.value.length - idx;
    if (fromEnd > renderWindow.value) {
      renderWindow.value = Math.min(messages.value.length, fromEnd + 20);
    }
  }

  await nextTick();
  if (useVirtualList.value) {
    try {
      virtualListRef.value?.scrollToMessage?.(id);
    } catch {
      /* ignore */
    }
  } else {
    const el = document.querySelector(`[data-msg-id="${CSS.escape(id)}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  flashLocatedMessage(id);
  return true;
}

defineExpose({ scrollToBottom, scrollToMessage });

function onVirtualScroll(payload: { scrollTop: number; isAtBottom: boolean }) {
  isAtBottom.value = payload.isAtBottom;
  if (payload.isAtBottom) {
    showNewMsgTip.value = false;
    newMsgNum.value = 0;
  }
  // 虚拟列表会按滚动位置重建节点，滚动后要重扫一次才能继续观察新出现的条目（可视即已读）
  scheduleObserveSync();
}

function handleScroll(e: Event) {
  const target = e.target as HTMLElement;
  const { scrollTop, scrollHeight, clientHeight } = target;
  isAtBottom.value = scrollTop >= scrollHeight - clientHeight - 50;
  // 滚动后重扫消息节点：可视即已读依赖「当前真正露在视口里的那几条」
  scheduleObserveSync();
  if (isAtBottom.value) {
    showNewMsgTip.value = false;
    newMsgNum.value = 0;
  }
  if (scrollTop === 0 && !isLoadingHistory.value) {
    if (hasHiddenLocalMessages.value) {
      const prevHeight = scrollHeight;
      renderWindow.value = Math.min(messages.value.length, renderWindow.value + DOM_RENDER_STEP);
      nextTick(() => {
        const el = messageContainerRef.value?.scrollbarInstRef?.containerRef || target;
        if (el) {
          el.scrollTop = Math.max(0, el.scrollHeight - prevHeight);
        }
      });
      return;
    }
    if (hasMoreHistory.value) {
      loadMoreHistory();
    }
  }
}

async function loadMoreHistory() {
  if (!currentSessionId.value || isLoadingHistory.value) return;
  isLoadingHistory.value = true;
  try {
    const firstMsg = messages.value[0];
    const lastMsgId = messageKey(firstMsg);
    await systemDesignStore.getMoreMessage({
      toUserId: currentSessionId.value,
      type: currentSessionType.value,
      msgId: lastMsgId,
      limit: 20
    });
  } catch (err) {
    console.error('加载历史消息失败:', err);
  } finally {
    isLoadingHistory.value = false;
  }
}

function handleReply(msg: Message) {
  emit('reply', msg);
}

function handleRecall(msg: Message) {
  emit('recall', msg);
}

/**
 * 删除单条消息。
 * 后端 DELETE /fe/im/message/delete 走的是 im_message 单行 del_flag 逻辑删除（一条消息只有一行，收发双方共用），
 * 所以删除对双方同时生效且没有恢复入口 —— 文案必须说清这点，不能写成「仅对自己可见的隐藏」。
 */
function handleDelete(msg: Message) {
  const msgId = messageKey(msg);
  if (!msgId) {
    window.$message?.warning('这条消息还没有服务端 ID，无法删除');
    return;
  }
  dialog.warning({
    title: '删除消息',
    content: '删除后这条消息对收发双方都不再可见，且无法恢复。确定删除吗？',
    positiveText: '确定删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await systemDesignStore.removeMessageById(msgId);
        window.$message?.success('消息已删除');
      } catch (error) {
        console.error('删除消息失败:', error);
        window.$message?.error('删除失败，请稍后重试');
      }
    }
  });
}

/**
 * 可举报判定：系统消息、自己发的消息、还没有服务端 ID 的本地消息都不能举报
 * （后端按 msgId 反查消息行，没有 ID 时无从校验）。
 */
function canReportMessage(msg: any): boolean {
  if (!msg || isSystemMessage(msg) || isMine(msg)) return false;
  return Boolean(messageKey(msg));
}

/** 打开举报弹窗：每次重置为默认原因与空说明 */
function openReportDialog(msg: Message) {
  reportMessage.value = msg;
  reportReason.value = 'spam';
  reportDesc.value = '';
  reportVisible.value = true;
}

/** 提交举报：同一人对同一条消息只允许一次，重复提交后端会拒绝 */
async function submitReport() {
  const msgId = messageKey(reportMessage.value);
  if (!msgId || reportSubmitting.value) return;
  reportSubmitting.value = true;
  try {
    const res: any = await submitMessageReport({
      msgId,
      reason: reportReason.value,
      description: reportDesc.value.trim() || undefined
    });
    // flatRequest 断网/超时只会 resolve 成 { data: null, error }，必须显式判定
    if (res?.error) throw res.error;
    reportVisible.value = false;
    window.$message?.success('举报已提交，我们会尽快处理');
  } catch (err: any) {
    window.$message?.error(err?.response?.data?.msg || '举报失败，请稍后重试');
  } finally {
    reportSubmitting.value = false;
  }
}

function handleForward(msg: Message) {
  emit('forward', msg);
}

function getMessageSelectId(msg: Message): string {
  return messageKey(msg);
}

function isMessageSelected(msg: Message): boolean {
  const id = getMessageSelectId(msg);
  return Boolean(id) && selectedMessageIds.value.includes(id);
}

function handlePreview(url: string) {
  emit('preview', url);
}

function openImagePreview(msg: Message, index: number = 0) {
  const url = getMediaUrl(msg);
  const images = messages.value
    .filter(m => getContentType(m) === 'IMAGE')
    .map(m => getMediaUrl(m))
    .filter(Boolean);
  previewImages.value = images;
  previewIndex.value = Math.max(0, images.indexOf(url));
  nextTick(() => {
    NImagePreview.singleton().show(previewIndex.value);
  });
}

function handleDownload(msg: Message) {
  emit('download', msg);
  const url = getMediaUrl(msg);
  if (!url) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = msg.fileName || 'file';
  link.click();
}

/** 原始存储路径（供 kk 拼绝对 URL） */
function getRawFileHref(msg: any): string {
  if (!msg) return '';
  return String(msg.fileUrl ?? msg.url ?? msg.content ?? msg.msgContent ?? '').trim();
}

/** 点文件：全站统一预览 */
function handleFilePreview(msg: Message | any) {
  if (!msg || (msg as Message).fileStatus === 'sending') return;
  const raw = getRawFileHref(msg);
  const viewer = getMediaUrl(msg) || resolveImStaticUrl(raw);
  if (!viewer && !raw) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  openFilePreview({
    fileName: msg.fileName || getFileNameFromPath(raw) || getFileNameFromPath(viewer) || '文件',
    fileHref: raw || viewer,
    viewerUrl: viewer || resolveImStaticUrl(raw),
    fileSize: getMessageFileSize(msg)
  });
}

function handleFilePreviewFromParts(fileUrl: string, fileName?: string) {
  handleFilePreview({
    content: fileUrl,
    fileUrl,
    fileName: fileName || getFileNameFromPath(fileUrl) || '文件'
  } as Message);
}
function handleCopy(msg: Message) {
  const content = msg.content || '';
  copyText(content).then(ok => {
    window.$message?.[ok ? 'success' : 'error'](ok ? '复制成功' : '复制失败，请手动选择文本复制');
  });
}

function handleDoubleClick(e: MouseEvent, msg: Message) {
  const target = e.target as HTMLElement;
  if (target.tagName === 'IMG') {
    const url = target.src;
    handlePreview(url);
  }
}

function showContextMenu(e: MouseEvent, msg: Message) {
  e.preventDefault();
  contextMenuPosition.value = { x: e.clientX, y: e.clientY };
  contextMenuMessage.value = msg;
  contextMenuVisible.value = true;
}

function closeContextMenu() {
  contextMenuVisible.value = false;
  contextMenuMessage.value = null;
}

function toggleMultiSelect() {
  showMultiSelect.value = !showMultiSelect.value;
  if (!showMultiSelect.value) {
    selectedMessageIds.value = [];
  }
}

function toggleMessageSelect(msg: Message) {
  const id = getMessageSelectId(msg);
  if (!id) return;

  const index = selectedMessageIds.value.indexOf(id);
  if (index === -1) {
    selectedMessageIds.value.push(id);
  } else {
    selectedMessageIds.value.splice(index, 1);
  }
}

function handleMessageClick(msg: Message) {
  if (!showMultiSelect.value) return;
  if (isSystemMessage(msg)) return;
  toggleMessageSelect(msg);
}

function confirmForward(mode: 'single' | 'merge' = 'single') {
  if (selectedMessageIds.value.length === 0) {
    window.$message?.warning('请先选择要转发的消息');
    return;
  }

  const selectedMsgs = messages.value.filter(m => {
    const id = getMessageSelectId(m as Message);
    return id && selectedMessageIds.value.includes(id);
  });

  if (selectedMsgs.length === 0) {
    window.$message?.warning('未找到可转发的消息');
    return;
  }

  emit('forward', {
    messages: selectedMsgs as Message[],
    mode
  });
  showMultiSelect.value = false;
  selectedMessageIds.value = [];
}

async function handleFavorite(msg: Message) {
  try {
    const msgId = messageKey(msg);
    const success = await systemDesignStore.addFavoriteAction({
      msgId,
      sessionId: currentSessionId.value || undefined,
      content: msg.content,
      contentType: msg.contentType
    });
    if (success) {
      window.$message?.success('已收藏');
    } else {
      window.$message?.error('收藏失败');
    }
  } catch (e) {
    console.error('收藏失败:', e);
    window.$message?.error('收藏失败');
  }
  closeContextMenu();
}

async function handleUnfavorite(msg: Message) {
  try {
    const msgId = messageKey(msg);
    const favoriteItem = systemDesignStore.favoriteList.find(item => String(item.msgId) === String(msgId));
    const success = await systemDesignStore.removeFavoriteAction(
      favoriteItem?.id ? { id: favoriteItem.id } : { msgId }
    );
    if (success) {
      window.$message?.success('已取消收藏');
    }
  } catch (e) {
    console.error('取消收藏失败:', e);
  }
  closeContextMenu();
}

// P0-1: 新增撤回相关处理函数
function handleMessageWithdraw(message: Message) {
  emit('withdraw', message);
}

function handleWithdrawSuccess(message: Message) {
  emit('withdrawSuccess', message);
  window.$message?.success('消息撤回成功');
  // 可选：刷新消息列表或更新消息状态
}

function handleWithdrawFailed(message: Message, error: any) {
  emit('withdrawFailed', message, error);
  console.error('消息撤回失败:', error);
  window.$message?.error('消息撤回失败');
}

function isMessageFavorited(msg: Message): boolean {
  const msgId = messageKey(msg);
  return systemDesignStore.isMessageFavorited(msgId);
}

watch(
  () => messages.value,
  newMessages => {
    syncFileMessageSize(newMessages || []);
  },
  { deep: true, immediate: true }
);

let prevMessageCount = 0;
watch(
  () => messages.value.length,
  (newLen, oldLen) => {
    const prev = typeof oldLen === 'number' ? oldLen : prevMessageCount;
    const delta = Math.max(0, newLen - prev);

    if (delta > 0 || prev === 0) {
      // 仅两次无动画定位到底，避免多次跳动造成闪烁
      scrollToBottom(false);
      requestAnimationFrame(() => scrollToBottom(false));
    }

    if (!isAtBottom.value && delta > 0) {
      newMsgNum.value += delta;
      showNewMsgTip.value = true;
    }

    prevMessageCount = newLen;
  },
  { flush: 'post' }
);

watch(currentSessionId, async (newId, oldId) => {
  if (newId === oldId) return;
  hasMoreHistory.value = true;
  isAtBottom.value = true;
  showMultiSelect.value = false;
  renderWindow.value = DOM_RENDER_WINDOW;
  selectedMessageIds.value = [];

  // 切会话仅做两次无动画定位，避免视觉闪烁
  nextTick(() => {
    scrollToBottom(false);
    requestAnimationFrame(() => scrollToBottom(false));
  });

  // 20260808-新增：选中会话后，如果本地消息列表为空，自动从后端拉一次历史消息。
  // 修复"刷新后聊天记录丢失"——之前只有用户滚到顶部才会触发 loadMoreHistory，
  // 看到的是一个空白聊天窗口，必须先滚一下才能看到消息，体验极差。
  if (newId && messages.value.length === 0) {
    await systemDesignStore.getUserChatlog({
      id: newId,
      type: currentSessionType.value,
      limit: 30
    });
  }
});

onMounted(() => {
  scrollToBottom(false);
  initVisibleReadObserver();
});

/* ══════════════════════════════════════════════════════════════════
   20261204-chenweihua：可视即已读
   只有消息真正出现在聊天可视区域（打开会话能看到、并且确实滚到了这里）才算「阅读」。
   打开会话时停在底部 → 底部消息标已读，上面的历史消息保持未读。
   实现：IntersectionObserver 观察每个气泡节点，视口内过半可见（或露出高度够看清）才算看到，
   400ms 合并成一批只发一次请求，交给 store 精确置读并校准角标。
   ══════════════════════════════════════════════════════════════════ */

/** 判断「已看到」的最小可见高度：长图/长文只露出一部分时也按已读处理 */
const VISIBLE_MIN_HEIGHT = 48;
/** 视口变化合并上报窗口：滚动过程中同一批消息只发一次请求 */
const VISIBLE_READ_DEBOUNCE_MS = 400;

/** 当前处于可视区域的条目 */
const visibleItems = new Set<HTMLElement>();
/** 已交给观察器的条目（滚出渲染窗口的要取消观察，避免观察器一直持有已卸载的节点） */
const observedItems = new Set<Element>();

let visibleObserver: IntersectionObserver | null = null;
let visibleFlushTimer: number | null = null;
let observeSyncTimer: number | null = null;

/** 一条观察记录是否算「真的被看到」：与视口有交集，且露出过半或露出高度足够 */
function isSeen(entry: IntersectionObserverEntry): boolean {
  return (
    entry.isIntersecting && (entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= VISIBLE_MIN_HEIGHT)
  );
}

function onVisibleChange(entries: IntersectionObserverEntry[]) {
  let changed = false;
  for (const entry of entries) {
    const el = entry.target as HTMLElement;
    const seen = isSeen(entry);
    if (seen === visibleItems.has(el)) continue;
    if (seen) visibleItems.add(el);
    else visibleItems.delete(el);
    changed = true;
  }
  if (changed) scheduleVisibleFlush();
}

/** 消息滚动容器：虚拟列表的根节点 / NScrollbar 内部的滚动元素 */
function resolveScrollHost(): HTMLElement | null {
  if (useVirtualList.value) return (virtualListRef.value?.$el as HTMLElement) || null;
  const scrollbar = messageContainerRef.value;
  // naive-ui 内部字段名随版本变化，取不到时从组件根节点找真正的滚动容器，
  // 否则可视已读拿不到容器 → 可见集合永远为空（表现为「点开会话也不标已读」）
  const inner = scrollbar?.scrollbarInstRef?.containerRef as HTMLElement | undefined;
  if (inner) return inner;
  const root = scrollbar?.$el as HTMLElement | undefined;
  if (!root) return null;
  return (root.querySelector('.n-scrollbar-container') as HTMLElement) || root;
}

/** 把当前渲染出来的消息节点同步给观察器：新增的纳入观察，消失的取消观察 */
function syncObservedItems() {
  if (!visibleObserver) return;
  const host = resolveScrollHost();
  if (!host) return;
  const current = new Set<Element>(host.querySelectorAll('[data-msg-id]'));
  for (const el of Array.from(observedItems)) {
    if (current.has(el)) continue;
    visibleObserver.unobserve(el);
    observedItems.delete(el);
    visibleItems.delete(el as HTMLElement);
  }
  for (const el of current) {
    if (observedItems.has(el)) continue;
    observedItems.add(el);
    visibleObserver.observe(el);
  }
}

/** 滚动/重新渲染后延迟重扫：虚拟列表会回收节点，只有重扫才能继续观察新出现的条目 */
function scheduleObserveSync() {
  if (observeSyncTimer) return;
  observeSyncTimer = window.setTimeout(() => {
    observeSyncTimer = null;
    syncObservedItems();
  }, 120);
}

/**
 * 20261205-chenweihua：按几何位置强制重算「当前视口里可见的消息节点」。
 * <p>
 * IntersectionObserver 只在可见状态**发生变化**时回调。用户点开会话、或在同一会话上重复点击时
 * DOM 可能一点没变，观察器不会给任何 entry —— 这时即使去重缓存清干净了，也拿不到可上报的集合，
 * 表现就是「右键标为未读后再点开会话，红点不动」。这里直接用节点与滚动容器的交集重算一遍，
 * 判定口径与 isSeen 保持一致（露出过半，或露出高度足够看清）。
 */
function recomputeVisibleItems() {
  const host = resolveScrollHost();
  if (!host) return;
  const hostRect = host.getBoundingClientRect();
  if (hostRect.height <= 0) return;
  // 先清掉已卸载的节点，避免它们继续占着可见集合
  for (const el of Array.from(visibleItems)) {
    if (!el.isConnected) visibleItems.delete(el);
  }
  for (const el of Array.from(host.querySelectorAll<HTMLElement>('[data-msg-id]'))) {
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) continue;
    const visibleHeight = Math.min(rect.bottom, hostRect.bottom) - Math.max(rect.top, hostRect.top);
    if (visibleHeight > 0 && (visibleHeight >= rect.height * 0.5 || visibleHeight >= VISIBLE_MIN_HEIGHT)) {
      visibleItems.add(el);
    } else {
      visibleItems.delete(el);
    }
  }
}

/** 重扫观察器 + 强制重算可见集合 + 合并上报：显式操作（点开会话/标为未读）后调用 */
function refreshVisibleRead() {
  nextTick(() => {
    syncObservedItems();
    recomputeVisibleItems();
    scheduleVisibleFlush();
  });
}

function scheduleVisibleFlush() {
  if (visibleFlushTimer) return;
  visibleFlushTimer = window.setTimeout(() => {
    visibleFlushTimer = null;
    flushVisibleRead();
  }, VISIBLE_READ_DEBOUNCE_MS);
}

/** 把「当前可见且是别人发来」的消息 ID 交给 store，由它精确回写已读、校准角标 */
function flushVisibleRead() {
  // 页面在后台时用户并没有真的看到消息，不能替他消掉未读
  if (document.hidden) return;
  const sessionId = String(currentSessionId.value || '');
  if (!sessionId) return;

  // 20261206-chenweihua：上报前按几何位置重算一次可见集合。
  // 400ms 去抖后 DOM 已经完成布局，这时算出来才准；放在 nextTick 里算，
  // 历史消息刚插入时高度还是 0，会得到空集合 —— 表现就是「点开会话也不标已读」。
  recomputeVisibleItems();

  const visibleKeys = new Set<string>();
  for (const el of Array.from(visibleItems)) {
    if (!el.isConnected) {
      visibleItems.delete(el);
      continue;
    }
    const key = el.dataset.msgId;
    if (key) visibleKeys.add(key);
  }
  if (!visibleKeys.size) return;

  const ids: string[] = [];
  for (const msg of messages.value) {
    if (isMine(msg) || isSystemMessage(msg)) continue;
    const key = messageKey(msg);
    if (!key || !visibleKeys.has(key)) continue;
    ids.push(key);
  }
  if (!ids.length) return;
  // store 内部另有「本页已上报」去重，重复调用不会重复请求，也不会重复扣角标
  systemDesignStore.markVisibleMessagesRead(sessionId, ids).catch((err: any) => {
    console.warn('[IM] 可视已读回写失败:', err);
  });
}

/** 从后台切回前台：观察器在后台不会更新可视集合，这里重扫一次并补报 */
function onPageVisibilityChange() {
  if (document.hidden) return;
  syncObservedItems();
  scheduleVisibleFlush();
}

/**
 * 20261205-chenweihua：用户在消息区主动滚动/触摸 —— 说明他确实在看这个会话。
 * 解除 store 的「被动展示」限制，并把当前可见的消息立刻补报已读。
 * 只认 wheel/touchmove 这类用户输入：程序化滚到底部不会触发，避免首屏自动滚到底就被判成已读。
 */
function onUserReadIntent() {
  if (!systemDesignStore.passiveReadSessionId) return;
  systemDesignStore.setPassiveReadSession(null);
  scheduleVisibleFlush();
}

function initVisibleReadObserver() {
  if (typeof IntersectionObserver !== 'undefined') {
    visibleObserver = new IntersectionObserver(onVisibleChange, { threshold: [0, 0.25, 0.5] });
  }
  nextTick(syncObservedItems);
  document.addEventListener('visibilitychange', onPageVisibilityChange);
}

// 切会话/消息数量变化（加载历史、收到新消息）后重新扫描：新渲染出来的气泡要尽快纳入观察
watch(
  () => [String(currentSessionId.value || ''), listMessages.value.length] as const,
  ([sessionId], [prevSessionId]) => {
    if (sessionId !== prevSessionId) {
      // 切会话：上一个会话的可见集合作废，未发出的合并请求一并取消
      visibleItems.clear();
      if (visibleFlushTimer) {
        window.clearTimeout(visibleFlushTimer);
        visibleFlushTimer = null;
      }
    }
    // 20261205-chenweihua：历史加载完 / 新消息渲染后，重扫观察器并按几何位置重算可见集合并补报。
    // 只靠观察器回调不够：同一会话 DOM 复用、可见状态没变化时它不会给任何 entry。
    refreshVisibleRead();
  }
);

// 20261205-chenweihua：用户点开会话 / 右键标为未读后，store 会自增「重新判定」信号。
// 可见状态没变化时 IntersectionObserver 不会回调，必须主动重算并补报一次——
// 否则「标为未读后再点开会话」永远不会重新变已读（去重缓存已在 store 里清掉）。
watch(
  () => systemDesignStore.visibleReadEpoch,
  () => refreshVisibleRead()
);

onUnmounted(() => {
  visibleObserver?.disconnect();
  visibleObserver = null;
  observedItems.clear();
  visibleItems.clear();
  if (visibleFlushTimer) window.clearTimeout(visibleFlushTimer);
  if (observeSyncTimer) window.clearTimeout(observeSyncTimer);
  document.removeEventListener('visibilitychange', onPageVisibilityChange);
});
</script>

<template>
  <div
    class="message-area"
    :style="{ height }"
    role="button"
    tabindex="0"
    @click="closeContextMenu"
    @wheel.passive="onUserReadIntent"
    @touchmove.passive="onUserReadIntent"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <div v-if="isLoadingHistory" class="loading-history">
      <span>加载中...</span>
    </div>
    <div v-else-if="!hasMoreHistory" class="no-more-history">
      <span>没有更多了</span>
    </div>

    <div v-if="showMultiSelect" class="multi-select-toolbar">
      <span class="select-count">已选择 {{ selectedMessageIds.length }} 条消息（点击消息或左侧复选框可勾选）</span>
      <NSpace>
        <NButton size="small" @click="toggleMultiSelect">取消</NButton>
        <NButton
          size="small"
          type="primary"
          :disabled="selectedMessageIds.length === 0"
          @click="confirmForward('single')"
        >
          逐条转发
        </NButton>
        <NButton
          size="small"
          type="primary"
          secondary
          :disabled="selectedMessageIds.length === 0"
          @click="confirmForward('merge')"
        >
          合并转发
        </NButton>
      </NSpace>
    </div>

    <!-- C2：虚拟列表主路径（默认开启，localStorage imVirtualList=0 回退 DOM 窗口） -->
    <VirtualMessageList
      v-if="useVirtualList"
      ref="virtualListRef"
      class="message-virtual-host"
      :messages="messages"
      :height="height || '100%'"
      @load-more="loadMoreHistory"
      @scroll="onVirtualScroll"
    >
      <!-- 空会话占位：与 DOM 路径保持同一份「暂无消息」 -->
      <template #empty>
        <div class="empty-messages">
          <ImEmpty text="暂无消息" />
        </div>
      </template>
      <template #default="{ message: msg, index }">
        <MessageListItem
          :msg="msg"
          :index="index"
          :is-mine="isMine(msg)"
          :is-system="isSystemMessage(msg)"
          :is-group="currentSessionType === 'group'"
          :show-multi-select="showMultiSelect"
          :is-selected="isMessageSelected(msg)"
          :system-text="getSystemMessageText(msg)"
          :sender-name="getSenderName(msg)"
          :other-avatar="resolveOtherAvatar(msg)"
          :my-avatar="resolveMyAvatar()"
          :time-text="formatTime(msg.timestamp || msg.sendTime || msg.date)"
          :wrap-item="false"
          @row-click="handleMessageClick"
          @toggle-select="toggleMessageSelect"
          @contextmenu="showContextMenu"
          @download="emit('download', $event)"
          @open-merge="openMergeForwardDetail"
          @withdraw="handleMessageWithdraw"
          @withdraw-success="handleWithdrawSuccess"
          @withdraw-failed="handleWithdrawFailed"
        />
      </template>
    </VirtualMessageList>

    <NScrollbar v-else ref="messageContainerRef" class="message-scrollbar" @scroll="handleScroll">
      <div class="message-list">
        <div v-if="messages.length === 0" class="empty-messages">
          <ImEmpty text="暂无消息" />
        </div>

        <MessageListItem
          v-for="(msg, index) in listMessages"
          :key="messageKey(msg) || index"
          :msg="msg"
          :index="index"
          :is-mine="isMine(msg)"
          :is-system="isSystemMessage(msg)"
          :is-group="currentSessionType === 'group'"
          :show-multi-select="showMultiSelect"
          :is-selected="isMessageSelected(msg)"
          :system-text="getSystemMessageText(msg)"
          :sender-name="getSenderName(msg)"
          :other-avatar="resolveOtherAvatar(msg)"
          :my-avatar="resolveMyAvatar()"
          :time-text="formatTime(msg.timestamp || msg.sendTime || msg.date)"
          @row-click="handleMessageClick"
          @toggle-select="toggleMessageSelect"
          @contextmenu="showContextMenu"
          @download="emit('download', $event)"
          @open-merge="openMergeForwardDetail"
          @withdraw="handleMessageWithdraw"
          @withdraw-success="handleWithdrawSuccess"
          @withdraw-failed="handleWithdrawFailed"
        />
        <div ref="bottomAnchorRef" style="height: 1px" />
      </div>
    </NScrollbar>

    <div
      v-if="!useVirtualList && !isAtBottom && showNewMsgTip"
      class="scroll-bottom-btn"
      role="button"
      tabindex="0"
      @click="scrollToBottom()"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <i class="i-carbon-arrow-down" />
      {{ newMsgNum > 0 ? `${newMsgNum} 条新消息` : '回到底部' }}
    </div>

    <div v-if="typingHint" class="typing-hint" aria-live="polite">{{ typingHint }}</div>

    <div
      v-if="contextMenuVisible"
      class="context-menu"
      :style="{ left: contextMenuPosition.x + 'px', top: contextMenuPosition.y + 'px' }"
    >
      <div
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="handleCopy(contextMenuMessage!)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        复制
      </div>
      <div
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          handleForward(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        转发
      </div>
      <div
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          handleReply(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        回复
      </div>
      <div
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          toggleMultiSelect();
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        多选
      </div>
      <div
        v-if="!isMessageFavorited(contextMenuMessage!)"
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="handleFavorite(contextMenuMessage!)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        收藏
      </div>
      <div
        v-else
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          handleUnfavorite(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        取消收藏
      </div>
      <div
        v-if="canWithdrawMessage(contextMenuMessage!)"
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          handleRecall(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        撤回
      </div>
      <!-- 举报：仅他人发送的消息可举报（20261206-chenweihua） -->
      <div
        v-if="canReportMessage(contextMenuMessage!)"
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          openReportDialog(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        举报
      </div>
      <div
        class="context-menu-item danger"
        role="button"
        tabindex="0"
        @click="
          handleDelete(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        删除
      </div>
    </div>

    <NModal
      :show="mergeDetailVisible"
      preset="dialog"
      :title="getMergeForwardTitle(mergeDetailPayload)"
      style="width: 560px; max-width: 92vw"
      @update:show="v => !v && closeMergeForwardDetail()"
    >
      <div class="merge-forward-detail-body">
        <div
          v-for="(item, idx) in mergeDetailPayload?.items || []"
          :key="`merge-detail-${idx}`"
          class="merge-forward-detail-item"
        >
          <div class="merge-forward-detail-head">
            <span class="merge-forward-detail-sender">{{ item.sender || '未知用户' }}</span>
            <span class="merge-forward-detail-time">
              {{ formatMergeForwardItemTime(item.time || mergeDetailPayload?.createdAt) }}
            </span>
          </div>
          <!-- 图片（使用 NImage 内置预览工具条） -->
          <div v-if="item.type === 'IMAGE'" class="merge-forward-image">
            <NImage
              v-if="item.fileUrl"
              :src="getFilePreviewUrl(item.fileUrl)"
              :preview-src="getFilePreviewUrl(item.fileUrl)"
              :img-props="{ loading: 'lazy' }"
              width="200"
              height="200"
              object-fit="cover"
              style="border-radius: 8px; cursor: pointer"
              to="body"
            />
            <span v-else class="merge-forward-placeholder">[图片]</span>
          </div>
          <!-- 文件 -->
          <div
            v-else-if="item.type === 'FILE'"
            class="merge-forward-file"
            role="button"
            tabindex="0"
            @click="handleFilePreviewFromParts(item.fileUrl || item.content || '', item.fileName || item.text)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="merge-forward-file-icon">
              <img :src="getFileIcon(item.fileName || item.text || '')" alt="file" />
            </div>
            <div class="merge-forward-file-info">
              <div class="merge-forward-file-name">{{ item.fileName || '未命名文件' }}</div>
              <div class="merge-forward-file-hint">点击预览</div>
            </div>
          </div>
          <!-- 视频 -->
          <div v-else-if="item.type === 'VIDEO'" class="merge-forward-video">
            <video v-if="item.fileUrl" :src="item.fileUrl" controls style="max-width: 200px; max-height: 200px" />
            <span v-else class="merge-forward-placeholder">[视频]</span>
          </div>
          <!-- 语音 -->
          <div v-else-if="item.type === 'VOICE'" class="merge-forward-voice">
            <span class="merge-forward-placeholder">[语音消息]</span>
          </div>
          <!-- 文本 -->
          <div v-else class="merge-forward-detail-content">{{ item.text || '' }}</div>
        </div>
      </div>
    </NModal>

    <!-- 举报消息（20261206-chenweihua） -->
    <NModal
      :show="reportVisible"
      preset="card"
      title="举报消息"
      style="width: 460px; max-width: 92vw"
      @update:show="v => !v && (reportVisible = false)"
    >
      <div class="report-form">
        <div class="report-field">
          <span class="report-label">举报原因</span>
          <NSelect v-model:value="reportReason" :options="REPORT_REASON_OPTIONS" size="small" />
        </div>
        <div class="report-field">
          <span class="report-label">补充说明</span>
          <NInput
            v-model:value="reportDesc"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="500"
            show-count
            placeholder="选填，可说明具体情况，便于核查"
          />
        </div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="reportVisible = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reportSubmitting" @click="submitReport">提交举报</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.message-area {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  position: relative;
  flex: 1;
  min-height: 0;
}

.message-scrollbar {
  flex: 1;
  min-height: 0;
}

.message-virtual-host {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  position: relative;
}

.loading-history,
.no-more-history {
  text-align: center;
  padding: 8px;
  color: #b4b4b4;
  font-size: 12px;
  background: var(--surface-bg-color);
}

.message-list {
  padding: 16px;
  padding-top: 21px;
  min-height: 100%;
}

.empty-messages {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  background: rgb(var(--container-bg-color));
}

.scroll-bottom-btn {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgb(var(--container-bg-color));
  padding: 8px 16px;
  border-radius: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
}

/* 举报消息弹窗 */
.report-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.report-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.report-label {
  font-size: 12.5px;
  color: var(--text-3, #909399);
}

.context-menu {
  position: fixed;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  min-width: 120px;
}

.context-menu-item {
  padding: 8px 16px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.2s;
}

.context-menu-item:hover {
  background: var(--hover-bg-color);
}

/* 与 SessionList 的上下文菜单同一套危险操作口径 */
.context-menu-item.danger {
  color: #ff4d4f;
}

.context-menu-item.danger:hover {
  background: #fff1f0;
}

.multi-select-toolbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.typing-hint {
  flex-shrink: 0;
  padding: 4px 16px 8px;
  font-size: 12px;
  color: rgb(var(--primary-color));
  line-height: 1.4;
}

:deep(.msg-locate-flash) {
  animation: msg-locate-flash 1.4s ease;
}

@keyframes msg-locate-flash {
  0%,
  100% {
    background-color: transparent;
  }
  30%,
  60% {
    background-color: rgba(24, 144, 255, 0.12);
  }
}
</style>

<!--
 合并转发详情弹层等与气泡共用类名。
     20261124-chenweihua：去掉重复引入（同一样式块此前写了两次）；本文件无 scoped，
     类名必须保持唯一（如 msg-file-content），避免污染其它页面同名类 
-->
<style lang="scss" src="./message-list-item.scss"></style>

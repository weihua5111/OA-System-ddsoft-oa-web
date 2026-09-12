<script setup lang="ts">
/**
 * FlowEngine IM 消息区域组件
 * 完整实现：消息展示、已读回执、发送状态、Rich Content、系统消息类型
 * 与j前端 content.vue 100% 对齐
 * @author chenweihua
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { NButton, NImage, NImagePreview, NModal, NPopover, NScrollbar, NSpace, NTag } from 'naive-ui';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getLocale } from '@/utils/format';
import { getDefaultAvatarBySex, normalizeSexValue } from '@/utils/avatar';
import { openFilePreview } from '@/components/file-viewer';
import type { Message } from '../types/im';
import { resolveImStaticUrl } from '../utils/media-url';
import { sortImMessagesChronological } from '../utils/message-normalize';
import { getCurrentUserId, getCurrentUserName, getSsoUser } from '../utils/user-cache';
import ImEmpty from './ImEmpty.vue';
import VideoMessage from './VideoMessage.vue';
import VoiceMessage from './VoiceMessage.vue';
// P0-1: 新增消息状态相关组件
import MessageStatusIcon from './MessageStatusIcon.vue';
import MessageWithdrawButton from './MessageWithdrawButton.vue';
import MessageReadReceipt from './MessageReadReceipt.vue';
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
  // 关键：keyOf 必须和 v-for :key 完全一致（msg.msgId || msg.cid || msg.id || '' 的 fallback 路径），
  // 否则这里"已去重"但 v-for 那边仍会算出同样的 key，出现重复警告。
  // 20260911：再按时间升序，保证与另一端浏览器完全一致的渲染顺序。
  const seen = new Set<string>();
  const result: any[] = [];
  for (const m of msgs) {
    const key = String(m?.msgId || m?.cid || m?.id || '');
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    result.push(m);
  }
  return sortImMessagesChronological(result);
});

const currentUserId = computed(() => getCurrentUserId());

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
    } catch {}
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
    } catch {}
  }
  return '';
});

const messageContainerRef = ref<any>(null);
const bottomAnchorRef = ref<HTMLElement | null>(null);
const isAtBottom = ref(true);
const hasMoreHistory = ref(true);
const isLoadingHistory = ref(false);
const newMsgNum = ref(0);
const showNewMsgTip = ref(false);
const contextMenuVisible = ref(false);
const contextMenuPosition = ref({ x: 0, y: 0 });
const contextMenuMessage = ref<Message | null>(null);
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

function isMine(msg: any): boolean {
  if (msg.mine !== undefined) {
    return msg.mine === true || msg.mine === 'true' || msg.mine === 1;
  }
  const fromId = msg.fromid || msg.fromId || '';
  return fromId === currentUserId.value;
}

function getContentType(msg: any): string {
  const raw = msg.contentType ?? msg.mtype ?? msg.type ?? msg.msgType ?? 'TEXT';
  const value = String(raw).trim().toUpperCase();

  // 合并转发消息特殊处理
  if (value === 'MERGE_FORWARD') return 'MERGE_FORWARD';

  // 兼容后端数字类型：0-文本 1-图片 2-文件 3-语音 4-视频
  if (value === '0') return 'TEXT';
  if (value === '1') return 'IMAGE';
  if (value === '2') return 'FILE';
  if (value === '3') return 'VOICE';
  if (value === '4') return 'VIDEO';

  if (value === 'TEXT' || value === 'IMAGE' || value === 'FILE' || value === 'VOICE' || value === 'VIDEO') {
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

function getSenderName(msg: any): string {
  if (isMine(msg)) return '';
  // Try from message fields first
  const name = msg.fromusername || msg.fromUserName || msg.username || '';
  if (name) return name;

  // Fallback: try from user profile cache using fromId
  const fromId = msg?.fromid || msg?.fromId || msg?.userId || msg?.userid;
  if (fromId) {
    const profile = systemDesignStore.getImUserProfileById(fromId);
    if (profile?.name) return profile.name;
    if (profile?.nickName) return profile.nickName;
    if (profile?.userName) return profile.userName;
  }

  return '';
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

/** HTML实体解码 */
function decodeHtmlEntities(text: string): string {
  if (!text) return text;
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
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
  const content = reply?.content == null ? '' : String(reply.content);
  return content || '[消息]';
}

function getReplyPreview(msg: any): string {
  return getReplyPreviewByReply(msg?.replyInfo);
}

function getMediaUrl(msg: any): string {
  const raw = msg?.fileUrl ?? msg?.url ?? msg?.content ?? msg?.msgContent ?? '';
  if (!raw) return '';
  return resolveImStaticUrl(String(raw));
}

function getAvatarUrl(msg: any): string {
  const fromId = msg?.fromid ?? msg?.fromId ?? msg?.userId ?? msg?.userid ?? msg?.uid;
  const mapped = systemDesignStore.getImUserProfileById(fromId);
  if (mapped?.avatar) return resolveImStaticUrl(mapped.avatar);

  const avatar = msg.avatar || msg.fromAvatar || msg.fromuserPhoto || msg.fromUserPhoto || '';
  if (!avatar) return '';
  return resolveImStaticUrl(avatar);
}

function resolveMessageSex(msg: any): string {
  const directSex = normalizeSexValue(msg);
  if (directSex === '0' || directSex === '1') return directSex;

  const fromId = msg?.fromid ?? msg?.fromId ?? msg?.userId ?? msg?.userid ?? msg?.uid;
  const mapped = systemDesignStore.getImUserProfileById(fromId);
  const mappedSex = normalizeSexValue(mapped);
  if (mappedSex === '0' || mappedSex === '1') return mappedSex;

  const sessionSex = normalizeSexValue(currentSession.value);
  if (sessionSex === '0' || sessionSex === '1') return sessionSex;

  if (fromId !== undefined && fromId !== null && fromId !== '') {
    const allSessions = Array.isArray(systemDesignStore.messageList) ? systemDesignStore.messageList : [];
    const matched = allSessions.find((s: any) => {
      const ids = [s?.toUserId, s?.fromid, s?.fromId, s?.userId, s?.userid, s?.uid, s?.targetUserId];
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
  // Try from message fields first
  let name = msg.fromusername || msg.fromUserName || msg.username || msg.name || '';

  // Fallback: try from user profile cache using fromId
  if (!name) {
    const fromId = msg?.fromid || msg?.fromId || msg?.userId || msg?.userid;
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

function scrollToBottom(smooth = true) {
  nextTick(() => {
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

function handleScroll(e: Event) {
  const target = e.target as HTMLElement;
  const { scrollTop, scrollHeight, clientHeight } = target;
  isAtBottom.value = scrollTop >= scrollHeight - clientHeight - 50;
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
    const lastMsgId = firstMsg?.cid || firstMsg?.msgId || firstMsg?.id;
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

function handleForward(msg: Message) {
  emit('forward', msg);
}

function getMessageSelectId(msg: Message): string {
  return String(msg.msgId || msg.cid || msg.id || '');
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
  navigator.clipboard.writeText(content).then(() => {
    window.$message?.success('复制成功');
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
    const msgId = msg.msgId || msg.cid || msg.id;
    const success = await systemDesignStore.addFavoriteAction({
      msgId,
      sessionId: currentSessionId.value || undefined,
      content: msg.content,
      contentType: msg.contentType
    });
    if (success) {
      window.$message?.success('已收藏');
    }
  } catch (e) {
    console.error('收藏失败:', e);
    window.$message?.error('收藏失败');
  }
  closeContextMenu();
}

async function handleUnfavorite(msg: Message) {
  try {
    const msgId = msg.msgId || msg.cid || msg.id;
    const favoriteItem = systemDesignStore.favoriteList.find(item => item.msgId === msgId);
    if (favoriteItem) {
      const success = await systemDesignStore.removeFavoriteAction({ id: favoriteItem.id });
      if (success) {
        window.$message?.success('已取消收藏');
      }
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
  const msgId = msg.msgId || msg.cid || msg.id;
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
});
</script>

<template>
  <div
    class="message-area"
    :style="{ height }"
    role="button"
    tabindex="0"
    @click="closeContextMenu"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <div v-if="isLoadingHistory" class="loading-history">
      <span>加载中...</span>
    </div>
    <div v-else-if="!hasMoreHistory" class="no-more-history">
      <span>没有更多了</span>
    </div>

    <NScrollbar ref="messageContainerRef" class="message-scrollbar" @scroll="handleScroll">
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

      <div class="message-list">
        <div v-if="messages.length === 0" class="empty-messages">
          <ImEmpty text="暂无消息" />
        </div>

        <!-- 消息项 -->
        <div
          v-for="(msg, index) in displayMessages"
          :key="msg.msgId || msg.cid || msg.id || index"
          class="message-item"
          :class="[{ 'is-mine': isMine(msg), 'is-system': isSystemMessage(msg) }]"
        >
          <!-- 系统消息 -->
          <div v-if="isSystemMessage(msg)" class="system-message">
            <span class="system-message-text">{{ getSystemMessageText(msg) }}</span>
          </div>

          <!-- 对方消息 -->
          <div
            v-else-if="!isMine(msg)"
            class="message-row"
            :class="{ 'is-selecting': showMultiSelect, 'is-selected': isMessageSelected(msg) }"
            role="button"
            tabindex="0"
            @click="handleMessageClick(msg)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div
              v-if="showMultiSelect"
              class="message-select-box"
              role="button"
              tabindex="0"
              @click.stop="toggleMessageSelect(msg)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <input class="message-select-native" type="checkbox" :checked="isMessageSelected(msg)" readonly />
            </div>
            <div class="message-avatar">
              <img :src="getAvatarUrl(msg) || getDefaultAvatarBySexForMessage(msg)" class="avatar-img" alt="" />
            </div>
            <div class="message-content-wrapper">
              <div v-if="currentSessionType === 'group'" class="sender-name">
                {{ getSenderName(msg) }}
              </div>
              <div class="message-bubble" @contextmenu.prevent="showContextMenu($event, msg)">
                <div v-if="msg.replyInfo" class="reply-quote-stack">
                  <div
                    v-for="(reply, rIndex) in getReplyChain(msg.replyInfo)"
                    :key="`reply-${msg.msgId || msg.cid || msg.id || index}-${rIndex}`"
                    class="reply-quote"
                    :class="{ 'nested-reply-quote': rIndex > 0 }"
                  >
                    <div class="reply-quote-user">回复 {{ reply.username || '某人' }}</div>
                    <div class="reply-quote-content">
                      <template v-if="isReplyImage(reply)">
                        <NImage :src="getReplyMediaUrlByReply(reply)" width="120" object-fit="cover" />
                      </template>
                      <template v-else-if="isReplyFile(reply)">
                        <div
                          class="reply-file-inline"
                          role="button"
                          tabindex="0"
                          @click.stop="
                            handleFilePreviewFromParts(
                              getReplyMediaUrlByReply(reply) || reply?.content || reply?.fileUrl || '',
                              getReplyFileNameByReply(reply)
                            )
                          "
                          @keydown.enter.prevent="$event.currentTarget?.click()"
                          @keydown.space.prevent="$event.currentTarget?.click()"
                        >
                          <div class="file-icon">
                            <img :src="getFileIcon(getReplyFileNameByReply(reply))" alt="file" />
                          </div>
                          <div class="file-info">
                            <div class="file-name">{{ getReplyFileNameByReply(reply) }}</div>
                          </div>
                        </div>
                      </template>
                      <template v-else>
                        {{ getReplyPreviewByReply(reply) }}
                      </template>
                    </div>
                  </div>
                </div>
                <template v-if="isMergeForwardMessage(msg)">
                  <div
                    class="merge-forward-card"
                    role="button"
                    tabindex="0"
                    @click.stop="openMergeForwardDetail(getMergeForwardPayload(msg))"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <div class="merge-forward-title">{{ getMergeForwardTitle(getMergeForwardPayload(msg)) }}</div>
                    <div class="merge-forward-list">
                      <div
                        v-for="(item, itemIndex) in getMergeForwardPayload(msg)?.items.slice(0, 4)"
                        :key="`merge-other-${msg.msgId || msg.cid || msg.id || index}-${itemIndex}`"
                        class="merge-forward-item"
                      >
                        <span class="merge-forward-time">{{ formatMergeForwardItemTime(item.time) }}</span>
                        <span class="merge-forward-sender">{{ item.sender || '消息' }}：</span>
                        <span class="merge-forward-text">{{ getMergeForwardPreviewText(item) }}</span>
                      </div>
                    </div>
                    <div class="merge-forward-foot">
                      共 {{ getMergeForwardPayload(msg)?.items.length || 0 }} 条聊天记录
                    </div>
                  </div>
                </template>
                <div
                  v-else-if="getContentType(msg) === 'TEXT'"
                  class="text-content"
                  v-html="renderTextContent(getMessageText(msg))"
                />
                <div v-else-if="getContentType(msg) === 'IMAGE'" class="image-content">
                  <NImage
                    v-if="msg.fileStatus !== 'sending' && getMediaUrl(msg)"
                    :src="getMediaUrl(msg)"
                    width="200"
                    object-fit="cover"
                  />
                  <!-- 上传中显示进度 -->
                  <div v-else-if="msg.fileStatus === 'sending'" class="image-uploading">
                    <i class="i-carbon-in-progress text-2xl" />
                    <span>{{ msg.parcent || 0 }}%</span>
                  </div>
                  <!--
 20260901-修复【图片消息发出后是空白蓝块】：
                       url 为空（后端未返回 fileUrl/url，或本地预览失败）时降级展示一个明显的"图片不可用"占位。
                       避免气泡只显示纯色块让用户看不出消息已发出去。 
-->
                  <div v-else class="image-failed">图片不可用</div>
                </div>
                <div
                  v-else-if="getContentType(msg) === 'FILE'"
                  class="file-content"
                  role="button"
                  tabindex="0"
                  :data-file-href="getRawFileHref(msg)"
                  :data-file-name="msg.fileName || getFileNameFromPath(getRawFileHref(msg)) || '文件'"
                  :data-file-size="getMessageFileSize(msg) || undefined"
                  @click.stop="handleFilePreview(msg)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div v-if="msg.fileStatus === 'sending'" class="file-uploading">
                    <div class="file-icon">
                      <img :src="getFileIcon(msg.fileName || '')" alt="file" />
                    </div>
                    <div class="file-info">
                      <div class="file-name">{{ msg.fileName || '文件' }}</div>
                      <div class="upload-progress">{{ msg.parcent || 0 }}%</div>
                    </div>
                  </div>
                  <template v-else>
                    <div class="file-icon">
                      <img :src="getFileIcon(msg.fileName || getFileNameFromPath(msg.content) || '')" alt="file" />
                    </div>
                    <div class="file-info">
                      <div class="file-name">{{ msg.fileName || getFileNameFromPath(msg.content) || '文件' }}</div>
                      <div class="file-size">{{ formatFileSize(getMessageFileSize(msg)) }}</div>
                    </div>
                  </template>
                </div>
                <div v-else class="text-content">{{ getMessageText(msg) }}</div>
              </div>
              <div class="message-time">{{ formatTime(msg.timestamp || msg.sendTime || msg.date) }}</div>
              <!-- P0-1: 对方消息已读回执组件 -->
              <MessageReadReceipt
                v-if="!msg.mine"
                :message="msg"
                :is-group="currentSessionType === 'group'"
                :show-detail="false"
              />
            </div>
          </div>

          <!-- 我的消息 -->
          <div
            v-else
            class="message-row mine"
            :class="{ 'is-selecting': showMultiSelect, 'is-selected': isMessageSelected(msg) }"
            role="button"
            tabindex="0"
            @click="handleMessageClick(msg)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div
              v-if="showMultiSelect"
              class="message-select-box"
              role="button"
              tabindex="0"
              @click.stop="toggleMessageSelect(msg)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <input class="message-select-native" type="checkbox" :checked="isMessageSelected(msg)" readonly />
            </div>
            <div class="message-content-wrapper">
              <div v-if="currentSessionType === 'group'" class="sender-name mine-name">
                {{ getSenderName(msg) }}
              </div>
              <div class="message-bubble mine-bubble" @contextmenu.prevent="showContextMenu($event, msg)">
                <div v-if="msg.replyInfo" class="reply-quote-stack mine-reply-quote">
                  <div
                    v-for="(reply, rIndex) in getReplyChain(msg.replyInfo)"
                    :key="`mine-reply-${msg.msgId || msg.cid || msg.id || index}-${rIndex}`"
                    class="reply-quote"
                    :class="{ 'nested-reply-quote': rIndex > 0 }"
                  >
                    <div class="reply-quote-user">回复 {{ reply.username || '某人' }}</div>
                    <div class="reply-quote-content">
                      <template v-if="isReplyImage(reply)">
                        <NImage :src="getReplyMediaUrlByReply(reply)" width="120" object-fit="cover" />
                      </template>
                      <template v-else-if="isReplyFile(reply)">
                        <div
                          class="reply-file-inline"
                          role="button"
                          tabindex="0"
                          @click.stop="
                            handleFilePreviewFromParts(
                              getReplyMediaUrlByReply(reply) || reply?.content || reply?.fileUrl || '',
                              getReplyFileNameByReply(reply)
                            )
                          "
                          @keydown.enter.prevent="$event.currentTarget?.click()"
                          @keydown.space.prevent="$event.currentTarget?.click()"
                        >
                          <div class="file-icon">
                            <img :src="getFileIcon(getReplyFileNameByReply(reply))" alt="file" />
                          </div>
                          <div class="file-info">
                            <div class="file-name">{{ getReplyFileNameByReply(reply) }}</div>
                          </div>
                        </div>
                      </template>
                      <template v-else>
                        {{ getReplyPreviewByReply(reply) }}
                      </template>
                    </div>
                  </div>
                </div>
                <template v-if="isMergeForwardMessage(msg)">
                  <div
                    class="merge-forward-card mine-merge-forward-card"
                    role="button"
                    tabindex="0"
                    @click.stop="openMergeForwardDetail(getMergeForwardPayload(msg))"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <div class="merge-forward-title">{{ getMergeForwardTitle(getMergeForwardPayload(msg)) }}</div>
                    <div class="merge-forward-list">
                      <div
                        v-for="(item, itemIndex) in getMergeForwardPayload(msg)?.items.slice(0, 4)"
                        :key="`merge-mine-${msg.msgId || msg.cid || msg.id || index}-${itemIndex}`"
                        class="merge-forward-item"
                      >
                        <span class="merge-forward-time">{{ formatMergeForwardItemTime(item.time) }}</span>
                        <span class="merge-forward-sender">{{ item.sender || '消息' }}：</span>
                        <span class="merge-forward-text">{{ getMergeForwardPreviewText(item) }}</span>
                      </div>
                    </div>
                    <div class="merge-forward-foot">
                      共 {{ getMergeForwardPayload(msg)?.items.length || 0 }} 条聊天记录
                    </div>
                  </div>
                </template>
                <div
                  v-else-if="getContentType(msg) === 'TEXT'"
                  class="text-content mine-text"
                  v-html="renderTextContent(getMessageText(msg))"
                />
                <div v-else-if="getContentType(msg) === 'IMAGE'" class="image-content">
                  <NImage
                    v-if="msg.fileStatus !== 'sending' && getMediaUrl(msg)"
                    :src="getMediaUrl(msg)"
                    width="200"
                    object-fit="cover"
                  />
                  <!-- 上传中显示进度 -->
                  <div v-else-if="msg.fileStatus === 'sending'" class="image-uploading">
                    <i class="i-carbon-in-progress text-2xl" />
                    <span>{{ msg.parcent || 0 }}%</span>
                  </div>
                  <!--
 20260901-修复【图片消息发出后是空白蓝块】：
                       url 为空（后端未返回 fileUrl/url，或本地预览失败）时降级展示一个明显的"图片不可用"占位。
                       避免气泡只显示纯色块让用户看不出消息已发出去。 
-->
                  <div v-else class="image-failed">图片不可用</div>
                </div>
                <div
                  v-else-if="getContentType(msg) === 'FILE'"
                  class="file-content"
                  role="button"
                  tabindex="0"
                  :data-file-href="getRawFileHref(msg)"
                  :data-file-name="msg.fileName || getFileNameFromPath(getRawFileHref(msg)) || '文件'"
                  :data-file-size="getMessageFileSize(msg) || undefined"
                  @click.stop="handleFilePreview(msg)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div v-if="msg.fileStatus === 'sending'" class="file-uploading">
                    <div class="file-icon">
                      <img :src="getFileIcon(msg.fileName || '')" alt="file" />
                    </div>
                    <div class="file-info">
                      <div class="file-name">{{ msg.fileName || '文件' }}</div>
                      <div class="upload-progress">{{ msg.parcent || 0 }}%</div>
                    </div>
                  </div>
                  <template v-else>
                    <div class="file-icon">
                      <img :src="getFileIcon(msg.fileName || getFileNameFromPath(msg.content) || '')" alt="file" />
                    </div>
                    <div class="file-info">
                      <div class="file-name">{{ msg.fileName || getFileNameFromPath(msg.content) || '文件' }}</div>
                      <div class="file-size">{{ formatFileSize(getMessageFileSize(msg)) }}</div>
                    </div>
                  </template>
                </div>
                <div v-else class="text-content mine-text">{{ getMessageText(msg) }}</div>
              </div>
              <div class="message-time mine-time">{{ formatTime(msg.timestamp || msg.sendTime || msg.date) }}</div>
              <!-- P0-1: 新增消息状态图标组件 -->
              <div class="message-status">
                <MessageStatusIcon
                  :status="msg.detailStatus"
                  :is-group="currentSessionType === 'group'"
                  :read-state="msg.readState"
                />
                <!-- P0-1: 新增已读回执组件 -->
                <MessageReadReceipt
                  v-if="msg.mine"
                  :message="msg"
                  :is-group="currentSessionType === 'group'"
                  :show-detail="true"
                />
              </div>
              <!-- P0-1: 新增撤回按钮组件 -->
              <MessageWithdrawButton
                v-if="msg.mine"
                :message="msg"
                :show="true"
                @withdraw="handleMessageWithdraw"
                @withdraw-success="handleWithdrawSuccess"
                @withdraw-failed="handleWithdrawFailed"
              />
            </div>
            <div class="message-avatar">
              <img :src="currentUserAvatar || getMyDefaultAvatar()" class="avatar-img" alt="" />
            </div>
          </div>
        </div>
        <div ref="bottomAnchorRef" style="height: 1px" />
      </div>
    </NScrollbar>

    <div
      v-if="!isAtBottom && showNewMsgTip"
      class="scroll-bottom-btn"
      role="button"
      tabindex="0"
      @click="scrollToBottom()"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <i class="i-carbon-arrow-down" />
      {{ newMsgNum > 0 ? `${newMsgNum} 条新消息` : '回到底部' }}
    </div>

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
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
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
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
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
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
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
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        多选
      </div>
      <div
        v-if="isMine(contextMenuMessage!)"
        class="context-menu-item"
        role="button"
        tabindex="0"
        @click="
          handleRecall(contextMenuMessage!);
          closeContextMenu();
        "
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        撤回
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
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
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

.message-item {
  /* 浏览器原生跳过屏外渲染，混排气泡下比固定行高虚拟列表更稳 */
  content-visibility: auto;
  contain-intrinsic-size: auto 96px;
}

.system-message {
  text-align: center;
  padding: 8px 0;
  color: var(--text-3);
  font-size: 12px;
}

.message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 16px;
}

.message-row.is-selecting {
  cursor: pointer;
}

.message-row.is-selecting .message-bubble {
  transition:
    box-shadow 0.2s,
    outline-color 0.2s;
}

.message-row.is-selected .message-bubble {
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.25);
}

.message-select-box {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
}

.message-select-native {
  width: 16px;
  height: 16px;
  accent-color: #1890ff;
  cursor: pointer;
}

.message-select-icon {
  font-size: 18px;
  color: var(--text-3);
}

.message-select-icon.checked {
  color: #1890ff;
}

.message-row.mine {
  flex-direction: row-reverse !important;
  justify-content: flex-start;
}

.message-row.mine .message-avatar {
  order: 1;
}

.message-row.mine .message-content-wrapper {
  order: 2;
}

.message-avatar {
  flex-shrink: 0;
}

.message-content-wrapper {
  display: flex;
  flex-direction: column;
  max-width: 70%;
  gap: 4px;
}

.message-row.mine .message-content-wrapper {
  align-items: flex-end;
}

/* 头像样式 - 圆角矩形（6px），主题色背景，与 n-avatar.bg-primary 风格一致 */
.message-avatar {
  width: 40px;
  height: 40px;
  border-radius: 6px;
  background-color: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
}

.avatar-text {
  font-size: 14px;
  color: #fff;
  font-weight: 500;
}

.avatar-initial {
  font-size: 16px;
}

.sender-name {
  font-size: 12px;
  color: var(--text-2);
  padding: 0 4px;
}

.sender-name.mine-name {
  text-align: right;
}

.message-bubble {
  background: rgb(var(--container-bg-color));
  padding: 9px 12px;
  border-radius: 6px;
  position: relative;
  word-break: break-word;
  white-space: pre-wrap;
  max-width: 100%;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  line-height: 1.45;
}
/* 对方气泡左侧尖角（仿企业微信） */
.message-row:not(.mine) .message-bubble::before {
  content: '';
  position: absolute;
  top: 12px;
  left: -5px;
  width: 0;
  height: 0;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  border-right: 5px solid #fff;
}

.message-bubble.mine-bubble {
  background: rgb(var(--primary-color));
  word-break: break-word;
  white-space: pre-wrap;
  max-width: 100%;
  border-radius: 6px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
/* 己方气泡右侧尖角（仿企业微信） */
.message-bubble.mine-bubble::before {
  content: '';
  position: absolute;
  top: 12px;
  right: -5px;
  width: 0;
  height: 0;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  border-left: 5px solid rgb(var(--primary-color));
}

.text-content {
  font-size: 14px;
  line-height: 1.5;
}

/* 长期方案：按气泡上下文定义颜色，避免全局样式串色 */
.message-row:not(.mine) .message-bubble .text-content {
  color: var(--text-1);
}

.message-row.mine .message-bubble.mine-bubble .text-content,
.message-row.mine .message-bubble.mine-bubble .text-content.mine-text {
  color: #fff;
}

.message-row .message-bubble .file-name {
  color: var(--text-1);
}

.reply-quote-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 8px;
}

.reply-quote {
  margin-bottom: 0;
  padding: 6px 8px;
  border-left: 3px solid #d9d9d9;
  background: var(--fill-2);
  border-radius: 4px;
}

.nested-reply-quote {
  margin-left: 8px;
  border-left-color: #c7c7c7;
  background: var(--fill-3);
}

.mine-reply-quote {
  background: rgba(255, 255, 255, 0.45);
  border-left-color: rgba(0, 0, 0, 0.25);
}

.reply-quote-user {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 2px;
}

.reply-quote-content {
  font-size: 12px;
  color: var(--text-1);
  line-height: 1.4;
  word-break: break-word;
}

.image-content img {
  border-radius: 8px;
  max-width: 300px;
}

/* 20260901-修复：图片消息 url 为空时降级占位，避免气泡内出现纯色空白蓝块 */
.image-failed {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 200px;
  height: 120px;
  background: #f5f5f5;
  border: 1px dashed #d9d9d9;
  border-radius: 8px;
  color: var(--text-3);
  font-size: 13px;
}

.file-content {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 4px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.file-content:hover {
  background: #e6f0ff;
  border-color: #91caff;
}
.file-content:hover .file-name {
  color: #0958d9;
}

.file-icon {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.file-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.file-name {
  font-size: 13px;
  color: var(--text-1);
  word-break: break-all;
}

.file-size {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 2px;
}

.image-uploading,
.file-uploading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 20px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 8px;
  min-width: 100px;
  min-height: 80px;
}

.upload-progress {
  font-size: 12px;
  color: #1890ff;
}

.message-time {
  font-size: 11px;
  color: var(--text-3);
  padding: 0 4px;
}

.message-status {
  font-size: 12px;
  color: var(--text-3);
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

.merge-forward-card {
  width: 260px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
  padding: 10px 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.merge-forward-card:hover {
  border-color: #d7dbe2;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.mine-merge-forward-card {
  background: rgba(255, 255, 255, 0.92);
}

.merge-forward-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 6px;
}

.merge-forward-list {
  border-top: 1px solid var(--line-color);
  border-bottom: 1px solid var(--line-color);
  padding: 6px 0;
}

.merge-forward-item {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-2);
  display: flex;
}

.merge-forward-time {
  color: var(--text-3);
  margin-right: 6px;
  flex-shrink: 0;
}

.merge-forward-sender {
  color: #444;
  flex-shrink: 0;
}

.merge-forward-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.merge-forward-foot {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}

.select-count {
  font-size: 13px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.merge-forward-detail-body {
  max-height: 56vh;
  overflow: auto;
  padding-right: 4px;
}

.merge-forward-detail-item {
  padding: 10px 0;
  border-bottom: 1px solid var(--line-color);
}

.merge-forward-detail-item:last-child {
  border-bottom: none;
}

.merge-forward-detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.merge-forward-detail-sender {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.merge-forward-detail-time {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

.merge-forward-detail-content {
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-2);
  word-break: break-word;
}

.merge-forward-image {
  margin-top: 8px;
}

.merge-forward-image img {
  cursor: pointer;
  transition: opacity 0.2s;
}

.merge-forward-image img:hover {
  opacity: 0.8;
}

.merge-forward-file {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  margin-top: 8px;
  transition: background 0.2s;
}

.merge-forward-file:hover {
  background: var(--hover-bg-color);
}

.merge-forward-file-icon {
  font-size: 28px;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.merge-forward-file-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.merge-forward-file-info {
  flex: 1;
  min-width: 0;
}

.merge-forward-file-name {
  font-size: 13px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.merge-forward-file-hint {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 2px;
}

.merge-forward-video {
  margin-top: 8px;
}

.merge-forward-voice {
  margin-top: 8px;
}

.merge-forward-placeholder {
  color: var(--text-3);
  font-style: italic;
}
</style>

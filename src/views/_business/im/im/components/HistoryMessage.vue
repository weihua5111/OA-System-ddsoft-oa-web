<script setup lang="ts">
/**
 * FlowEngine IM 聊天记录弹窗组件
 * 完整实现：全部/图片/文件三Tab，时间筛选，关键字搜索，分页
 * 与j前端 historyMessage.vue 100% 对齐
 * @author chenweihua
 */
import { computed, nextTick, ref, watch } from 'vue';
import { NButton, NDatePicker, NImage, NInput, NModal, NPagination, NSpin, NTabPane, NTabs } from 'naive-ui';
import { request } from '@/service/request';
import { searchMessages, unwrapMessageSearchPage } from '@/service/api/im-message';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { getDefaultAvatarBySex, normalizeSexValue } from '@/utils/avatar';
import { openFilePreview } from '@/components/file-viewer';
import { getImFileNameFromPath, looksLikeDurationOnly } from '../utils/message-normalize';
import { messageFromId, messageKey, sessionPeerId } from '../utils/im-ids';
import { resolveImStaticUrl } from '../utils/media-url';
import { getCurrentUserId } from '../utils/user-cache';
import ImEmpty from './ImEmpty.vue';
// IM模块样式
import '../styles/im-module.scss';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  sessionName: '',
  sessionId: '',
  sessionType: 'friend'
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
  (e: 'jump-to-message', data: { sessionId: string; sessionType: string; msgId: string; peerId?: string }): void;
}>();

// 调试开关：生产环境设为false，开发环境可设为true
const HISTORY_DEBUG = import.meta.env.DEV && localStorage.getItem('historyDebug') === '1';

function historyLog(...args: any[]) {
  if (HISTORY_DEBUG) console.log(...args);
}

function historyError(...args: any[]) {
  if (HISTORY_DEBUG) console.error(...args);
}

interface Props {
  visible: boolean;
  /** 会话名称 */
  sessionName?: string;
  /** 会话ID */
  sessionId?: string;
  /** 会话类型 */
  sessionType?: 'friend' | 'group';
}

// ========== 响应式数据 ==========

/** 弹窗显示状态 */
const show = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

/** 当前Tab */
const activeTab = ref('1');

/** 搜索关键字 */
const searchKeyword = ref('');

/** 日期范围 */
const dateRange = ref<[number, number] | null>(null);

/** 加载状态 */
const loading = ref(false);

/** 历史消息列表 */
const historyList = ref<any[]>([]);

/** 分页 */
const pageNo = ref(1);
const pageSize = ref(30);
const total = ref(0);

/** 当前用户ID */
const currentUserId = computed(() => getCurrentUserId());

/** System Design Store - 用于获取用户头像和性别 */
const systemDesignStore = useSystemDesignStore();

// ========== 计算属性 ==========

/** 格式化后的消息列表（按日期分组） */
const groupedMessages = computed(() => {
  const groups: Record<string, any[]> = {};
  historyList.value.forEach(msg => {
    const date = formatDate(msg.timestamp || msg.date);
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(msg);
  });
  return Object.entries(groups).map(([date, messages]) => ({
    date,
    messages
  }));
});

/** 当前会话ID - 直接使用 props.sessionId */
const currentSessionId = computed(() => {
  return props.sessionId || '';
});

/** 当前会话类型 */
const currentSessionType = computed(() => {
  return props.sessionType;
});

// ========== 格式化方法 ==========

/** 格式化日期 */
function formatDate(timestamp: string | number | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 格式化时间 */
function formatTime(timestamp: string | number | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

/** 获取头像URL */
function getAvatarUrl(msg: any): string {
  // 优先从 systemDesignStore 获取用户头像（与 MessageArea.vue 一致）
  const fromId = messageFromId(msg);
  const mapped = systemDesignStore.getImUserProfileById(fromId);
  if (mapped?.avatar) return mapped.avatar;

  // 回退到消息字段中的头像
  const avatar = msg.avatar || msg.fromAvatar || msg.fromUserPhoto || msg.userAvatar;
  if (!avatar) return '';
  return resolveImStaticUrl(avatar);
}

/** 从消息对象中提取真实文件字节数（与 MessageArea.vue 一致） */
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

/** 格式化文件大小（与 MessageArea.vue 一致） */
function formatFileSize(bytes: string | number): string {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) return '未知大小';
  if (size === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  return `${(size / 1024 ** i).toFixed(2)} ${units[i]}`;
}

/** 异步获取文件大小（通过 HEAD 请求） */
const resolvingFileSizeSet = new Set<string>();
async function resolveFileSizeByUrl(msg: any) {
  const fileUrl = msg._parsed?.url;
  if (!fileUrl || resolvingFileSizeSet.has(fileUrl)) return;

  const currentSize = Number(getMessageFileSize(msg));
  if (Number.isFinite(currentSize) && currentSize > 0) return;

  resolvingFileSizeSet.add(fileUrl);
  try {
    const response = await fetch(fileUrl, { method: 'HEAD' });
    const contentLength = response.headers.get('content-length');
    const resolvedSize = Number(contentLength);
    if (Number.isFinite(resolvedSize) && resolvedSize > 0) {
      msg.fileSize = resolvedSize;
    }
  } catch (error) {
    // 忽略错误
  } finally {
    resolvingFileSizeSet.delete(fileUrl);
  }
}

/** 同步文件消息大小（与 MessageArea.vue 一致） */
function syncFileMessageSize(messages: any[]) {
  messages.forEach(msg => {
    const contentType = String(msg.contentType || msg.mtype || msg.type || '').toUpperCase();
    if (contentType !== 'FILE' && contentType !== '2') return;
    const size = Number(getMessageFileSize(msg));
    if (Number.isFinite(size) && size > 0) return;
    resolveFileSizeByUrl(msg);
  });
}

/** 获取文件图标 */
function getFileIcon(fileName: string): string {
  if (!fileName) return '/icons/file-types/default.svg';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const iconMap: Record<string, string> = {
    pdf: '/icons/file-types/pdf.svg',
    doc: '/icons/file-types/word.svg',
    docx: '/icons/file-types/word.svg',
    xls: '/icons/file-types/excel.svg',
    xlsx: '/icons/file-types/excel.svg',
    ppt: '/icons/file-types/ppt.svg',
    pptx: '/icons/file-types/ppt.svg',
    zip: '/icons/file-types/zip.svg',
    rar: '/icons/file-types/zip.svg',
    '7z': '/icons/file-types/zip.svg',
    tar: '/icons/file-types/zip.svg',
    gz: '/icons/file-types/zip.svg',
    txt: '/icons/file-types/txt.svg',
    md: '/icons/file-types/txt.svg',
    jpg: '/icons/file-types/image.svg',
    jpeg: '/icons/file-types/image.svg',
    png: '/icons/file-types/image.svg',
    gif: '/icons/file-types/image.svg',
    bmp: '/icons/file-types/image.svg',
    svg: '/icons/file-types/image.svg',
    webp: '/icons/file-types/image.svg',
    mp3: '/icons/file-types/image.svg', // 无 music 图标，用 image 替代
    mp4: '/icons/file-types/image.svg', // 无 video 图标，用 image 替代
    avi: '/icons/file-types/image.svg',
    mov: '/icons/file-types/image.svg'
  };
  return iconMap[ext] || '/icons/file-types/default.svg';
}

/** 是否是自己发送的 */
function isMine(msg: any): boolean {
  if (msg.mine !== undefined) {
    return msg.mine === true || msg.mine === 'true' || msg.mine === 1;
  }
  const fromId = messageFromId(msg);
  return fromId === currentUserId.value;
}

/** 解析消息发送者的性别 */
function resolveMessageSex(msg: any): string {
  const directSex = normalizeSexValue(msg);
  if (directSex === '0' || directSex === '1') return directSex;

  // 尝试从 systemDesignStore 获取（与 MessageArea.vue 一致）
  const fromId = messageFromId(msg);
  if (fromId !== undefined && fromId !== null && fromId !== '') {
    const mapped = systemDesignStore.getImUserProfileById(fromId);
    const mappedSex = normalizeSexValue(mapped);
    if (mappedSex === '0' || mappedSex === '1') return mappedSex;

    // 尝试从消息字段获取（直接用 0=女, 1=男）
    const numericCandidates = [msg?.toUserSex, msg?.fromSex, msg?.fromUserSex];
    for (const candidate of numericCandidates) {
      const normalized = normalizeNumericSex(candidate);
      if (normalized === '0' || normalized === '1') return normalized;
    }
  }

  return '';
}

/** 规范化数字形式的性别值（0=女, 1=男） */
function normalizeNumericSex(rawSex: unknown): string {
  if (rawSex === null || rawSex === undefined) return '';
  const sexText = String(rawSex).trim();
  if (!sexText) return '';
  if (sexText === '0') return '0';
  if (sexText === '1') return '1';
  return '';
}

/** 根据性别获取默认头像 */
function getDefaultAvatarBySexForMessage(source: any): string {
  return getDefaultAvatarBySex({ sex: resolveMessageSex(source) });
}

/** 头像加载失败兜底：替换为默认头像 */
function onImgError(e: Event, msg: any) {
  const target = e.target as HTMLImageElement;
  if (target) target.src = getDefaultAvatarBySexForMessage(msg);
}

/** 合并转发相关常量 */
const MERGE_FORWARD_PREFIX = '[MERGE_FORWARD]';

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
  if (jsonText.startsWith(MERGE_FORWARD_PREFIX)) {
    jsonText = jsonText.slice(MERGE_FORWARD_PREFIX.length).trim();
  }
  if (!jsonText) return null;

  // 移除常见的无效字符：BOM、null字节、控制字符等
  jsonText = jsonText
    .replace(/[\uFEFF\uFFFE\u200B\u200C\u200D\u2060]/g, '') // 移除 BOM、零宽字符等
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); // 移除控制字符

  if (!jsonText) return null;

  // 解码 HTML 实体 (如 &#34; -> ")
  jsonText = decodeHtmlEntities(jsonText);

  try {
    return JSON.parse(jsonText);
  } catch (e) {
    console.error('[HistoryMessage] 解析合并转发消息失败:', e, '| 原始内容:', jsonText.substring(0, 100));
    return null;
  }
}

/** 获取消息类型（与 MessageArea.vue 的 getContentType 一致） */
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

/** 检测消息是否为合并转发类型（与 MessageArea.vue 一致） */
function isMergeForwardMessage(msg: any): boolean {
  const contentType = getContentType(msg);

  // 1. 直接是 MERGE_FORWARD 类型
  if (contentType === 'MERGE_FORWARD') return true;

  // 2. TEXT 类型但内容以 [MERGE_FORWARD] 开头（旧格式）或 {"title": 开头（新格式）
  if (contentType === 'TEXT') {
    // 尝试多个可能的字段名
    const raw = msg?.content ?? msg?.msgContent ?? msg?.message ?? msg?.text ?? '';
    const content = raw.trim();
    if (content.startsWith(MERGE_FORWARD_PREFIX)) return true;
    if (content.startsWith('{"title":')) return true;
  }

  return false;
}

/** 获取合并转发 payload（使用缓存避免重复解析） */
function getMergeForwardPayload(msg: any): any | null {
  // 使用消息 ID 作为缓存 key
  const cacheKey = messageKey(msg) || JSON.stringify(msg);
  if (cacheKey && mergeForwardPayloadCache.has(cacheKey)) {
    return mergeForwardPayloadCache.get(cacheKey);
  }

  const contentType = getContentType(msg);

  if (contentType === 'MERGE_FORWARD') {
    const raw = msg?.content ?? msg?.msgContent ?? msg?.message ?? msg?.text ?? '';
    const payload = parseMergeForwardPayload(raw);
    if (cacheKey) mergeForwardPayloadCache.set(cacheKey, payload);
    return payload;
  }

  if (contentType === 'TEXT') {
    const raw = msg?.content ?? msg?.msgContent ?? msg?.message ?? msg?.text ?? '';
    const content = raw.trim();
    if (content.startsWith(MERGE_FORWARD_PREFIX) || content.startsWith('{"title":')) {
      const payload = parseMergeForwardPayload(raw);
      if (cacheKey) mergeForwardPayloadCache.set(cacheKey, payload);
      return payload;
    }
  }

  if (cacheKey) mergeForwardPayloadCache.set(cacheKey, null);
  return null;
}

/** 获取合并转发消息的标题 */
function getMergeForwardTitle(payload: any): string {
  if (!payload) return '聊天记录';
  return payload.title || '聊天记录';
}

/** 获取合并转发预览文本（与 MessageArea.vue 一致） */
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

/** 格式化合并转发消息时间 */
function formatMergeForwardItemTime(time?: string | number): string {
  if (!time) return '';
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** 合并转发详情弹窗状态 */
const mergeDetailVisible = ref(false);
const mergeDetailPayload = ref<any>(null);

/** 合并转发 payload 缓存（避免重复解析） */
const mergeForwardPayloadCache = new Map<string, any>();

/** 打开合并转发详情 */
function openMergeForwardDetail(payload: any) {
  if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) return;
  mergeDetailPayload.value = payload;
  mergeDetailVisible.value = true;
}

/** 关闭合并转发详情 */
function closeMergeForwardDetail() {
  mergeDetailVisible.value = false;
}

/** 下载合并转发文件 */
function downloadMergeForwardFile(item: any) {
  if (!item?.fileUrl) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const url = getFilePreviewUrl(item.fileUrl);
  const a = document.createElement('a');
  a.href = url;
  a.download = item.fileName || '文件';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** 处理文件预览 URL（统一附件：/im|/files|/upload，禁止拼 /api） */
function getFilePreviewUrl(url: string): string {
  return resolveImStaticUrl(url);
}

/** 通用 URL 归一化（与 MessageArea.getMediaUrl 一致） */
function normalizeMediaUrl(raw: any): string {
  return resolveImStaticUrl(raw == null ? '' : String(raw));
}

/** 获取消息内容 */
function getMessageContent(msg: any): any {
  const contentType = getContentType(msg);
  // 20260901-修复：图片/文件消息的 url 字段要兜底（后端历史接口把 url 放在 fileUrl/url/msgContent/content 都可能）
  const candidates = [msg?.fileUrl, msg?.url, msg?.content, msg?.msgContent, msg?.message, msg?.text];
  let rawUrl = '';
  for (const c of candidates) {
    if (c == null || c === '') continue;
    const s = String(c).trim();
    if (!s) continue;
    if (contentType === 'VOICE' && looksLikeDurationOnly(s)) continue;
    rawUrl = s;
    break;
  }
  const fileName = msg?.fileName ?? msg?.filename ?? getImFileNameFromPath(String(rawUrl)) ?? '文件';

  switch (contentType) {
    case 'IMAGE':
      return { type: 'image', url: normalizeMediaUrl(rawUrl) };
    case 'FILE':
      return {
        type: 'file',
        url: normalizeMediaUrl(rawUrl),
        name: fileName,
        size: formatFileSize(getMessageFileSize(msg))
      };
    case 'VOICE':
      return {
        type: 'voice',
        url: normalizeMediaUrl(rawUrl),
        duration: Number(msg?.duration) > 0 ? Math.round(Number(msg.duration)) : undefined
      };
    case 'VIDEO':
      return {
        type: 'video',
        url: normalizeMediaUrl(rawUrl),
        name: fileName,
        duration: Number(msg?.duration) > 0 ? Math.round(Number(msg.duration)) : undefined
      };
    case 'LOCATION':
      return { type: 'location', content: rawUrl };
    case 'MERGE_FORWARD':
      return { type: 'merge_forward', content: rawUrl };
    case 'DATA':
    case 'article':
      return { type: 'data', content: rawUrl };
    case 'SYS_HELPER':
      return { type: 'sys_helper', content: rawUrl };
    default:
      // 检查是否是合并转发（旧格式：以 {"title": 开头）
      const trimmed = String(rawUrl).trim();
      if (trimmed.startsWith('{"title":')) {
        return { type: 'merge_forward', content: rawUrl };
      }
      return { type: 'text', content: rawUrl };
  }
}

/** 获取消息显示内容（用于文本消息） */
function getTextContent(msg: any): string {
  const content = msg.content || '';
  // 提取纯文本
  return content.replace(/<[^>]+>/g, '').substring(0, 100);
}

// ========== API 请求 ==========

/** 获取聊天记录：有关键字时走服务端搜索，否则用 store 本地过滤 */
async function fetchHistory() {
  loading.value = true;
  try {
    const keyword = searchKeyword.value.trim();
    let filteredData: any[] = [];

    if (keyword && props.sessionId) {
      historyLog('[HistoryMessage] 服务端搜索:', keyword);
      // 搜索 API 要 peer/groupId（会 build session_id），不要传会话表主键 UUID
      const current =
        systemDesignStore.messageList.find(
          (s: any) =>
            String(s.sessionId || '') === String(props.sessionId) ||
            String(s.id || '') === String(props.sessionId) ||
            String(s.toUserId || '') === String(props.sessionId) ||
            String(s.groupId || '') === String(props.sessionId)
        ) || null;
      const peerId = sessionPeerId(current as any) || String(props.sessionId);
      const startTime = dateRange.value ? new Date(dateRange.value[0]).setHours(0, 0, 0, 0) : undefined;
      const endTime = dateRange.value ? new Date(dateRange.value[1]).setHours(23, 59, 59, 999) : undefined;
      const { data: res, error } = await searchMessages({
        keyword,
        toUserId: peerId,
        type: props.sessionType || (current as any)?.type || 'friend',
        startTime,
        endTime,
        page: pageNo.value || 1,
        pageSize: 100
      });
      if (error) throw error;
      const { list } = unwrapMessageSearchPage(res);
      filteredData = [...list];
    } else {
      historyLog('[HistoryMessage] 从 store 获取聊天记录');
      const storeMessages = systemDesignStore.currentSessionMessages || [];
      historyLog('[HistoryMessage] store 中消息数量:', storeMessages.length);
      filteredData = [...storeMessages];

      if (dateRange.value) {
        const startDate = new Date(dateRange.value[0]).setHours(0, 0, 0, 0);
        const endDate = new Date(dateRange.value[1]).setHours(23, 59, 59, 999);
        filteredData = filteredData.filter((item: any) => {
          const msgTime = new Date(item.sendTime || item.timestamp || item.createTime).getTime();
          return msgTime >= startDate && msgTime <= endDate;
        });
      }

      if (keyword) {
        const kw = keyword.toLowerCase();
        filteredData = filteredData.filter((item: any) => {
          const text = (item.content || item.msgContent || item.message || item.text || '').toLowerCase();
          return text.includes(kw);
        });
      }
    }

    // 内容类型筛选
    if (activeTab.value === '2') {
      filteredData = filteredData.filter((item: any) => getContentType(item) === 'IMAGE');
    } else if (activeTab.value === '3') {
      filteredData = filteredData.filter((item: any) => getContentType(item) === 'FILE');
    }

    historyList.value = filteredData.map((item: any) => ({
      ...item,
      _parsed: getMessageContent(item)
    }));
    total.value = filteredData.length;
    nextTick(() => syncFileMessageSize(historyList.value));
  } catch (err: any) {
    historyError('[HistoryMessage] 获取聊天记录失败:', err);
    historyList.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

// ========== 事件处理 ==========

/** 切换 Tab */
function handleTabChange(tab: string) {
  activeTab.value = tab;
  pageNo.value = 1;
  fetchHistory();
}

/** 搜索 */
function handleSearch() {
  pageNo.value = 1;
  fetchHistory();
}

/** 日期范围变化 */
function handleDateChange(value: [number, number] | null) {
  dateRange.value = value;
  pageNo.value = 1;
  fetchHistory();
}

/** 高亮搜索关键字 */
// 聊天正文来自对端，先转义再插 <mark>；关键词同样转义后再匹配，否则原文中的 &lt; 无法被 `<` 命中
function highlightKeyword(text: string, keyword: string): string {
  const safeText = escapeHtml(text || '');
  if (!keyword || !safeText) return safeText;
  const escaped = escapeHtml(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return safeText.replace(regex, '<mark class="search-highlight">$1</mark>');
}

/** 分页变化 */
function handlePageChange(page: number) {
  pageNo.value = page;
  fetchHistory();
}

/** 点击结果：关闭弹窗并跳转到会话中的消息 */
function handleJumpToMessage(msg: any) {
  const msgId = messageKey(msg);
  if (!msgId) return;
  emit('jump-to-message', {
    sessionId: String(props.sessionId || ''),
    sessionType: props.sessionType || 'friend',
    msgId
  });
  show.value = false;
  emit('close');
}

/** 关闭弹窗 */
function handleClose() {
  show.value = false;
  emit('close');
}

function handleFilePreviewOpen(file: any) {
  const raw = String(file?.url || file?.fileUrl || file?.content || '').trim();
  const viewer = resolveImStaticUrl(raw) || raw;
  if (!viewer && !raw) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  openFilePreview({
    fileName: file?.name || file?.fileName || getImFileNameFromPath(raw) || '文件',
    fileHref: raw || viewer,
    viewerUrl: viewer,
    fileSize: file?.fileSize ?? file?.filesize ?? file?.size ?? null
  });
}

/** 下载文件 */
function downloadFile(file: any) {
  if (!file?.url) return;
  const a = document.createElement('a');
  a.href = file.url;
  a.download = file.name || '下载文件';
  a.click();
}

// ========== 监听器 ==========

/** 监听弹窗打开，加载数据 */
watch(
  () => props.visible,
  val => {
    if (val) {
      pageNo.value = 1;
      searchKeyword.value = '';
      dateRange.value = null;
      fetchHistory();
    }
  }
);

/** 监听 Tab 变化，重新加载 */
watch(activeTab, () => {
  if (props.visible) {
    pageNo.value = 1;
    fetchHistory();
  }
});
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    :width="960"
    :mask-closable="false"
    style="max-width: 960px"
    @close="handleClose"
  >
    <template #header>
      <div class="modal-header">
        <span class="modal-title">与 {{ sessionName || '未知' }} 的聊天记录</span>
        <div class="header-toolbar">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索消息内容"
            clearable
            size="small"
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            size="small"
            style="width: 200px"
            @update:value="handleDateChange"
          />
          <NButton type="primary" size="small" @click="handleSearch">
            <i class="i-carbon-search mr-1" />
            搜索
          </NButton>
        </div>
      </div>
    </template>

    <div class="history-container">
      <!-- Tab 切换 -->
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTabPane name="1" tab="全部" />
        <NTabPane name="2" tab="图片" />
        <NTabPane name="3" tab="文件" />
      </NTabs>

      <!-- 消息列表 - 与聊天页面样式一致 -->
      <NSpin :show="loading">
        <NScrollbar v-if="groupedMessages.length > 0" style="max-height: 500px">
          <div class="history-message-list">
            <div v-for="group in groupedMessages" :key="group.date" class="date-group">
              <!-- 日期分隔 -->
              <div class="date-divider">
                <span class="date-label">{{ group.date }}</span>
              </div>

              <!-- 消息行 - 与聊天页面一致 -->
              <div
                v-for="(msg, idx) in group.messages"
                :key="messageKey(msg) || idx"
                class="message-row"
                :class="{ mine: isMine(msg) }"
                role="button"
                tabindex="0"
                title="点击定位到聊天位置"
                @click="handleJumpToMessage(msg)"
                @keydown.enter.prevent="handleJumpToMessage(msg)"
                @keydown.space.prevent="handleJumpToMessage(msg)"
              >
                <!-- 头像 -->
                <div class="message-avatar">
                  <img
                    :src="getAvatarUrl(msg) || getDefaultAvatarBySexForMessage(msg)"
                    class="avatar-img"
                    @error="onImgError($event, msg)"
                  />
                </div>

                <!-- 消息内容 -->
                <div class="message-content-wrapper">
                  <!-- 发送者名称（非自己的消息） -->
                  <div v-if="!isMine(msg)" class="sender-name">
                    {{ msg.fromName || msg.fromUsername || msg.username || msg.fromUserName || '未知用户' }}
                  </div>

                  <!-- 消息气泡 -->
                  <div class="message-bubble" :class="{ 'mine-bubble': isMine(msg) }">
                    <!-- 合并转发消息 - 需要放在文本消息之前，因为合并转发也是 TEXT 类型 -->
                    <template v-if="isMergeForwardMessage(msg)">
                      <div
                        class="merge-forward-card"
                        :class="{ 'mine-merge-forward-card': isMine(msg) }"
                        role="button"
                        tabindex="0"
                        @click.stop="openMergeForwardDetail(getMergeForwardPayload(msg))"
                        @keydown.enter.prevent="$event.currentTarget?.click()"
                        @keydown.space.prevent="$event.currentTarget?.click()"
                      >
                        <div class="merge-forward-title">
                          {{ getMergeForwardTitle(getMergeForwardPayload(msg)) }}
                        </div>
                        <div class="merge-forward-list">
                          <div
                            v-for="(item, itemIndex) in (getMergeForwardPayload(msg)?.items || []).slice(0, 4)"
                            :key="`merge-${messageKey(msg) || idx}-${itemIndex}`"
                            class="merge-forward-item"
                          >
                            <span class="merge-forward-time">{{ formatMergeForwardItemTime(item.time) }}</span>
                            <span class="merge-forward-sender">{{ item.sender || '消息' }}：</span>
                            <span class="merge-forward-text">{{ getMergeForwardPreviewText(item) }}</span>
                          </div>
                        </div>
                        <div class="merge-forward-foot">
                          共 {{ getMergeForwardPayload(msg)?.items?.length || 0 }} 条聊天记录
                        </div>
                      </div>
                    </template>

                    <!-- 图片消息 -->
                    <div v-else-if="msg._parsed?.type === 'image'" class="image-content" @click.stop>
                      <NImage
                        :src="msg._parsed.url"
                        width="200"
                        object-fit="cover"
                        :preview-disabled="false"
                        style="border-radius: 8px"
                      />
                    </div>

                    <!-- 文件消息 -->
                    <div
                      v-else-if="msg._parsed?.type === 'file'"
                      class="file-content"
                      role="button"
                      tabindex="0"
                      @click.stop="handleFilePreviewOpen(msg._parsed)"
                      @keydown.enter.prevent="$event.currentTarget?.click()"
                      @keydown.space.prevent="$event.currentTarget?.click()"
                    >
                      <div class="file-icon">
                        <img :src="getFileIcon(msg._parsed.name || '')" alt="file" />
                      </div>
                      <div class="file-info">
                        <div class="file-name">{{ msg._parsed.name }}</div>
                        <div class="file-size">{{ formatFileSize(getMessageFileSize(msg)) }}</div>
                      </div>
                    </div>

                    <!-- 语音消息 -->
                    <div v-else-if="msg._parsed?.type === 'voice'" class="voice-content">
                      [语音{{ msg._parsed.duration ? ` ${msg._parsed.duration}″` : '' }}]
                    </div>

                    <div v-else-if="msg._parsed?.type === 'video'" class="video-content" @click.stop>
                      <video
                        v-if="msg._parsed.url"
                        :src="msg._parsed.url"
                        controls
                        preload="metadata"
                        style="max-width: 240px; max-height: 180px; border-radius: 8px"
                      />
                      <span v-else>[视频]</span>
                    </div>

                    <div v-else-if="msg._parsed?.type === 'location'" class="location-content">[位置]</div>

                    <!-- 文本消息 -->
                    <div
                      v-else
                      class="text-content"
                      v-html="sanitizeRichTextHtml(msg?.content ?? msg?.msgContent ?? msg?.message ?? msg?.text ?? '')"
                    />
                  </div>

                  <!-- 时间 -->
                  <div class="message-time" :class="{ 'mine-time': isMine(msg) }">
                    {{ formatTime(msg.sendTime || msg.timestamp || msg.date) }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </NScrollbar>

        <!-- 空状态 -->
        <div v-else-if="!loading" class="empty-messages">
          <ImEmpty text="搜索不到任何内容" />
        </div>
      </NSpin>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination-bar">
        <NPagination
          v-model:page="pageNo"
          :page-size="pageSize"
          :total="total"
          :page-sizes="[30, 50, 100]"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>
    </div>

    <!-- 合并转发详情弹窗（传送到 body 避免与外层模态框冲突） -->
    <NModal
      :show="mergeDetailVisible"
      preset="dialog"
      :title="getMergeForwardTitle(mergeDetailPayload)"
      style="width: 560px; max-width: 92vw"
      to="body"
      transform-origin="center"
      @update:show="(v: boolean) => !v && closeMergeForwardDetail()"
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
            @click="handleFilePreviewOpen({ url: item.fileUrl, name: item.fileName || item.text })"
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
          <div v-else class="merge-forward-detail-content" v-html="sanitizeRichTextHtml(highlightKeyword(item.text || '', searchKeyword))" />
        </div>
      </div>
    </NModal>
  </NModal>
</template>

<style scoped>
/* 模态框头部布局 */
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 16px;
}

.modal-title {
  flex-shrink: 0;
  font-weight: 500;
}

/* 头部工具栏 - 在标题行内 */
.header-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.history-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* 消息列表 */
.history-message-list {
  padding: 16px;
}

/* 日期分组 */
.date-group {
  margin-bottom: 8px;
}

/* 日期分隔线 */
.date-divider {
  text-align: center;
  padding: 8px 0;
}

.date-label {
  background: rgba(0, 0, 0, 0.06);
  color: var(--text-3);
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
}

/* 消息行 - 与聊天页面一致 */
.message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 16px;
  cursor: pointer;
}

.message-row.mine {
  flex-direction: row-reverse !important;
}

.message-avatar {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 6px;
  overflow: hidden;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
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

/* 发送者名称 */
.sender-name {
  font-size: 12px;
  color: var(--text-2);
  padding: 0 4px;
}

/* 消息气泡 - 与聊天页面一致 */
.message-bubble {
  background: rgb(var(--container-bg-color));
  padding: 10px 14px;
  border-radius: 8px;
  position: relative;
  word-break: break-word;
  white-space: pre-wrap;
  max-width: 100%;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.message-bubble.mine-bubble {
  background: rgb(var(--primary-color)); /* 己方气泡 = 系统主题色 */
}

.text-content {
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-1);
}

.message-bubble.mine-bubble .text-content {
  color: #111;
}

/* 图片消息 */
.image-content {
  max-width: 200px;
  border-radius: 8px;
  overflow: hidden;
}

/* 文件消息 - 与聊天页面一致 */
.file-content {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 200px;
  max-width: 300px;
  padding: 8px;
  background: var(--fill-2);
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}

.file-content:hover {
  background: var(--fill-3);
}

.file-icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
}

.file-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.file-info {
  flex: 1;
  min-width: 0;
}

.file-name {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

/* 时间 */
.message-time {
  font-size: 11px;
  color: var(--text-3);
  padding: 0 4px;
}

/* 空状态 */
.empty-messages {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 300px;
}

/* 分页 */
.pagination-bar {
  display: flex;
  justify-content: center;
  padding: 16px 0;
  border-top: 1px solid var(--line-color);
}

/* 合并转发卡片样式 - 与 MessageArea.vue 一致 */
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

/* 合并转发详情弹窗样式 */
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
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
}

.merge-forward-file:hover {
  background: var(--hover-bg-color);
}

.merge-forward-file-icon {
  font-size: 28px;
  width: 32px;
  height: 32px;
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

/* 搜索关键字高亮 */
.search-highlight {
  background-color: #ffe58f;
  color: #d48806;
  padding: 0 2px;
  border-radius: 2px;
}
</style>

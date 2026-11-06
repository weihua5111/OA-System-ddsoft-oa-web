/**
 * IM 消息结构化归一（非 LayIM）
 *
 * 约定：
 * - 文本：content = 文本
 * - 图片/文件/音视频：content 与 fileUrl 均为统一附件相对路径（如 /im/yyyy-MM/xxx）
 * - 元数据走独立字段：fileName / fileSize / url
 * - 线协议仅 camelCase：fromId / msgId
 */

import type { ChatType, Message, MessageContentType } from '../types/im';
import { messageKey } from './im-ids';

const MEDIA_TYPES = new Set<string>(['IMAGE', 'FILE', 'VOICE', 'VIDEO']);

export interface ImRealtimePayload {
  type?: string;
  id?: string;
  groupId?: string;
  msgId?: string;
  fromId?: string;
  toUserId?: string;
  msgSourceId?: string;
  username?: string;
  fromName?: string;
  avatar?: string;
  fromAvatar?: string;
  content?: unknown;
  contentType?: string;
  timestamp?: number | string;
  fileUrl?: string;
  url?: string;
  fileName?: string;
  fileSize?: number | string;
  duration?: number | string;
  voiceDuration?: number | string;
  replyInfo?: unknown;
  /** 扁平引用字段（历史/推送偶发无嵌套 replyInfo） */
  replyMsgId?: string;
  replyCid?: string;
  replyContent?: string;
  readState?: number | string;
  isWithdrawn?: string | number | boolean;
  isWithdraw?: string | number | boolean;
  messageId?: string;
  fromUserId?: string;
  /** 20261106-新增：被@用户 ID 列表（群聊） */
  atUserIds?: unknown;
  /** 是否@所有人 */
  atAll?: unknown;
  [key: string]: unknown;
}

/**
 * 20261106-chenweihua：解析提及字段。后端 DTO 是 string[] + boolean，
 * 但历史接口/旧缓存里可能是逗号串或 '1'/'0'，这里统一收口成一个口径，渲染层不再各自猜。
 */
export function resolveMentionFields(payload: ImRealtimePayload): { atUserIds: string[]; atAll: boolean } {
  const raw = payload.atUserIds;
  let atUserIds: string[] = [];
  if (Array.isArray(raw)) {
    atUserIds = raw.map(item => asString(item)).filter(Boolean);
  } else {
    const text = asString(raw);
    if (text)
      atUserIds = text
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
  }
  const atAll = payload.atAll === true || asString(payload.atAll) === '1' || asString(payload.atAll) === 'true';
  return { atUserIds, atAll };
}

function resolveReplyInfo(payload: ImRealtimePayload, withdrawn: boolean): Message['replyInfo'] | undefined {
  if (withdrawn) return undefined;
  const nested = payload.replyInfo;
  if (nested && typeof nested === 'object') {
    const info = nested as Record<string, unknown>;
    const msgId = asString(info.msgId) || asString(info.messageId);
    const content = asString(info.content);
    if (msgId || content) {
      return {
        msgId,
        username: asString(info.username) || asString(info.fromName),
        content,
        contentType: (asString(info.contentType) || 'TEXT') as MessageContentType
      };
    }
  }
  const replyMsgId = asString(payload.replyMsgId) || asString(payload.replyCid);
  const replyContent = asString(payload.replyContent);
  if (!replyMsgId && !replyContent) return undefined;
  return {
    msgId: replyMsgId,
    username: '',
    content: replyContent,
    contentType: 'TEXT' as MessageContentType
  };
}

function resolveReadState(payload: ImRealtimePayload, mine: boolean): 0 | 1 {
  const raw = payload.readState;
  if (raw === 0 || raw === '0') return 0;
  if (raw === 1 || raw === '1') return 1;
  const n = asNumber(raw);
  if (n === 0 || n === 1) return n;
  // 无服务端字段时：对方消息视为已读展示位；己方默认未读（等回执）
  return mine ? 0 : 1;
}

function asString(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

function asNumber(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function fileNameFromPath(path: string): string {
  if (!path) return '';
  const clean = path.split('?')[0].split('#')[0];
  const seg = clean.split('/').pop() || '';
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function normalizeContentType(raw: unknown): MessageContentType {
  const t = asString(raw).toUpperCase();
  if (!t) return 'TEXT';
  if (t === 'ARTICLE') return 'article';
  return t as MessageContentType;
}

function resolveMediaUrl(payload: ImRealtimePayload, content: string, contentType: MessageContentType): string {
  if (!MEDIA_TYPES.has(contentType)) return '';
  const fromFields = asString(payload.fileUrl) || asString(payload.url);
  if (fromFields && !(contentType === 'VOICE' && looksLikeDurationOnly(fromFields))) return fromFields;
  // content 即相对路径；拒绝任何 LayIM 包装串 / 旧客户端把时长塞进 content
  if (!content) return '';
  if (content.startsWith('img[') || content.startsWith('file(')) return '';
  if (contentType === 'VOICE' && looksLikeDurationOnly(content)) return '';
  return content;
}

/** 旧客户端把语音时长（秒）写在 content，形如 "3" / "12.5" */
export function looksLikeDurationOnly(content: string): boolean {
  return /^\d{1,4}(\.\d+)?$/.test(String(content || '').trim());
}

/** P1-4 位置消息载荷 */
export interface ImLocationPayload {
  lat: number;
  lng: number;
  name?: string;
  address?: string;
}

/** 从消息 content / 扁平字段解析位置 */
export function parseImLocationPayload(msg: any): ImLocationPayload | null {
  if (!msg) return null;
  const fromFieldsLat = asNumber(msg.lat ?? msg.locationX ?? msg.latitude);
  const fromFieldsLng = asNumber(msg.lng ?? msg.locationY ?? msg.longitude);
  if (fromFieldsLat != null && fromFieldsLng != null) {
    return {
      lat: fromFieldsLat,
      lng: fromFieldsLng,
      name: asString(msg.locationName || msg.name) || undefined,
      address: asString(msg.address) || undefined
    };
  }
  const raw = asString(msg.content ?? msg.msgContent ?? '');
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw);
    const lat = asNumber(obj?.lat ?? obj?.latitude ?? obj?.locationX);
    const lng = asNumber(obj?.lng ?? obj?.longitude ?? obj?.locationY);
    if (lat == null || lng == null) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return {
      lat,
      lng,
      name: asString(obj?.name || obj?.locationName) || undefined,
      address: asString(obj?.address) || undefined
    };
  } catch {
    return null;
  }
}

/** 序列化位置消息 content */
export function stringifyImLocationPayload(loc: ImLocationPayload): string {
  return JSON.stringify({
    lat: loc.lat,
    lng: loc.lng,
    ...(loc.name ? { name: loc.name } : {}),
    ...(loc.address ? { address: loc.address } : {})
  });
}

function resolveRichContent(content: string, contentType: MessageContentType): string | unknown {
  if (contentType !== 'DATA' && contentType !== 'article' && contentType !== 'SYS_HELPER') {
    return content;
  }
  if (!content) return [];
  try {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

/**
 * 将实时推送 / HTTP DTO 归一为前端 Message。
 * O(1) 字段提取，无正则、无 LayIM 字符串解码。
 */
export function normalizeImMessage(
  payload: ImRealtimePayload,
  options: { currentUserId: string; chatType: ChatType }
): Message | null {
  const msgId = asString(payload.msgId) || asString(payload.messageId);
  if (!msgId) return null;

  const fromId = asString(payload.fromId) || asString(payload.fromUserId);
  const withdrawn =
    asString(payload.isWithdrawn) === '1' ||
    asString(payload.isWithdraw) === '1' ||
    normalizeContentType(payload.contentType) === ('withdraw' as MessageContentType);
  const contentType = withdrawn ? ('withdraw' as MessageContentType) : normalizeContentType(payload.contentType);
  const rawContent = withdrawn ? '[撤回消息]' : asString(payload.content);
  const mediaUrl = withdrawn ? '' : resolveMediaUrl(payload, rawContent, contentType);
  const mine = Boolean(fromId) && fromId === options.currentUserId;

  let peerId = '';
  if (options.chatType === 'group') {
    peerId = asString(payload.groupId) || asString(payload.msgSourceId) || asString(payload.id);
  } else {
    // 单聊：优先用后端权威 toUserId；自己发的消息对方是 toUserId，对方发的消息对方是 fromId
    const dtoTo = asString(payload.toUserId);
    if (mine) {
      peerId = dtoTo || asString(payload.id) || asString(payload.msgSourceId);
    } else {
      peerId = fromId || dtoTo;
    }
  }
  // 历史接口常不带实时推送的 id 字段；缺 peer 时用 fromId 兜底，避免把已落库消息丢掉
  if (!peerId) {
    peerId = fromId || asString(payload.toUserId);
  }
  if (!peerId) return null;

  const ts = asNumber(payload.timestamp) ?? Date.now();
  const fileName = asString(payload.fileName) || (mediaUrl ? fileNameFromPath(mediaUrl) : '');
  const fileSize = asNumber(payload.fileSize);
  const isMedia = MEDIA_TYPES.has(contentType);
  // 媒体消息只用结构化 URL；拒绝 LayIM 包装串回落到 content
  const displayContent = isMedia ? mediaUrl : rawContent;
  const { atUserIds, atAll } = resolveMentionFields(payload);

  const message: Message = {
    msgId,
    fromId,
    fromName: asString(payload.fromName) || asString(payload.username),
    fromAvatar: asString(payload.fromAvatar) || asString(payload.avatar),
    toUserId: peerId,
    msgSourceId: peerId,
    type: options.chatType,
    content: displayContent,
    contentType,
    timestamp: ts,
    readState: resolveReadState(payload, mine),
    msgReceiveType: 0,
    msgSourceType: 1,
    isWithdraw: withdrawn ? '1' : '0',
    mine,
    status: 'ok',
    replyInfo: resolveReplyInfo(payload, withdrawn),
    // 20261106-新增：@提及。撤回后不保留提及语义（内容已被「[撤回消息]」替换，@ 高亮会指向不存在的文本）
    atUserIds: withdrawn ? [] : atUserIds,
    atAll: !withdrawn && atAll,
    // D3：mentionMe 由前端现算——推送体是构建一次群发给全体成员的，服务端不知道当前收件人是谁
    mentionMe:
      !withdrawn && !mine && options.chatType === 'group' && (atAll || atUserIds.includes(options.currentUserId))
  };

  if (mediaUrl) {
    message.fileUrl = mediaUrl;
    message.url = mediaUrl;
  }
  if (fileName) message.fileName = fileName;
  if (fileSize != null) message.fileSize = String(fileSize);

  const duration =
    asNumber(payload.duration) ??
    asNumber(payload.voiceDuration) ??
    (contentType === 'VOICE' && looksLikeDurationOnly(rawContent) ? Math.round(Number(rawContent)) : undefined);
  if (duration != null && duration > 0) {
    message.duration = duration;
  }

  if (contentType === 'LOCATION') {
    const loc = parseImLocationPayload({ ...payload, content: rawContent, contentType });
    if (loc) {
      (message as any).lat = loc.lat;
      (message as any).lng = loc.lng;
      (message as any).locationName = loc.name;
      (message as any).address = loc.address;
    }
  }

  if (contentType === 'DATA' || contentType === 'article' || contentType === 'SYS_HELPER') {
    message.contentArr = resolveRichContent(rawContent, contentType) as Message['contentArr'];
  }

  return message;
}

/** 解析消息时间戳为毫秒（兼容 number / ISO / `yyyy/MM/dd HH:mm:ss`） */
export function getImMessageTimeMs(
  msg: { timestamp?: unknown; sendTime?: unknown; date?: unknown; createTime?: unknown } | null | undefined
): number {
  if (!msg) return 0;
  const raw = msg.timestamp ?? msg.sendTime ?? msg.date ?? msg.createTime;
  if (raw == null || raw === '') return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const asNum = Number(raw);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    // 纯数字字符串（epoch）
    if (/^\d{10,13}$/.test(trimmed) && Number.isFinite(asNum)) {
      return trimmed.length === 10 ? asNum * 1000 : asNum;
    }
    const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(/-/g, '/');
    const parsed = Date.parse(normalized);
    if (Number.isFinite(parsed)) return parsed;
  } else if (Number.isFinite(asNum)) {
    return asNum;
  }
  return 0;
}

/**
 * 按发送时间升序稳定排序（旧→新），两端浏览器渲染顺序一致。
 * 同毫秒用 msgId 二次排序，避免抖动。
 */
export function sortImMessagesChronological<
  T extends { msgId?: unknown; cid?: unknown; id?: unknown; timestamp?: unknown; sendTime?: unknown }
>(messages: T[] | null | undefined): T[] {
  if (!Array.isArray(messages) || messages.length <= 1) return messages ? [...messages] : [];
  return [...messages].sort((a, b) => {
    const ta = getImMessageTimeMs(a);
    const tb = getImMessageTimeMs(b);
    if (ta !== tb) return ta - tb;
    const ka = messageKey(a);
    const kb = messageKey(b);
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return 0;
  });
}

/** 会话列表/通知用的短预览 */
export function getImMessagePreview(msg: Pick<Message, 'content' | 'contentType' | 'fileName'>): string {
  const type = String(msg.contentType || 'TEXT').toUpperCase();
  switch (type) {
    case 'IMAGE':
      return '[图片]';
    case 'FILE':
      return `[文件]${msg.fileName || ''}`.trim();
    case 'VIDEO':
      return '[视频]';
    case 'VOICE':
      return '[语音]';
    case 'LOCATION':
      return '[位置]';
    case 'MERGE_FORWARD':
      return '[聊天记录]';
    default: {
      const text = asString(msg.content);
      return text.length > 80 ? `${text.slice(0, 80)}…` : text || '[消息]';
    }
  }
}

/** 从统一附件路径取文件名（展示用） */
export function getImFileNameFromPath(path?: string | null): string {
  return fileNameFromPath(asString(path));
}

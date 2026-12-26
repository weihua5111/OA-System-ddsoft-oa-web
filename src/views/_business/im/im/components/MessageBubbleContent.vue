<script setup lang="ts">
/**
 * IM 气泡正文（文本/图/文件/语音/视频/合并转发 + 回复引用）
 * 从 MessageArea 抽出，便于后续 VirtualMessageList slot 复用。
 */
import { watch } from 'vue';
import { NImage } from 'naive-ui';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { decodeHtmlEntities } from '@/utils/htmlEntities';
import { openFilePreview } from '@/components/file-viewer';
import type { Message } from '../types/im';
import { resolveImStaticUrl } from '../utils/media-url';
import { ensureRosterForMentions, highlightMentions } from '../utils/im-mention';
import { getCurrentUserId } from '../utils/user-cache';
import { looksLikeDurationOnly } from '../utils/message-normalize';
import LocationMessage from './LocationMessage.vue';
import VideoMessage from './VideoMessage.vue';
import VoiceMessage from './VoiceMessage.vue';

const props = withDefaults(
  defineProps<{
    msg: any;
    isMine?: boolean;
    keyPrefix?: string;
  }>(),
  {
    isMine: false,
    keyPrefix: 'bubble'
  }
);

const emit = defineEmits<{
  (e: 'download', message: Message): void;
  (e: 'openMerge', payload: any): void;
}>();

const MERGE_FORWARD_PREFIX = '[MERGE_FORWARD]';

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

// 消息正文来自对端，v-html 直出等同把脚本执行权交给发送方；
// 先转义再替换表情标记——标记本身是纯文本 emoji，转义不影响匹配
// 提及高亮排在转义之后：姓名同样按转义后的形态匹配，A&B 这类名字也不会漏匹配或注入
function renderTextContent(content: string, msg?: any): string {
  if (!content) return '';
  const escaped = escapeHtml(content).replace(
    /\[emoji\]([^[]*)\[\/emoji\]/g,
    (_m, key) => gifEmojiMap[key] || `[E${key}]`
  );
  if (!msg) return escaped;
  return highlightMentions(escaped, {
    groupId: getGroupIdOfMessage(msg),
    atUserIds: msg.atUserIds,
    atAll: msg.atAll,
    selfId: getCurrentUserId(),
    atAllHitsSelf: msg.mentionMe === true
  });
}

/**
 * 提及名单的查询键：群会话的 peerId 即群 ID（normalize 把 toUserId/msgSourceId 都写成对端 ID）。
 * 私聊按 D6 根本不携带 atUserIds/atAll，因此不需要在此判会话类型——
 * 没有提及字段时 highlightMentions 会原样返回。
 */
function getGroupIdOfMessage(msg: any): string {
  return String(msg?.toUserId || msg?.msgSourceId || '');
}

// 名册是异步的：本条消息带提及且该群名册还没拉起来时补拉一次，
// 拉到后 rosterByGroup 变化会触发气泡重渲染（此前按纯文本显示，不猜名字）。
watch(
  () => props.msg,
  msg => {
    ensureRosterForMentions(getGroupIdOfMessage(msg), msg?.atUserIds, msg?.atAll);
  },
  { immediate: true }
);

function getContentType(msg: any): string {
  const raw = msg.contentType ?? msg.mtype ?? msg.type ?? msg.msgType ?? 'TEXT';
  const value = String(raw).trim().toUpperCase();
  if (value === 'MERGE_FORWARD') return 'MERGE_FORWARD';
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

function getMessageText(msg: any): string {
  const raw = msg?.content ?? msg?.msgContent ?? msg?.message ?? msg?.text ?? '';
  return raw == null ? '' : String(raw);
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

function getRawFileHref(msg: any): string {
  if (!msg) return '';
  const ct = String(msg?.contentType || '').toUpperCase();
  for (const raw of [msg.fileUrl, msg.url, msg.content, msg.msgContent]) {
    if (raw == null || raw === '') continue;
    const s = String(raw).trim();
    if (!s) continue;
    if ((ct === 'VOICE' || ct === '3') && looksLikeDurationOnly(s)) continue;
    return s;
  }
  return '';
}

function getFileNameFromPath(path: string | undefined | null): string {
  if (!path) return '';
  const parts = path.split('/');
  return parts.pop() || '';
}

function formatFileSize(bytes: string | number): string {
  const n = typeof bytes === 'string' ? Number(bytes) : bytes;
  if (!n || Number.isNaN(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function getMessageFileSize(msg: any): string | number {
  return msg?.fileSize ?? msg?.size ?? '';
}

function getFileIcon(fileName: string): string {
  if (!fileName) return '/icons/file-types/default.svg';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (['doc', 'docx'].includes(ext)) return '/icons/file-types/word.svg';
  if (['xls', 'xlsx'].includes(ext)) return '/icons/file-types/excel.svg';
  if (['ppt', 'pptx'].includes(ext)) return '/icons/file-types/ppt.svg';
  if (['pdf'].includes(ext)) return '/icons/file-types/pdf.svg';
  if (['txt', 'md'].includes(ext)) return '/icons/file-types/txt.svg';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '/icons/file-types/zip.svg';
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'mp3', 'mp4', 'avi', 'mov'].includes(ext)) {
    return '/icons/file-types/image.svg';
  }
  return '/icons/file-types/default.svg';
}

function parseMergeForwardPayload(rawContent: string): any | null {
  if (!rawContent) return null;
  let jsonText = rawContent.trim();
  if (jsonText.startsWith(MERGE_FORWARD_PREFIX)) {
    jsonText = jsonText.slice(MERGE_FORWARD_PREFIX.length).trim();
  }
  if (!jsonText) return null;
  jsonText = jsonText
    .replace(/[\uFEFF\uFFFE\u200B\u200C\u200D\u2060]/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  jsonText = decodeHtmlEntities(jsonText);
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed) return null;
    let items: any[] | null = null;
    if (Array.isArray(parsed)) items = parsed;
    else if (Array.isArray(parsed.items)) items = parsed.items;
    else if (Array.isArray(parsed.msgList)) items = parsed.msgList;
    else if (Array.isArray(parsed.messages)) items = parsed.messages;
    if (!items || items.length === 0) return null;
    return {
      title: parsed.title || '聊天记录',
      from: parsed.from,
      to: parsed.to,
      createdAt: parsed.createdAt,
      items
    };
  } catch {
    return null;
  }
}

function isMergeForwardMessage(msg: any): boolean {
  const contentType = getContentType(msg);
  if (contentType === 'MERGE_FORWARD') return true;
  if (contentType === 'TEXT') {
    const content = getMessageText(msg);
    if (content?.startsWith(MERGE_FORWARD_PREFIX)) return true;
    if (content?.trim().startsWith('{"title":')) return true;
  }
  return false;
}

function getMergeForwardPayload(msg: any): any | null {
  const contentType = getContentType(msg);
  const raw = getMessageText(msg);
  if (contentType === 'MERGE_FORWARD') return parseMergeForwardPayload(raw);
  if (contentType === 'TEXT' && raw) {
    const trimmed = raw.trim();
    if (trimmed.startsWith(MERGE_FORWARD_PREFIX) || trimmed.startsWith('{"title":')) {
      return parseMergeForwardPayload(raw);
    }
  }
  return null;
}

function getMergeForwardTitle(payload: any): string {
  if (!payload) return '聊天记录';
  if (payload.title && payload.title !== '聊天记录') return payload.title;
  if (payload.from || payload.to) {
    return `${payload.from || '我'}与${payload.to || '好友'}的聊天记录`;
  }
  return '聊天记录';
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

function formatMergeForwardItemTime(time?: string | number): string {
  if (!time) return '';
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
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

function getReplyFileNameByReply(reply: any): string {
  if (!reply) return '文件';
  return reply?.fileName || reply?.filename || getFileNameFromPath(reply?.content) || '文件';
}

// 20261027-chenweihua：引用「多选转发」的聊天记录消息时，content 是合并转发大 JSON
// （[MERGE_FORWARD]{...} 或 {"title":...}），直出会把整段报文刷进引用块；
// 只解析标题做摘要，解析失败兜底 [聊天记录]。
function getMergeForwardQuotePreview(content: string): string {
  let text = (content || '').trim();
  if (text.startsWith(MERGE_FORWARD_PREFIX)) {
    text = text.slice(MERGE_FORWARD_PREFIX.length).trim();
  }
  const matched = /"title"\s*:\s*"([^"]+)"/.exec(text);
  return matched ? matched[1] : '[聊天记录]';
}

function getReplyPreviewByReply(reply: any): string {
  if (!reply) return '';
  const type = String(reply?.contentType || 'TEXT').toUpperCase();
  if (type === 'IMAGE' || type === 'FILE') return '';
  const content = String(reply?.content ?? '');
  // 聊天记录识别：contentType 可能被旧数据写死成 TEXT，按内容特征前缀兜底
  if (
    type === 'MERGE_FORWARD' ||
    type === '5' ||
    content.startsWith(MERGE_FORWARD_PREFIX) ||
    content.trim().startsWith('{"title":')
  ) {
    return getMergeForwardQuotePreview(content);
  }
  if (type === 'VIDEO') return '[视频]';
  if (type === 'VOICE') return '[语音]';
  if (type === 'LOCATION') return '[位置]';
  return content || '[消息]';
}

function isReplyImage(reply: any): boolean {
  return String(reply?.contentType || '').toUpperCase() === 'IMAGE';
}

function isReplyFile(reply: any): boolean {
  return String(reply?.contentType || '').toUpperCase() === 'FILE';
}

/**
 * 点文件卡片：全站统一预览入口。
 * 20261204-chenweihua：卡片带 data-no-file-preview，让全局自动预览拦截器跳过本节点 ——
 * 否则同一次点击会被两个入口各处理一次：Office 文档第一次 window.open 弹出新标签页，
 * 第二次被浏览器当重复弹窗拦下后又回退成站内弹框，表现为「新窗口和弹框同时出现」。
 * 这里传的是解析过的 viewerUrl + 准确文件名/大小，比全局按 DOM 属性猜的更可靠。
 */
function handleFilePreview(msg: any) {
  if (!msg || msg.fileStatus === 'sending') return;
  const raw = getRawFileHref(msg);
  const viewer = getMediaUrl(msg) || resolveImStaticUrl(raw);
  if (!viewer && !raw) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const rawFileSize = getMessageFileSize(msg);
  const parsedFileSize = Number(rawFileSize);
  openFilePreview({
    fileName: msg.fileName || getFileNameFromPath(raw) || getFileNameFromPath(viewer) || '文件',
    fileHref: raw || viewer,
    viewerUrl: viewer || resolveImStaticUrl(raw),
    fileSize: Number.isFinite(parsedFileSize) && parsedFileSize > 0 ? parsedFileSize : null
  });
}

function handleFilePreviewFromParts(fileUrl: string, fileName?: string) {
  handleFilePreview({
    content: fileUrl,
    fileUrl,
    fileName: fileName || getFileNameFromPath(fileUrl) || '文件'
  });
}

function openMerge(payload: any) {
  if (!payload) return;
  emit('openMerge', payload);
}
</script>

<template>
  <div v-if="msg.replyInfo" class="reply-quote-stack" :class="{ 'mine-reply-quote': isMine }">
    <div
      v-for="(reply, rIndex) in getReplyChain(msg.replyInfo)"
      :key="`${keyPrefix}-reply-${rIndex}`"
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
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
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
      :class="{ 'mine-merge-forward-card': isMine }"
      role="button"
      tabindex="0"
      @click.stop="openMerge(getMergeForwardPayload(msg))"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="merge-forward-title">{{ getMergeForwardTitle(getMergeForwardPayload(msg)) }}</div>
      <div class="merge-forward-list">
        <div
          v-for="(item, itemIndex) in getMergeForwardPayload(msg)?.items.slice(0, 4)"
          :key="`${keyPrefix}-merge-${itemIndex}`"
          class="merge-forward-item"
        >
          <span class="merge-forward-time">{{ formatMergeForwardItemTime(item.time) }}</span>
          <span class="merge-forward-sender">{{ item.sender || '消息' }}：</span>
          <span class="merge-forward-text">{{ getMergeForwardPreviewText(item) }}</span>
        </div>
      </div>
      <div class="merge-forward-foot">共 {{ getMergeForwardPayload(msg)?.items.length || 0 }} 条聊天记录</div>
    </div>
  </template>
  <div
    v-else-if="getContentType(msg) === 'TEXT'"
    class="text-content"
    :class="{ 'mine-text': isMine }"
    v-html="sanitizeRichTextHtml(renderTextContent(getMessageText(msg), msg))"
  />
  <div v-else-if="getContentType(msg) === 'IMAGE'" class="image-content">
    <NImage
      v-if="msg.fileStatus !== 'sending' && getMediaUrl(msg)"
      :src="getMediaUrl(msg)"
      width="200"
      object-fit="cover"
    />
    <div v-else-if="msg.fileStatus === 'sending'" class="image-uploading">
      <i class="i-carbon-in-progress text-2xl" />
      <span>{{ msg.parcent || 0 }}%</span>
    </div>
    <div v-else class="image-failed">图片不可用</div>
  </div>
  <div
    v-else-if="getContentType(msg) === 'FILE'"
    class="msg-file-content"
    role="button"
    tabindex="0"
    :data-file-href="getRawFileHref(msg)"
    :data-file-name="msg.fileName || getFileNameFromPath(getRawFileHref(msg)) || '文件'"
    :data-file-size="getMessageFileSize(msg) || undefined"
    data-no-file-preview
    @click.stop="handleFilePreview(msg)"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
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
  <VoiceMessage
    v-else-if="getContentType(msg) === 'VOICE'"
    :url="getMediaUrl(msg)"
    :duration="Number(msg.duration || msg.voiceDuration || 0)"
    :is-mine="isMine"
  />
  <VideoMessage
    v-else-if="getContentType(msg) === 'VIDEO'"
    :message="msg"
    :is-mine="isMine"
    @download="emit('download', $event)"
  />
  <LocationMessage v-else-if="getContentType(msg) === 'LOCATION'" :message="msg" :is-mine="isMine" />
  <div v-else class="text-content" :class="{ 'mine-text': isMine }">{{ getMessageText(msg) }}</div>
</template>

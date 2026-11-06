<script setup lang="ts">
/**
 * FlowEngine IM 「@我的消息」列表（20261106-chenweihua，T3）
 *
 * 数据源是 GET /fe/im/message/mention/list（im_message_mention 表），
 * 不是前端从聊天正文里猜——列表里每一条都对应服务端真实记录的一次提及。
 * 点击条目 = 进入该会话并定位消息；进入会话后服务端会把该会话的提及一并清零
 * （/fe/im/message/read 内已联动 clearMentions），所以这里不额外发 readMention，
 * 只把本地已展示的该会话条目同步标为已读，避免红点和服务端对不齐。
 */
import { computed, onMounted, ref } from 'vue';
import { NCheckbox, NEmpty, NImage, NScrollbar } from 'naive-ui';
import { getMentionList } from '@/service/api/im-message';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { extractItem } from '@/utils/response';
import { $t } from '@/locales';
import { getImMessagePreview } from '../utils/message-normalize';
import { resolveImAvatarUrl } from '../utils/media-url';
import '../styles/im-module.scss';

const emit = defineEmits<{
  (e: 'jump-to-message', data: { sessionId?: string; sessionType?: string; msgId: string; peerId?: string }): void;
}>();

interface MentionRow {
  mentionId: string;
  /** USER=@某人，ALL=@所有人（后端 im_message_mention.mention_type） */
  mentionType: string;
  readState: string;
  mentionTime: string;
  /**
   * 会话定位：后端提及行自带 session_id / group_id / chat_type。
   * 群消息的 im_message.to_user_id 是 bigint 存不下十六进制群 ID，恒为空，
   * 早先只按 message.toUserId 找会话，群里的「@我」点了跳不过去。
   */
  sessionId?: string;
  groupId?: string;
  chatType?: string;
  message: any;
}

const systemDesignStore = useSystemDesignStore();

const PAGE_SIZE = 20;
const loading = ref(false);
const onlyUnread = ref(false);
const rows = ref<MentionRow[]>([]);
const totalCount = ref(0);
const page = ref(1);

const hasMore = computed(() => rows.value.length < totalCount.value);

/** 会话匹配键：优先提及行的 sessionId/group_id，退化为消息对端 ID（历史数据无定位列） */
function sessionKeyOf(row: MentionRow): string {
  if (row.chatType === 'group') return String(row.groupId || row.sessionId || '');
  return String(row.sessionId || row.groupId || row.message?.toUserId || row.message?.msgSourceId || '');
}

function sessionTypeOf(row: MentionRow): 'group' | 'friend' {
  if (row.chatType) return row.chatType === 'group' ? 'group' : 'friend';
  return row.message?.type === 'group' ? 'group' : 'friend';
}

/** 会话标题：命中本地会话表就用真实名称，命不中留空（不编「群聊xxx」这种占位词） */
function sessionNameOf(row: MentionRow): string {
  const key = sessionKeyOf(row);
  if (!key) return '';
  const session = (systemDesignStore.messageList || []).find((s: any) => {
    const keys = [s.sessionId, s.msgSessionId, s.chatSessionId, s.groupId, s.toUserId, s.targetUserId, s.id];
    return keys.some(k => k !== undefined && k !== null && k !== '' && String(k) === key);
  });
  return String(session?.name || session?.toUserName || session?.groupName || '');
}

function formatTime(value?: string | number): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function senderOf(row: MentionRow): string {
  return String(row.message?.fromUsername || row.message?.username || row.message?.fromName || '');
}

function avatarOf(row: MentionRow): string {
  const raw = String(row.message?.fromUserPhoto || row.message?.avatar || '');
  return resolveImAvatarUrl(raw) || '/image/touxiang.svg';
}

function previewOf(row: MentionRow): string {
  const msg = row.message || {};
  return getImMessagePreview({
    content: msg.content,
    contentType: msg.contentType,
    fileName: msg.fileName
  });
}

/** 消息被撤回后正文不可见，列表要如实显示撤回状态而不是原内容 */
function isWithdrawn(message: any): boolean {
  return String(message?.isWithdraw ?? message?.isWithdrawn ?? '') === '1';
}

async function fetchPage(targetPage: number) {
  loading.value = true;
  try {
    const res = await getMentionList({ onlyUnread: onlyUnread.value, page: targetPage, pageSize: PAGE_SIZE });
    const payload = extractItem<{ totalCount?: number; results?: MentionRow[] }>(res);
    const list = Array.isArray(payload?.results) ? payload.results : [];
    totalCount.value = Number(payload?.totalCount ?? list.length) || 0;
    rows.value = targetPage > 1 ? [...rows.value, ...list] : list;
    page.value = targetPage;
  } catch (error) {
    console.warn('[IM] 提及列表加载失败:', error);
    if (targetPage === 1) rows.value = [];
  } finally {
    loading.value = false;
  }
}

async function reload() {
  await fetchPage(1);
}

async function loadMore() {
  if (!hasMore.value || loading.value) return;
  await fetchPage(page.value + 1);
}

function handleJump(row: MentionRow) {
  const msgId = String(row.message?.msgId || '');
  if (!msgId) {
    window.$message?.warning($t('wecom.msgLocateFailed'));
    return;
  }
  const sessionKey = sessionKeyOf(row);
  const sessionType = sessionTypeOf(row);
  // 进入会话即服务端清零，本地把同会话的条目同步标已读，红点口径与服务端一致
  rows.value.forEach(item => {
    if (sessionKeyOf(item) === sessionKey) item.readState = '1';
  });
  emit('jump-to-message', { sessionId: sessionKey, sessionType, msgId, peerId: sessionKey });
}

/** 键盘等价于点击（currentTarget 在类型上是 EventTarget，需要收窄后才能调 click） */
function activateByKeyboard(event: KeyboardEvent) {
  const el = event.currentTarget as HTMLElement | null;
  el?.click();
}

function onScroll(e: Event) {
  const el = e.target as HTMLElement;
  if (!el || !hasMore.value) return;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) loadMore();
}

function toggleOnlyUnread(checked: boolean) {
  onlyUnread.value = checked;
  reload();
}

onMounted(reload);
</script>

<template>
  <div class="mention-list-wrapper">
    <div class="mention-filter">
      <NCheckbox :checked="onlyUnread" @update:checked="toggleOnlyUnread">
        {{ $t('wecom.mentionOnlyUnread') }}
      </NCheckbox>
      <span class="mention-count">{{ $t('wecom.mentionCount', { n: totalCount }) }}</span>
    </div>

    <div v-if="loading && rows.length === 0" class="mention-loading">
      <span>{{ $t('common.loading') }}</span>
    </div>

    <NScrollbar v-else class="mention-scroll" @scroll="onScroll">
      <div v-if="rows.length === 0" class="mention-empty">
        <NEmpty :description="$t('wecom.mentionEmpty')" size="small" />
      </div>
      <div v-else class="mention-rows">
        <div
          v-for="row in rows"
          :key="row.mentionId"
          class="mention-item"
          role="button"
          tabindex="0"
          @click="handleJump(row)"
          @keydown.enter.prevent="activateByKeyboard"
          @keydown.space.prevent="activateByKeyboard"
        >
          <div class="mention-avatar">
            <NImage :src="avatarOf(row)" width="32" height="32" round object-fit="cover" />
          </div>
          <div class="mention-main">
            <div class="mention-top">
              <span class="mention-sender">{{ senderOf(row) }}</span>
              <span class="mention-tag">
                {{ row.mentionType === 'ALL' ? $t('wecom.mentionTypeAll') : $t('wecom.mentionTypeUser') }}
              </span>
              <span v-if="sessionNameOf(row)" class="mention-session">{{ sessionNameOf(row) }}</span>
              <span class="mention-time">{{ formatTime(row.mentionTime) }}</span>
            </div>
            <div class="mention-text">
              <span v-if="isWithdrawn(row.message)" class="mention-withdrawn">[撤回消息]</span>
              <span v-else>{{ previewOf(row) }}</span>
            </div>
          </div>
          <span v-if="row.readState !== '1'" class="mention-dot" />
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<style scoped>
.mention-list-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--container-bg-color));
}

.mention-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--line-color);
}

.mention-count {
  font-size: 12px;
  color: var(--text-3);
}

.mention-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  font-size: 13px;
}

.mention-scroll {
  flex: 1;
  min-height: 0;
}

.mention-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 240px;
}

.mention-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition: background-color 0.2s;
}

.mention-item:hover {
  background: var(--hover-bg-color);
}

.mention-main {
  flex: 1;
  min-width: 0;
}

.mention-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.mention-sender {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mention-tag {
  flex-shrink: 0;
  padding: 0 4px;
  border-radius: 3px;
  font-size: 11px;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 12%);
}

.mention-session {
  font-size: 11px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mention-time {
  flex-shrink: 0;
  margin-left: auto;
  font-size: 11px;
  color: var(--text-4);
}

.mention-text {
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mention-withdrawn {
  color: var(--text-4);
}

.mention-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
  background: #ff4d4f;
}
</style>

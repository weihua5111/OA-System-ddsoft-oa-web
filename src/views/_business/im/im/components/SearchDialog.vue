<script setup lang="ts">
/**
 * FlowEngine IM 搜索弹窗组件
 * 支持全局搜索、会话内搜索、关键词高亮、快速定位
 * @author chenweihua
 */
import { computed, nextTick, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NImage,
  NInput,
  NModal,
  NPagination,
  NScrollbar,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import {
  getMessageSearchHistory,
  searchMessages,
  suggestMessageSearch,
  unwrapMessageSearchPage
} from '@/service/api/im-message';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { sessionPeerId } from '../utils/im-ids';
import { resolveImStaticUrl } from '../utils/media-url';
import { getCurrentUserId } from '../utils/user-cache';
import ImEmpty from './ImEmpty.vue';

/** 搜索结果展示模型（由 MessageDTO 映射） */
interface MessageSearchResult {
  msgId: string;
  sessionId: string;
  sessionType: string;
  peerId: string;
  fromId: string;
  fromName: string;
  toUserId: string;
  toUserName: string;
  groupId: string;
  groupName: string;
  content: string;
  contentType: string;
  timestamp: number;
  highlightedContent: string;
  attachmentUrl: string;
  attachmentName: string;
}

interface JumpToMessagePayload {
  sessionId: string;
  sessionType: string;
  msgId: string;
  peerId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  initialSearchType: 'all'
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'jump-to-message', data: JumpToMessagePayload): void;
}>();

const SEARCH_HISTORY_KEY = 'im_search_keyword_history';

interface Props {
  visible: boolean;
  /** 初始搜索类型：all-全局搜索, session-会话内搜索 */
  initialSearchType?: 'all' | 'session';
}

const systemDesignStore = useSystemDesignStore();

// ========== 响应式数据 ==========

/** 弹窗显示状态 */
const show = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

/** 搜索类型：all-全局搜索, session-会话内搜索 */
const searchType = ref<'all' | 'session'>(props.initialSearchType);

/** 搜索关键字 */
const keyword = ref('');

/** 日期范围 */
const dateRange = ref<[number, number] | null>(null);

/** 消息类型筛选 */
const contentTypeOptions = [
  { label: '全部', value: '' },
  { label: '文本', value: 'TEXT' },
  { label: '图片', value: 'IMAGE' },
  { label: '文件', value: 'FILE' }
];
const selectedContentType = ref('');

/** 加载状态 */
const loading = ref(false);

/** 搜索结果 */
const searchResults = ref<MessageSearchResult[]>([]);

/** 分页 */
const pageNum = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);

/** 热门/建议（来自服务端 suggest） */
const hotSearches = ref<string[]>([]);

/** 本地搜索历史 */
const searchHistory = ref<string[]>([]);

/** 搜索输入框 ref */
const searchInputRef = ref<HTMLInputElement | null>(null);

// ========== 计算属性 ==========

/** 当前会话ID（用于会话内搜索） */
const currentSessionId = computed(() => systemDesignStore.selectMsgIndex || null);

/** 当前会话类型 */
const currentSessionType = computed(() => systemDesignStore.selectMsgType || 'friend');

/** 当前用户ID */
const currentUserId = computed(() => getCurrentUserId());

/** 是否显示分页 */
const showPagination = computed(() => totalCount.value > pageSize.value);

// ========== 格式化方法 ==========

/** 格式化时间戳 */
function formatTime(timestamp: number | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 格式化相对时间 */
function formatRelativeTime(timestamp: number | undefined): string {
  if (!timestamp) return '';
  const now = Date.now();
  const diff = now - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)}分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)}小时前`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}天前`;
  return formatTime(timestamp);
}

/** 获取会话显示名称 */
function getSessionName(result: MessageSearchResult): string {
  if (result.sessionType === 'group') {
    return result.groupName || '群聊';
  }
  return result.toUserName || result.fromName || '未知会话';
}

/** 是否是自己发送的消息 */
function isMine(result: MessageSearchResult): boolean {
  return String(result.fromId) === String(currentUserId.value);
}

/** 高亮关键词 */
// 检索命中的是聊天正文，先转义再插 <em>；关键词同样转义后再匹配
function highlightKeyword(text: string, kw: string): string {
  const safeText = escapeHtml(text || '');
  if (!safeText || !kw) return safeText;
  const escaped = escapeHtml(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return safeText.replace(regex, '<em class="highlight">$1</em>');
}

function loadLocalSearchHistory() {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    searchHistory.value = Array.isArray(list) ? list.map(String).filter(Boolean).slice(0, 20) : [];
  } catch {
    searchHistory.value = [];
  }
}

async function fetchServerSearchHistory() {
  try {
    const { data, error } = await getMessageSearchHistory(20);
    if (error) {
      loadLocalSearchHistory();
      return;
    }
    const list = Array.isArray(data) ? data : [];
    if (list.length > 0) {
      searchHistory.value = list.map(String).filter(Boolean).slice(0, 20);
      try {
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory.value));
      } catch {
        /* ignore */
      }
    } else {
      loadLocalSearchHistory();
    }
  } catch {
    loadLocalSearchHistory();
  }
}

async function fetchSuggest(prefix: string) {
  try {
    const { data, error } = await suggestMessageSearch(prefix, 10);
    if (error) {
      hotSearches.value = [];
      return;
    }
    hotSearches.value = (Array.isArray(data) ? data : []).map(String).filter(Boolean);
  } catch {
    hotSearches.value = [];
  }
}

function pushLocalSearchHistory(kw: string) {
  const next = [kw, ...searchHistory.value.filter(item => item !== kw)].slice(0, 20);
  searchHistory.value = next;
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
}

/** 从会话列表解析当前会话的 peer/groupId（搜索 API 不要传会话表主键） */
function resolveCurrentPeerId(): string {
  const sid = currentSessionId.value;
  if (!sid) return '';
  const current =
    systemDesignStore.messageList.find(
      (s: any) =>
        String(s.sessionId || '') === String(sid) ||
        String(s.id || '') === String(sid) ||
        String(s.toUserId || '') === String(sid) ||
        String(s.groupId || '') === String(sid)
    ) || null;
  return sessionPeerId(current as any) || String(sid);
}

/** MessageDTO → 展示结果；推导跳转用的 peer / session */
function mapMessageToResult(msg: any): MessageSearchResult {
  const sessionType = msg?.type === 'group' ? 'group' : 'friend';
  const fromId = String(msg?.fromId || '');
  const toUserId = String(msg?.toUserId || '');
  const mine = String(fromId) === String(currentUserId.value);
  const peerId = sessionType === 'group' ? toUserId : mine ? toUserId : fromId;

  const session =
    systemDesignStore.messageList.find((s: any) => {
      if (sessionType === 'group') {
        return String(s.groupId || s.fromId || '') === peerId;
      }
      return String(s.toUserId || s.fromId || s.userId || '') === peerId;
    }) || null;

  const sessionId = String(
    session?.sessionId || session?.msgSessionId || session?.chatSessionId || session?.id || peerId || ''
  );
  const contentType = String(msg?.contentType || 'TEXT').toUpperCase();
  const content = String(msg?.content || '');
  const attachmentUrl = String(
    msg?.fileUrl || msg?.url || (contentType === 'IMAGE' || contentType === 'FILE' ? content : '')
  );
  const attachmentName = String(msg?.fileName || '');

  let groupName = '';
  let toUserName = String(msg?.toUserName || '');
  if (session) {
    if (sessionType === 'group') {
      groupName = String(session.name || session.groupName || '群聊');
    } else {
      toUserName = String(session.name || session.toUserName || toUserName || peerId);
    }
  }

  return {
    msgId: String(msg?.msgId || msg?.id || ''),
    sessionId,
    sessionType,
    peerId,
    fromId,
    fromName: String(msg?.fromUsername || msg?.username || msg?.fromName || ''),
    toUserId,
    toUserName,
    groupId: sessionType === 'group' ? peerId : '',
    groupName: groupName || (sessionType === 'group' ? '群聊' : ''),
    content,
    contentType,
    timestamp: Number(msg?.timestamp || new Date(msg?.sendTime || 0).getTime() || 0),
    highlightedContent: content,
    attachmentUrl,
    attachmentName
  };
}

// ========== API 请求 ==========

/** 执行搜索：走鉴权后的 GET /fe/im/message/search */
async function performSearch() {
  if (!keyword.value.trim()) {
    window.$message?.warning('请输入搜索关键字');
    return;
  }

  if (searchType.value === 'session' && !currentSessionId.value) {
    window.$message?.warning('请先选择会话');
    return;
  }

  loading.value = true;
  try {
    const kw = keyword.value.trim();
    const peerId = searchType.value === 'session' ? resolveCurrentPeerId() : undefined;
    const startTime = dateRange.value ? dateRange.value[0] : undefined;
    const endTime = dateRange.value ? dateRange.value[1] : undefined;

    const { data, error } = await searchMessages({
      keyword: kw,
      ...(peerId ? { toUserId: peerId } : {}),
      type: searchType.value === 'session' ? currentSessionType.value : 'friend',
      startTime,
      endTime,
      page: pageNum.value,
      pageSize: pageSize.value
    });

    if (error) {
      searchResults.value = [];
      totalCount.value = 0;
      window.$message?.error(error.message || '搜索失败');
      return;
    }

    const { list, total } = unwrapMessageSearchPage(data);
    let mapped = list.map(mapMessageToResult).filter((r: MessageSearchResult) => r.msgId);

    if (selectedContentType.value) {
      mapped = mapped.filter((r: MessageSearchResult) => r.contentType === selectedContentType.value);
    }

    searchResults.value = mapped;
    totalCount.value = total;

    pushLocalSearchHistory(kw);
    fetchServerSearchHistory();
    fetchSuggest(kw);
  } catch (e) {
    console.error('搜索失败:', e);
    searchResults.value = [];
    totalCount.value = 0;
  } finally {
    loading.value = false;
  }
}

// ========== 事件处理 ==========

/** 点击热门搜索 */
function handleHotSearchClick(hotKeyword: string) {
  keyword.value = hotKeyword;
  performSearch();
}

/** 点击搜索历史 */
function handleHistoryClick(histKeyword: string) {
  keyword.value = histKeyword;
  performSearch();
}

/** 搜索 */
function handleSearch() {
  pageNum.value = 1;
  performSearch();
}

/** 日期范围变化 */
function handleDateChange(value: [number, number] | null) {
  dateRange.value = value;
}

/** 清空筛选 */
function handleClearFilters() {
  dateRange.value = null;
  selectedContentType.value = '';
  keyword.value = '';
  searchResults.value = [];
  totalCount.value = 0;
}

/** 分页变化 */
function handlePageChange(page: number) {
  pageNum.value = page;
  performSearch();
  nextTick(() => {
    const container = document.querySelector('.search-results-container');
    if (container) {
      container.scrollTop = 0;
    }
  });
}

/** 跳转到消息 */
function jumpToMessage(result: MessageSearchResult) {
  emit('jump-to-message', {
    sessionId: result.sessionId || result.groupId || result.peerId,
    sessionType: result.sessionType,
    msgId: result.msgId,
    peerId: result.peerId
  });
  show.value = false;
}

/** 关闭弹窗 */
function handleClose() {
  show.value = false;
}

/** 键盘事件 */
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    handleSearch();
  }
}

// ========== 监听器 ==========

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      searchType.value = props.initialSearchType;
      pageNum.value = 1;
      fetchServerSearchHistory();
      fetchSuggest('');
      nextTick(() => {
        searchInputRef.value?.focus();
      });
    } else {
      keyword.value = '';
      dateRange.value = null;
      selectedContentType.value = '';
      searchResults.value = [];
      totalCount.value = 0;
    }
  }
);

/** 监听搜索类型变化 */
watch(searchType, () => {
  if (keyword.value.trim()) {
    pageNum.value = 1;
    performSearch();
  }
});
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    title="搜索消息"
    :width="700"
    :mask-closable="true"
    style="max-width: 700px"
    @close="handleClose"
  >
    <div class="search-dialog-container">
      <!-- 搜索类型切换 -->
      <NTabs v-model:value="searchType" type="segment" class="search-type-tabs">
        <NTabPane name="all" tab="全局搜索">
          <template #tab>
            <span class="tab-icon"><i class="i-carbon-search" /></span>
            全局搜索
          </template>
        </NTabPane>
        <NTabPane name="session" :tab="`在「${systemDesignStore.selectMsgIndex ? '当前会话' : '未选会话'}」中搜索`">
          <template #tab>
            <span class="tab-icon"><i class="i-carbon-chat" /></span>
            {{ systemDesignStore.selectMsgIndex ? '当前会话' : '未选会话' }}
          </template>
        </NTabPane>
      </NTabs>

      <!-- 搜索输入区 -->
      <div class="search-input-area">
        <NInput
          ref="searchInputRef"
          v-model:value="keyword"
          placeholder="输入关键字搜索消息"
          clearable
          size="large"
          @keydown="handleKeydown"
        >
          <template #prefix>
            <i class="i-carbon-search" />
          </template>
          <template #suffix>
            <NButton type="primary" size="small" @click="handleSearch">搜索</NButton>
          </template>
        </NInput>
      </div>

      <!-- 筛选条件 -->
      <div class="filter-area">
        <NDatePicker
          v-model:value="dateRange"
          type="daterange"
          clearable
          size="small"
          placeholder="按时间筛选"
          style="width: 240px"
          @update:value="handleDateChange"
        />
        <NSelect
          v-model:value="selectedContentType"
          :options="contentTypeOptions"
          size="small"
          placeholder="消息类型"
          style="width: 120px"
          clearable
        />
        <NButton v-if="keyword || dateRange || selectedContentType" text size="small" @click="handleClearFilters">
          <i class="i-carbon-filter-remove mr-1" />
          清空筛选
        </NButton>
      </div>

      <!-- 搜索中 -->
      <NSpin :show="loading" class="search-spin">
        <!-- 搜索结果区 -->
        <div v-if="searchResults.length > 0" class="search-results-container">
          <!-- 结果统计 -->
          <div class="results-header">
            <span class="results-count">
              共找到
              <strong>{{ totalCount }}</strong>
              条相关消息
            </span>
          </div>

          <!-- 结果列表 -->
          <NScrollbar style="max-height: 400px">
            <div class="results-list">
              <div
                v-for="result in searchResults"
                :key="result.msgId"
                class="result-item"
                role="button"
                tabindex="0"
                @click="jumpToMessage(result)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <!-- 头像 -->
                <div class="result-avatar">
                  <NImage
                    v-if="result.contentType === 'IMAGE' && result.highlightedContent"
                    :src="result.attachmentUrl ? resolveImStaticUrl(result.attachmentUrl) : '/image/touxiang.svg'"
                    width="40"
                    height="40"
                    object-fit="cover"
                    :img-props="{ style: 'border-radius: 4px;' }"
                  />
                  <div v-else class="avatar-placeholder">
                    <i :class="result.sessionType === 'group' ? 'i-carbon-group' : 'i-carbon-user'" />
                  </div>
                </div>

                <!-- 消息内容 -->
                <div class="result-content">
                  <!-- 消息头 -->
                  <div class="result-header">
                    <span class="result-sender">
                      {{ isMine(result) ? '我' : result.fromName }}
                    </span>
                    <span class="result-session">
                      <i :class="result.sessionType === 'group' ? 'i-carbon-group mr-1' : 'i-carbon-user mr-1'" />
                      {{ getSessionName(result) }}
                    </span>
                    <NTag
                      v-if="result.contentType !== 'TEXT'"
                      size="tiny"
                      :type="result.contentType === 'IMAGE' ? 'info' : 'warning'"
                    >
                      {{
                        result.contentType === 'IMAGE'
                          ? '图片'
                          : result.contentType === 'FILE'
                            ? '文件'
                            : result.contentType
                      }}
                    </NTag>
                    <span class="result-time">{{ formatRelativeTime(result.timestamp) }}</span>
                  </div>

                  <!-- 消息摘要 -->
                  <div class="result-body">
                    <template v-if="result.contentType === 'IMAGE'">
                      <div class="image-preview">
                        <NImage
                          v-if="result.attachmentUrl"
                          :src="resolveImStaticUrl(result.attachmentUrl)"
                          width="80"
                          height="80"
                          object-fit="cover"
                          :img-props="{ style: 'border-radius: 4px;' }"
                        />
                        <span class="image-tip">[图片]</span>
                      </div>
                    </template>
                    <template v-else-if="result.contentType === 'FILE'">
                      <div class="file-preview">
                        <i class="i-carbon-document" />
                        <span>{{ result.attachmentName || '[文件]' }}</span>
                      </div>
                    </template>
                    <template v-else>
                      <span
                        class="message-text"
                        v-html="sanitizeRichTextHtml(highlightKeyword(result.highlightedContent || result.content, keyword))"
                      />
                    </template>
                  </div>
                </div>

                <!-- 跳转按钮 -->
                <div class="result-action">
                  <NButton size="tiny" quaternary>
                    <i class="i-carbon-arrow-right" />
                    跳转
                  </NButton>
                </div>
              </div>
            </div>
          </NScrollbar>

          <!-- 分页 -->
          <div v-if="showPagination" class="results-pagination">
            <NPagination
              v-model:page="pageNum"
              :page-size="pageSize"
              :total="totalCount"
              :page-sizes="[20, 50, 100]"
              show-quick-jumper
              @update:page="handlePageChange"
            />
          </div>
        </div>

        <!-- 空状态 -->
        <div v-else-if="!loading && keyword" class="empty-results">
          <ImEmpty :text="`未找到「${keyword}」相关消息`" />
        </div>

        <!-- 初始状态：显示热门搜索和历史 -->
        <div v-else-if="!loading && !keyword" class="search-suggestions">
          <!-- 热门搜索 -->
          <div v-if="hotSearches.length > 0" class="suggestion-section">
            <div class="section-title">
              <i class="i-carbon-idea mr-1" />
              搜索建议
            </div>
            <div class="suggestion-tags">
              <NTag v-for="hot in hotSearches" :key="hot" round clickable @click="handleHotSearchClick(hot)">
                {{ hot }}
              </NTag>
            </div>
          </div>

          <!-- 搜索历史 -->
          <div v-if="searchHistory.length > 0" class="suggestion-section">
            <div class="section-title">
              <i class="i-carbon-time mr-1" />
              搜索历史
            </div>
            <div class="suggestion-tags">
              <NTag
                v-for="hist in searchHistory.slice(0, 10)"
                :key="hist"
                round
                clickable
                @click="handleHistoryClick(hist)"
              >
                {{ hist }}
              </NTag>
            </div>
          </div>

          <!-- 提示 -->
          <div class="search-tip">
            <i class="i-carbon-information" />
            按 Enter 键或点击搜索按钮开始搜索
          </div>
        </div>
      </NSpin>
    </div>
  </NModal>
</template>

<style scoped>
.search-dialog-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 搜索类型切换 */
.search-type-tabs {
  margin-bottom: 0;
}

.search-type-tabs :deep(.n-tabs-tab) {
  padding: 8px 16px;
}

.tab-icon {
  margin-right: 4px;
}

/* 搜索输入区 */
.search-input-area {
  margin-top: 8px;
}

/* 筛选区 */
.filter-area {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 搜索加载 */
.search-spin {
  min-height: 300px;
}

/* 搜索结果 */
.search-results-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.results-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.results-count {
  font-size: 13px;
  color: var(--text-2);
}

.results-count strong {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.search-duration {
  font-size: 12px;
  color: var(--text-3);
}

/* 结果列表 */
.results-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 0;
}

.result-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.result-item:hover {
  background-color: var(--fill-2);
}

.result-avatar {
  flex-shrink: 0;
}

.avatar-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: var(--text-3);
}

.result-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.result-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.result-sender {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.result-session {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  align-items: center;
}

.result-time {
  font-size: 11px;
  color: var(--text-4);
  margin-left: auto;
}

.result-body {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.message-text {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* 关键词高亮 */
:deep(.highlight) {
  background-color: #ffe58f;
  color: #d48806;
  padding: 0 2px;
  border-radius: 2px;
  font-weight: 600;
}

.image-preview {
  display: flex;
  align-items: center;
  gap: 8px;
}

.image-tip {
  font-size: 12px;
  color: var(--text-3);
}

.file-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  padding: 8px 12px;
  border-radius: 4px;
}

.result-action {
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.2s;
}

.result-item:hover .result-action {
  opacity: 1;
}

/* 分页 */
.results-pagination {
  display: flex;
  justify-content: center;
  padding: 12px 0;
  border-top: 1px solid var(--line-color);
}

/* 空结果 */
.empty-results {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
}

/* 搜索建议 */
.search-suggestions {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 16px 0;
}

.suggestion-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
}

.suggestion-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.search-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3);
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>

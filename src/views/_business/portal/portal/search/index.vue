<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed, nextTick } from 'vue';
import {
  NInput,
  NSpace,
  NButton,
  NCard,
  NEmpty,
  NSpin,
  NTag,
  NPopconfirm,
  useMessage,
  NScrollbar,
  NDropdown,
  type DropdownOption
} from 'naive-ui';
import type { SearchParams, SearchResult, SearchHistory, SearchFavorite, FavoriteParams } from '@/types/api/search';
import {
  fetchSearch,
  fetchSearchHistory,
  fetchSearchFavorites,
  addSearchFavorite,
  removeSearchFavorite,
  deleteSearchHistory,
  clearSearchHistory,
  clearSearchFavorites
} from '@/service/api/search';

const message = useMessage();

const currentUserId = 'admin';

const keyword = ref('');
const searchType = ref<string>('all');
const showTypeDropdown = ref(false);
const loading = ref(false);
const result = ref<SearchResult | null>(null);

const historyLoading = ref(false);
const historyList = ref<SearchHistory[]>([]);

const favoriteLoading = ref(false);
const favoriteList = ref<SearchFavorite[]>([]);

const showHistory = ref(true);
const showHistoryDropdown = ref(false);
const showFavoritesDropdown = ref(false);

const showHistoryMenu = computed(() => {
  return historyList.value.filter(Boolean).length > 0;
});

const showFavoritesMenu = computed(() => {
  return favoriteList.value.filter(Boolean).length > 0;
});

const typeOptions = [
  { label: '全部', value: 'all' },
  { label: '工作流', value: 'workflow' },
  { label: '文档', value: 'document' }
];

// 搜索结果计算属性 - 安全处理 null
const safeWorkflows = computed(() => {
  if (!result.value?.workflows) return [];
  return result.value.workflows.filter((item): item is NonNullable<typeof item> => !!item);
});

const safeDocuments = computed(() => {
  if (!result.value?.documents) return [];
  return result.value.documents.filter((item): item is NonNullable<typeof item> => !!item);
});

const safeOthers = computed(() => {
  if (!result.value?.others) return [];
  return result.value.others.filter((item): item is NonNullable<typeof item> => !!item);
});

onMounted(() => {
  loadHistory();
  loadFavorites();

  // 点击其他地方关闭下拉框
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (!target.closest('.search-type-select')) {
      showTypeDropdown.value = false;
    }
  });

  // 强制设置灰色背景 - 覆盖父级 bg-layout
  nextTick(() => {
    const el = document.querySelector('.search-page');
    if (el) {
      // 修改自身
      (el as HTMLElement).style.setProperty('background-color', '#f6f6f6', 'important');
      (el as HTMLElement).style.setProperty('--n-color', '#f6f6f6', 'important');

      // 修改所有祖先元素
      let parent = el.parentElement;
      while (parent) {
        if (parent.classList.contains('bg-layout') || parent.classList.contains('n-layout-content')) {
          parent.style.backgroundColor = '#f6f6f6';
        }
        parent = parent.parentElement;
      }
    }
  });
});

async function handleSearch() {
  if (!keyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }

  loading.value = true;
  showHistory.value = false;
  try {
    const params: SearchParams = {
      keyword: keyword.value.trim(),
      searchType: searchType.value !== 'all' ? searchType.value : undefined,
      userId: currentUserId
    };
    result.value = await fetchSearch(params);
  } catch {
    message.error('搜索失败');
  } finally {
    loading.value = false;
  }
}

async function loadHistory() {
  historyLoading.value = true;
  try {
    const res = await fetchSearchHistory(currentUserId, 20);
    historyList.value = Array.isArray(res) ? res : [];
  } catch {
    message.warning('加载历史记录失败');
    historyList.value = [];
  } finally {
    historyLoading.value = false;
  }
}

async function loadFavorites() {
  favoriteLoading.value = true;
  try {
    const res = await fetchSearchFavorites(currentUserId);
    favoriteList.value = Array.isArray(res) ? res : [];
  } catch {
    message.warning('加载收藏失败');
    favoriteList.value = [];
  } finally {
    favoriteLoading.value = false;
  }
}

async function handleHistoryClick(item: SearchHistory) {
  keyword.value = item.keyword;
  searchType.value = item.searchType || 'all';
  handleSearch();
  showHistoryDropdown.value = false;
}

async function handleFavoriteClick(item: SearchFavorite) {
  keyword.value = item.keyword;
  searchType.value = item.searchType || 'all';
  handleSearch();
  showFavoritesDropdown.value = false;
}

async function handleAddFavorite(keywordStr: string) {
  try {
    const params: FavoriteParams = {
      userId: currentUserId,
      keyword: keywordStr,
      searchType: searchType.value !== 'all' ? searchType.value : undefined
    };
    await addSearchFavorite(params);
    message.success('收藏成功');
    loadFavorites();
  } catch {
    message.error('收藏失败，该关键词可能已在收藏列表中');
  }
}

async function handleRemoveFavorite(id: number) {
  try {
    await removeSearchFavorite(id, currentUserId);
    message.success('取消收藏成功');
    loadFavorites();
  } catch {
    message.error('取消收藏失败');
  }
}

async function handleDeleteHistory(keywordStr: string) {
  try {
    await deleteSearchHistory(currentUserId, keywordStr);
    message.success('删除成功');
    loadHistory();
  } catch {
    message.error('删除失败');
  }
}

async function handleClearHistory() {
  try {
    await clearSearchHistory(currentUserId);
    message.success('清除成功');
    loadHistory();
  } catch {
    message.error('清除失败');
  }
}

async function handleClearFavorites() {
  try {
    await clearSearchFavorites(currentUserId);
    message.success('清除成功');
    loadFavorites();
  } catch {
    message.error('清除失败');
  }
}

function handleTypeChange(type: string) {
  searchType.value = type;
}

function selectType(type: string) {
  searchType.value = type;
  showTypeDropdown.value = false;
}

function getSearchTypeLabel(type?: string) {
  const map: Record<string, string> = {
    all: '全部',
    workflow: '工作流',
    document: '文档'
  };
  return map[type || 'all'] || '全部';
}

function getTypeIcon(type: string) {
  const map: Record<string, string> = {
    workflow: 'i-carbon-document-signed',
    document: 'i-carbon-document',
    others: 'i-carbon-folder'
  };
  return map[type] || 'i-carbon-search';
}

function goBack() {
  showHistory.value = true;
  keyword.value = '';
  result.value = null;
}

const historyOptions = computed<DropdownOption[]>(() => {
  return historyList.value.filter(Boolean).map(item => ({
    key: item.id,
    label: item.keyword,
    tag: item.searchType
  }));
});

const favoritesOptions = computed<DropdownOption[]>(() => {
  return favoriteList.value.filter(Boolean).map(item => ({
    key: item.id,
    label: item.keyword,
    tag: item.searchType
  }));
});

function handleHistorySelect(key: number) {
  const item = historyList.value.find(h => h?.id === key);
  if (item) handleHistoryClick(item);
}

function handleFavoritesSelect(key: number) {
  const item = favoriteList.value.find(f => f?.id === key);
  if (item) handleFavoriteClick(item);
}
</script>

<template>
  <div class="search-page" style="--n-color: #f6f6f6 !important; background-color: #f6f6f6 !important;">
    <!-- 顶部工具栏 -->
    <div class="search-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">全局搜索</span>
      </div>
      <div class="toolbar-right">
        <NDropdown
          trigger="click"
          placement="bottom-end"
          :options="historyOptions"
          @select="handleHistorySelect"
          @update:show="(val) => { showHistoryDropdown = val; showFavoritesDropdown = false }"
        >
          <button class="toolbar-btn" :class="{ active: showHistoryDropdown }">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5"/>
              <path d="M12 7V12L15 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span>历史</span>
            <span v-if="historyList.filter(Boolean).length" class="toolbar-badge">
              {{ historyList.filter(Boolean).length }}
            </span>
          </button>
        </NDropdown>

        <NDropdown
          trigger="click"
          placement="bottom-end"
          :options="favoritesOptions"
          @select="handleFavoritesSelect"
          @update:show="(val) => { showFavoritesDropdown = val; showHistoryDropdown = false }"
        >
          <button class="toolbar-btn" :class="{ active: showFavoritesDropdown }">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z" stroke="currentColor" stroke-width="1.5"/>
            </svg>
            <span>收藏</span>
            <span v-if="favoriteList.filter(Boolean).length" class="toolbar-badge">
              {{ favoriteList.filter(Boolean).length }}
            </span>
          </button>
        </NDropdown>
      </div>
    </div>

    <!-- 主搜索区域 -->
    <div class="main-search">
      <div class="search-box">
        <div class="search-type-select" @click="showTypeDropdown = !showTypeDropdown">
          <span class="type-label">{{ typeOptions.find(t => t.value === searchType)?.label || '全部' }}</span>
          <svg class="type-arrow" :class="{ 'arrow-open': showTypeDropdown }" width="12" height="12" viewBox="0 0 24 24" fill="none">
            <path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div v-if="showTypeDropdown" class="type-dropdown" style="top: 46px;">
          <div
            v-for="option in typeOptions"
            :key="option.value"
            class="type-option"
            :class="{ active: searchType === option.value }"
            @click.stop="selectType(option.value)"
          >
            {{ option.label }}
          </div>
        </div>
        <div class="search-input-wrapper">
          <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
            <circle cx="11" cy="11" r="7" stroke="#999" stroke-width="2"/>
            <path d="M21 21L16 16" stroke="#999" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <input
            v-model="keyword"
            type="text"
            class="search-input"
            placeholder="搜索工作流、表单、文档..."
            @keyup.enter="handleSearch"
          >
          <button v-if="keyword" class="search-clear" @click="keyword = ''">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- 内容区域 -->
    <NSpin :show="loading" class="content-area">
      <!-- 搜索结果 -->
      <div v-if="!showHistory" class="results-view">
        <!-- 结果头部 -->
        <div class="results-header" v-if="result">
          <button class="back-btn" @click="goBack">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M19 12H5M12 19L5 12L12 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            返回
          </button>
          <span class="results-info">
            找到 <strong>{{ result.totalCount }}</strong> 个结果
          </span>
          <span class="results-time">{{ result.costTime }}ms</span>
        </div>

        <!-- 有结果 -->
        <div v-if="result && result.totalCount > 0" class="results-list">
          <!-- 工作流 -->
          <div v-if="safeWorkflows.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M9 12H15M9 16H15M17 21H7C5.89543 21 5 20.1046 5 19V5C5 3.89543 5.89543 3 7 3H12.5858C12.851 3 13.1054 3.10536 13.2929 3.29289L18.7071 8.70711C18.8946 8.89464 19 9.149 19 9.41421V19C19 20.1046 18.1046 21 17 21Z" stroke="currentColor" stroke-width="1.5"/>
              </svg>
              工作流
            </div>
            <div
              v-for="item in safeWorkflows"
              :key="item.procId"
              class="result-item"
              @click="handleAddFavorite(item.procName)"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.procName }}</div>
                <div class="result-item-desc">{{ item.procCategory }} · {{ item.status }}</div>
              </div>
              <button class="result-item-action">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z" stroke="currentColor" stroke-width="1.5"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- 文档 -->
          <div v-if="safeDocuments.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z" stroke="currentColor" stroke-width="1.5"/>
                <path d="M14 2V8H20" stroke="currentColor" stroke-width="1.5"/>
              </svg>
              文档
            </div>
            <div
              v-for="item in safeDocuments"
              :key="item.id"
              class="result-item"
              @click="handleAddFavorite(item.title)"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.summary || item.content?.substring(0, 80) }}</div>
              </div>
              <button class="result-item-action">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z" stroke="currentColor" stroke-width="1.5"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- 其他 -->
          <div v-if="safeOthers.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M22 19C22 20.1046 21.1046 21 20 21H4C2.89543 21 2 20.1046 2 19V5C2 3.89543 2.89543 3 4 3H20C21.1046 3 22 3.89543 22 5V19Z" stroke="currentColor" stroke-width="1.5"/>
                <path d="M8.5 10C9.32843 10 10 9.32843 10 8.5C10 7.67157 9.32843 7 8.5 7C7.67157 7 7 7.67157 7 8.5C7 9.32843 7.67157 10 8.5 10Z" stroke="currentColor" stroke-width="1.5"/>
                <path d="M20 15L16 11M16 11L20 7M16 11L12 15M16 11L12 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
              </svg>
              其他
            </div>
            <div
              v-for="(item, index) in safeOthers"
              :key="index"
              class="result-item"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.summary }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 空结果 -->
        <div v-else class="empty-view">
          <div class="empty-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.5"/>
              <path d="M21 21L16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </div>
          <div class="empty-text">未找到相关结果</div>
          <div class="empty-suggestions">
            <span>试试：</span>
            <button @click="keyword = '请假'; handleSearch()">请假</button>
            <button @click="keyword = '报销'; handleSearch()">报销</button>
            <button @click="keyword = '采购'; handleSearch()">采购</button>
          </div>
        </div>
      </div>

      <!-- 初始状态 -->
      <div v-else class="init-view">
        <div class="init-hint">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.5"/>
            <path d="M21 21L16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
          输入关键词开始搜索
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style>
/* 全局搜索页面 - 使用灰色背景 #f6f6f6 */
.search-page {
  --n-color: #f6f6f6 !important;
  --n-color-hover: #f0f0f0 !important;
  background-color: #f6f6f6 !important;
  background: #f6f6f6 !important;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  color: var(--n-text-color, #333);
  position: relative;
  z-index: 1;
}

/* 覆盖父级 bg-layout 背景 */
:deep(.bg-layout) {
  background-color: #f6f6f6 !important;
}

/* 顶部工具栏 - 白色背景 */
.search-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  border-bottom: 1px solid var(--n-border-color, #f0f0f0);
  background-color: #ffffff;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--n-text-color, #333);
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--n-border-color, #f0f0f0);
  background: #ffffff;
  border-radius: 6px;
  font-size: 13px;
  color: var(--n-text-color, #666);
  cursor: pointer;
  transition: all 0.2s;
}

.toolbar-btn:hover {
  background: var(--n-primary-color-hover, #1890ff10);
  border-color: var(--n-primary-color, #1890ff);
  color: var(--n-primary-color, #1890ff);
}

.toolbar-btn.active {
  background: var(--n-primary-color, #1890ff);
  border-color: var(--n-primary-color, #1890ff);
  color: #fff;
}

.toolbar-badge {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  background: var(--n-primary-color, #1890ff);
  color: #fff;
  font-size: 11px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toolbar-btn.active .toolbar-badge {
  background: rgba(255, 255, 255, 0.3);
}

/* 主搜索区域 */
.main-search {
  padding: 32px 24px 24px;
  background: #ffffff !important;
}

.search-box {
  display: flex;
  align-items: center;
  width: 500px;
  margin: 0 auto;
  height: 50px;
  border: 2px solid var(--n-primary-color, #1890ff);
  border-radius: 25px;
  transition: all 0.2s;
  background: #fff;
  position: relative;
}

.search-type-select {
  width: 110px;
  height: 46px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 12px;
  cursor: pointer;
  user-select: none;
  position: relative;
  border-right: 1px solid #e8e8e8;
}

.type-label {
  font-size: 14px;
  color: #333;
}

.type-arrow {
  color: #999;
  transition: transform 0.2s;
}

.type-arrow.arrow-open {
  transform: rotate(180deg);
}

.type-dropdown {
  position: absolute;
  left: 0;
  width: 120px !important;
  max-width: 120px !important;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  z-index: 1000;
  overflow: hidden;
  flex-shrink: 0;
}

.type-option {
  padding: 8px 10px;
  font-size: 14px;
  color: #333;
  cursor: pointer;
  transition: background 0.15s;
  text-align: center;
}

.type-option:hover {
  background: #f5f5f5;
}

.type-option.active {
  color: #1890ff;
  background: #e6f7ff;
}

.search-box:focus-within {
  border-color: var(--n-primary-color, #1890ff);
  box-shadow: 0 0 0 3px rgba(24, 144, 255, 0.2);
}

.search-input-wrapper {
  flex: 1;
  height: 46px;
  display: flex;
  align-items: center;
  padding: 0 14px;
  gap: 10px;
}

.search-icon {
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  height: 46px;
  border: none;
  background: transparent;
  font-size: 15px;
  color: var(--n-text-color, #333);
  outline: none;
}

.search-input::placeholder {
  color: var(--n-text-color-3, #999);
}

.search-clear {
  width: 24px;
  height: 24px;
  border: none;
  background: var(--n-border-color, #d9d9d9);
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--n-text-color-3, #999);
  transition: all 0.2s;
  flex-shrink: 0;
}

.search-clear:hover {
  background: var(--n-text-color-3, #999);
  color: #fff;
}

/* 过滤标签 */
.filter-tabs {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 16px;
}

.filter-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid var(--n-border-color, #d9d9d9);
  background: transparent;
  border-radius: 6px;
  font-size: 14px;
  color: var(--n-text-color-2, #666);
  cursor: pointer;
  transition: all 0.2s;
}

.filter-tab:hover {
  border-color: var(--n-primary-color, #1890ff);
  color: var(--n-primary-color, #1890ff);
}

.filter-tab.active {
  background: var(--n-primary-color, #1890ff);
  border-color: var(--n-primary-color, #1890ff);
  color: #fff;
}

/* 内容区域 */
.content-area {
  flex: 1;
  padding: 0 24px 24px;
  background: #ffffff !important;
}

/* 结果视图 */
.results-view {
  width: 100%;
  max-width: 100%;
}

.results-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--n-border-color, #f0f0f0);
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: 1px solid var(--n-border-color, #d9d9d9);
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  color: var(--n-text-color-2, #666);
  cursor: pointer;
  transition: all 0.2s;
}

.back-btn:hover {
  border-color: var(--n-primary-color, #1890ff);
  color: var(--n-primary-color, #1890ff);
}

.results-info {
  font-size: 14px;
  color: var(--n-text-color-2, #666);
}

.results-info strong {
  color: var(--n-primary-color, #1890ff);
  font-weight: 600;
}

.results-time {
  font-size: 12px;
  color: var(--n-text-color-3, #999);
  padding: 4px 10px;
  background: var(--n-color-hover, #f5f5f5);
  border-radius: 12px;
}

/* 结果列表 */
.results-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.result-group {
  background: var(--n-card-color, #fff);
  border: 1px solid var(--n-border-color, #f0f0f0);
  border-radius: 8px;
  overflow: hidden;
}

.result-group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: var(--n-color-hover, #fafafa);
  border-bottom: 1px solid var(--n-border-color, #f0f0f0);
  font-size: 13px;
  font-weight: 600;
  color: var(--n-text-color-2, #666);
}

.result-item {
  display: flex;
  align-items: center;
  padding: 14px 16px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid var(--n-border-color, #f0f0f0);
}

.result-item:last-child {
  border-bottom: none;
}

.result-item:hover {
  background: var(--n-primary-color-hover, rgba(24, 144, 255, 0.05));
}

.result-item-content {
  flex: 1;
  min-width: 0;
}

.result-item-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--n-text-color, #333);
  margin-bottom: 4px;
}

.result-item-desc {
  font-size: 13px;
  color: var(--n-text-color-3, #999);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-item-action {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--n-text-color-3, #999);
  opacity: 0;
  transition: all 0.15s;
}

.result-item:hover .result-item-action {
  opacity: 1;
}

.result-item-action:hover {
  background: var(--n-primary-color, #1890ff);
  color: #fff;
}

/* 空状态 */
.empty-view {
  text-align: center;
  padding: 60px 20px;
  background: var(--n-card-color, #fff);
  border: 1px solid var(--n-border-color, #f0f0f0);
  border-radius: 8px;
}

.empty-icon {
  width: 80px;
  height: 80px;
  margin: 0 auto 20px;
  background: var(--n-color-hover, #f5f5f5);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--n-text-color-3, #c0c0c0);
}

.empty-text {
  font-size: 16px;
  font-weight: 500;
  color: var(--n-text-color-2, #666);
  margin-bottom: 16px;
}

.empty-suggestions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  color: var(--n-text-color-3, #999);
}

.empty-suggestions button {
  padding: 6px 14px;
  border: 1px solid var(--n-border-color, #d9d9d9);
  background: transparent;
  border-radius: 4px;
  font-size: 14px;
  color: var(--n-primary-color, #1890ff);
  cursor: pointer;
  transition: all 0.2s;
}

.empty-suggestions button:hover {
  background: var(--n-primary-color, #1890ff);
  border-color: var(--n-primary-color, #1890ff);
  color: #fff;
}

/* 初始视图 */
.init-view {
  display: flex;
  justify-content: center;
  padding: 80px 20px;
}

.init-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--n-text-color-3, #999);
}

/* 响应式 */
@media (max-width: 640px) {
  .search-toolbar {
    padding: 12px 16px;
  }
  
  .main-search {
    padding: 24px 16px 16px;
  }
  
  .search-btn {
    padding: 0 16px;
  }
  
  .search-btn span {
    display: none;
  }
  
  .content-area {
    padding: 0 16px 16px;
  }
}
</style>

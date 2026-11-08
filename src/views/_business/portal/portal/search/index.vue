<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NPopover, NSpin, useMessage } from 'naive-ui';
import {
  addSearchFavorite,
  clearSearchFavorites,
  clearSearchHistory,
  deleteSearchHistory,
  fetchSearch,
  fetchSearchFavorites,
  fetchSearchHistory,
  removeSearchFavorite
} from '@/service/api/search';
import { useAuthStore } from '@/store/modules/auth';
import { SEARCH_TYPE_OPTIONS } from '@/types/api/search';
import type { FavoriteParams, SearchFavorite, SearchHistory, SearchParams, SearchResult } from '@/types/api/search';
import { resolveResultUrl } from './result-navigation';

const message = useMessage();

// 当前登录用户ID：搜索历史与收藏均按用户维度隔离。
// 开发时间：2026-09-29
// 说明：原实现把用户ID硬编码成 'admin'，导致所有登录用户共用同一份搜索历史和收藏，
// 这里改为从登录态读取真实用户ID。
const authStore = useAuthStore();
const currentUserId = computed(() => authStore.userInfo.user?.userId || '');

const keyword = ref('');
const searchType = ref<string>('all');
const showTypeDropdown = ref(false);
const loading = ref(false);
const loadingMore = ref(false);
const result = ref<SearchResult | null>(null);
const pageNum = ref(1);
// 记录最近一次成功搜索的查询上下文（关键词|类型），loadMore 校验一致，
// 避免用户中途改词但未重新搜索导致翻页串数据
const lastQueryKey = ref('');

const historyLoading = ref(false);
const historyList = ref<SearchHistory[]>([]);

const favoriteLoading = ref(false);
const favoriteList = ref<SearchFavorite[]>([]);

const showHistory = ref(true);
const showHistoryDropdown = ref(false);
const showFavoritesDropdown = ref(false);

// 分类清单与 API 类型共用一份定义，避免前后台筛选值分叉
const typeOptions = SEARCH_TYPE_OPTIONS;

// 搜索结果计算属性 - 安全处理 null
const safeWorkflows = computed(() => result.value?.workflows?.filter(Boolean) ?? []);
const safeDocuments = computed(() => result.value?.documents?.filter(Boolean) ?? []);
const safeTasks = computed(() => result.value?.tasks?.filter(Boolean) ?? []);
const safeMeetings = computed(() => result.value?.meetings?.filter(Boolean) ?? []);
const safeProjects = computed(() => result.value?.projects?.filter(Boolean) ?? []);
const safeFiles = computed(() => result.value?.files?.filter(Boolean) ?? []);
const safeUsers = computed(() => result.value?.users?.filter(Boolean) ?? []);
const safeForms = computed(() => result.value?.forms?.filter(Boolean) ?? []);
const safeNotes = computed(() => result.value?.notes?.filter(Boolean) ?? []);
const safeContracts = computed(() => result.value?.contracts?.filter(Boolean) ?? []);
const safeNotices = computed(() => result.value?.notices?.filter(Boolean) ?? []);
const safeCommunities = computed(() => result.value?.communities?.filter(Boolean) ?? []);
const safeObjectives = computed(() => result.value?.objectives?.filter(Boolean) ?? []);
const safeSchedules = computed(() => result.value?.schedules?.filter(Boolean) ?? []);
const safeOthers = computed(() => result.value?.others?.filter(Boolean) ?? []);

// 真实命中总数来自后端 categoryTotals（各分组全量命中数），与当前已展示条数对比判断是否还有更多
const hasMore = computed(() => {
  const totals = result.value?.categoryTotals;
  if (!totals) {
    return false;
  }
  const pairs: Array<[string, number]> = [
    ['workflows', safeWorkflows.value.length],
    ['documents', safeDocuments.value.length],
    ['tasks', safeTasks.value.length],
    ['meetings', safeMeetings.value.length],
    ['projects', safeProjects.value.length],
    ['files', safeFiles.value.length],
    ['users', safeUsers.value.length],
    ['forms', safeForms.value.length],
    ['notes', safeNotes.value.length],
    ['contracts', safeContracts.value.length],
    ['notices', safeNotices.value.length],
    ['communities', safeCommunities.value.length],
    ['objectives', safeObjectives.value.length],
    ['schedules', safeSchedules.value.length]
  ];
  return pairs.some(([key, displayed]) => displayed < (totals[key] ?? 0));
});

// 点击搜索类型下拉框以外的区域时收起下拉框。
// 开发时间：2026-09-29
// 说明：原实现传入匿名函数，组件卸载时无法解绑，会持续持有组件引用造成内存泄漏；
// 抽成具名函数后在 onUnmounted 中移除。
function handleDocumentClick(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (!target.closest('.search-type-select')) {
    showTypeDropdown.value = false;
  }
}

onMounted(() => {
  loadHistory();
  loadFavorites();
  document.addEventListener('click', handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
});

async function handleSearch() {
  if (!keyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }

  loading.value = true;
  showHistory.value = false;
  pageNum.value = 1;
  try {
    const params: SearchParams = {
      keyword: keyword.value.trim(),
      searchType: searchType.value !== 'all' ? searchType.value : undefined,
      userId: currentUserId.value,
      pageNum: pageNum.value,
      pageSize: 20
    };
    const res = await fetchSearch(params);
    result.value = res;
    lastQueryKey.value = `${keyword.value.trim()}|${searchType.value}`;
  } catch {
    message.error('搜索失败');
  } finally {
    loading.value = false;
  }
}

// 加载下一页：同一关键词/类型下翻页，将各分组结果追加到当前结果后
async function loadMore() {
  if (loadingMore.value || !hasMore.value) {
    return;
  }
  // 用户中途改了关键词/类型却没重新搜索：回到第一页用新条件重新检索，避免翻页串数据
  const currentKey = `${keyword.value.trim()}|${searchType.value}`;
  if (currentKey !== lastQueryKey.value) {
    await handleSearch();
    return;
  }
  loadingMore.value = true;
  pageNum.value += 1;
  try {
    const params: SearchParams = {
      keyword: keyword.value.trim(),
      searchType: searchType.value !== 'all' ? searchType.value : undefined,
      userId: currentUserId.value,
      pageNum: pageNum.value,
      pageSize: 20
    };
    mergeResult(await fetchSearch(params));
  } catch {
    message.error('加载更多失败');
    pageNum.value -= 1;
  } finally {
    loadingMore.value = false;
  }
}

// 各分组字段名与 SearchResult 保持一致，用于翻页时按字段追加，避免逐字段书写导致圈复杂度超标
const RESULT_FIELDS = [
  'workflows',
  'documents',
  'tasks',
  'meetings',
  'projects',
  'files',
  'users',
  'forms',
  'notes',
  'contracts',
  'notices',
  'communities',
  'objectives',
  'schedules',
  'others'
] as const;

function mergeResult(next: SearchResult) {
  const cur = result.value;
  if (!cur) {
    result.value = next;
    return;
  }
  for (const field of RESULT_FIELDS) {
    const prev = (cur[field] ?? []) as unknown[];
    const added = (next[field] ?? []) as unknown[];
    (cur as Record<string, unknown[]>)[field] = [...prev, ...added];
  }
}

async function loadHistory() {
  // 未取到登录用户时直接返回，避免用空 userId 请求后端导致参数校验失败
  if (!currentUserId.value) {
    historyList.value = [];
    return;
  }
  historyLoading.value = true;
  try {
    const res = await fetchSearchHistory(currentUserId.value, 20);
    historyList.value = Array.isArray(res) ? res : [];
  } catch {
    message.warning('加载历史记录失败');
    historyList.value = [];
  } finally {
    historyLoading.value = false;
  }
}

async function loadFavorites() {
  // 未取到登录用户时直接返回，避免用空 userId 请求后端导致参数校验失败
  if (!currentUserId.value) {
    favoriteList.value = [];
    return;
  }
  favoriteLoading.value = true;
  try {
    const res = await fetchSearchFavorites(currentUserId.value);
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
      userId: currentUserId.value,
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
    await removeSearchFavorite(id, currentUserId.value);
    message.success('取消收藏成功');
    loadFavorites();
  } catch {
    message.error('取消收藏失败');
  }
}

async function handleDeleteHistory(keywordStr: string) {
  try {
    await deleteSearchHistory(currentUserId.value, keywordStr);
    message.success('删除成功');
    loadHistory();
  } catch {
    message.error('删除失败');
  }
}

async function handleClearHistory() {
  try {
    await clearSearchHistory(currentUserId.value);
    message.success('清除成功');
    loadHistory();
  } catch {
    message.error('清除失败');
  }
}

async function handleClearFavorites() {
  try {
    await clearSearchFavorites(currentUserId.value);
    message.success('清除成功');
    loadFavorites();
  } catch {
    message.error('清除失败');
  }
}

const router = useRouter();

// 结果项按分组 + source 解析详情地址；未注册路由只提示，不跳到 404
function openResult(kind: string, item: object) {
  const url = resolveResultUrl(kind, item);
  if (!url) {
    message.info('该类型暂无可用详情页');
    return;
  }
  const target = router.resolve(url);
  if (!target.matched.length) {
    message.warning('未找到对应页面');
    return;
  }
  router.push(url);
}

function selectType(type: string) {
  searchType.value = type;
  showTypeDropdown.value = false;
}

function goBack() {
  showHistory.value = true;
  keyword.value = '';
  result.value = null;
}

// 历史/收藏列表统一过滤空项后再渲染，避免数组中存在 null 项时访问属性报错
const safeHistoryList = computed(() => historyList.value.filter(Boolean));
const safeFavoriteList = computed(() => favoriteList.value.filter(Boolean));
</script>

<template>
  <div class="search-page" style="--n-color: #f6f6f6">
    <!-- 顶部工具栏 -->
    <div class="search-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">全局搜索</span>
      </div>
      <div class="toolbar-right">
        <NPopover
          trigger="click"
          placement="bottom-end"
          :show="showHistoryDropdown"
          @update:show="
            val => {
              showHistoryDropdown = val;
              showFavoritesDropdown = false;
            }
          "
        >
          <template #trigger>
            <button class="toolbar-btn" :class="{ active: showHistoryDropdown }">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5" />
                <path d="M12 7V12L15 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              <span>历史</span>
              <span v-if="safeHistoryList.length" class="toolbar-badge">
                {{ safeHistoryList.length }}
              </span>
            </button>
          </template>
          <div class="quick-panel">
            <div class="quick-panel-head">
              <span>搜索历史</span>
              <button v-if="safeHistoryList.length" class="quick-panel-clear" @click="handleClearHistory">清空</button>
            </div>
            <div v-if="!safeHistoryList.length" class="quick-panel-empty">暂无历史记录</div>
            <div v-for="item in safeHistoryList" :key="item.id" class="quick-panel-item">
              <span class="quick-panel-keyword" @click="handleHistoryClick(item)">{{ item.keyword }}</span>
              <button class="quick-panel-del" title="删除该条历史" @click="handleDeleteHistory(item.keyword)">×</button>
            </div>
          </div>
        </NPopover>

        <NPopover
          trigger="click"
          placement="bottom-end"
          :show="showFavoritesDropdown"
          @update:show="
            val => {
              showFavoritesDropdown = val;
              showHistoryDropdown = false;
            }
          "
        >
          <template #trigger>
            <button class="toolbar-btn" :class="{ active: showFavoritesDropdown }">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
              <span>收藏</span>
              <span v-if="safeFavoriteList.length" class="toolbar-badge">
                {{ safeFavoriteList.length }}
              </span>
            </button>
          </template>
          <div class="quick-panel">
            <div class="quick-panel-head">
              <span>搜索收藏</span>
              <button v-if="safeFavoriteList.length" class="quick-panel-clear" @click="handleClearFavorites">
                清空
              </button>
            </div>
            <div v-if="!safeFavoriteList.length" class="quick-panel-empty">暂无收藏记录</div>
            <div v-for="item in safeFavoriteList" :key="item.id" class="quick-panel-item">
              <span class="quick-panel-keyword" @click="handleFavoriteClick(item)">
                {{ item.name || item.keyword }}
              </span>
              <button class="quick-panel-del" title="取消收藏" @click="handleRemoveFavorite(item.id)">×</button>
            </div>
          </div>
        </NPopover>
      </div>
    </div>

    <!-- 主搜索区域 -->
    <div class="main-search">
      <div class="search-box">
        <div
          class="search-type-select"
          role="button"
          tabindex="0"
          @click="showTypeDropdown = !showTypeDropdown"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="type-label">{{ typeOptions.find(t => t.value === searchType)?.label || '全部' }}</span>
          <svg
            class="type-arrow"
            :class="{ 'arrow-open': showTypeDropdown }"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M6 9L12 15L18 9"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </div>
        <div v-if="showTypeDropdown" class="type-dropdown" style="top: 46px">
          <div
            v-for="option in typeOptions"
            :key="option.value"
            class="type-option"
            :class="{ active: searchType === option.value }"
            role="button"
            tabindex="0"
            @click.stop="selectType(option.value)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            {{ option.label }}
          </div>
        </div>
        <div class="search-input-wrapper">
          <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
            <circle cx="11" cy="11" r="7" stroke="#999" stroke-width="2" />
            <path d="M21 21L16 16" stroke="#999" stroke-width="2" stroke-linecap="round" />
          </svg>
          <input
            v-model="keyword"
            type="text"
            class="search-input"
            placeholder="搜索工作流、任务、会议、文档、项目..."
            @keyup.enter="handleSearch"
          />
          <button v-if="keyword" class="search-clear" @click="keyword = ''">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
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
        <div v-if="result" class="results-header">
          <button class="back-btn" @click="goBack">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M19 12H5M12 19L5 12L12 5"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            返回
          </button>
          <span class="results-info">
            找到
            <strong>{{ result.totalCount }}</strong>
            个结果
          </span>
          <span class="results-time">{{ result.costTime }}ms</span>
        </div>

        <!-- 有结果 -->
        <div v-if="result && result.totalCount > 0" class="results-list">
          <!-- 工作流 -->
          <div v-if="safeWorkflows.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M9 12H15M9 16H15M17 21H7C5.89543 21 5 20.1046 5 19V5C5 3.89543 5.89543 3 7 3H12.5858C12.851 3 13.1054 3.10536 13.2929 3.29289L18.7071 8.70711C18.8946 8.89464 19 9.149 19 9.41421V19C19 20.1046 18.1046 21 17 21Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
              流程（定义 / 实例）
              <span class="group-count">{{ safeWorkflows.length }}</span>
            </div>
            <div
              v-for="item in safeWorkflows"
              :key="item.procId"
              class="result-item"
              @click="openResult('workflow', item)"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.procName }}</div>
                <div class="result-item-desc">{{ item.procCategory }} · {{ item.status }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.procName)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 文档 -->
          <div v-if="safeDocuments.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M14 2V8H20" stroke="currentColor" stroke-width="1.5" />
              </svg>
              文档
              <span class="group-count">{{ safeDocuments.length }}</span>
            </div>
            <div v-for="item in safeDocuments" :key="item.id" class="result-item" @click="openResult('document', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.content?.substring(0, 80) }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 任务 -->
          <div v-if="safeTasks.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M9 5H7C5.89543 5 5 5.89543 5 7V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V7C19 5.89543 18.1046 5 17 5H15M9 5C9 6.10457 9.89543 7 11 7H13C14.1046 7 15 6.10457 15 5M9 5C9 3.89543 9.89543 3 11 3H13C14.1046 3 15 3.89543 15 5M9 12L11 14L15 10"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              任务
              <span class="group-count">{{ safeTasks.length }}</span>
            </div>
            <div v-for="item in safeTasks" :key="item.id" class="result-item" @click="openResult('task', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.taskNo }} · {{ item.status }} · {{ item.creator }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 会议 -->
          <div v-if="safeMeetings.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M8 7V4C8 3.44772 8.44772 3 9 3H15C15.5523 3 16 3.44772 16 4V7M3 21V19C3 17.8954 3.89543 17 5 17H19C20.1046 17 21 17.8954 21 19V21M5 7H19C20.1046 7 21 7.89543 21 9V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V9C3 7.89543 3.89543 7 5 7Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
              会议
              <span class="group-count">{{ safeMeetings.length }}</span>
            </div>
            <div v-for="item in safeMeetings" :key="item.id" class="result-item" @click="openResult('meeting', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.meetingTitle }}</div>
                <div class="result-item-desc">{{ item.meetingType }} · {{ item.hostName }} · {{ item.startTime }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.meetingTitle)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 项目 -->
          <div v-if="safeProjects.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 7C3 5.89543 3.89543 5 5 5H19C20.1046 5 21 5.89543 21 7V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M3 9H21M7 13H10M7 16H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              项目
              <span class="group-count">{{ safeProjects.length }}</span>
            </div>
            <div v-for="item in safeProjects" :key="item.id" class="result-item" @click="openResult('project', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.projectName }}</div>
                <div class="result-item-desc">{{ item.projectNo }} · {{ item.status }} · 进度 {{ item.progress }}%</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.projectName)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 文件 -->
          <div v-if="safeFiles.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M13 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V9L13 2Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M13 2V9H20" stroke="currentColor" stroke-width="1.5" />
              </svg>
              文件
              <span class="group-count">{{ safeFiles.length }}</span>
            </div>
            <div v-for="item in safeFiles" :key="item.id" class="result-item" @click="openResult('file', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.fileName }}</div>
                <div class="result-item-desc">{{ item.fileSuffix }} · {{ item.createBy }} · {{ item.createTime }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.fileName)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 用户 -->
          <div v-if="safeUsers.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 12C14.2091 12 16 10.2091 16 8C16 5.79086 14.2091 4 12 4C9.79086 4 8 5.79086 8 8C8 10.2091 9.79086 12 12 12Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M4 20C4 16.6863 6.68629 14 10 14H14C17.3137 14 20 16.6863 20 20"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                />
              </svg>
              用户
              <span class="group-count">{{ safeUsers.length }}</span>
            </div>
            <div v-for="item in safeUsers" :key="item.userId" class="result-item" @click="openResult('user', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.nickName }} ({{ item.userName }})</div>
                <div class="result-item-desc">{{ item.email }} · {{ item.phonenumber }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.nickName)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 表单 -->
          <div v-if="safeForms.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M9 2H15L21 8V20C21 20.5523 20.5523 21 20 21H4C3.44772 21 3 20.5523 3 20V3C3 2.44772 3.44772 2 4 2H9Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M7 10H17M7 14H17M7 18H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              表单
              <span class="group-count">{{ safeForms.length }}</span>
            </div>
            <div v-for="item in safeForms" :key="item.id" class="result-item" @click="openResult('form', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.formName }}</div>
                <div class="result-item-desc">{{ item.category }} · {{ item.marketStatus }} · {{ item.createBy }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.formName)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 笔记 -->
          <div v-if="safeNotes.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 4C4 2.89543 4.89543 2 6 2H18C19.1046 2 20 2.89543 20 4V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V4Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M8 6H16M8 10H16M8 14H12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              笔记
              <span class="group-count">{{ safeNotes.length }}</span>
            </div>
            <div v-for="item in safeNotes" :key="item.id" class="result-item" @click="openResult('note', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.summary || item.content?.substring(0, 80) }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 合同 -->
          <div v-if="safeContracts.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 4C4 2.89543 4.89543 2 6 2H14L20 8V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V4Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M8 12H16M8 16H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              合同
              <span class="group-count">{{ safeContracts.length }}</span>
            </div>
            <div v-for="item in safeContracts" :key="item.id" class="result-item" @click="openResult('contract', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.contractName }}</div>
                <div class="result-item-desc">
                  {{ item.contractNo }} · {{ item.partyA }} → {{ item.partyB }} · {{ item.status }}
                </div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.contractName)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 公告 -->
          <div v-if="safeNotices.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 10C3 6.13401 6.13401 3 10 3H14C17.866 3 21 6.13401 21 10V11C21 11.5523 20.5523 12 20 12H4C3.44772 12 3 11.5523 3 11V10Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M5 12V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V12"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
              公告
              <span class="group-count">{{ safeNotices.length }}</span>
            </div>
            <div v-for="item in safeNotices" :key="item.id" class="result-item" @click="openResult('notice', item)">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.noticeType }} · {{ item.createBy }} · {{ item.createTime }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 社区 -->
          <div v-if="safeCommunities.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2C6.477 2 2 6.477 2 12C2 14.2091 2.713 16.2443 3.927 17.889L2 22L6.111 20.073C7.756 21.287 9.791 22 12 22C17.523 22 22 17.523 22 12C22 6.477 17.523 2 12 2Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
              社区
              <span class="group-count">{{ safeCommunities.length }}</span>
            </div>
            <div
              v-for="item in safeCommunities"
              :key="item.id"
              class="result-item"
              @click="openResult('community', item)"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.module }} · {{ item.userName }} · 浏览 {{ item.viewCount }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 目标 -->
          <div v-if="safeObjectives.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5" />
                <circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="1.5" />
                <circle cx="12" cy="12" r="1.5" fill="currentColor" />
              </svg>
              目标
              <span class="group-count">{{ safeObjectives.length }}</span>
            </div>
            <div
              v-for="item in safeObjectives"
              :key="`${item.source}-${item.id}`"
              class="result-item"
              @click="openResult('objective', item)"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">
                  {{ item.objectiveNo }} · {{ item.objectiveType }} · 进度 {{ item.progress }}%
                </div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 日程 -->
          <div v-if="safeSchedules.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.5" />
                <path d="M3 10H21M8 3V7M16 3V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              日程
              <span class="group-count">{{ safeSchedules.length }}</span>
            </div>
            <div
              v-for="item in safeSchedules"
              :key="`${item.source}-${item.id}`"
              class="result-item"
              @click="openResult('schedule', item)"
            >
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.scheduleType }} · {{ item.startTime }} · {{ item.location }}</div>
              </div>
              <button class="result-item-action" @click.stop="handleAddFavorite(item.title)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 21L12 16L5 21V5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V21Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- 其他 -->
          <div v-if="safeOthers.length" class="result-group">
            <div class="result-group-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M22 19C22 20.1046 21.1046 21 20 21H4C2.89543 21 2 20.1046 2 19V5C2 3.89543 2.89543 3 4 3H20C21.1046 3 22 3.89543 22 5V19Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M8.5 10C9.32843 10 10 9.32843 10 8.5C10 7.67157 9.32843 7 8.5 7C7.67157 7 7 7.67157 7 8.5C7 9.32843 7.67157 10 8.5 10Z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M20 15L16 11M16 11L20 7M16 11L12 15M16 11L12 7"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                />
              </svg>
              其他
              <span class="group-count">{{ safeOthers.length }}</span>
            </div>
            <div v-for="(item, index) in safeOthers" :key="index" class="result-item">
              <div class="result-item-content">
                <div class="result-item-title">{{ item.title }}</div>
                <div class="result-item-desc">{{ item.summary }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 加载更多 -->
        <div v-if="hasMore" class="load-more-wrap">
          <button class="load-more-btn" :disabled="loadingMore" @click="loadMore">
            <NSpin v-if="loadingMore" :size="14" />
            <span>{{ loadingMore ? '加载中...' : '加载更多' }}</span>
          </button>
        </div>

        <!-- 空结果 -->
        <div v-else class="empty-view">
          <div class="empty-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.5" />
              <path d="M21 21L16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
          </div>
          <div class="empty-text">未找到相关结果</div>
          <div class="empty-suggestions">
            <span>试试：</span>
            <button
              @click="
                keyword = '请假';
                handleSearch();
              "
            >
              请假
            </button>
            <button
              @click="
                keyword = '报销';
                handleSearch();
              "
            >
              报销
            </button>
            <button
              @click="
                keyword = '采购';
                handleSearch();
              "
            >
              采购
            </button>
          </div>
        </div>
      </div>

      <!-- 初始状态 -->
      <div v-else class="init-view">
        <div class="init-hint">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.5" />
            <path d="M21 21L16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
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
  min-height: 100%;
  display: flex;
  flex-direction: column;
  color: var(--n-text-color, #333);
  position: relative;
  z-index: 1;
  /* 20260902-让整个搜索页面卡片化：边框 + 圆角 + 阴影，让圆角视觉上可见。
     内部各 section 用 border-bottom 分隔，与外圆角 + 阴影共同构成卡片层次。 */
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgba(128, 128, 128, 0.16);
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

/* 覆盖父级 bg-layout 背景 */
:deep(.bg-layout) {
  background-color: #f6f6f6 !important;
}

/* 顶部工具栏 - 不再各自刷白底，由 .search-page 统一卡片化 */
.search-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  border-bottom: 1px solid var(--n-border-color, #f0f0f0);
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
  background: rgb(var(--container-bg-color));
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  font-size: 13px;
  color: var(--n-text-color, #666);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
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

/* 历史/收藏快捷面板
   开发时间：2026-09-29
   说明：原实现用 NDropdown 只能展示列表、无法承载"删除单条/清空"操作，
   导致 handleDeleteHistory 等函数成为死代码；改为自定义面板后这两个能力才可用。 */
.quick-panel {
  width: 260px;
  max-height: 320px;
  overflow-y: auto;
}

.quick-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--n-border-color, #f0f0f0);
  font-size: 13px;
  font-weight: 600;
  color: var(--n-text-color, #333);
}

.quick-panel-clear {
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--n-primary-color, #1890ff);
  cursor: pointer;
}

.quick-panel-clear:hover {
  text-decoration: underline;
}

.quick-panel-empty {
  padding: 16px 0;
  text-align: center;
  font-size: 13px;
  color: var(--n-text-color-3, #999);
}

.quick-panel-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
}

.quick-panel-item:hover {
  background: var(--n-color-hover, #f5f5f5);
}

.quick-panel-keyword {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--n-text-color, #333);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick-panel-keyword:hover {
  color: var(--n-primary-color, #1890ff);
}

.quick-panel-del {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  border: none;
  background: transparent;
  border-radius: 50%;
  font-size: 14px;
  line-height: 1;
  color: var(--n-text-color-3, #999);
  cursor: pointer;
}

.quick-panel-del:hover {
  background: var(--n-border-color, #d9d9d9);
  color: var(--n-text-color, #333);
}

/* 主搜索区域 - 不再各自刷白底 */
.main-search {
  padding: 32px 24px 24px;
}

.search-box {
  display: flex;
  align-items: center;
  width: 500px;
  margin: 0 auto;
  height: 50px;
  border: 2px solid var(--n-primary-color, #1890ff);
  border-radius: 25px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: rgb(var(--container-bg-color));
  position: relative;
}

.search-type-select {
  width: 130px;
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
  width: 140px !important;
  max-width: 140px !important;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e8e8e8;
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  z-index: 1000;
  overflow: hidden;
  flex-shrink: 0;
  max-height: 360px;
  overflow-y: auto;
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
  background: var(--hover-bg-color);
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
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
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
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  font-size: 14px;
  color: var(--n-text-color-2, #666);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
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

/* 内容区域 - 不再刷白底 */
.content-area {
  flex: 1;
  padding: 0 24px 24px;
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
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  font-size: 13px;
  color: var(--n-text-color-2, #666);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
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
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
}

/* 结果列表 */
.results-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 加载更多 */
.load-more-wrap {
  display: flex;
  justify-content: center;
  padding: 20px 0 8px;
}

.load-more-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 24px;
  border: 1px solid var(--n-border-color, #d9d9d9);
  background: rgb(var(--container-bg-color));
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  font-size: 14px;
  color: var(--n-primary-color, #1890ff);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.load-more-btn:hover:not(:disabled) {
  border-color: var(--n-primary-color, #1890ff);
  background: var(--n-primary-color-hover, #1890ff10);
}

.load-more-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.result-group {
  background: var(--n-card-color, #fff);
  border: 1px solid var(--n-border-color, #f0f0f0);
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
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

.group-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  background: #e6f7ff;
  color: #1890ff;
  font-size: 11px;
  font-weight: 600;
  border-radius: 9px;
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
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--n-text-color-3, #999);
  opacity: 0;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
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
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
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
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  font-size: 14px;
  color: var(--n-primary-color, #1890ff);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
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

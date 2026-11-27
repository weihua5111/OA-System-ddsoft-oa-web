<script setup lang="ts">
// 20261127-chenweihua：问答广场——概览统计 + 分类速选 + 状态筛选 + 页签/标签/关键词 + 积分与热标签侧栏。
// 依赖：demo/source、QuestionCard、PointsSidePanel、utils/time、styles/answer.css。
// 约束：真实模式下拿不到的统计维度返回 null 并整项隐藏，不用 0 冒充；点赞乐观更新失败回滚。
// 20261127-chenweihua：演示开关已上提到 answer-shell 顶栏；本页支持 ?keyword=（顶栏搜索跳转）。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AddOutline, SearchOutline } from '@vicons/ionicons5';
import type { CategoryVO, PointsAccountVO, QuestionVO, TagVO } from '@/types/api/answer';
import {
  fetchCategoryList,
  fetchHotTags,
  fetchLikeQuestion,
  fetchPointsAccount,
  fetchQuestionList,
  fetchSquareStats,
  fetchUnlikeQuestion
} from './demo/source';
import type { SquareStats } from './demo/source';
import QuestionCard from './components/QuestionCard.vue';
import PointsSidePanel from './components/PointsSidePanel.vue';
import { demoMode } from './demo/mode';
import { formatCount } from './utils/time';
import './styles/answer.css';

defineOptions({ name: 'AnswerSquare' });

const route = useRoute();
const router = useRouter();

/* 列表状态 */

const list = ref<QuestionVO[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const tab = ref('latest');
const categoryId = ref<string | null>(null);
const tagId = ref<string | null>(null);
const status = ref<string | null>(null);
/** 已生效的搜索词（回车才生效）；searchInput 是输入框实时值 */
const keyword = ref(typeof route.query.keyword === 'string' ? route.query.keyword : '');
const searchInput = ref(keyword.value);
const loading = ref(false);
/** 与空态区分：接口失败（网络/403/5xx）不能显示成「还没有问题」 */
const loadError = ref(false);

const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '待解决', value: 'open' },
  { label: '已解决', value: 'resolved' },
  { label: '已关闭', value: 'closed' }
];

/**
 * 排序页签（20261127-chenweihua）：原来借 NTabs 只渲染页签条，四个 NTabPane 都是空面板，
 * 白白多渲染一个空 .n-tab-pane 和整条导航行；改成同款胶囊按钮，外观一致但不再占额外高度。
 */
const tabOptions = [
  { label: '最新', value: 'latest' },
  { label: '热门', value: 'hot' },
  { label: '悬赏', value: 'bounty' },
  { label: '未回答', value: 'unanswered' }
];

/* 元数据、统计与积分 */

const categories = ref<CategoryVO[]>([]);
const hotTags = ref<TagVO[]>([]);
const pointsAccount = ref<PointsAccountVO | null>(null);
const pointsLoading = ref(false);
const stats = ref<SquareStats | null>(null);

const tagOptions = computed(() => hotTags.value.map(t => ({ label: t.name, value: t.id })));
const asideTags = computed(() => hotTags.value.slice(0, 8));

const statItems = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [
    { label: '问题总数', value: s.questionTotal },
    { label: '回答总数', value: s.answerTotal },
    { label: '已解决', value: s.resolvedTotal },
    { label: '待解决', value: s.unansweredTotal },
    { label: '悬赏中', value: s.bountyActive },
    { label: '贡献者', value: s.contributors }
  ].filter((item): item is { label: string; value: number } => item.value !== null);
});

const hasFilter = computed(() => Boolean(categoryId.value || tagId.value || status.value || keyword.value));

function activeFilterText(): string {
  const parts: string[] = [];
  if (categoryId.value) parts.push(categories.value.find(c => c.id === categoryId.value)?.name ?? '分类');
  if (tagId.value) parts.push(hotTags.value.find(t => t.id === tagId.value)?.name ?? '标签');
  if (status.value) parts.push(statusOptions.find(o => o.value === status.value)?.label ?? '状态');
  if (keyword.value) parts.push(`“${keyword.value}”`);
  return parts.join(' · ');
}

/** 竞态守卫：快速切换页签/筛选时，只认最后一次请求的结果 */
let loadSeq = 0;

async function loadList() {
  loadSeq += 1;
  const seq = loadSeq;
  loading.value = true;
  const { data, error } = await fetchQuestionList({
    tab: tab.value,
    categoryId: categoryId.value ?? undefined,
    tagId: tagId.value ?? undefined,
    status: status.value ?? undefined,
    keyword: keyword.value || undefined,
    pageNum: pageNum.value,
    pageSize: pageSize.value
  });
  if (seq !== loadSeq) return;
  loading.value = false;
  if (error) {
    // 错误提示由统一 request 全局弹出，这里只清空展示错误态（可重试），不吞错也不造假数据
    list.value = [];
    total.value = 0;
    loadError.value = true;
    return;
  }
  loadError.value = false;
  list.value = data.rows;
  total.value = data.total;
}

async function loadMeta() {
  const [cats, tags] = await Promise.all([fetchCategoryList(), fetchHotTags()]);
  // 失败清空而非保留上一模式数据：关闭演示后不静默展示演示元数据
  categories.value = cats.error ? [] : cats.data;
  hotTags.value = tags.error ? [] : tags.data;
}

async function loadStats() {
  const { data, error } = await fetchSquareStats();
  stats.value = error ? null : data;
}

async function loadPoints() {
  pointsLoading.value = true;
  const { data, error } = await fetchPointsAccount();
  pointsLoading.value = false;
  pointsAccount.value = error ? null : data;
}

onMounted(() => {
  loadList();
  loadMeta();
  loadStats();
  loadPoints();
});

/** 页签/筛选变化 → 回到第一页重载 */
watch([tab, categoryId, tagId, status, keyword], () => {
  pageNum.value = 1;
  loadList();
});

/** 顶栏搜索跳转：同一路径仅 query 变化，外壳不会重挂本页，需在这里同步关键词 */
watch(
  () => route.query.keyword,
  value => {
    const kw = typeof value === 'string' ? value.trim() : '';
    if (kw === keyword.value) return;
    searchInput.value = kw;
    keyword.value = kw;
  }
);

/** 演示开关切换 → 当前页立即按新数据源重载 */
watch(demoMode, () => {
  pageNum.value = 1;
  loadList();
  loadMeta();
  loadStats();
  loadPoints();
});

/** 搜索词回写 URL，保证刷新/分享后筛选态一致（replace 不污染历史） */
function syncKeywordToUrl(kw: string): void {
  if ((route.query.keyword ?? '') === kw) return;
  router.replace({ path: '/answer', query: kw ? { keyword: kw } : {} });
}

function onSearch() {
  const kw = searchInput.value.trim();
  keyword.value = kw;
  syncKeywordToUrl(kw);
}

function clearFilters() {
  categoryId.value = null;
  tagId.value = null;
  status.value = null;
  keyword.value = '';
  searchInput.value = '';
  syncKeywordToUrl('');
}

function onPageChange(page: number) {
  pageNum.value = page;
  loadList();
}

/* 点赞：乐观更新 + 失败回滚 */

/** 在途点赞去重（同一问题连点只发一次请求） */
const pendingLikes = new Set<string>();

async function onLike(id: string) {
  const question = list.value.find(item => item.id === id);
  if (!question || pendingLikes.has(id)) return;
  pendingLikes.add(id);

  const prevLiked = question.isLiked;
  const prevCount = question.likeCount;
  question.isLiked = !prevLiked;
  question.likeCount = prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1;

  const { error } = prevLiked ? await fetchUnlikeQuestion(id) : await fetchLikeQuestion(id);
  if (error) {
    question.isLiked = prevLiked;
    question.likeCount = prevCount;
  }
  pendingLikes.delete(id);
}

/* 跳转 */

function onOpen(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}

function goAsk() {
  router.push('/answer/ask');
}
</script>

<template>
  <div class="answer-module answer-square">
    <div class="answer-layout">
      <div class="square-main">
        <section class="answer-hero">
          <div class="hero-top">
            <div class="hero-copy">
              <h1 class="answer-hero__title">有问题，就有答案</h1>
              <p class="answer-hero__desc">向同事提问、分享经验、用悬赏加速解决；被采纳的回答会获得积分。</p>
            </div>
            <NButton type="primary" class="hero-ask" @click="goAsk">
              <template #icon>
                <NIcon :component="AddOutline" />
              </template>
              我要提问
            </NButton>
          </div>
          <div v-if="statItems.length" class="answer-stats hero-stats">
            <div v-for="item in statItems" :key="item.label" class="answer-stat">
              <div class="answer-stat__value">{{ formatCount(item.value) }}</div>
              <div class="answer-stat__label">{{ item.label }}</div>
            </div>
          </div>
        </section>

        <div class="answer-surface square-panel">
          <div class="tab-chips">
            <button
              v-for="item in tabOptions"
              :key="item.value"
              type="button"
              class="cat-chip"
              :class="{ 'cat-chip--on': tab === item.value }"
              @click="tab = item.value"
            >
              {{ item.label }}
            </button>
          </div>

          <div class="filter-row answer-toolbar">
            <NSelect
              v-model:value="tagId"
              :options="tagOptions"
              clearable
              filterable
              placeholder="全部标签"
              class="filter-select"
            />
            <NSelect v-model:value="status" :options="statusOptions" placeholder="全部状态" class="filter-select" />
            <NInput
              v-model:value="searchInput"
              clearable
              placeholder="搜索标题或正文，回车确认"
              class="filter-search"
              @keyup.enter="onSearch"
              @clear="onSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" />
              </template>
            </NInput>
          </div>

          <div v-if="categories.length" class="cat-chips">
            <button type="button" class="cat-chip" :class="{ 'cat-chip--on': !categoryId }" @click="categoryId = null">
              全部
            </button>
            <button
              v-for="cat in categories"
              :key="cat.id"
              type="button"
              class="cat-chip"
              :class="{ 'cat-chip--on': categoryId === cat.id }"
              @click="categoryId = cat.id"
            >
              {{ cat.name }}
            </button>
          </div>

          <div class="answer-resultbar">
            <span>
              共
              <b class="answer-strong">{{ total }}</b>
              个问题
              <template v-if="hasFilter">· 筛选：{{ activeFilterText() }}</template>
            </span>
            <NButton v-if="hasFilter" text size="tiny" @click="clearFilters">清除筛选</NButton>
          </div>

          <div v-if="loading && !list.length" class="q-list" aria-busy="true">
            <div v-for="i in 4" :key="i" class="answer-card q-skeleton">
              <NSkeleton text class="skel-lg" />
              <NSkeleton text :repeat="2" />
              <NSkeleton text class="skel-sm" />
            </div>
          </div>

          <div v-else class="q-list">
            <div v-if="!list.length" class="answer-empty">
              <template v-if="loadError">
                <span>问题列表加载失败，可能是网络异常或暂无访问权限</span>
                <div class="empty-actions">
                  <NButton size="small" @click="loadList">重试</NButton>
                </div>
              </template>
              <template v-else>
                <span>{{ hasFilter ? '没有符合条件的问题' : '还没有问题，来提第一个问' }}</span>
                <div class="empty-actions">
                  <NButton v-if="hasFilter" size="small" @click="clearFilters">清除筛选</NButton>
                  <NButton type="primary" size="small" @click="goAsk">去提问</NButton>
                </div>
              </template>
            </div>
            <QuestionCard
              v-for="question in list"
              :key="question.id"
              :question="question"
              @like="onLike"
              @open="onOpen"
            />
          </div>

          <div v-if="total > pageSize" class="pager">
            <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="onPageChange" />
          </div>
        </div>
      </div>

      <aside class="answer-aside square-side">
        <PointsSidePanel :account="pointsAccount" :loading="pointsLoading" />
        <div v-if="asideTags.length" class="answer-panel">
          <div class="answer-panel__title">热门标签</div>
          <div class="aside-tags">
            <button
              v-for="tag in asideTags"
              :key="tag.id"
              type="button"
              class="aside-tag"
              :class="{ 'aside-tag--on': tagId === tag.id }"
              @click="tagId = tagId === tag.id ? null : tag.id"
            >
              <span>{{ tag.name }}</span>
              <span class="aside-tag-count">{{ tag.useCount }}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.answer-square {
  padding: 16px;
}
.square-main {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
/* 2026-11-27 chenweihua：首屏说明区横向排版，eyebrow、标题、描述默认一行显示；宽度不够时按项自动换行，避免溢出 */
.hero-copy {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  min-width: 0;
}
/* 行内排版下标题自带的上下外边距会撑开行高，这里清零由 flex gap 统一控制间距 */
.hero-copy .answer-hero__title {
  margin: 0;
}
.hero-ask {
  flex: 0 0 auto;
}
.hero-stats {
  margin-top: 18px;
}
.hero-stats .answer-stat {
  background: rgb(var(--primary-color) / 0.06);
}
.square-panel {
  padding: 8px 16px 16px;
}
.filter-row {
  margin: 12px 0 10px;
}
/* 排序胶囊行：替代原来的 NTabs 页签条，样式与分类胶囊一致 */
.tab-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 2px;
}
.filter-select {
  width: 170px;
}
.filter-search {
  flex: 1 1 220px;
  min-width: 200px;
}
.cat-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.cat-chip {
  height: 26px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    color 0.15s,
    border-color 0.15s,
    background 0.15s;
}
.cat-chip:hover {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.4);
}
.cat-chip--on {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.45);
  background: rgb(var(--primary-color) / 0.09);
}
.answer-resultbar {
  padding-bottom: 8px;
}
.q-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 240px;
  padding-top: 4px;
}
.q-skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.q-skeleton .skel-lg {
  width: 62%;
}
.q-skeleton .skel-sm {
  width: 32%;
}
.q-skeleton:hover {
  transform: none;
  box-shadow: none;
  border-color: var(--line-color);
}
.empty-actions {
  display: flex;
  gap: 8px;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.aside-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.aside-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--line-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
}
.aside-tag:hover {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.4);
}
.aside-tag--on {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.45);
  background: rgb(var(--primary-color) / 0.09);
}
.aside-tag-count {
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 720px) {
  .hero-top {
    flex-direction: column;
  }
  .filter-select {
    width: 100%;
  }
}
</style>

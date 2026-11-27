<script setup lang="ts">
/**
 * 知识空间页：左侧目录树 + 右侧文档列表。
 *
 * 20261127-chenweihua：
 * 1. 目录点击只改本地筛选（不写 URL），避免每点一次目录就压一条历史记录；
 * 2. 初始选中目录读 `?categoryId`，让文档详情面包屑能精确跳回所属目录；
 * 3. 选父目录时后端已展开子孙目录（点击一级目录能看到整棵子树），前端不做二次过滤。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NPagination, NSpin, useMessage } from 'naive-ui';
import { fetchWikiArticlePage, fetchWikiCategoryTree, fetchWikiSpaceDetail } from '@/service/api/wiki';
import { useAuth } from '@/hooks/business/auth';
import type { WikiArticleVO, WikiCategoryNode, WikiSpaceVO } from '@/types/api/wiki';
import WikiArticleItem from './components/WikiArticleItem.vue';
import WikiCategoryTree from './components/WikiCategoryTree.vue';
import { WIKI_ARTICLE_EDIT } from './shared';

defineOptions({ name: 'WikiSpace' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const canWrite = computed(() => hasAuth(WIKI_ARTICLE_EDIT));

const spaceId = computed(() => String(route.params.spaceId ?? ''));
const space = ref<WikiSpaceVO | null>(null);
const tree = ref<WikiCategoryNode[]>([]);
const treeLoading = ref(true);
const selectedCategory = ref('');

const articles = ref<WikiArticleVO[]>([]);
const total = ref(0);
const loading = ref(false);
const pageNum = ref(1);
const pageSize = 10;
const keyword = ref('');
const activeKeyword = ref('');
const order = ref<'latest' | 'hot'>('latest');

watch(
  spaceId,
  () => {
    selectedCategory.value = String(route.query.categoryId ?? '');
    keyword.value = '';
    activeKeyword.value = '';
    pageNum.value = 1;
    order.value = 'latest';
    loadSpace();
    loadTree();
  },
  { immediate: true }
);

async function loadSpace() {
  if (!spaceId.value) return;
  const { data, error } = await fetchWikiSpaceDetail(spaceId.value);
  if (error) {
    message.error('知识空间不存在或已停用');
    space.value = null;
    articles.value = [];
    total.value = 0;
    return;
  }
  space.value = data;
  loadArticles();
}

async function loadTree() {
  if (!spaceId.value) return;
  treeLoading.value = true;
  const { data, error } = await fetchWikiCategoryTree(spaceId.value);
  treeLoading.value = false;
  if (error) {
    message.error('目录加载失败');
    tree.value = [];
    return;
  }
  tree.value = data;
}

async function loadArticles() {
  if (!spaceId.value) return;
  loading.value = true;
  const { data, error } = await fetchWikiArticlePage({
    pageNum: pageNum.value,
    pageSize,
    spaceId: spaceId.value,
    categoryId: selectedCategory.value || undefined,
    keyword: activeKeyword.value || undefined,
    order: order.value
  });
  loading.value = false;
  if (error) {
    message.error('文档列表加载失败');
    articles.value = [];
    total.value = 0;
    return;
  }
  articles.value = data.rows;
  total.value = data.total;
}

function selectCategory(id: string) {
  const next = selectedCategory.value === id ? '' : id;
  selectedCategory.value = next;
  pageNum.value = 1;
  loadArticles();
}

function selectAll() {
  selectedCategory.value = '';
  pageNum.value = 1;
  loadArticles();
}

function search() {
  activeKeyword.value = keyword.value.trim();
  pageNum.value = 1;
  loadArticles();
}

function switchOrder(next: 'latest' | 'hot') {
  if (order.value === next) return;
  order.value = next;
  pageNum.value = 1;
  loadArticles();
}

function changePage(page: number) {
  pageNum.value = page;
  loadArticles();
}

function createArticle() {
  const query: Record<string, string> = { spaceId: spaceId.value };
  if (selectedCategory.value) query.categoryId = selectedCategory.value;
  router.push({ path: '/wiki/edit', query });
}

function openArticle(id: string) {
  router.push(`/wiki/article/${id}`);
}
</script>

<template>
  <div class="wiki-page">
    <div class="wiki-crumb">
      <span class="wiki-crumb-link" @click="router.push('/wiki')">百科首页</span>
      <span>/</span>
      <span>{{ space?.name || '知识空间' }}</span>
    </div>

    <div class="wiki-layout">
      <aside class="wiki-side">
        <div class="wiki-side-head">目录</div>
        <NSpin :show="treeLoading" size="small">
          <div class="wiki-cat-row all" :class="{ active: !selectedCategory }" @click="selectAll">
            <span class="wiki-cat-name">全部文档</span>
            <span class="wiki-cat-count">{{ space?.articleCount ?? 0 }}</span>
          </div>
          <WikiCategoryTree :nodes="tree" :selected="selectedCategory" @select="selectCategory" />
          <div v-if="!treeLoading && !tree.length" class="wiki-side-empty">暂无目录</div>
        </NSpin>
      </aside>

      <section class="wiki-main">
        <div class="wiki-main-head">
          <div>
            <h3 class="wiki-main-title">{{ space?.name || '知识空间' }}</h3>
            <p class="wiki-main-desc">{{ space?.description || '' }}</p>
          </div>
          <NButton v-if="canWrite" type="primary" @click="createArticle">新建文档</NButton>
        </div>

        <div class="wiki-toolbar">
          <NInput
            v-model:value="keyword"
            placeholder="在本空间内搜索"
            clearable
            class="wiki-toolbar-input"
            @keyup.enter="search"
            @clear="search"
          />
          <NButton secondary @click="search">搜索</NButton>
          <div class="wiki-tabs">
            <span class="wiki-tab" :class="{ active: order === 'latest' }" @click="switchOrder('latest')">最新</span>
            <span class="wiki-tab" :class="{ active: order === 'hot' }" @click="switchOrder('hot')">最热</span>
          </div>
        </div>

        <NSpin :show="loading">
          <NEmpty
            v-if="!loading && !articles.length"
            :description="activeKeyword ? '没有匹配的文档' : '这个空间还没有已发布的文档'"
            style="padding: 40px 0"
          />
          <div v-else class="wiki-list">
            <WikiArticleItem v-for="item in articles" :key="item.id" :article="item" @open="openArticle" />
          </div>
        </NSpin>

        <div v-if="total > pageSize" class="wiki-pager">
          <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="changePage" />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.wiki-page {
  padding: 16px 20px 32px;
}

.wiki-crumb {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 12px;
}

.wiki-crumb-link {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.wiki-layout {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.wiki-side {
  flex: none;
  width: 220px;
  padding: 12px 0;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  max-height: calc(100vh - 160px);
  overflow: auto;
}

.wiki-side-head {
  padding: 0 12px 8px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-side-empty {
  padding: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-cat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
}

.wiki-cat-row:hover {
  background: var(--fill-2);
}

.wiki-cat-row.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
  font-weight: 600;
}

.wiki-cat-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wiki-cat-count {
  flex: none;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-main {
  flex: 1;
  min-width: 0;
}

.wiki-main-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.wiki-main-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-main-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-2);
}

.wiki-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 0 10px;
}

.wiki-toolbar-input {
  max-width: 320px;
}

.wiki-tabs {
  display: flex;
  gap: 4px;
  margin-left: auto;
}

.wiki-tab {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
}

.wiki-tab.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
  font-weight: 600;
}

.wiki-list {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
}

.wiki-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>

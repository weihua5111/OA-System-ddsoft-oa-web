<script setup lang="ts">
/**
 * 百科首页：空间入口 + 全站最新/最热文档。
 *
 * 20261127-chenweihua：首页只做「发现」——空间卡片进空间页，文档列表跨空间检索；
 * 全部数据来自真实接口（/wiki/space/list、/wiki/article/page），不再有 mock 兜底，
 * 失败就展示错误态，避免「看起来有数据、点进去全是假的」。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NPagination, NSpin, useMessage } from 'naive-ui';
import { fetchWikiArticlePage, fetchWikiSpaceList } from '@/service/api/wiki';
import { useAuth } from '@/hooks/business/auth';
import type { WikiArticleVO, WikiSpaceVO } from '@/types/api/wiki';
import WikiArticleItem from './components/WikiArticleItem.vue';
import { WIKI_ADMIN_EDIT, WIKI_ARTICLE_EDIT, WIKI_CATEGORY_EDIT } from './shared';

defineOptions({ name: 'WikiHome' });

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

/** 写文档：后端 wiki:article:edit；治理入口：空间/目录维护或内容治理权限 */
const canWrite = computed(() => hasAuth(WIKI_ARTICLE_EDIT));
const canManage = computed(() => hasAuth(WIKI_CATEGORY_EDIT) || hasAuth(WIKI_ADMIN_EDIT));

const spaces = ref<WikiSpaceVO[]>([]);
const spacesLoading = ref(true);

const articles = ref<WikiArticleVO[]>([]);
const total = ref(0);
const loading = ref(true);
const pageNum = ref(1);
const pageSize = 8;
const order = ref<'latest' | 'hot'>('latest');

const keyword = ref('');
/** 已生效的关键词：输入框回车/点搜索后才提交，避免每次输入都打接口 */
const activeKeyword = ref('');

onMounted(() => {
  loadSpaces();
  loadArticles();
});

async function loadSpaces() {
  spacesLoading.value = true;
  const { data, error } = await fetchWikiSpaceList();
  spacesLoading.value = false;
  if (error) {
    message.error('知识空间加载失败');
    return;
  }
  spaces.value = data;
}

async function loadArticles() {
  loading.value = true;
  const { data, error } = await fetchWikiArticlePage({
    pageNum: pageNum.value,
    pageSize,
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

function openSpace(id: string) {
  router.push(`/wiki/space/${id}`);
}

function openArticle(id: string) {
  router.push(`/wiki/article/${id}`);
}

function createArticle() {
  router.push('/wiki/edit');
}
</script>

<template>
  <div class="wiki-page">
    <div class="wiki-hero">
      <div>
        <h2 class="wiki-hero-title">知识百科</h2>
        <p class="wiki-hero-desc">沉淀公司制度、产品说明与操作手册，按空间归类、按目录组织。</p>
      </div>
      <div class="wiki-hero-actions">
        <NButton v-if="canWrite" type="primary" @click="createArticle">新建文档</NButton>
        <NButton secondary @click="router.push('/wiki/mine')">我的百科</NButton>
        <NButton v-if="canManage" quaternary @click="router.push('/wiki/admin')">百科管理</NButton>
      </div>
    </div>

    <div class="wiki-search">
      <NInput
        v-model:value="keyword"
        placeholder="搜索文档标题或正文，回车检索"
        clearable
        @keyup.enter="search"
        @clear="search"
      />
      <NButton type="primary" secondary @click="search">搜索</NButton>
    </div>

    <section class="wiki-section">
      <div class="wiki-section-head">
        <span class="wiki-section-title">知识空间</span>
      </div>
      <NSpin :show="spacesLoading">
        <NEmpty v-if="!spacesLoading && !spaces.length" description="还没有可用的知识空间" style="padding: 24px 0" />
        <div v-else class="wiki-space-grid">
          <div v-for="space in spaces" :key="space.id" class="wiki-space-card" @click="openSpace(space.id)">
            <div class="wiki-space-top">
              <span class="wiki-space-name">{{ space.name }}</span>
              <span class="wiki-space-count">{{ space.articleCount }} 篇</span>
            </div>
            <p class="wiki-space-desc">{{ space.description || '暂无说明' }}</p>
          </div>
        </div>
      </NSpin>
    </section>

    <section class="wiki-section">
      <div class="wiki-section-head">
        <span class="wiki-section-title">
          {{ activeKeyword ? `「${activeKeyword}」的搜索结果` : '全部文档' }}
        </span>
        <div class="wiki-tabs">
          <span class="wiki-tab" :class="{ active: order === 'latest' }" @click="switchOrder('latest')">最新</span>
          <span class="wiki-tab" :class="{ active: order === 'hot' }" @click="switchOrder('hot')">最热</span>
        </div>
      </div>

      <NSpin :show="loading">
        <NEmpty
          v-if="!loading && !articles.length"
          :description="activeKeyword ? '没有匹配的文档' : '还没有已发布的文档'"
          style="padding: 32px 0"
        />
        <div v-else class="wiki-list">
          <WikiArticleItem v-for="item in articles" :key="item.id" :article="item" show-space @open="openArticle" />
        </div>
      </NSpin>

      <div v-if="total > pageSize" class="wiki-pager">
        <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="changePage" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.wiki-page {
  padding: 16px 20px 32px;
}

.wiki-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.wiki-hero-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-hero-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-2);
}

.wiki-hero-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.wiki-search {
  display: flex;
  gap: 8px;
  margin: 16px 0 4px;
  max-width: 560px;
}

.wiki-section {
  margin-top: 20px;
}

.wiki-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.wiki-section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-tabs {
  display: flex;
  gap: 4px;
}

.wiki-tab {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.15s;
}

.wiki-tab:hover {
  color: rgb(var(--primary-color));
}

.wiki-tab.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
  font-weight: 600;
}

.wiki-space-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.wiki-space-card {
  padding: 14px 16px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}

.wiki-space-card:hover {
  border-color: rgb(var(--primary-color) / 0.4);
  background: rgb(var(--primary-color) / 0.04);
}

.wiki-space-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.wiki-space-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-space-count {
  font-size: 12px;
  color: var(--text-3);
}

.wiki-space-desc {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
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

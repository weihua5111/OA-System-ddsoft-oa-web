<script setup lang="ts">
/**
 * 电子书列表页面
 * @author chenweihua
 */
import { ref, reactive } from 'vue';
import { NIcon } from 'naive-ui';

import { useRouter } from 'vue-router';
import type { CommunityEbook, CommunityBookshelfItem } from '@/service/api/community/types';
import PullRefresh from '@/components/common/PullRefresh.vue';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'CommunityEbookIndex' });

const router = useRouter();

const loading = ref(false);
const refreshing = ref(false);
const activeTab = ref('list');
const ebookList = ref<CommunityEbook[]>([]);
const bookshelfList = ref<CommunityBookshelfItem[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 搜索表单
const searchForm = reactive({
  keyword: '',
  categoryId: ''
});

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchEbookList({
      ...searchForm,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (pageNo.value === 1) {
      ebookList.value = res.list;
    } else {
      ebookList.value.push(...res.list);
    }
    total.value = res.total;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

async function loadShelf() {
  try {
    bookshelfList.value = await fetchEbookMyShelf();
  } catch {
    // ignore
  }
}

function handleSearch() {
  pageNo.value = 1;
  ebookList.value = [];
  loadData();
}

function handleReset() {
  Object.assign(searchForm, { keyword: '', categoryId: '' });
  handleSearch();
}

function handleLoadMore() {
  if (loading.value) return;
  if (ebookList.value.length >= total.value) return;
  pageNo.value++;
  loadData();
}

function handleRefresh() {
  refreshing.value = true;
  pageNo.value = 1;
  if (activeTab.value === 'list') {
    loadData();
  } else {
    loadShelf();
  }
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
  if (tab === 'shelf') {
    loadShelf();
  }
}

function goToDetail(id: string | number) {
  router.push(`/community/ebook/detail/${id}`);
}

function goToRead(ebookId: string | number, chapterId?: string | number) {
  router.push(`/community/ebook/read/${ebookId}${chapterId ? '/' + chapterId : ''}`);
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleDateString(getLocale());
}

loadData();
</script>

<template>
  <div class="ebook-index">
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">电子书</h1>
        <span class="desc">海量书籍，随时阅读</span>
      </div>
    </div>

    <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
      <n-tab-pane name="list" tab="书库">
        <n-card class="search-card">
          <n-space>
            <n-input
              v-model:value="searchForm.keyword"
              placeholder="搜索电子书..."
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
              </template>
            </n-input>
            <n-button @click="handleSearch">搜索</n-button>
            <n-button @click="handleReset">重置</n-button>
          </n-space>
        </n-card>

        <n-card class="list-card">
          <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
            <n-spin :show="loading && ebookList.length === 0">
              <div v-if="ebookList.length === 0 && !loading" class="empty">
                <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-book-one" /></NIcon>
                <p>暂无电子书</p>
              </div>
              <div v-else class="ebook-grid">
                <div
                  v-for="item in ebookList"
                  :key="item.id"
                  class="ebook-card"
                  @click="goToDetail(item.id)"
                 role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <div class="ebook-cover">
                    <img v-if="item.coverImage" :src="item.coverImage" :alt="item.ebookName" />
                    <div v-else class="cover-placeholder">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-book-one" /></NIcon>
                    </div>
                  </div>
                  <div class="ebook-info">
                    <h3 class="ebook-name">{{ item.ebookName }}</h3>
                    <p class="ebook-author">{{ item.author || '未知作者' }}</p>
                    <div class="ebook-meta">
                      <span><NIcon aria-hidden="true"><i class="i-icon-park-outline-book-one" /></NIcon> {{ item.chapterCount || 0 }} 章</span>
                      <span><NIcon aria-hidden="true"><i class="i-icon-park-outline-eye" /></NIcon> {{ item.readCount || 0 }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div v-if="ebookList.length < total" class="load-more">
                <n-button :loading="loading" @click="handleLoadMore">加载更多</n-button>
              </div>
            </n-spin>
          </PullRefresh>
        </n-card>
      </n-tab-pane>

      <n-tab-pane name="shelf" tab="我的书架">
        <n-card class="list-card">
          <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
            <div v-if="bookshelfList.length === 0" class="empty">
              <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-bookshelf" /></NIcon>
              <p>书架空空如也，快去添加书籍吧</p>
            </div>
            <div v-else class="ebook-list">
              <div
                v-for="item in bookshelfList"
                :key="item.id"
                class="shelf-item"
              >
                <div class="item-cover" @click="goToDetail(item.ebook.id)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <img v-if="item.ebook.coverImage" :src="item.ebook.coverImage" :alt="item.ebook.ebookName" />
                  <div v-else class="cover-placeholder"><NIcon aria-hidden="true"><i class="i-icon-park-outline-book-one" /></NIcon></div>
                </div>
                <div class="item-info">
                  <h3 class="item-name" @click="goToDetail(item.ebook.id)">{{ item.ebook.ebookName }}</h3>
                  <p class="item-author">{{ item.ebook.author || '未知作者' }}</p>
                  <div class="item-progress">
                    <n-progress
                      type="line"
                      :percentage="item.readProgress || 0"
                      :height="6"
                      :show-indicator="false"
                    />
                    <span class="progress-text">阅读进度 {{ item.readProgress || 0 }}%</span>
                  </div>
                  <div class="item-actions">
                    <n-button type="primary" size="small" @click="goToRead(item.ebook.id)">
                      {{ item.readProgress ? '继续阅读' : '开始阅读' }}
                    </n-button>
                  </div>
                </div>
              </div>
            </div>
          </PullRefresh>
        </n-card>
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<style scoped>
.ebook-index {
  padding: 16px;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  flex-direction: column;
}

.title {
  font-size: 24px;
  font-weight: 600;
  margin: 0;
}

.desc {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin-top: 4px;
}

.search-card {
  margin-bottom: 16px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.ebook-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;
}

.ebook-card {
  border-radius: 8px;
  overflow: hidden;
  background: var(--n-card-color);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.ebook-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.ebook-cover {
  width: 100%;
  height: 220px;
  overflow: hidden;
}

.ebook-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  font-size: 48px;
}

.ebook-info {
  padding: 12px;
}

.ebook-name {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ebook-author {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin: 0 0 8px;
}

.ebook-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.ebook-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ebook-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.shelf-item {
  display: flex;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.item-cover {
  width: 80px;
  height: 110px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
}

.item-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.item-name {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 4px;
  cursor: pointer;
}

.item-name:hover {
  color: var(--n-primary-color);
}

.item-author {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 0 0 12px;
}

.item-progress {
  margin-bottom: 12px;
}

.progress-text {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-top: 4px;
  display: block;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>

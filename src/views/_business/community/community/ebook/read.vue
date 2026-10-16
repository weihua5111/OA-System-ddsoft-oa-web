<script setup lang="ts">
/**
 * 电子书阅读页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import {
  fetchEbookAddToShelf,
  fetchEbookChapterContent,
  fetchEbookChapterList,
  fetchEbookDetail,
  fetchEbookUpdateReadProgress
} from '@/service/api/community';
import type { CommunityEbook, CommunityEbookChapter } from '@/service/api/community/types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'CommunityEbookRead' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const ebook = ref<CommunityEbook>({ id: '', ebookName: '', author: '' });
const chapters = ref<CommunityEbookChapter[]>([]);
const currentChapter = ref<CommunityEbookChapter | null>(null);
const drawerVisible = ref(false);
const isInShelf = ref(false);

const ebookId = computed(() => route.params.id as string);
const chapterId = computed(() => route.params.chapterId as string | undefined);

async function loadEbook() {
  try {
    ebook.value = await fetchEbookDetail(ebookId.value);
  } catch {
    // ignore
  }
}

async function loadChapters() {
  try {
    chapters.value = await fetchEbookChapterList(ebookId.value);
  } catch {
    // ignore
  }
}

async function loadChapter(id: string | number) {
  loading.value = true;
  try {
    currentChapter.value = await fetchEbookChapterContent(id);
    // 更新阅读进度
    if (currentChapter.value.chapterNo && ebook.value.chapterCount) {
      const progress = Math.round((currentChapter.value.chapterNo / ebook.value.chapterCount) * 100);
      await fetchEbookUpdateReadProgress(id, progress);
    }
  } finally {
    loading.value = false;
  }
}

async function handleAddToShelf() {
  try {
    await fetchEbookAddToShelf(ebookId.value);
    isInShelf.value = true;
    window.$message.success('已添加到书架');
  } catch {
    window.$message.error('添加失败');
  }
}

function goToChapter(chapter: CommunityEbookChapter) {
  router.replace(`/community/ebook/read/${ebookId.value}/${chapter.id}`);
  drawerVisible.value = false;
}

function goPrevChapter() {
  if (!currentChapter.value?.prevChapterId) return;
  router.replace(`/community/ebook/read/${ebookId.value}/${currentChapter.value.prevChapterId}`);
}

function goNextChapter() {
  if (!currentChapter.value?.nextChapterId) return;
  router.replace(`/community/ebook/read/${ebookId.value}/${currentChapter.value.nextChapterId}`);
}

function goBack() {
  router.push(`/community/ebook/detail/${ebookId.value}`);
}

onMounted(async () => {
  await Promise.all([loadEbook(), loadChapters()]);
  if (chapterId.value) {
    await loadChapter(chapterId.value);
  } else if (chapters.value.length > 0) {
    router.replace(`/community/ebook/read/${ebookId.value}/${chapters.value[0].id}`);
  }
});
</script>

<template>
  <div class="ebook-read">
    <!-- 顶部工具栏 -->
    <div class="toolbar">
      <NButton text @click="goBack">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-left" /></NIcon>
        </template>
        返回
      </NButton>
      <div class="toolbar-title">
        <span>{{ ebook.ebookName }}</span>
        <span v-if="currentChapter" class="chapter-title">- {{ currentChapter.chapterTitle }}</span>
      </div>
      <NSpace>
        <NButton v-if="!isInShelf" @click="handleAddToShelf">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-bookshelf" /></NIcon>
          </template>
          加入书架
        </NButton>
        <NButton @click="drawerVisible = true">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-list-view" /></NIcon>
          </template>
          目录
        </NButton>
      </NSpace>
    </div>

    <!-- 阅读内容 -->
    <div class="reading-area">
      <NSpin :show="loading">
        <div v-if="currentChapter" class="chapter-content">
          <h1 class="chapter-header">{{ currentChapter.chapterTitle }}</h1>
          <div class="chapter-body" v-html="sanitizeRichTextHtml(currentChapter.chapterContent)"></div>
        </div>
        <div v-else class="empty-content">
          <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-book-one" /></NIcon>
          <p>暂无内容</p>
        </div>
      </NSpin>
    </div>

    <!-- 底部导航 -->
    <div v-if="currentChapter" class="bottom-nav">
      <NButton :disabled="!currentChapter.prevChapterId" @click="goPrevChapter">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-left" /></NIcon>
        </template>
        上一章
      </NButton>
      <span class="chapter-info">
        第 {{ currentChapter.chapterNo }} / {{ ebook.chapterCount || chapters.length }} 章
      </span>
      <NButton :disabled="!currentChapter.nextChapterId" @click="goNextChapter">
        下一章
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-right" /></NIcon>
        </template>
      </NButton>
    </div>

    <!-- 目录抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="320" placement="left">
      <NDrawerContent title="目录">
        <div class="chapter-list">
          <div
            v-for="chapter in chapters"
            :key="chapter.id"
            class="chapter-item"
            :class="{ active: currentChapter?.id === chapter.id }"
            role="button"
            tabindex="0"
            @click="goToChapter(chapter)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <span class="chapter-no">第{{ chapter.chapterNo }}章</span>
            <span class="chapter-name">{{ chapter.chapterTitle }}</span>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.ebook-read {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--n-card-color);
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--n-border-color);
  background: var(--n-card-color);
}

.toolbar-title {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-title {
  font-weight: normal;
  color: var(--n-text-color-3);
}

.reading-area {
  flex: 1;
  overflow-y: auto;
  padding: 40px;
}

.chapter-content {
  max-width: 800px;
  margin: 0 auto;
}

.chapter-header {
  font-size: 24px;
  font-weight: 600;
  text-align: center;
  margin-bottom: 32px;
  color: var(--n-text-color);
}

.chapter-body {
  font-size: 16px;
  line-height: 2;
  color: var(--n-text-color);
  text-indent: 2em;
}

.chapter-body :deep(p) {
  margin-bottom: 16px;
}

.empty-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.bottom-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 24px;
  border-top: 1px solid var(--n-border-color);
  background: var(--n-card-color);
}

.chapter-info {
  font-size: 14px;
  color: var(--n-text-color-3);
}

.chapter-list {
  display: flex;
  flex-direction: column;
}

.chapter-item {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  border-bottom: 1px solid var(--n-border-color);
  transition: background-color 0.2s;
}

.chapter-item:hover {
  background-color: var(--n-color-hover);
}

.chapter-item.active {
  background-color: var(--n-primary-color-hover);
  color: var(--n-primary-color);
}

.chapter-no {
  color: var(--n-text-color-3);
  font-size: 13px;
  flex-shrink: 0;
}

.chapter-name {
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

<script setup lang="ts">
/**
 * 文集/作品集详情页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchWorkChapterDetail, fetchWorkDetail } from '@/service/api/community';
import type { CommunityCollectedWork, CommunityCollectedWorkChapter } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import DirectoryManager from './components/DirectoryManager.vue';
import FavoriteButton from './components/FavoriteButton.vue';
import RatingDisplay from './components/RatingDisplay.vue';
import ShareLink from './components/ShareLink.vue';
import TagDisplay from './components/TagDisplay.vue';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'CommunityCollectedWorkDetail' });

const route = useRoute();
const router = useRouter();

const workId = computed(() => route.params.id as string);

const loading = ref(false);
const work = ref<CommunityCollectedWork>({
  id: '',
  userId: '',
  title: '',
  status: 'published'
});
const favorited = ref(false);
const selectedChapter = ref<CommunityCollectedWorkChapter | null>(null);
const readingMode = ref(false); // 阅读模式

async function loadWork() {
  loading.value = true;
  try {
    const { data, error } = await fetchWorkDetail(workId.value);
    if (error || !data) throw error ?? new Error('作品详情加载失败');
    work.value = data;
    favorited.value = data.favorited || false;
  } finally {
    loading.value = false;
  }
}

function goToChapter(chapter: CommunityCollectedWorkChapter) {
  selectedChapter.value = chapter;
  readingMode.value = true;
}

function goBack() {
  if (readingMode.value) {
    readingMode.value = false;
    selectedChapter.value = null;
  } else {
    router.back();
  }
}

function goToUser(userId: string) {
  router.push(`/community/collectedWorks/user/${userId}`);
}

function getTags(tags?: string): string[] {
  if (!tags) return [];
  try {
    return JSON.parse(tags);
  } catch {
    return [];
  }
}

function formatWordCount(count?: number) {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`;
  return count.toString();
}

function formatDate(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleDateString(getLocale());
}

function handleChapterClick(chapter: CommunityCollectedWorkChapter) {
  selectedChapter.value = chapter;
  readingMode.value = true;
}

function handleRefresh() {
  loadWork();
  directoryManagerRef.value?.loadChapters();
}

function handleTagClick(tag: string) {
  router.push(`/community/collectedWorks?tag=${encodeURIComponent(tag)}`);
}

const directoryManagerRef = ref<InstanceType<typeof DirectoryManager>>();

onMounted(() => {
  loadWork();
});
</script>

<template>
  <div class="collected-work-detail">
    <NSpin :show="loading">
      <!-- 阅读模式 -->
      <div v-if="readingMode && selectedChapter" class="reading-mode">
        <div class="reading-header">
          <NButton text @click="goBack">
            <template #icon><icon-park-outline-left /></template>
            返回目录
          </NButton>
          <h2 class="chapter-title">{{ selectedChapter.title }}</h2>
          <div class="chapter-meta">
            <span>{{ selectedChapter.wordCount || 0 }}字</span>
            <span>阅读 {{ (selectedChapter.readCount || 0) + 1 }}</span>
          </div>
        </div>
        <div class="reading-content" v-html="sanitizeRichTextHtml(selectedChapter.content)"></div>
      </div>

      <!-- 正常模式 -->
      <template v-else>
        <div class="back-bar">
          <NButton text @click="goBack">
            <template #icon><icon-park-outline-left /></template>
            返回
          </NButton>
        </div>

        <!-- 作品信息卡片 -->
        <NCard class="work-card">
          <div class="work-header">
            <!-- 封面 -->
            <div class="work-cover" :style="work.coverImage ? { backgroundImage: `url(${work.coverImage})` } : {}">
              <div v-if="!work.coverImage" class="cover-placeholder">
                <icon-park-outline-book-one />
              </div>
            </div>

            <!-- 作品信息 -->
            <div class="work-info">
              <h1 class="work-title">{{ work.title }}</h1>

              <div class="work-meta">
                <div
                  class="author-info"
                  role="button"
                  tabindex="0"
                  @click="goToUser(work.userId)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NAvatar v-if="work.userPhoto" :src="work.userPhoto" :size="36" round />
                  <NAvatar v-else :size="36" round>
                    <icon-park-outline-user />
                  </NAvatar>
                  <span class="author-name">{{ work.userName || '匿名' }}</span>
                </div>

                <NSpace>
                  <NTag v-if="work.category" type="info">{{ work.category }}</NTag>
                  <NTag v-if="work.isRecommend === '1'" type="warning">推荐</NTag>
                  <NTag v-if="work.topFlag === '1'" type="success">置顶</NTag>
                </NSpace>
              </div>

              <p class="work-desc">{{ work.description || '暂无简介' }}</p>

              <!-- 标签 -->
              <div class="work-tags">
                <TagDisplay :tags="work.tags" :max-show="5" clickable @tag-click="handleTagClick" />
              </div>

              <!-- 统计 -->
              <div class="work-stats">
                <span class="stat">
                  <icon-park-outline-eye />
                  {{ work.viewCount || 0 }}
                </span>
                <span class="stat">
                  <icon-park-outline-book-open />
                  {{ work.chapterCount || 0 }}章
                </span>
                <span class="stat">
                  <RatingDisplay :score="work.scoreAvg" :count="work.scoreCount" size="small" />
                </span>
                <span class="stat">
                  <icon-park-outline-bookmark />
                  {{ work.collectCount || 0 }}收藏
                </span>
                <span class="stat">
                  <icon-park-outline-edit />
                  {{ formatWordCount(work.wordCount) }}字
                </span>
              </div>

              <!-- 操作按钮 -->
              <NSpace class="work-actions">
                <FavoriteButton
                  :work-id="work.id"
                  :favorited="favorited"
                  :count="work.collectCount || 0"
                  @change="
                    res => {
                      favorited = res.favorited;
                      work.collectCount = res.count;
                    }
                  "
                />
                <ShareLink :work-id="work.id" :title="work.title" />
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 章节目录 -->
        <NCard class="chapters-card">
          <template #header>
            <span>目录</span>
          </template>
          <DirectoryManager
            ref="directoryManagerRef"
            :work-id="workId"
            @chapter-click="handleChapterClick"
            @refresh="handleRefresh"
          />
        </NCard>

        <!-- 作品信息补充 -->
        <NCard class="info-card">
          <template #header>
            <span>作品信息</span>
          </template>
          <NDescriptions :column="2" label-placement="left">
            <NDescriptionsItem label="作者">{{ work.userName || '匿名' }}</NDescriptionsItem>
            <NDescriptionsItem label="分类">{{ work.category || '未分类' }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ formatDate(work.createTime) }}</NDescriptionsItem>
            <NDescriptionsItem label="审核状态">
              <NTag v-if="work.auditStatus === '1'" type="success" size="small">已通过</NTag>
              <NTag v-else-if="work.auditStatus === '0'" type="warning" size="small">待审核</NTag>
              <NTag v-else type="error" size="small">已驳回</NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="评分人数">{{ work.scoreCount || 0 }}人</NDescriptionsItem>
            <NDescriptionsItem label="总字数">{{ formatWordCount(work.wordCount) }}字</NDescriptionsItem>
          </NDescriptions>
        </NCard>
      </template>
    </NSpin>
  </div>
</template>

<style scoped>
.collected-work-detail {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.back-bar {
  margin-bottom: 16px;
}

.work-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.work-header {
  display: flex;
  gap: 20px;
}

.work-cover {
  width: 160px;
  height: 220px;
  background-size: cover;
  background-position: center;
  background-color: var(--n-color-target);
  border-radius: 8px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cover-placeholder {
  font-size: 48px;
  color: var(--n-text-color-3);
  opacity: 0.3;
}

.work-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.work-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
}

.work-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.author-info:hover .author-name {
  color: var(--n-primary-color);
}

.author-name {
  font-weight: 600;
  transition: color 0.2s;
}

.work-desc {
  font-size: 14px;
  color: var(--n-text-color-2);
  line-height: 1.6;
  margin: 0;
}

.work-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.work-stats {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.stat {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.work-actions {
  margin-top: 4px;
}

.chapters-card,
.info-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.loading-chapters {
  display: flex;
  justify-content: center;
  padding: 40px;
}

.empty-chapters {
  text-align: center;
  padding: 40px;
  color: var(--n-text-color-3);
}

.chapter-list {
  display: flex;
  flex-direction: column;
}

.chapter-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 8px;
  border-bottom: 1px solid var(--n-border-color);
  cursor: pointer;
  transition: background-color 0.2s;
}

.chapter-item:last-child {
  border-bottom: none;
}

.chapter-item:hover {
  background-color: var(--n-color-hover);
}

.chapter-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chapter-no {
  width: 24px;
  height: 24px;
  background: var(--n-color-target);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}

.chapter-title {
  font-size: 14px;
  font-weight: 500;
}

.chapter-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.chapter-words {
  font-size: 12px;
  color: var(--n-text-color-3);
}

/* 阅读模式 */
.reading-mode {
  max-width: 700px;
  margin: 0 auto;
}

.reading-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.chapter-title {
  font-size: 24px;
  font-weight: 700;
  margin: 0;
}

.chapter-meta {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.reading-content {
  font-size: 16px;
  line-height: 1.8;
  color: var(--n-text-color);
  text-indent: 2em;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>

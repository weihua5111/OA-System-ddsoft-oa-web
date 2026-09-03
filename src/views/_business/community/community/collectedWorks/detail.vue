<script setup lang="ts">
/**
 * 文集/作品集详情页面
 * @author chenweihua
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  fetchWorkDetail,
  fetchWorkChapterDetail
} from '@/service/api/community';
import type { CommunityCollectedWork, CommunityCollectedWorkChapter } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import DirectoryManager from './components/DirectoryManager.vue';
import FavoriteButton from './components/FavoriteButton.vue';
import RatingDisplay from './components/RatingDisplay.vue';
import ShareLink from './components/ShareLink.vue';
import TagDisplay from './components/TagDisplay.vue';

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
    const res = await fetchWorkDetail(workId.value);
    work.value = res;
    favorited.value = res.favorited || false;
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
  if (count >= 10000) return (count / 10000).toFixed(1) + '万';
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
    <n-spin :show="loading">
      <!-- 阅读模式 -->
      <div v-if="readingMode && selectedChapter" class="reading-mode">
        <div class="reading-header">
          <n-button text @click="goBack">
            <template #icon><icon-park-outline-left /></template>
            返回目录
          </n-button>
          <h2 class="chapter-title">{{ selectedChapter.title }}</h2>
          <div class="chapter-meta">
            <span>{{ selectedChapter.wordCount || 0 }}字</span>
            <span>阅读 {{ (selectedChapter.readCount || 0) + 1 }}</span>
          </div>
        </div>
        <div class="reading-content" v-html="selectedChapter.content"></div>
      </div>

      <!-- 正常模式 -->
      <template v-else>
        <div class="back-bar">
          <n-button text @click="goBack">
            <template #icon><icon-park-outline-left /></template>
            返回
          </n-button>
        </div>

        <!-- 作品信息卡片 -->
        <n-card class="work-card">
          <div class="work-header">
            <!-- 封面 -->
            <div
              class="work-cover"
              :style="work.coverImage ? { backgroundImage: `url(${work.coverImage})` } : {}"
            >
              <div v-if="!work.coverImage" class="cover-placeholder">
                <icon-park-outline-book-one />
              </div>
            </div>

            <!-- 作品信息 -->
            <div class="work-info">
              <h1 class="work-title">{{ work.title }}</h1>

              <div class="work-meta">
                <div class="author-info" @click="goToUser(work.userId)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <n-avatar
                    v-if="work.userPhoto"
                    :src="work.userPhoto"
                    :size="36"
                    round
                  />
                  <n-avatar v-else :size="36" round>
                    <icon-park-outline-user />
                  </n-avatar>
                  <span class="author-name">{{ work.userName || '匿名' }}</span>
                </div>

                <n-space>
                  <n-tag v-if="work.category" type="info">{{ work.category }}</n-tag>
                  <n-tag v-if="work.isRecommend === '1'" type="warning">推荐</n-tag>
                  <n-tag v-if="work.topFlag === '1'" type="success">置顶</n-tag>
                </n-space>
              </div>

              <p class="work-desc">{{ work.description || '暂无简介' }}</p>

              <!-- 标签 -->
              <div class="work-tags">
                <TagDisplay
                  :tags="work.tags"
                  :max-show="5"
                  clickable
                  @tag-click="handleTagClick"
                />
              </div>

              <!-- 统计 -->
              <div class="work-stats">
                <span class="stat"><icon-park-outline-eye /> {{ work.viewCount || 0 }}</span>
                <span class="stat"><icon-park-outline-book-open /> {{ work.chapterCount || 0 }}章</span>
                <span class="stat">
                  <RatingDisplay :score="work.scoreAvg" :count="work.scoreCount" size="small" />
                </span>
                <span class="stat"><icon-park-outline-bookmark /> {{ work.collectCount || 0 }}收藏</span>
                <span class="stat"><icon-park-outline-edit /> {{ formatWordCount(work.wordCount) }}字</span>
              </div>

              <!-- 操作按钮 -->
              <n-space class="work-actions">
                <FavoriteButton
                  :work-id="work.id"
                  :favorited="favorited"
                  :count="work.collectCount || 0"
                  @change="(res) => { favorited = res.favorited; work.collectCount = res.count; }"
                />
                <ShareLink
                  :work-id="work.id"
                  :title="work.title"
                />
              </n-space>
            </div>
          </div>
        </n-card>

        <!-- 章节目录 -->
        <n-card class="chapters-card">
          <template #header>
            <span>目录</span>
          </template>
          <DirectoryManager
            ref="directoryManagerRef"
            :work-id="workId"
            @chapter-click="handleChapterClick"
            @refresh="handleRefresh"
          />
        </n-card>

        <!-- 作品信息补充 -->
        <n-card class="info-card">
          <template #header>
            <span>作品信息</span>
          </template>
          <n-descriptions :column="2" label-placement="left">
            <n-descriptions-item label="作者">{{ work.userName || '匿名' }}</n-descriptions-item>
            <n-descriptions-item label="分类">{{ work.category || '未分类' }}</n-descriptions-item>
            <n-descriptions-item label="创建时间">{{ formatDate(work.createTime) }}</n-descriptions-item>
            <n-descriptions-item label="审核状态">
              <n-tag v-if="work.auditStatus === '1'" type="success" size="small">已通过</n-tag>
              <n-tag v-else-if="work.auditStatus === '0'" type="warning" size="small">待审核</n-tag>
              <n-tag v-else type="error" size="small">已驳回</n-tag>
            </n-descriptions-item>
            <n-descriptions-item label="评分人数">{{ work.scoreCount || 0 }}人</n-descriptions-item>
            <n-descriptions-item label="总字数">{{ formatWordCount(work.wordCount) }}字</n-descriptions-item>
          </n-descriptions>
        </n-card>
      </template>
    </n-spin>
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

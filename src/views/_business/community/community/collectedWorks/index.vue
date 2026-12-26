<script setup lang="ts">
/**
 * 文集/作品集列表页面
 * @author chenweihua
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { fetchWorkDelete, fetchWorkFavorite, fetchWorkList, fetchWorkMyList } from '@/service/api/community';
import type { CommunityCollectedWork } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import RatingDisplay from './components/RatingDisplay.vue';
import TagDisplay from './components/TagDisplay.vue';

defineOptions({ name: 'CommunityCollectedWorkIndex' });

const router = useRouter();
const route = useRoute();

const loading = ref(false);
const workList = ref<CommunityCollectedWork[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 标签页
const activeTab = ref<'public' | 'my'>('public');

// 分类筛选
const categories = [
  { label: '全部', value: '' },
  { label: '小说', value: '小说' },
  { label: '散文', value: '散文' },
  { label: '诗歌', value: '诗歌' },
  { label: '技术文档', value: '技术文档' },
  { label: '其他', value: '其他' }
];
const selectedCategory = ref('');
const searchKeyword = ref('');

async function loadData() {
  loading.value = true;
  try {
    const flat =
      activeTab.value === 'public'
        ? await fetchWorkList({
            keyword: searchKeyword.value,
            category: selectedCategory.value,
            pageNo: pageNo.value,
            pageSize: pageSize.value
          })
        : await fetchWorkMyList({
            keyword: searchKeyword.value,
            pageNo: pageNo.value,
            pageSize: pageSize.value
          });
    const page = flat.data;
    const list = page?.list ?? [];
    if (pageNo.value === 1) {
      workList.value = list;
    } else {
      workList.value.push(...list);
    }
    total.value = page?.total ?? 0;
  } finally {
    loading.value = false;
  }
}

function handleTabChange(tab: 'public' | 'my') {
  activeTab.value = tab;
  pageNo.value = 1;
  workList.value = [];
  loadData();
}

function handleCategoryChange(category: string) {
  selectedCategory.value = category;
  pageNo.value = 1;
  workList.value = [];
  loadData();
}

function handleSearch() {
  pageNo.value = 1;
  workList.value = [];
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  selectedCategory.value = '';
  handleSearch();
}

function handleLoadMore() {
  if (loading.value || workList.value.length >= total.value) return;
  pageNo.value++;
  loadData();
}

function goToDetail(id: string | number) {
  router.push(`/community/collectedWorks/detail/${id}`);
}

function goToEditor(workId?: string | number) {
  if (workId) {
    router.push(`/community/collectedWorks/editor/${workId}`);
  } else {
    router.push('/community/collectedWorks/editor');
  }
}

function goToUserWorks(userId: string) {
  router.push(`/community/collectedWorks/user/${userId}`);
}

async function handleFavorite(work: CommunityCollectedWork, e: Event) {
  e.stopPropagation();
  try {
    const { data, error } = await fetchWorkFavorite(work.id);
    if (error || !data) throw error ?? new Error('收藏操作失败');
    work.favorited = data.favorited;
    work.collectCount = data.collectCount;
    window.$message.success(data.favorited ? '收藏成功' : '取消收藏成功');
  } catch {
    window.$message.error('操作失败');
  }
}

async function handleDelete(work: CommunityCollectedWork, e: Event) {
  e.stopPropagation();
  window.$dialog?.warning({
    title: '确认删除',
    content: `确定要删除作品《${work.title}》吗？删除后无法恢复。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchWorkDelete(work.id);
        window.$message.success('删除成功');
        workList.value = workList.value.filter(w => w.id !== work.id);
      } catch {
        window.$message.error('删除失败');
      }
    }
  });
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleDateString(getLocale());
}

function getTags(tags?: string): string[] {
  if (!tags) return [];
  try {
    return JSON.parse(tags);
  } catch {
    return [];
  }
}

function getScoreStars(scoreAvg?: number) {
  if (!scoreAvg) return 0;
  return Math.round(scoreAvg);
}

function getCoverStyle(coverImage?: string) {
  if (coverImage) {
    return { backgroundImage: `url(${coverImage})` };
  }
  return {};
}

function handleTagFilter(tag: string) {
  searchKeyword.value = tag;
  handleSearch();
}

// 初始化 - 检查URL中是否有标签筛选参数
onMounted(() => {
  const tagParam = route.query.tag as string;
  if (tagParam) {
    searchKeyword.value = decodeURIComponent(tagParam);
  }
  loadData();
});
</script>

<template>
  <div class="collected-work-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">文集/作品集</h1>
        <span class="desc">记录创作，分享精彩故事</span>
      </div>
      <NButton type="primary" @click="goToEditor()">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
        </template>
        创建作品
      </NButton>
    </div>

    <!-- 搜索栏 -->
    <NCard class="search-card">
      <NSpace>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索作品..."
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
        </NInput>
        <NButton @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </NCard>

    <!-- 分类标签 -->
    <div v-if="activeTab === 'public'" class="category-tabs">
      <NTag
        v-for="cat in categories"
        :key="cat.value"
        :type="selectedCategory === cat.value ? 'primary' : 'default'"
        checkable
        :checked="selectedCategory === cat.value"
        @click="handleCategoryChange(cat.value)"
      >
        {{ cat.label }}
      </NTag>
    </div>

    <!-- 标签页 -->
    <NTabs v-model:value="activeTab" class="work-tabs" @update:value="handleTabChange">
      <NTab name="public">推荐</NTab>
      <NTab name="my">我的作品</NTab>
    </NTabs>

    <!-- 作品列表 -->
    <NCard class="list-card">
      <NSpin :show="loading && workList.length === 0">
        <!-- 空状态 -->
        <div v-if="workList.length === 0 && !loading" class="empty">
          <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
          <p>暂无作品，快来创作第一部作品吧</p>
          <NButton type="primary" @click="goToEditor()">创建作品</NButton>
        </div>

        <!-- 作品网格 -->
        <div v-else class="work-grid">
          <div
            v-for="work in workList"
            :key="work.id"
            class="work-card"
            role="button"
            tabindex="0"
            @click="goToDetail(work.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <!-- 封面 -->
            <div class="work-cover" :style="getCoverStyle(work.coverImage)">
              <div v-if="!work.coverImage" class="cover-placeholder">
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-book-one" /></NIcon>
              </div>
              <div v-if="work.isRecommend === '1'" class="cover-badge">
                <NTag type="warning" size="small">推荐</NTag>
              </div>
              <div v-if="work.topFlag === '1'" class="cover-badge">
                <NTag type="info" size="small">置顶</NTag>
              </div>
            </div>

            <!-- 作品信息 -->
            <div class="work-info">
              <h3 class="work-title">{{ work.title }}</h3>
              <div class="work-meta">
                <div
                  class="author-info"
                  role="button"
                  tabindex="0"
                  @click.stop="goToUserWorks(work.userId)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NAvatar v-if="work.userPhoto" :src="work.userPhoto" :size="20" round />
                  <NAvatar v-else :size="20" round>
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
                  </NAvatar>
                  <span class="author-name">{{ work.userName || '匿名' }}</span>
                </div>
                <NTag v-if="work.category" size="small" type="info">
                  {{ work.category }}
                </NTag>
              </div>

              <p class="work-desc">{{ work.description || '暂无简介' }}</p>

              <!-- 标签 -->
              <div class="work-tags">
                <TagDisplay :tags="work.tags" :max-show="3" clickable @tag-click="handleTagFilter" />
              </div>

              <!-- 统计 -->
              <div class="work-stats">
                <span class="stat">
                  <NIcon aria-hidden="true"><i class="i-icon-park-outline-eyes" /></NIcon>
                  {{ work.viewCount || 0 }}
                </span>
                <span class="stat">
                  <NIcon aria-hidden="true"><i class="i-icon-park-outline-book-open" /></NIcon>
                  {{ work.chapterCount || 0 }}章
                </span>
                <span class="stat rating-stat">
                  <RatingDisplay :score="work.scoreAvg" size="small" :show-count="false" />
                </span>
                <span class="stat">
                  <NIcon aria-hidden="true"><i class="i-icon-park-outline-bookmark" /></NIcon>
                  {{ work.collectCount || 0 }}
                </span>
              </div>
            </div>

            <!-- 操作按钮 -->
            <div class="work-actions">
              <NButton v-if="activeTab === 'my'" text size="small" type="primary" @click="goToEditor(work.id)">
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
                编辑
              </NButton>
              <NButton v-if="activeTab === 'my'" text size="small" type="error" @click="handleDelete(work, $event)">
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-delete" /></NIcon>
                删除
              </NButton>
              <NButton
                v-if="activeTab === 'public'"
                text
                size="small"
                :type="work.favorited ? 'warning' : 'default'"
                @click="handleFavorite(work, $event)"
              >
                <NIcon aria-hidden="true">
                  <!-- icon-park-outline 集合没有实心收藏图标，改用 mdi 的心形实心/线稿两态表达收藏状态 -->
                  <i :class="work.favorited ? 'i-mdi-heart' : 'i-mdi-heart-outline'" />
                </NIcon>
                {{ work.collectCount || 0 }}
              </NButton>
            </div>
          </div>
        </div>

        <!-- 加载更多 -->
        <div v-if="workList.length < total" class="load-more">
          <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.collected-work-index {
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
  margin-bottom: 12px;
}

.category-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.work-tabs {
  margin-bottom: 12px;
}

.list-card {
  border-radius: 12px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
  opacity: 0.5;
}

.work-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.work-card {
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    transform 0.2s;
  display: flex;
  flex-direction: column;
}

.work-card:hover {
  border-color: var(--n-primary-color);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  transform: translateY(-2px);
}

.work-cover {
  height: 140px;
  background-size: cover;
  background-position: center;
  background-color: var(--n-color-target);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cover-placeholder {
  font-size: 48px;
  color: var(--n-text-color-3);
  opacity: 0.3;
}

.cover-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
}

.work-info {
  padding: 12px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.work-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.work-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.author-info:hover .author-name {
  color: var(--n-primary-color);
}

.author-name {
  font-size: 12px;
  color: var(--n-text-color-3);
  transition: color 0.2s;
}

.work-desc {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.5;
}

.work-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.work-stats {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
}

.stat {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.stat.rating-stat {
  gap: 4px;
}

.work-actions {
  padding: 8px 12px;
  border-top: 1px solid var(--n-border-color);
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>

<script setup lang="ts">
/**
 * 社区文章列表页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { fetchArticleList } from '@/service/api/community';
import type { ArticleStatus, CommunityArticle, CommunityArticleQuery } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import PullRefresh from '@/components/common/PullRefresh.vue';

defineOptions({ name: 'CommunityArticleIndex' });

const router = useRouter();

const loading = ref(false);
const refreshing = ref(false);
const articleList = ref<CommunityArticle[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 搜索表单
const searchForm = reactive<{
  keyword: string;
  auditStatus: '' | ArticleStatus;
  topFlag: string;
  eliteFlag: string;
}>({
  keyword: '',
  auditStatus: '',
  topFlag: '',
  eliteFlag: ''
});

async function loadData() {
  loading.value = true;
  try {
    const params: CommunityArticleQuery = {
      keyword: searchForm.keyword || undefined,
      auditStatus: searchForm.auditStatus || undefined,
      topFlag: searchForm.topFlag || undefined,
      eliteFlag: searchForm.eliteFlag || undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    };
    const res = await fetchArticleList(params);
    if (pageNo.value === 1) {
      articleList.value = res.list;
    } else {
      articleList.value.push(...res.list);
    }
    total.value = res.total;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

function handleSearch() {
  pageNo.value = 1;
  articleList.value = [];
  loadData();
}

function handleReset() {
  Object.assign(searchForm, { keyword: '', auditStatus: '', topFlag: '', eliteFlag: '' });
  handleSearch();
}

function handleLoadMore() {
  if (loading.value) return;
  if (articleList.value.length >= total.value) return;
  pageNo.value++;
  loadData();
}

function handleRefresh() {
  refreshing.value = true;
  pageNo.value = 1;
  loadData();
}

function goToDetail(id: string | number) {
  router.push(`/community/article/detail/${id}`);
}

function goToPublish() {
  router.push('/community/article/publish');
}

function goToMyArticles() {
  router.push('/community/article/my');
}

function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleDateString(getLocale());
}

function getAuditStatusTag(status: string) {
  const map: Record<string, { type: string; text: string }> = {
    pending: { type: 'warning', text: '待审核' },
    approved: { type: 'success', text: '已通过' },
    rejected: { type: 'error', text: '已拒绝' }
  };
  return map[status] || { type: 'default', text: '未知' };
}

loadData();
</script>

<template>
  <div class="article-index">
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">社区文章</h1>
        <span class="desc">分享想法，记录生活</span>
      </div>
      <NSpace>
        <NButton @click="goToMyArticles">我的文章</NButton>
        <NButton type="primary" @click="goToPublish">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
          </template>
          发布文章
        </NButton>
      </NSpace>
    </div>

    <NCard class="search-card">
      <NSpace>
        <NInput
          v-model:value="searchForm.keyword"
          placeholder="搜索文章..."
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="searchForm.auditStatus"
          placeholder="审核状态"
          :options="[
            { label: '全部', value: '' },
            { label: '待审核', value: 'pending' },
            { label: '已通过', value: 'approved' },
            { label: '已拒绝', value: 'rejected' }
          ]"
          style="width: 120px"
          clearable
        />
        <NButton @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </NCard>

    <NCard class="list-card">
      <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
        <NSpin :show="loading && articleList.length === 0">
          <div v-if="articleList.length === 0 && !loading" class="empty">
            <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
            <p>暂无文章，快来发表第一篇吧</p>
            <NButton type="primary" @click="goToPublish">发布文章</NButton>
          </div>
          <div v-else class="article-list">
            <div
              v-for="item in articleList"
              :key="item.id"
              class="article-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="article-content">
                <div class="article-title">
                  <NTag v-if="item.topFlag === '1'" type="warning" size="small">置顶</NTag>
                  <NTag v-if="item.eliteFlag === '1'" type="success" size="small">精华</NTag>
                  <span class="title-text">{{ item.articleTitle }}</span>
                </div>
                <div class="article-summary">
                  {{ item.articleContent?.replace(/<[^>]+>/g, '').substring(0, 150) }}
                  {{ item.articleContent?.length > 150 ? '...' : '' }}
                </div>
                <div class="article-meta">
                  <div class="meta-left">
                    <NAvatar v-if="item.userPhoto" :src="item.userPhoto" :size="24" round />
                    <NAvatar v-else :size="24" round>
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
                    </NAvatar>
                    <span class="author">{{ item.userName }}</span>
                    <span class="time">{{ formatTime(item.createTime) }}</span>
                    <NTag :type="getAuditStatusTag(item.auditStatus).type as any" size="small">
                      {{ getAuditStatusTag(item.auditStatus).text }}
                    </NTag>
                  </div>
                  <div class="meta-right">
                    <span class="stat">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-eyes" /></NIcon>
                      {{ item.readCount || 0 }}
                    </span>
                    <span class="stat">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-like" /></NIcon>
                      {{ item.likeCount || 0 }}
                    </span>
                    <span class="stat">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-comment" /></NIcon>
                      {{ item.commentCount || 0 }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-if="articleList.length < total" class="load-more">
            <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
          </div>
        </NSpin>
      </PullRefresh>
    </NCard>
  </div>
</template>

<style scoped>
.article-index {
  padding: 16px;
  max-width: 1000px;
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

.article-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.article-item {
  padding: 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.article-item:hover {
  border-color: var(--n-primary-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.article-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.title-text {
  font-size: 16px;
  font-weight: 600;
}

.article-summary {
  font-size: 14px;
  color: var(--n-text-color-3);
  line-height: 1.6;
  margin-bottom: 12px;
}

.article-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.meta-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author {
  font-weight: 500;
}

.time {
  color: var(--n-text-color-3);
}

.meta-right {
  display: flex;
  gap: 16px;
}

.stat {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--n-text-color-3);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>

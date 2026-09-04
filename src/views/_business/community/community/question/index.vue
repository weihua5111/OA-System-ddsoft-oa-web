<script setup lang="ts">
/**
 * 问答列表页面
 * @author chenweihua
 */
import { ref, reactive, computed } from 'vue';
import { NIcon } from 'naive-ui';

import { useRouter } from 'vue-router';
import type { CommunityQuestion } from '@/service/api/community/types';
import PullRefresh from '@/components/common/PullRefresh.vue';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'CommunityQuestionIndex' });

const router = useRouter();

const loading = ref(false);
const refreshing = ref(false);
const questionList = ref<CommunityQuestion[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 搜索表单
const searchForm = reactive({
  keyword: '',
  columnId: '',
  classId: '',
  tag: '',
  topFlag: '',
  eliteFlag: ''
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchQuestionList({
      ...searchForm,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (pageNo.value === 1) {
      questionList.value = res.list;
    } else {
      questionList.value.push(...res.list);
    }
    total.value = res.total;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

// 搜索
function handleSearch() {
  pageNo.value = 1;
  questionList.value = [];
  loadData();
}

// 重置
function handleReset() {
  Object.assign(searchForm, {
    keyword: '',
    columnId: '',
    classId: '',
    tag: '',
    topFlag: '',
    eliteFlag: ''
  });
  handleSearch();
}

// 下拉加载更多
function handleLoadMore() {
  if (loading.value) return;
  if (questionList.value.length >= total.value) return;
  pageNo.value++;
  loadData();
}

// 刷新
function handleRefresh() {
  refreshing.value = true;
  pageNo.value = 1;
  loadData();
}

// 跳转到详情
function goToDetail(id: string | number) {
  router.push(`/community/question/detail/${id}`);
}

// 跳转到提问
function goToAsk() {
  router.push('/community/question/ask');
}

// 格式化时间
function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return date.toLocaleDateString(getLocale());
}

// 初始化
loadData();
</script>

<template>
  <div class="question-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">问答社区</h1>
        <span class="desc">分享知识，解答疑惑</span>
      </div>
      <n-button type="primary" @click="goToAsk">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-add-text" /></NIcon>
        </template>
        提问
      </n-button>
    </div>

    <!-- 搜索区域 -->
    <n-card class="search-card">
      <n-space vertical :size="16">
        <n-space>
          <n-input
            v-model:value="searchForm.keyword"
            placeholder="搜索问题..."
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
            </template>
          </n-input>
          <n-input
            v-model:value="searchForm.tag"
            placeholder="标签筛选"
            clearable
            style="width: 160px"
            @keyup.enter="handleSearch"
          />
          <n-button @click="handleSearch">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
            </template>
            搜索
          </n-button>
          <n-button @click="handleReset">重置</n-button>
        </n-space>
        <n-space>
          <n-checkbox v-model:checked="searchForm.topFlag" :value="String(1)">只看置顶</n-checkbox>
          <n-checkbox v-model:checked="searchForm.eliteFlag" :value="String(1)">只看精华</n-checkbox>
        </n-space>
      </n-space>
    </n-card>

    <!-- 问题列表 -->
    <n-card class="list-card">
      <!-- naive-ui 2.43 不再提供 n-pull-refresh，已替换为自研 PullRefresh 组件 -->
      <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
        <n-spin :show="loading && questionList.length === 0">
          <div v-if="questionList.length === 0 && !loading" class="empty">
            <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-comment-search" /></NIcon>
            <p>暂无问题，试试发起提问吧</p>
            <n-button type="primary" @click="goToAsk">立即提问</n-button>
          </div>
          <div v-else class="question-list">
            <div
              v-for="item in questionList"
              :key="item.id"
              class="question-item"
              @click="goToDetail(item.id)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="question-content">
                <div class="question-title">
                  <n-tag v-if="item.topFlag === '1'" type="warning" size="small">置顶</n-tag>
                  <n-tag v-if="item.eliteFlag === '1'" type="success" size="small">精华</n-tag>
                  <span class="title-text">{{ item.title }}</span>
                </div>
                <div class="question-summary">
                  {{ item.comment?.substring(0, 120) }}{{ (item.comment?.length || 0) > 120 ? '...' : '' }}
                </div>
                <div class="question-meta">
                  <div class="meta-left">
                    <n-avatar
                      v-if="item.userPhoto"
                      :src="item.userPhoto"
                      :size="24"
                      round
                    />
                    <n-avatar v-else :size="24" round>
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
                    </n-avatar>
                    <span class="author-name">{{ item.userName }}</span>
                    <span class="time">{{ formatTime(item.createTime) }}</span>
                    <n-tag v-if="item.tag" size="small" round>{{ item.tag }}</n-tag>
                  </div>
                  <div class="meta-right">
                    <span class="stat">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-comment" /></NIcon>
                      {{ item.answerCount || 0 }} 回答
                    </span>
                    <span class="stat">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-eye" /></NIcon>
                      {{ item.readCount || 0 }} 浏览
                    </span>
                    <span class="stat">
                      <NIcon aria-hidden="true"><i class="i-icon-park-outline-like" /></NIcon>
                      {{ item.likeCount || 0 }} 点赞
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-if="questionList.length < total" class="load-more">
            <n-button :loading="loading" @click="handleLoadMore">加载更多</n-button>
          </div>
        </n-spin>
      </PullRefresh>
    </n-card>
  </div>
</template>

<style scoped>
.question-index {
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
  color: var(--n-text-color);
}

.desc {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin-top: 4px;
}

.search-card {
  margin-bottom: 16px;
}

.list-card :deep(.n-card__content) {
  padding: 0;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.empty p {
  margin-bottom: 16px;
}

.question-list {
  min-height: 200px;
}

.question-item {
  padding: 16px;
  border-bottom: 1px solid var(--n-border-color);
  cursor: pointer;
  transition: background-color 0.2s;
}

.question-item:hover {
  background-color: var(--n-color-hover);
}

.question-item:last-child {
  border-bottom: none;
}

.question-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.question-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.title-text {
  font-size: 16px;
  font-weight: 500;
  color: var(--n-text-color);
}

.question-summary {
  font-size: 14px;
  color: var(--n-text-color-3);
  line-height: 1.5;
}

.question-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.meta-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-name {
  font-weight: 500;
}

.time {
  color: var(--n-text-color-3);
}

.meta-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat {
  display: flex;
  align-items: center;
  gap: 4px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>

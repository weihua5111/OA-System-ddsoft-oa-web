<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline as AddIcon,
  ChatboxOutline as ChatboxIcon,
  EyeOutline as EyeIcon,
  FolderOutline as FolderIcon,
  HeartOutline as HeartIcon,
  PersonOutline as PersonIcon,
  SearchOutline as SearchIcon
} from '@vicons/ionicons5';
import {
  type PointsAccountVO,
  type QuestionVO,
  fetchMyQuestions,
  fetchPointsAccount,
  fetchQuestionList
} from '@/service/api/community/answer';
import PublishQuestion from '../market/market/answer/PublishQuestion.vue';

const router = useRouter();
const message = useMessage();

// 发布问题弹窗
const showPublishModal = ref(false);

const searchKeyword = ref('');
const activeCategory = ref('all');
const activeTab = ref('square');
const pageNo = ref(1);
const pageSize = ref(15);
const totalCount = ref(0);
const loading = ref(false);
const questionList = ref<QuestionVO[]>([]);
const pointsAccount = ref<PointsAccountVO | null>(null);

const hotTags = ref(['Java', 'Vue', 'Spring', 'MySQL', '分布式', '微服务', '前端', '后端']);

const categoryList = ref([
  { id: 'all', name: '全部' },
  { id: 'frontend', name: '前端开发' },
  { id: 'backend', name: '后端开发' },
  { id: 'database', name: '数据库' },
  { id: 'devops', name: '运维部署' },
  { id: 'architecture', name: '架构设计' }
]);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) {
    return tags.map(tag => String(tag).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map(tag => tag.trim())
      .filter(Boolean);
  }
  return [];
}

onMounted(async () => {
  await Promise.all([loadQuestionList(), loadPointsAccount()]);
});

async function loadQuestionList() {
  loading.value = true;
  try {
    const params = {
      keyword: searchKeyword.value || undefined,
      category: activeCategory.value === 'all' ? undefined : activeCategory.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    };

    const res = activeTab.value === 'my' ? await fetchMyQuestions(params) : await fetchQuestionList(params);

    let records = res?.records || [];
    // 悬赏问答 tab 只显示有悬赏的问题
    if (activeTab.value === 'reward') {
      records = records.filter(item => (item.rewardPoints || 0) > 0);
    }

    questionList.value = records;
    totalCount.value = res?.total || 0;
  } catch (error) {
    message.error('加载问题列表失败');
    questionList.value = [];
    totalCount.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadPointsAccount() {
  try {
    pointsAccount.value = await fetchPointsAccount();
  } catch {
    pointsAccount.value = null;
  }
}

function handleSearch() {
  pageNo.value = 1;
  loadQuestionList();
}

function handleTagSearch(tag: string) {
  searchKeyword.value = tag;
  handleSearch();
}

function handleCategoryChange(categoryId: string) {
  activeCategory.value = categoryId;
  pageNo.value = 1;
  loadQuestionList();
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
  pageNo.value = 1;
  loadQuestionList();
}

function handlePageChange(page: number) {
  pageNo.value = page;
  loadQuestionList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToDetail(id: number | string) {
  router.push(`/answer/question/detail/${id}`);
}

function goToAuthor() {
  router.push('/answer/question/author');
}

function goToPublish() {
  showPublishModal.value = true;
}

function formatDate(date?: string) {
  if (!date) return '';
  return date.split(' ')[0];
}

const handlePublishSuccess = () => {
  showPublishModal.value = false;
  loadQuestionList();
  loadPointsAccount();
};
</script>

<template>
  <div class="answer-container">
    <div class="answer-main-layout">
      <!-- 搜索区域 -->
      <div class="answer-header">
        <div class="search-bar">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索问题、标签..."
            size="large"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
          <NButton type="primary" size="large" @click="handleSearch">搜索</NButton>
        </div>
        <div class="header-actions">
          <NTag v-if="pointsAccount" :bordered="false" type="info" size="medium">
            积分 {{ pointsAccount.availablePoints || 0 }}
          </NTag>
          <NButton secondary size="large" @click="goToAuthor">
            <template #icon>
              <NIcon aria-hidden="true"><PersonIcon /></NIcon>
            </template>
            我的积分
          </NButton>
          <NButton type="primary" size="large" @click="goToPublish">
            <template #icon>
              <NIcon aria-hidden="true"><AddIcon /></NIcon>
            </template>
            发布问题
          </NButton>
        </div>
      </div>

      <NGrid :cols="4" :x-gap="20" :y-gap="20" responsive="screen" item-responsive>
        <!-- 左侧分类 -->
        <NGi span="1 s:4 m:1 l:1">
          <NCard class="sidebar-card" title="问题分类">
            <div class="category-list">
              <div
                v-for="item in categoryList"
                :key="item.id"
                class="category-item"
                :class="[{ active: activeCategory === item.id }]"
                role="button"
                tabindex="0"
                @click="handleCategoryChange(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NIcon aria-hidden="true"><FolderIcon /></NIcon>
                <span>{{ item.name }}</span>
              </div>
            </div>
          </NCard>

          <!-- 热门标签 -->
          <NCard class="sidebar-card" title="热门标签" style="margin-top: 16px">
            <div class="tag-list">
              <NTag v-for="tag in hotTags" :key="tag" :bordered="false" class="hot-tag" @click="handleTagSearch(tag)">
                {{ tag }}
              </NTag>
            </div>
          </NCard>
        </NGi>

        <!-- 右侧内容 -->
        <NGi span="3 s:4 m:3 l:3" class="answer-content-col">
          <!-- 标签页 -->
          <NTabs v-model:value="activeTab" type="line" class="content-tabs" @update:value="handleTabChange">
            <NTabPane name="square" tab="问答广场" />
            <NTabPane name="reward" tab="悬赏问答" />
            <NTabPane name="my" tab="我的提问" />
          </NTabs>

          <!-- 问题列表 -->
          <div v-loading="loading" class="question-list">
            <NEmpty v-if="!loading && questionList.length === 0" description="暂无问题" />
            <div v-else class="list-container">
              <NCard
                v-for="item in questionList"
                :key="item.id"
                class="question-card"
                hoverable
                @click="goToDetail(item.id)"
              >
                <div class="question-header">
                  <NAvatar :src="item.userAvatar" size="medium" />
                  <div class="question-user">
                    <span class="username">{{ item.userName }}</span>
                    <span class="time">{{ formatDate(item.createTime) }}</span>
                  </div>
                  <NTag v-if="item.rewardPoints > 0" type="warning" size="small">
                    悬赏 {{ item.rewardPoints }} 积分
                  </NTag>
                </div>
                <h3 class="question-title">{{ item.title }}</h3>
                <div class="question-content">{{ item.content }}</div>
                <div class="question-tags">
                  <NTag v-if="item.category" size="small" type="info">{{ item.category }}</NTag>
                  <NTag v-for="tag in normalizeTags(item.tagList)" :key="tag" size="small" :bordered="false">
                    {{ tag }}
                  </NTag>
                </div>
                <div class="question-stats">
                  <span>
                    <NIcon aria-hidden="true"><ChatboxIcon /></NIcon>
                    {{ item.answerCount || 0 }} 回答
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><EyeIcon /></NIcon>
                    {{ item.viewCount || 0 }} 浏览
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                    {{ item.likeCount || 0 }} 点赞
                  </span>
                  <NTag v-if="item.hasAccepted === '1'" type="success" size="small">已采纳</NTag>
                </div>
              </NCard>
            </div>
          </div>

          <!-- 分页 -->
          <div v-if="totalCount > 0" class="pagination">
            <NPagination
              v-model:page="pageNo"
              :page-count="totalPages"
              :page-slot="7"
              show-quick-jumper
              @update:page="handlePageChange"
            />
          </div>
        </NGi>
      </NGrid>
    </div>

    <!-- 发布问题弹窗 -->
    <NModal
      v-model:show="showPublishModal"
      preset="card"
      title="发布问题"
      style="width: 900px; max-width: 95vw"
      :mask-closable="false"
    >
      <PublishQuestion @success="handlePublishSuccess" />
    </NModal>
  </div>
</template>

<style scoped>
.answer-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
  width: 100%;
}

.answer-main-layout {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-height: 0;
}
.answer-main-layout :deep(.n-grid) {
  flex: 1 1 auto;
  min-height: 0;
}
.answer-main-layout :deep(.n-grid > .n-grid-item) {
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.answer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 0;
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgb(var(--layout-bg-color));
  padding: 8px 0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.search-bar :deep(.n-input) {
  flex: 1;
}

.sidebar-card {
  border-radius: 8px;
  position: sticky;
  top: 20px;
}

.answer-content-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.content-tabs {
  margin-bottom: 16px;
  position: sticky;
  top: 0;
  z-index: 5;
  background: rgb(var(--layout-bg-color));
}

.content-tabs :deep(.n-tabs-nav) {
  margin-bottom: 0;
}

.content-tabs :deep(.n-tabs-nav-scroll-wrapper) {
  display: flex;
  justify-content: flex-start;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
}

.category-item:hover {
  background: var(--hover-bg-color);
}

.category-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.category-item span:first-of-type {
  flex: 1;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hot-tag {
  cursor: pointer;
}

.question-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.question-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 8px;
}

.question-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.question-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.question-user {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.username {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.time {
  font-size: 12px;
  color: var(--text-3);
}

.question-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px 0;
  line-height: 1.4;
}

.question-content {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  margin-bottom: 12px;
}

.question-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.question-stats {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: var(--text-3);
  align-items: center;
}

.question-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  flex-shrink: 0;
}

@media (max-width: 1024px) {
  .answer-header {
    flex-wrap: wrap;
  }
  .search-bar {
    width: 100%;
  }
}

@media (max-width: 768px) {
  .answer-container {
    padding: 16px;
  }
  .answer-header {
    align-items: stretch;
  }
  .search-bar {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>

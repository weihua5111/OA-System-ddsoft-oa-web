<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NCarousel,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NPagination,
  NTab,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  AnalyticsOutline,
  BarChartOutline,
  BulbOutline,
  ColorPaletteOutline,
  DocumentTextOutline,
  GitBranchOutline,
  HelpCircleOutline,
  RocketOutline,
  SearchOutline,
  StarOutline
} from '@vicons/ionicons5';
import type { AnswerHotTag, AnswerQuestion, AnswerRankingItem, AnswerStats } from '@/service/api/market';
import {
  AnswerExpert,
  fetchAnswerExperts,
  fetchAnswerHotTags,
  fetchAnswerQuestionList,
  fetchAnswerStats,
  fetchQuestionRanking,
  fetchUserRanking
} from '@/service/api/market';
import QuestionCard from './QuestionCard.vue';
import PublishQuestion from './PublishQuestion.vue';
import TagCloud from './TagCloud.vue';
import ExpertList from './ExpertList.vue';
import Ranking from './components/Ranking.vue';

// 专家信息接口
interface ExpertInfo {
  id: string | number;
  userName: string;
  userPhoto?: string;
  answerCount?: number;
  acceptedRate?: number;
}

const router = useRouter();
const message = useMessage();

// 搜索和筛选
const searchKeyword = ref('');
const activeCategory = ref('all');
const sortBy = ref('new');
const rankingType = ref('question');
const pageNo = ref(1);
const pageSize = ref(10);
const loading = ref(false);
const totalCount = ref(0);

// 发布问题弹窗
const showPublishModal = ref(false);

// 统计数据
const stats = ref<AnswerStats>({
  questionCount: 0,
  answerCount: 0,
  userCount: 0,
  acceptedCount: 0,
  todayNewQuestions: 0
});

// 数据列表
const questionList = ref<AnswerQuestion[]>([]);
const hotTags = ref<string[]>([]);
const expertList = ref<ExpertInfo[]>([]);
const questionRanking = ref<AnswerRankingItem[]>([]);
const userRanking = ref<AnswerRankingItem[]>([]);

// Banner列表
const bannerList = ref([
  {
    image: 'https://picsum.photos/1200/400?random=1',
    title: '专业问答平台',
    subtitle: '汇聚行业专家，解决工作中的疑难问题'
  },
  {
    image: 'https://picsum.photos/1200/400?random=2',
    title: '知识共享',
    subtitle: '互帮互助，共同成长'
  },
  {
    image: 'https://picsum.photos/1200/400?random=3',
    title: '悬赏问答',
    subtitle: '高分问题获得更多专业回答'
  }
]);

// 分类列表
const categoryList = [
  { label: '全部', value: 'all', icon: HelpCircleOutline },
  { label: 'IT技术', value: 'it', icon: BulbOutline },
  { label: '业务流程', value: 'process', icon: GitBranchOutline },
  { label: '产品设计', value: 'product', icon: ColorPaletteOutline },
  { label: '运营管理', value: 'operation', icon: StatsOutline },
  { label: '数据分析', value: 'data', icon: AnalyticsOutline }
];

// 排序选项
const sortOptions = [
  { label: '最新', value: 'new' },
  { label: '最热', value: 'hot' },
  { label: '待回答', value: 'unanswered' }
];

// 分页
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 格式化数字
const formatNumber = (num: number): string => {
  if (num >= 10000) return `${(num / 10000).toFixed(1)}w`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return num.toString();
};

// 初始化
onMounted(() => {
  loadQuestionList();
  loadStats();
  loadHotTags();
  loadExperts();
  loadQuestionRanking();
  loadUserRanking();
});

// 加载问题列表
const loadQuestionList = async () => {
  loading.value = true;
  try {
    const res = await fetchAnswerQuestionList({
      keyword: searchKeyword.value || undefined,
      categoryId: activeCategory.value !== 'all' ? activeCategory.value : undefined,
      sortBy: sortBy.value as 'new' | 'hot' | 'unanswered',
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      questionList.value = res.list || res.records || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载问题列表失败');
  } finally {
    loading.value = false;
  }
};

// 加载统计数据
const loadStats = async () => {
  try {
    const res = await fetchAnswerStats();
    if (res) {
      stats.value = res;
    }
  } catch (error) {
    console.error('加载统计数据失败', error);
  }
};

// 加载热门标签
const loadHotTags = async () => {
  try {
    const res = await fetchAnswerHotTags(15);
    if (res) {
      hotTags.value = res.map((t: AnswerHotTag) => t.name);
    }
  } catch (error) {
    console.error('加载热门标签失败', error);
  }
};

// 加载专家列表
const loadExperts = async () => {
  try {
    const res = await fetchAnswerExperts(5);
    if (res) {
      expertList.value = res;
    }
  } catch (error) {
    console.error('加载专家列表失败', error);
  }
};

// 加载问题排行榜
const loadQuestionRanking = async () => {
  try {
    const res = await fetchQuestionRanking('hot', 10);
    if (res) {
      questionRanking.value = res.map(item => ({
        ...item,
        type: 'question' as const,
        questionTitle: item.questionTitle || item.title
      }));
    }
  } catch (error) {
    console.error('加载问题排行榜失败', error);
  }
};

// 加载用户排行榜
const loadUserRanking = async () => {
  try {
    const res = await fetchUserRanking('accepted', 10);
    if (res) {
      userRanking.value = res.map(item => ({
        ...item,
        type: 'user' as const
      }));
    }
  } catch (error) {
    console.error('加载用户排行榜失败', error);
  }
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadQuestionList();
};

// 分类切换
const handleCategoryChange = (category: string) => {
  activeCategory.value = category;
  pageNo.value = 1;
  loadQuestionList();
};

// 排序切换
const handleSortChange = (sort: string) => {
  sortBy.value = sort;
  pageNo.value = 1;
  loadQuestionList();
};

// 排行榜切换
const handleRankingChange = (type: string) => {
  rankingType.value = type;
};

// 排行榜项点击
const handleRankingItemClick = (item: AnswerRankingItem) => {
  if (item.type === 'question') {
    router.push(`/market/answer/detail/${item.questionId || item.id}`);
  } else {
    router.push(`/market/answer/user/${item.userId || item.id}`);
  }
};

// 标签搜索
const handleTagSearch = (tag: string) => {
  searchKeyword.value = tag;
  handleSearch();
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadQuestionList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/market/answer/detail/${id}`);
};

// 跳转发布（打开弹窗）
const goToPublish = () => {
  showPublishModal.value = true;
};

// 跳转我的提问
const goToMyQuestions = () => {
  router.push('/market/answer/my');
};

// 跳转我的回答
const goToMyAnswers = () => {
  router.push('/market/answer/my-answer');
};

// 发布成功后刷新列表
const handlePublishSuccess = () => {
  showPublishModal.value = false;
  loadData();
};
</script>

<template>
  <div class="answer-home-container">
    <!-- Banner轮播 -->
    <div class="banner-section">
      <NCarousel :interval="4000" autoplay show-arrow>
        <div v-for="(banner, index) in bannerList" :key="index" class="banner-item">
          <img :src="banner.image" :alt="banner.title" />
          <div class="banner-content">
            <h2>{{ banner.title }}</h2>
            <p>{{ banner.subtitle }}</p>
          </div>
        </div>
      </NCarousel>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <NCard class="search-card" :bordered="false">
        <NInputGroup>
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索问题、关键词..."
            clearable
            @keyup.enter="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </NIcon>
            </template>
            搜索
          </NButton>
        </NInputGroup>
      </NCard>
    </div>

    <!-- 分类标签 -->
    <div class="category-section">
      <NCard class="category-card" :bordered="false">
        <div class="category-tabs">
          <div
            v-for="(cat, index) in categoryList"
            :key="index"
            class="category-tab"
            :class="[{ active: activeCategory === cat.value }]"
            role="button"
            tabindex="0"
            @click="handleCategoryChange(cat.value)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon size="24" :color="activeCategory === cat.value ? '#667eea' : '#666'" aria-hidden="true">
              <component :is="cat.icon" />
            </NIcon>
            <span>{{ cat.label }}</span>
          </div>
        </div>
      </NCard>
    </div>

    <!-- 主内容 -->
    <div class="content-section">
      <NGrid :cols="3" :x-gap="24" :y-gap="24">
        <!-- 左侧列表 -->
        <NGi :span="2">
          <!-- 排行榜 -->
          <NCard class="ranking-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <Icon icon="ion:-trophy-outline" aria-hidden="true" />
                </NIcon>
                <span>问答排行榜</span>
                <NTabs
                  v-model:value="rankingType"
                  type="line"
                  size="small"
                  class="ranking-tabs"
                  @update:value="handleRankingChange"
                >
                  <NTab name="question" tab="问题榜" />
                  <NTab name="user" tab="达人榜" />
                </NTabs>
              </div>
            </template>
            <Ranking
              v-if="rankingType === 'question'"
              :ranking-list="questionRanking"
              :show-tabs="false"
              :show-header="false"
              :max-count="5"
              @item-click="handleRankingItemClick"
            />
            <Ranking
              v-else
              :ranking-list="userRanking"
              :show-tabs="false"
              :show-header="false"
              :max-count="5"
              @item-click="handleRankingItemClick"
            />
          </NCard>

          <!-- 问题列表 -->
          <NCard class="list-card" :bordered="false">
            <template #header>
              <div class="list-header">
                <span class="list-title">
                  <NIcon size="20" color="#667eea" aria-hidden="true">
                    <Icon icon="ion:-help-circle-outline" aria-hidden="true" />
                  </NIcon>
                  问题列表
                </span>
                <div class="sort-tabs">
                  <span
                    v-for="sort in sortOptions"
                    :key="sort.value"
                    class="sort-tab"
                    :class="[{ active: sortBy === sort.value }]"
                    role="button"
                    tabindex="0"
                    @click="handleSortChange(sort.value)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ sort.label }}
                  </span>
                </div>
              </div>
            </template>

            <div v-loading="loading" class="question-list">
              <NEmpty v-if="!loading && questionList.length === 0" description="暂无问题" />

              <div v-else class="question-grid">
                <QuestionCard
                  v-for="item in questionList"
                  :key="item.id"
                  :question="item"
                  @click="goToDetail(item.id)"
                />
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
          </NCard>
        </NGi>

        <!-- 右侧边栏 -->
        <NGi :span="1">
          <!-- 统计信息 -->
          <NCard class="stat-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </NIcon>
                <span>问答统计</span>
              </div>
            </template>
            <div class="stat-grid">
              <div class="stat-item">
                <div class="stat-value">{{ formatNumber(stats.questionCount) }}</div>
                <div class="stat-label">问题总数</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ formatNumber(stats.answerCount) }}</div>
                <div class="stat-label">回答总数</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ formatNumber(stats.userCount) }}</div>
                <div class="stat-label">参与用户</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ formatNumber(stats.acceptedCount) }}</div>
                <div class="stat-label">已采纳</div>
              </div>
            </div>
          </NCard>

          <!-- 标签云 -->
          <NCard class="tag-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <Icon icon="ion:-prism-outline" aria-hidden="true" />
                </NIcon>
                <span>热门标签</span>
              </div>
            </template>
            <TagCloud :tags="hotTags" @tag-click="handleTagSearch" />
          </NCard>

          <!-- 专家列表 -->
          <NCard class="expert-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><StarOutline /></NIcon>
                </NIcon>
                <span>问答达人</span>
              </div>
            </template>
            <ExpertList :experts="expertList" :max-count="5" compact />
          </NCard>

          <!-- 快速入口 -->
          <NCard class="quick-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><RocketOutline /></NIcon>
                </NIcon>
                <span>快速入口</span>
              </div>
            </template>
            <div class="quick-actions">
              <NButton type="primary" block @click="goToPublish">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </NIcon>
                </template>
                发布问题
              </NButton>
              <NButton block @click="goToMyQuestions">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                  </NIcon>
                </template>
                我的提问
              </NButton>
              <NButton block @click="goToMyAnswers">
                <template #icon>
                  <NIcon aria-hidden="true"><Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" /></NIcon>
                </template>
                我的回答
              </NButton>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </div>
  </div>
</template>

<!-- 发布问题弹窗 -->
<n-modal
  v-model:show="showPublishModal"
  preset="card"
  title="发布问题"
  style="width: 900px; max-width: 95vw"
  :mask-closable="false"
>
  <PublishQuestion @success="handlePublishSuccess" />
</n-modal>

<style scoped>
.answer-home-container {
  min-height: calc(100vh - 120px);
  padding-bottom: 24px;
}

.banner-section {
  margin-bottom: 24px;
}

.banner-item {
  position: relative;
  width: 100%;
  height: 300px;
  overflow: hidden;
}

.banner-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.banner-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 40px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
}

.banner-content h2 {
  font-size: 28px;
  margin: 0 0 8px;
}

.banner-content p {
  font-size: 14px;
  margin: 0;
  opacity: 0.9;
}

.search-section {
  margin-bottom: 24px;
}

.search-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.category-section {
  margin-bottom: 24px;
}

.category-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.category-tabs {
  display: flex;
  justify-content: space-around;
  padding: 16px 0;
}

.category-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.category-tab span {
  font-size: 13px;
  color: var(--text-2);
}

.category-tab.active {
  background: rgba(102, 126, 234, 0.1);
}

.category-tab.active span {
  color: #667eea;
  font-weight: 600;
}

.content-section {
  padding: 0 24px;
}

.ranking-card,
.list-card,
.stat-card,
.tag-card,
.expert-card,
.quick-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  margin-bottom: 16px;
}

.ranking-card :deep(.n-card-header) {
  padding-bottom: 12px;
}

.ranking-tabs {
  margin-left: auto;
}

.ranking-tabs :deep(.n-tabs-nav) {
  padding: 0;
}

.ranking-tabs :deep(.n-tab) {
  padding: 4px 12px;
  font-size: 13px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.list-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-tabs {
  display: flex;
  gap: 8px;
}

.sort-tab {
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.sort-tab:hover {
  color: #667eea;
}

.sort-tab.active {
  background: rgba(102, 126, 234, 0.1);
  color: #667eea;
  font-weight: 600;
}

.question-list {
  min-height: 200px;
}

.question-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.stat-item {
  text-align: center;
  padding: 16px;
  background: var(--fill-2);
  border-radius: 8px;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #667eea;
  margin-bottom: 4px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
}

.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>

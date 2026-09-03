<template>
  <div class="my-answer-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">我的回答</h1>
      <n-button type="primary" @click="goToAnswerList">
        <template #icon>
          <n-icon aria-hidden="true"><NIcon aria-hidden="true"><AddOutline /></NIcon></n-icon>
        </template>
        去回答问题
      </n-button>
    </div>

    <!-- 统计卡片 -->
    <div class="stats-section">
      <n-grid :cols="4" :x-gap="16" :y-gap="16">
        <n-gi>
          <n-card class="stat-card" :bordered="false">
            <div class="stat-content">
              <n-icon size="32" color="#667eea" aria-hidden="true"><Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" /></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.totalAnswers }}</div>
                <div class="stat-label">回答总数</div>
              </div>
            </div>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card class="stat-card" :bordered="false">
            <div class="stat-content">
              <n-icon size="32" color="#18a058" aria-hidden="true"><NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.acceptedAnswers }}</div>
                <div class="stat-label">被采纳数</div>
              </div>
            </div>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card class="stat-card" :bordered="false">
            <div class="stat-content">
              <n-icon size="32" color="#f0a020" aria-hidden="true"><Icon icon="ion:-thumbs-up-outline" aria-hidden="true" /></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.totalLikes }}</div>
                <div class="stat-label">获赞总数</div>
              </div>
            </div>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card class="stat-card" :bordered="false">
            <div class="stat-content">
              <n-icon size="32" color="#d03050" aria-hidden="true"><NIcon aria-hidden="true"><StarOutline /></NIcon></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.rewardPoints }}</div>
                <div class="stat-label">获得积分</div>
              </div>
            </div>
          </n-card>
        </n-gi>
      </n-grid>
    </div>

    <!-- Tabs 切换 -->
    <div class="tabs-section">
      <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <n-tab name="all">全部回答</n-tab>
        <n-tab name="accepted">已采纳</n-tab>
        <n-tab name="pending">待采纳</n-tab>
        <n-tab name="draft">草稿箱</n-tab>
      </n-tabs>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <n-card :bordered="false">
        <n-space align="center" justify="space-between">
          <n-space align="center">
            <span class="filter-label">筛选:</span>
            <n-select
              v-model:value="filterCategory"
              :options="categoryOptions"
              placeholder="全部分类"
              clearable
              style="width: 140px"
            />
            <n-select
              v-model:value="filterSort"
              :options="sortOptions"
              placeholder="排序方式"
              style="width: 120px"
            />
          </n-space>
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索我的回答..."
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <n-icon aria-hidden="true"><NIcon aria-hidden="true"><SearchOutline /></NIcon></n-icon>
            </template>
          </n-input>
        </n-space>
      </n-card>
    </div>

    <!-- 回答列表 -->
    <div class="list-section">
      <n-card :bordered="false" v-loading="loading">
        <n-empty v-if="!loading && filteredAnswers.length === 0" description="暂无相关回答">
          <template #extra>
            <n-button size="small" type="primary" @click="goToAnswerList">去回答问题</n-button>
          </template>
        </n-empty>

        <div v-else class="answer-list">
          <div
            v-for="answer in paginatedAnswers"
            :key="answer.id"
            class="answer-item"
          >
            <!-- 问题信息 -->
            <div class="question-header" @click="goToQuestion(answer.questionId)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="question-info">
                <n-tag v-if="answer.accepted" type="success" size="small">
                  <template #icon>
                    <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon></n-icon>
                  </template>
                  已采纳
                </n-tag>
                <span class="question-title">{{ answer.questionTitle }}</span>
              </div>
              <n-icon size="16" color="#999" aria-hidden="true"><NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon></n-icon>
            </div>

            <!-- 回答内容 -->
            <div class="answer-content">
              <div class="content-text" v-html="getContentPreview(answer.content)"></div>
            </div>

            <!-- 回答元信息 -->
            <div class="answer-meta">
              <div class="meta-left">
                <span class="meta-item">
                  <n-icon size="14" aria-hidden="true"><NIcon aria-hidden="true"><TimeOutline /></NIcon></n-icon>
                  {{ formatTime(answer.createTime) }}
                </span>
                <span class="meta-item">
                  <n-icon size="14" aria-hidden="true"><NIcon aria-hidden="true"><EyeOutline /></NIcon></n-icon>
                  {{ answer.readCount }} 阅读
                </span>
                <span class="meta-item">
                  <n-icon size="14" aria-hidden="true"><Icon icon="ion:-thumbs-up-outline" aria-hidden="true" /></n-icon>
                  {{ answer.likeCount }} 点赞
                </span>
              </div>
              <div class="meta-right">
                <n-space>
                  <n-button
                    size="tiny"
                    quaternary
                    type="primary"
                    @click="handleEdit(answer)"
                    v-if="answer.draft"
                  >
                    继续编辑
                  </n-button>
                  <n-button
                    size="tiny"
                    quaternary
                    @click="handleView(answer)"
                  >
                    查看
                  </n-button>
                  <n-popconfirm @positive-click="handleDelete(answer)">
                    <template #trigger>
                      <n-button size="tiny" quaternary type="error">
                        删除
                      </n-button>
                    </template>
                    确定要删除这个回答吗？
                  </n-popconfirm>
                </n-space>
              </div>
            </div>
          </div>
        </div>

        <!-- 分页 -->
        <div class="pagination" v-if="filteredAnswers.length > 0">
          <n-pagination
            v-model:page="pageNo"
            :page-count="totalPages"
            :page-slot="5"
            show-quick-jumper
            @update:page="handlePageChange"
          />
        </div>
      </n-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getLocale } from '@/utils/format';
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import {
  NCard, NGrid, NGi, NIcon, NButton, NTabs, NTab,
  NInput, NSelect, NTag, NEmpty, NSpace, NPagination,
  NPopconfirm
} from 'naive-ui';
import {
  AddOutline,
  ChevronForwardOutline,
  SearchOutline,
  EyeOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  StarOutline
} from '@vicons/ionicons5';;;

interface Answer {
  id: string;
  questionId: string;
  questionTitle: string;
  content: string;
  accepted: boolean;
  draft: boolean;
  likeCount: number;
  readCount: number;
  rewardPoints: number;
  createTime: string;
}

const router = useRouter();
const message = useMessage();

// 统计数据
const stats = ref({
  totalAnswers: 0,
  acceptedAnswers: 0,
  totalLikes: 0,
  rewardPoints: 0
});

// 筛选条件
const activeTab = ref('all');
const searchKeyword = ref('');
const filterCategory = ref(null);
const filterSort = ref('new');
const pageNo = ref(1);
const pageSize = ref(10);
const loading = ref(false);

// 分类选项
const categoryOptions = [
  { label: 'IT技术', value: 'it' },
  { label: '业务流程', value: 'process' },
  { label: '产品设计', value: 'product' },
  { label: '运营管理', value: 'operation' },
  { label: '数据分析', value: 'data' }
];

// 排序选项
const sortOptions = [
  { label: '最新', value: 'new' },
  { label: '点赞最多', value: 'likes' },
  { label: '浏览最多', value: 'reads' }
];

// Mock 数据
const mockAnswers = ref<Answer[]>([
  {
    id: '1',
    questionId: 'q1',
    questionTitle: 'Flowable流程变量如何跨节点传递？',
    content: '可以使用 Flowable 的 ExecutionListener 来实现流程变量跨节点传递。在每个节点结束事件中设置变量，下一个节点开始时即可获取。具体实现方式如下...',
    accepted: true,
    draft: false,
    likeCount: 25,
    readCount: 156,
    rewardPoints: 50,
    createTime: '2026-03-28 10:30:00'
  },
  {
    id: '2',
    questionId: 'q2',
    questionTitle: 'PostgreSQL 锁等待超时如何排查？',
    content: '锁等待超时是 PostgreSQL 中常见的问题，主要原因包括...',
    accepted: false,
    draft: false,
    likeCount: 12,
    readCount: 89,
    rewardPoints: 0,
    createTime: '2026-03-25 14:20:00'
  },
  {
    id: '3',
    questionId: 'q3',
    questionTitle: 'Vue3 项目首屏加载优化方案',
    content: '首屏加载优化主要从以下几个方面入手...',
    accepted: false,
    draft: true,
    likeCount: 0,
    readCount: 0,
    rewardPoints: 0,
    createTime: '2026-03-20 09:15:00'
  }
]);

// 过滤后的回答列表
const filteredAnswers = computed(() => {
  let result = mockAnswers.value;

  // Tab 过滤
  if (activeTab.value === 'accepted') {
    result = result.filter(a => a.accepted);
  } else if (activeTab.value === 'pending') {
    result = result.filter(a => !a.accepted && !a.draft);
  } else if (activeTab.value === 'draft') {
    result = result.filter(a => a.draft);
  }

  // 搜索过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(a =>
      a.questionTitle.toLowerCase().includes(keyword) ||
      a.content.toLowerCase().includes(keyword)
    );
  }

  // 排序
  if (filterSort.value === 'likes') {
    result = [...result].sort((a, b) => b.likeCount - a.likeCount);
  } else if (filterSort.value === 'reads') {
    result = [...result].sort((a, b) => b.readCount - a.readCount);
  }

  return result;
});

// 分页后的回答列表
const paginatedAnswers = computed(() => {
  const start = (pageNo.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredAnswers.value.slice(start, end);
});

// 总页数
const totalPages = computed(() => Math.ceil(filteredAnswers.value.length / pageSize.value));

// 初始化
onMounted(() => {
  loadStats();
  loadAnswers();
});

// 加载统计数据
const loadStats = () => {
  stats.value = {
    totalAnswers: mockAnswers.value.filter(a => !a.draft).length,
    acceptedAnswers: mockAnswers.value.filter(a => a.accepted).length,
    totalLikes: mockAnswers.value.reduce((sum, a) => sum + a.likeCount, 0),
    rewardPoints: mockAnswers.value.reduce((sum, a) => sum + a.rewardPoints, 0)
  };
};

// 加载回答列表
const loadAnswers = async () => {
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 300));
    // 实际加载逻辑
  } finally {
    loading.value = false;
  }
};

// Tab 切换
const handleTabChange = () => {
  pageNo.value = 1;
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 格式化时间
const formatTime = (time: string) => {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) {
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours === 0) {
      const minutes = Math.floor(diff / (1000 * 60));
      return minutes <= 0 ? '刚刚' : `${minutes}分钟前`;
    }
    return `${hours}小时前`;
  }
  if (days === 1) return '昨天';
  if (days < 7) return `${days}天前`;
  return date.toLocaleDateString(getLocale());
};

// 获取内容预览
const getContentPreview = (content: string) => {
  const text = content.replace(/<[^>]*>/g, '');
  return text.length > 200 ? text.substring(0, 200) + '...' : text;
};

// 跳转到问题详情
const goToQuestion = (questionId: string) => {
  router.push(`/market/answer/detail/${questionId}`);
};

// 查看回答
const handleView = (answer: Answer) => {
  goToQuestion(answer.questionId);
};

// 编辑回答
const handleEdit = (answer: Answer) => {
  router.push(`/market/answer/edit/${answer.id}`);
};

// 删除回答
const handleDelete = (answer: Answer) => {
  mockAnswers.value = mockAnswers.value.filter(a => a.id !== answer.id);
  loadStats();
  message.success('删除成功');
};

// 跳转到回答列表
const goToAnswerList = () => {
  router.push('/market/answer/list');
};
</script>

<style scoped>
.my-answer-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.stats-section {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: #333;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: #666;
  margin-top: 4px;
}

.tabs-section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 0 20px;
  margin-bottom: 16px;
}

.tabs-section :deep(.n-tabs-nav) {
  padding: 12px 0;
}

.search-section {
  margin-bottom: 16px;
}

.search-section :deep(.n-card) {
  border-radius: 12px;
}

.filter-label {
  font-size: 14px;
  color: #666;
}

.list-section :deep(.n-card) {
  border-radius: 12px;
}

.answer-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.answer-item {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.answer-item:hover {
  background: var(--hover-bg-color);
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  cursor: pointer;
}

.question-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.question-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.answer-content {
  margin-bottom: 12px;
}

.content-text {
  font-size: 14px;
  color: #666;
  line-height: 1.8;
}

.answer-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid #eee;
}

.meta-left {
  display: flex;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>

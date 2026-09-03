<template>
  <div class="question-list-container">
    <!-- 筛选区域 -->
    <div class="filter-section">
      <n-card class="filter-card" :bordered="false">
        <n-space align="center" justify="space-between">
          <n-space align="center">
            <span class="filter-label">分类:</span>
            <n-select
              v-model:value="filterCategory"
              :options="categoryOptions"
              placeholder="选择分类"
              clearable
              style="width: 140px"
            />
            <n-select
              v-model:value="filterStatus"
              :options="statusOptions"
              placeholder="选择状态"
              clearable
              style="width: 120px"
            />
          </n-space>
          <n-space align="center">
            <n-input
              v-model:value="searchKeyword"
              placeholder="搜索问题..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
            <n-button type="primary" @click="handleSearch">
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><SearchOutline /></NIcon></n-icon>
              </template>
              搜索
            </n-button>
          </n-space>
        </n-space>
      </n-card>
    </div>

    <!-- 排序标签 -->
    <div class="sort-section">
      <n-card class="sort-card" :bordered="false">
        <div class="sort-tabs">
          <span
            v-for="sort in sortOptions"
            :key="sort.value"
            :class="['sort-tab', { active: sortBy === sort.value }]"
            @click="handleSortChange(sort.value)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="16" aria-hidden="true">
              <component :is="sort.icon" />
            </n-icon>
            {{ sort.label }}
          </span>
        </div>
        <div class="result-count">
          共找到 <span class="count">{{ totalCount }}</span> 个问题
        </div>
      </n-card>
    </div>

    <!-- 问题列表 -->
    <div class="list-section">
      <n-card class="list-card" :bordered="false" v-loading="loading">
        <n-empty v-if="!loading && questionList.length === 0" description="暂无问题" />

        <div v-else class="question-grid">
          <QuestionCard
            v-for="item in questionList"
            :key="item.id"
            :question="item"
            @click="goToDetail(item.id)"
          />
        </div>

        <!-- 分页 -->
        <div class="pagination" v-if="totalCount > pageSize">
          <n-pagination
            v-model:page="pageNo"
            :page-count="totalPages"
            :page-slot="7"
            show-quick-jumper
            show-size-picker
            :page-sizes="[10, 20, 50]"
            @update:page="handlePageChange"
            @update:page-size="handleSizeChange"
          />
        </div>
      </n-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useMessage } from 'naive-ui';
import {
  NCard, NInput, NButton, NIcon, NSpace, NSelect,
  NPagination, NEmpty
} from 'naive-ui';
import {
  SearchOutline
} from '@vicons/ionicons5';;;
import QuestionCard from './QuestionCard.vue';
import { fetchAnswerQuestionList } from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();

// 筛选条件
const searchKeyword = ref('');
const filterCategory = ref(null);
const filterStatus = ref(null);
const sortBy = ref('new');
const pageNo = ref(1);
const pageSize = ref(10);
const loading = ref(false);
const totalCount = ref(0);

// 数据列表
const questionList = ref<any[]>([]);

// 分类选项
const categoryOptions = [
  { label: 'IT技术', value: 'it' },
  { label: '业务流程', value: 'process' },
  { label: '产品设计', value: 'product' },
  { label: '运营管理', value: 'operation' },
  { label: '数据分析', value: 'data' }
];

// 状态选项
const statusOptions = [
  { label: '待回答', value: 'pending' },
  { label: '已回答', value: 'answered' },
  { label: '已采纳', value: 'accepted' }
];

// 排序选项
const sortOptions = [
  { label: '最新', value: 'new', icon: 'TimeOutline' },
  { label: '最热', value: 'hot', icon: 'FlameOutline' },
  { label: '待回答', value: 'unanswered', icon: 'HelpCircleOutline' }
];

// 分页
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 初始化
onMounted(() => {
  if (route.query.category) {
    filterCategory.value = route.query.category as string;
  }
  if (route.query.keyword) {
    searchKeyword.value = route.query.keyword as string;
  }
  loadQuestionList();
});

// 监听路由变化
watch(() => route.query, () => {
  if (route.query.category) {
    filterCategory.value = route.query.category as string;
  }
  if (route.query.keyword) {
    searchKeyword.value = route.query.keyword as string;
  }
  loadQuestionList();
}, { deep: true });

// 加载问题列表
const loadQuestionList = async () => {
  loading.value = true;
  try {
    const res = await fetchAnswerQuestionList({
      keyword: searchKeyword.value || undefined,
      categoryId: filterCategory.value as string | undefined,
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

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadQuestionList();
};

// 排序切换
const handleSortChange = (sort: string) => {
  sortBy.value = sort;
  pageNo.value = 1;
  loadQuestionList();
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadQuestionList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 每页条数切换
const handleSizeChange = (size: number) => {
  pageSize.value = size;
  pageNo.value = 1;
  loadQuestionList();
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/market/answer/detail/${id}`);
};
</script>

<style scoped>
.question-list-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.filter-section,
.sort-section,
.list-section {
  margin-bottom: 16px;
}

.filter-card,
.sort-card,
.list-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.filter-label {
  font-size: 14px;
  color: #666;
  margin-right: 8px;
}

.sort-tabs {
  display: flex;
  gap: 16px;
}

.sort-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  color: #666;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.sort-tab:hover {
  background: var(--surface-bg-color);
  color: #667eea;
}

.sort-tab.active {
  background: rgba(102, 126, 234, 0.1);
  color: #667eea;
  font-weight: 600;
}

.result-count {
  font-size: 13px;
  color: #999;
}

.result-count .count {
  color: #667eea;
  font-weight: 600;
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
  border-top: 1px solid #f0f0f0;
}
</style>

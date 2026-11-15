<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NIcon, NPagination, NRadioButton, NRadioGroup, NTag } from 'naive-ui';
import { BusinessOutline, CalendarOutline, CashOutline, LocationOutline, SearchOutline } from '@vicons/ionicons5';
import { fetchTenderList } from '@/service/api/market';
import type { TenderItem } from '@/service/api/market';
import { getLocale } from '@/utils/format';

const router = useRouter();
const route = useRoute();

// 搜索关键词
const keyword = ref('');
const relatedKeywords = ref('');

// 搜索结果
const resultList = ref<TenderItem[]>([]);
const loading = ref(false);

// 排序
const orderBy = ref('relevance');

// 分页
const pageNo = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 相关搜索
const relatedSearches = ref([
  '智慧城市',
  '政府采购',
  'IT服务',
  '工程建设',
  '咨询服务',
  '设备采购',
  '系统集成',
  '软件开发',
  '运维服务',
  '数据治理'
]);

// 筛选标签
const filterTags = computed(() => {
  const tags: { label: string; value: string }[] = [];
  return tags;
});

const hasFilters = computed(() => filterTags.value.length > 0);

// 加载搜索结果
const loadResults = async () => {
  loading.value = true;

  try {
    const res = await fetchTenderList({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      keyword: keyword.value || undefined,
      orderBy: orderBy.value
    });

    if (res) {
      resultList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    console.error('搜索失败', error);
  } finally {
    loading.value = false;
  }
};

// 排序变化
const handleOrderChange = () => {
  pageNo.value = 1;
  loadResults();
};

// 分页变化
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadResults();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 点击结果项
const handleItemClick = (item: TenderItem) => {
  router.push(`/market/tender/detail/${item.id}`);
};

// 相关搜索点击
const handleRelatedSearch = (tag: string) => {
  keyword.value = tag;
  pageNo.value = 1;
  loadResults();
};

// 移除筛选
const removeFilter = (tag: any) => {
  // 移除对应的筛选条件
};

// 清除所有筛选
const clearFilters = () => {
  // 清除所有筛选
};

// 返回首页
const goToHome = () => {
  router.push('/market/tender');
};

// 状态相关
const getStatusType = (status: string) => {
  const map: Record<string, any> = {
    pending: 'warning',
    ongoing: 'success',
    finished: 'default'
  };
  return map[status] || 'default';
};

const getStatusText = (status: string) => {
  const map: Record<string, string> = {
    pending: '报名中',
    ongoing: '进行中',
    finished: '已结束'
  };
  return map[status] || '未知';
};

// 格式化
const formatDate = (date: string) => {
  if (!date) return '';
  return date.split(' ')[0];
};

const formatMoney = (amount: number) => {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(1)}万`;
  }
  return amount.toLocaleString(getLocale());
};

// 监听路由参数变化
watch(
  () => route.query.keyword,
  newKeyword => {
    if (newKeyword) {
      keyword.value = newKeyword as string;
      pageNo.value = 1;
      loadResults();
    }
  },
  { immediate: true }
);

// 初始化
onMounted(() => {
  if (route.query.keyword) {
    keyword.value = route.query.keyword as string;
  }
  loadResults();
});
</script>

<template>
  <div class="search-result-container">
    <!-- 搜索头部 -->
    <div class="search-header">
      <div class="search-info">
        <span class="keyword">"{{ keyword }}"</span>
        <span class="result-count">找到 {{ totalCount }} 条相关结果</span>
      </div>
      <!-- 筛选条件 -->
      <div v-if="hasFilters" class="filter-tags">
        <NTag v-for="(tag, index) in filterTags" :key="index" closable @close="removeFilter(tag)">
          {{ tag.label }}: {{ tag.value }}
        </NTag>
        <NButton text size="small" @click="clearFilters">清除筛选</NButton>
      </div>
    </div>

    <!-- 排序和视图切换 -->
    <div class="list-toolbar">
      <div class="sort-options">
        <span class="sort-label">排序：</span>
        <NRadioGroup v-model:value="orderBy" @update:value="handleOrderChange">
          <NRadioButton value="relevance">相关度</NRadioButton>
          <NRadioButton value="latest">最新发布</NRadioButton>
          <NRadioButton value="deadline">即将截止</NRadioButton>
          <NRadioButton value="budget">金额最高</NRadioButton>
        </NRadioGroup>
      </div>
    </div>

    <!-- 搜索结果 -->
    <div v-loading="loading" class="search-content">
      <!-- 结果列表 -->
      <div v-if="resultList.length > 0" class="result-list">
        <div
          v-for="item in resultList"
          :key="item.id"
          class="result-item"
          role="button"
          tabindex="0"
          @click="handleItemClick(item)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="item-header">
            <NTag :type="getStatusType(item.status)" size="small">
              {{ getStatusText(item.status) }}
            </NTag>
            <span class="item-time">{{ formatDate(item.createTime) }}</span>
          </div>
          <h3 class="item-title">{{ item.tenderTitle }}</h3>
          <div class="item-meta">
            <span class="meta-item">
              <NIcon size="14" aria-hidden="true">
                <NIcon aria-hidden="true"><LocationOutline /></NIcon>
              </NIcon>
              {{ item.region || '全国' }}
            </span>
            <span class="meta-item">
              <NIcon size="14" aria-hidden="true">
                <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
              </NIcon>
              {{ item.industry || '-' }}
            </span>
            <span class="meta-item budget">
              <NIcon size="14" aria-hidden="true">
                <NIcon aria-hidden="true"><CashOutline /></NIcon>
              </NIcon>
              {{ item.budgetAmount ? `¥${formatMoney(item.budgetAmount)}` : '面议' }}
            </span>
            <span class="meta-item deadline">
              <NIcon size="14" aria-hidden="true">
                <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
              </NIcon>
              截止: {{ item.deadline || '长期' }}
            </span>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <NEmpty v-else-if="!loading" description="未找到相关招标信息" class="empty-state">
        <template #extra>
          <p>试试其他关键词或调整筛选条件</p>
          <NButton type="primary" @click="goToHome">返回首页</NButton>
        </template>
      </NEmpty>

      <!-- 分页 -->
      <div v-if="totalCount > pageSize" class="pagination">
        <NPagination
          v-model:page="pageNo"
          :page-count="totalPages"
          :page-slot="7"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>
    </div>

    <!-- 相关搜索推荐 -->
    <NCard v-if="relatedSearches.length > 0" class="related-search" :bordered="false">
      <template #header>
        <div class="card-header">
          <NIcon size="18" color="#667eea" aria-hidden="true">
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </NIcon>
          <span>相关搜索</span>
        </div>
      </template>
      <div class="related-tags">
        <NTag
          v-for="tag in relatedSearches"
          :key="tag"
          :bordered="false"
          type="info"
          class="related-tag"
          @click="handleRelatedSearch(tag)"
        >
          {{ tag }}
        </NTag>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.search-result-container {
  padding: 24px;
  min-height: calc(100vh - 120px);
}

.search-header {
  background: rgb(var(--container-bg-color));
  padding: 20px;
  border-radius: 12px;
  margin-bottom: 16px;
}

.search-info {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 12px;
}

.keyword {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.result-count {
  font-size: 14px;
  color: var(--text-3);
}

.filter-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.list-toolbar {
  background: rgb(var(--container-bg-color));
  padding: 16px 20px;
  border-radius: 12px;
  margin-bottom: 16px;
}

.sort-options {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-label {
  font-size: 14px;
  color: var(--text-3);
}

.search-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 400px;
}

.result-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.result-item {
  padding: 20px;
  background: var(--fill-2);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid transparent;
}

.result-item:hover {
  background: rgb(var(--container-bg-color));
  border-color: #667eea;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.item-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.item-time {
  font-size: 12px;
  color: var(--text-3);
}

.item-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 12px;
  line-height: 1.4;
}

.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-2);
}

.meta-item.budget {
  color: #18a058;
  font-weight: 500;
}

.meta-item.deadline {
  color: #d03050;
  font-weight: 500;
}

.empty-state {
  padding: 60px 0;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.related-search {
  margin-top: 16px;
  border-radius: 12px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.related-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.related-tag {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.related-tag:hover {
  transform: translateY(-2px);
}
</style>

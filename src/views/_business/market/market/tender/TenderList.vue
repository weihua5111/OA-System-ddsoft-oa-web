<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NEmpty, NPagination, NRadioButton, NRadioGroup } from 'naive-ui';
import { fetchTenderList } from '@/service/api/market';
import type { TenderItem } from '@/service/api/market';
import TenderFilter from './components/TenderFilter.vue';
import TenderCard from './components/TenderCard.vue';

const router = useRouter();

// 筛选数据
interface FilterData {
  region?: string | null;
  industry?: string | null;
  category?: string | null;
  status?: string | null;
  minBudget?: number | null;
  maxBudget?: number | null;
  startDate?: number | null;
  endDate?: number | null;
}

const filterData = reactive<FilterData>({});

// 排序
const orderBy = ref('latest');

// 列表数据
const tenderList = ref<TenderItem[]>([]);
const loading = ref(false);

// 分页
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 加载列表
const loadList = async () => {
  loading.value = true;

  try {
    const res = await fetchTenderList({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      region: filterData.region || undefined,
      industry: filterData.industry || undefined,
      category: filterData.category || undefined,
      status: filterData.status || undefined,
      orderBy: orderBy.value,
      startDate: filterData.startDate ? new Date(filterData.startDate).toISOString() : undefined,
      endDate: filterData.endDate ? new Date(filterData.endDate).toISOString() : undefined
    });

    if (res) {
      tenderList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    console.error('加载招标列表失败', error);
  } finally {
    loading.value = false;
  }
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadList();
};

// 重置
const handleReset = () => {
  Object.keys(filterData).forEach(key => {
    (filterData as any)[key] = null;
  });
  pageNo.value = 1;
  loadList();
};

// 排序切换
const handleOrderChange = () => {
  pageNo.value = 1;
  loadList();
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 卡片点击
const handleCardClick = (tender: TenderItem) => {
  router.push(`/market/tender/detail/${tender.id}`);
};

// 收藏处理
const handleFavorite = (tender: TenderItem) => {
  const index = tenderList.value.findIndex(item => item.id === tender.id);
  if (index > -1) {
    tenderList.value[index] = { ...tender };
  }
};

// 初始化
onMounted(() => {
  loadList();
});
</script>

<template>
  <div class="tender-list-container">
    <!-- 筛选组件 -->
    <TenderFilter v-model="filterData" @search="handleSearch" @reset="handleReset" />

    <!-- 排序和结果统计 -->
    <div class="list-header">
      <div class="result-count">
        共找到
        <span class="count">{{ totalCount }}</span>
        条招标信息
      </div>
      <div class="sort-options">
        <span class="sort-label">排序：</span>
        <NRadioGroup v-model:value="orderBy" @update:value="handleOrderChange">
          <NRadioButton value="latest">最新发布</NRadioButton>
          <NRadioButton value="deadline">即将截止</NRadioButton>
          <NRadioButton value="budget">金额最高</NRadioButton>
        </NRadioGroup>
      </div>
    </div>

    <!-- 列表内容 -->
    <div v-loading="loading" class="list-content">
      <div v-if="tenderList.length > 0" class="tender-grid">
        <TenderCard
          v-for="item in tenderList"
          :key="item.id"
          :tender="item"
          @click="handleCardClick"
          @favorite="handleFavorite"
        />
      </div>

      <!-- 空状态 -->
      <NEmpty v-else-if="!loading" description="暂无招标信息" class="empty-state" />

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
  </div>
</template>

<style scoped>
.tender-list-container {
  width: 1440px;
  max-width: 100%;
  min-width: unset;
  padding: 24px;
  min-height: calc(100vh - 120px);
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.result-count {
  font-size: 14px;
  color: var(--text-2);
}

.result-count .count {
  color: #667eea;
  font-weight: 600;
  margin: 0 4px;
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

.list-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 400px;
}

.tender-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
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
</style>

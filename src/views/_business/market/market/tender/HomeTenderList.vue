<template>
  <div class="home-tender-list">
    <!-- 分类标签 -->
    <div class="category-tabs">
      <n-tabs v-model:value="activeCategory" type="line" @update:value="handleCategoryChange">
        <n-tab-pane
          v-for="item in categoryList"
          :key="item.id"
          :name="item.id"
          :tab="item.name"
        />
      </n-tabs>
    </div>

    <!-- 列表内容 -->
    <div class="list-content" v-loading="loading">
      <div class="tender-grid" v-if="tenderList.length > 0">
        <TenderCard
          v-for="item in tenderList"
          :key="item.id"
          :tender="item"
          @click="handleCardClick"
          @favorite="handleFavorite"
        />
      </div>

      <!-- 空状态 -->
      <n-empty v-else-if="!loading" description="暂无招标信息" />

      <!-- 加载更多 -->
      <div class="load-more" v-if="hasMore && tenderList.length > 0">
        <n-button @click="loadMore" :loading="loadingMore">
          加载更多
        </n-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { NTabs, NTabPane, NEmpty, NButton } from 'naive-ui';

import TenderCard from './components/TenderCard.vue';
import { fetchTenderList, fetchCategoryList } from '@/service/api/market';
import type { TenderItem, CategoryItem } from '@/service/api/market';

const router = useRouter();

// 分类列表
const categoryList = ref<CategoryItem[]>([
  { id: 'all', name: '全部', count: 156 },
  { id: 'government', name: '政府采购', count: 45 },
  { id: 'engineering', name: '工程建设', count: 38 },
  { id: 'it', name: 'IT服务', count: 28 },
  { id: 'consulting', name: '咨询服务', count: 20 },
  { id: 'other', name: '其他', count: 25 }
]);

// 当前选中分类
const activeCategory = ref('all');

// 列表数据
const tenderList = ref<TenderItem[]>([]);
const loading = ref(false);
const loadingMore = ref(false);

// 分页
const pageNo = ref(1);
const pageSize = ref(8);
const totalCount = ref(0);
const hasMore = ref(true);

// 加载分类
const loadCategories = async () => {
  try {
    const res = await fetchCategoryList();
    if (res && res.length > 0) {
      categoryList.value = res.map(item => ({
        ...item,
        name: item.name
      }));
    }
  } catch (error) {
    console.error('加载分类失败', error);
  }
};

// 加载列表
const loadList = async (reset = false) => {
  if (reset) {
    pageNo.value = 1;
    hasMore.value = true;
  }

  if (!hasMore.value) return;

  loading.value = reset;
  if (!reset) loadingMore.value = true;

  try {
    const res = await fetchTenderList({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      category: activeCategory.value !== 'all' ? activeCategory.value : undefined
    });

    if (res) {
      if (reset) {
        tenderList.value = res.list || [];
      } else {
        tenderList.value = [...tenderList.value, ...(res.list || [])];
      }
      totalCount.value = res.total || 0;
      hasMore.value = tenderList.value.length < totalCount.value;
    }
  } catch (error) {
    console.error('加载招标列表失败', error);
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
};

// 分类切换
const handleCategoryChange = (category: string) => {
  activeCategory.value = category;
  loadList(true);
};

// 加载更多
const loadMore = () => {
  pageNo.value++;
  loadList();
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
  loadCategories();
  loadList();
});
</script>

<style scoped>
.home-tender-list {
  background: var(--hover-bg-color);
  padding: 24px;
  border-radius: 12px;
}

.category-tabs {
  background: rgb(var(--container-bg-color));
  padding: 0 24px;
  margin-bottom: 16px;
  border-radius: 12px;
}

.list-content {
  min-height: 400px;
}

.tender-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding: 16px 0;
}
</style>

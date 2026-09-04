<template>
  <div class="info-list-container">
    <!-- 资讯分类标签 -->
    <div class="category-tabs">
      <n-tabs v-model:value="activeCategory" type="line" @update:value="handleCategoryChange">
        <n-tab-pane name="all" tab="全部资讯" />
        <n-tab-pane name="policy" tab="政策法规" />
        <n-tab-pane name="law" tab="法律法规" />
        <n-tab-pane name="practice" tab="实务操作" />
        <n-tab-pane name="guide" tab="操作指南" />
      </n-tabs>
    </div>

    <!-- 资讯列表 -->
    <div class="info-content" v-loading="loading">
      <div class="info-grid" v-if="infoList.length > 0">
        <div
          v-for="item in infoList"
          :key="item.id"
          class="info-card"
          @click="handleCardClick(item)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <!-- 封面图 -->
          <div class="card-cover">
            <img :src="item.coverImage || defaultCover" :alt="item.title" />
            <div class="category-tag">
              <n-tag :type="getCategoryType(item.category)" size="small" :bordered="false">
                {{ item.categoryName }}
              </n-tag>
            </div>
          </div>

          <!-- 内容 -->
          <div class="card-body">
            <h3 class="card-title">{{ item.title }}</h3>
            <p class="card-summary" v-if="item.summary">{{ item.summary }}</p>

            <div class="card-footer">
              <div class="author" v-if="item.author">
                <n-icon size="14" color="#999" aria-hidden="true"><NIcon aria-hidden="true"><PersonOutline /></NIcon></n-icon>
                <span>{{ item.author }}</span>
              </div>
              <div class="publish-time">
                <n-icon size="14" color="#999" aria-hidden="true"><NIcon aria-hidden="true"><TimeOutline /></NIcon></n-icon>
                <span>{{ formatDate(item.publishTime) }}</span>
              </div>
              <div class="read-count">
                <n-icon size="14" color="#999" aria-hidden="true"><NIcon aria-hidden="true"><EyeOutline /></NIcon></n-icon>
                <span>{{ item.readCount || 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <n-empty v-else-if="!loading" description="暂无资讯" class="empty-state">
        <template #extra>
          <n-button type="primary" @click="goToHome">返回首页</n-button>
        </template>
      </n-empty>

      <!-- 分页 -->
      <div class="pagination" v-if="totalCount > pageSize">
        <n-pagination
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

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { NTabs, NTabPane, NEmpty, NPagination, NButton, NTag, NIcon } from 'naive-ui';

import {
  PersonOutline,
  EyeOutline,
  TimeOutline
} from '@vicons/ionicons5';;;
import { fetchInfoList } from '@/service/api/market';
import type { InfoItem } from '@/service/api/market';

const router = useRouter();

const defaultCover = 'https://picsum.photos/400/200?random=100';

// 当前选中分类
const activeCategory = ref('all');

// 列表数据
const infoList = ref<InfoItem[]>([]);
const loading = ref(false);

// 分页
const pageNo = ref(1);
const pageSize = ref(9);
const totalCount = ref(0);
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 分类类型映射
const getCategoryType = (category: string) => {
  const map: Record<string, any> = {
    policy: 'success',
    law: 'info',
    practice: 'warning',
    guide: 'default'
  };
  return map[category] || 'default';
};

// 加载列表
const loadList = async (reset = false) => {
  if (reset) {
    pageNo.value = 1;
  }

  loading.value = true;

  try {
    const res = await fetchInfoList({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      category: activeCategory.value !== 'all' ? activeCategory.value : undefined
    });

    if (res) {
      infoList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    console.error('加载资讯列表失败', error);
  } finally {
    loading.value = false;
  }
};

// 分类切换
const handleCategoryChange = (category: string) => {
  activeCategory.value = category;
  loadList(true);
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 卡片点击
const handleCardClick = (item: InfoItem) => {
  router.push(`/market/tender/info/${item.id}`);
};

// 返回首页
const goToHome = () => {
  router.push('/market/tender');
};

// 格式化日期
const formatDate = (date: string) => {
  if (!date) return '';
  return date.split(' ')[0];
};

// 初始化
onMounted(() => {
  loadList();
});
</script>

<style scoped>
.info-list-container {
  padding: 24px;
  min-height: calc(100vh - 120px);
}

.category-tabs {
  background: rgb(var(--container-bg-color));
  padding: 0 24px;
  margin-bottom: 16px;
  border-radius: 12px;
}

.info-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 500px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}

.info-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  border: 1px solid #f0f0f0;
}

.info-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.card-cover {
  position: relative;
  width: 100%;
  height: 160px;
  overflow: hidden;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.info-card:hover .card-cover img {
  transform: scale(1.05);
}

.category-tag {
  position: absolute;
  top: 12px;
  left: 12px;
}

.card-body {
  padding: 16px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0 0 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 45px;
}

.card-summary {
  font-size: 13px;
  color: #666;
  margin: 0 0 12px;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.author,
.publish-time,
.read-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

.author {
  flex: 1;
}

.empty-state {
  padding: 60px 0;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

@media (max-width: 1200px) {
  .info-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .info-grid {
    grid-template-columns: 1fr;
  }
}
</style>

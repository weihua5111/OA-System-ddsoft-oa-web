<template>
  <div class="column-page">
    <!-- 顶部 Banner -->
    <div class="page-banner">
      <div class="banner-content">
        <h1>专栏课程</h1>
        <p>精选专栏 · 系统学习 · 持续成长</p>
      </div>
    </div>

    <div class="page-container">
      <!-- 搜索和筛选 -->
      <div class="filter-bar">
        <n-input
          v-model:value="searchKeyword"
          placeholder="搜索专栏..."
          clearable
          @keyup.enter="handleSearch"
          style="width: 280px"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><search-icon /></n-icon>
          </template>
        </n-input>
        <n-select
          v-model:value="filterCategory"
          :options="categoryOptions"
          placeholder="选择分类"
          clearable
          style="width: 160px"
        />
        <n-select
          v-model:value="filterSort"
          :options="sortOptions"
          placeholder="排序方式"
          style="width: 140px"
        />
      </div>

      <!-- 专栏列表 -->
      <div class="column-grid" v-loading="loading">
        <n-empty v-if="!loading && columnList.length === 0" description="暂无专栏" />
        <div v-else class="grid-container">
          <n-card
            v-for="item in columnList"
            :key="item.id"
            class="column-card"
            hoverable
            @click="goToDetail(item)"
          >
            <div class="column-cover">
              <img :src="item.coverImage || '/placeholder.png'" :alt="item.courseName" />
              <div class="cover-overlay">
                <span class="article-count">{{ item.chapterCount || 0 }} 节</span>
              </div>
            </div>
            <div class="column-info">
              <h3 class="column-title">{{ item.courseName }}</h3>
              <p class="column-desc">{{ item.courseDesc || '暂无简介' }}</p>
              <div class="column-meta">
                <div class="teacher">
                  <n-avatar :size="24" :src="item.teacherAvatar" />
                  <span>{{ item.teacherName || '未知讲师' }}</span>
                </div>
                <div class="subscribe-count">
                  <n-icon aria-hidden="true"><people-icon /></n-icon>
                  <span>{{ item.studentCount || 0 }} 订阅</span>
                </div>
              </div>
              <div class="column-footer">
                <span class="price" v-if="item.isFree === false">￥{{ item.price || 0 }}</span>
                <span class="price free" v-else>免费</span>
                <n-button type="primary" size="small">
                  {{ isSubscribed(item.id) ? '已订阅' : '立即订阅' }}
                </n-button>
              </div>
            </div>
          </n-card>
        </div>
      </div>

      <!-- 分页 -->
      <div class="pagination" v-if="totalCount > 0">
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
import { ref, reactive, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NInput, NIcon, NSelect, NAvatar, NButton,
  NPagination, NEmpty, NGrid, NGi, useMessage
} from 'naive-ui';
;
import { fetchCollegeCourseList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const filterCategory = ref(null);
const filterSort = ref('default');
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);
const columnList = ref<any[]>([]);
const subscribedIds = ref<Set<string | number>>(new Set());

const categoryOptions = [
  { label: '技术专栏', value: 'tech' },
  { label: '管理专栏', value: 'manage' },
  { label: '职业发展', value: 'career' },
  { label: '软技能', value: 'softskill' }
];

const sortOptions = [
  { label: '默认排序', value: 'default' },
  { label: '最热门的', value: 'hot' },
  { label: '最新', value: 'new' },
  { label: '价格低到高', value: 'price_asc' },
  { label: '价格高到低', value: 'price_desc' }
];

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

const loadColumnList = async () => {
  loading.value = true;
  try {
    const res = await fetchCollegeCourseList({
      keyword: searchKeyword.value || undefined,
      columnId: filterCategory.value || undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      columnList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载专栏列表失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadColumnList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadColumnList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToDetail = (item: any) => {
  router.push(`/college/column/detail/${item.id}`);
};

const isSubscribed = (id: string | number) => {
  return subscribedIds.value.has(id);
};

onMounted(() => {
  loadColumnList();
});
</script>

<style scoped>
.column-page {
  min-height: 100vh;
}

.page-banner {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 48px 20px;
  border-radius: 0 0 12px 12px;
  margin-bottom: 24px;
}

.banner-content {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
  color: #fff;
}

.banner-content h1 {
  font-size: 32px;
  font-weight: 600;
  margin: 0 0 8px 0;
}

.banner-content p {
  font-size: 16px;
  opacity: 0.9;
  margin: 0;
}

.page-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px 40px;
}

.filter-bar {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.column-grid {
  min-height: 400px;
}

.grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 24px;
}

.column-card {
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.column-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.column-cover {
  position: relative;
  aspect-ratio: 16/9;
  overflow: hidden;
  border-radius: 8px;
}

.column-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.column-card:hover .column-cover img {
  transform: scale(1.05);
}

.cover-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 8px 12px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
}

.article-count {
  color: #fff;
  font-size: 13px;
}

.column-info {
  padding: 16px 0 0;
}

.column-title {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column-desc {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: #999;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  height: 40px;
}

.column-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.teacher {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #666;
}

.subscribe-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #999;
}

.column-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.price {
  font-size: 18px;
  font-weight: 600;
  color: #f5222d;
}

.price.free {
  color: #52c41a;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}
</style>

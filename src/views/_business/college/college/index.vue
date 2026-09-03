<template>
  <div class="college-container">
    <!-- 顶部导航 -->
    <div class="college-header">
      <div class="header-content">
        <n-input
          v-model:value="searchKeyword"
          placeholder="搜索课程名称、讲师..."
          clearable
          @keyup.enter="handleSearch"
          size="large"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><search-icon /></n-icon>
          </template>
        </n-input>
        <n-button type="primary" size="large" @click="handleSearch">搜索</n-button>
      </div>
    </div>

    <!-- 学习进度 -->
    <n-card class="progress-card" v-if="myProgress">
      <div class="progress-content">
        <div class="progress-info">
          <h3>我的学习进度</h3>
          <n-progress
            type="line"
            :percentage="myProgress.percentage"
            :show-indicator="true"
            indicator-placement="inside"
            status="success"
          />
        </div>
        <div class="progress-stats">
          <div class="stat-item">
            <span class="stat-value">{{ myProgress.courseCount }}</span>
            <span class="stat-label">学习中</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">{{ myProgress.completedCount }}</span>
            <span class="stat-label">已完结</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">{{ myProgress.totalHours }}</span>
            <span class="stat-label">总时长(h)</span>
          </div>
        </div>
      </div>
    </n-card>

    <!-- 内容区域 -->
    <n-grid :cols="4" :x-gap="24" :y-gap="24">
      <!-- 左侧分类 -->
      <n-gi :span="1">
        <n-card class="sidebar-card" title="课程分类">
          <div class="category-list">
            <div
              v-for="item in categoryList"
              :key="item.id"
              :class="['category-item', { active: activeCategory === item.id }]"
              @click="handleCategoryChange(item.id)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <n-icon aria-hidden="true"><folder-icon /></n-icon>
              <span>{{ item.name }}</span>
              <span class="count">({{ item.count }})</span>
            </div>
          </div>
        </n-card>
      </n-gi>

      <!-- 右侧内容 -->
      <n-gi :span="3">
        <!-- 标签页 -->
        <n-tabs v-model:value="activeTab" type="line" class="content-tabs">
          <n-tab-pane name="courses" tab="专业课程" />
          <n-tab-pane name="columns" tab="专栏管理" />
          <n-tab-pane name="training" tab="内部培训" />
        </n-tabs>

        <!-- 课程网格 -->
        <div class="course-grid" v-loading="loading">
          <n-empty v-if="!loading && courseList.length === 0" description="暂无课程" />
          <div v-else class="grid-container">
            <n-card
              v-for="item in courseList"
              :key="item.id"
              class="course-card"
              hoverable
              @click="goToCourseDetail(item.id)"
            >
              <template #header>
                <div class="course-cover">
                  <img :src="item.coverUrl || '/placeholder.png'" :alt="item.courseName" />
                  <div class="course-overlay">
                    <n-icon size="32" color="#fff" aria-hidden="true"><play-icon /></n-icon>
                  </div>
                  <n-tag class="course-tag" :type="item.isFree ? 'success' : 'warning'" size="small">
                    {{ item.isFree ? '免费' : '付费' }}
                  </n-tag>
                </div>
              </template>
              <div class="course-info">
                <h4 class="course-name">{{ item.courseName }}</h4>
                <div class="course-meta">
                  <span><n-icon aria-hidden="true"><person-icon /></n-icon> {{ item.teacherName }}</span>
                  <span><n-icon aria-hidden="true"><time-icon /></n-icon> {{ item.duration || 0 }}分钟</span>
                </div>
                <div class="course-stats">
                  <span><n-icon aria-hidden="true"><people-icon /></n-icon> {{ item.studentCount || 0 }}</span>
                  <span><n-icon aria-hidden="true"><star-icon /></n-icon> {{ formatRating(item.rating) }}</span>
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
      </n-gi>
    </n-grid>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NInput, NInputGroup, NButton, NIcon, NGrid, NGi, NCard, NTabs,
  NTabPane, NProgress, NCardMeta, NTag, NPagination, NEmpty, useMessage
} from 'naive-ui';
;
import { fetchCourseList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const activeCategory = ref('all');
const activeTab = ref('courses');
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);
const courseList = ref([]);
const categoryList = ref([
  { id: 'all', name: '全部', count: 0 },
  { id: 'frontend', name: '前端开发', count: 12 },
  { id: 'backend', name: '后端开发', count: 15 },
  { id: 'devops', name: '运维部署', count: 8 },
  { id: 'product', name: '产品设计', count: 6 }
]);

const myProgress = ref({
  percentage: 35,
  courseCount: 3,
  completedCount: 2,
  totalHours: 24
});

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

onMounted(() => {
  loadCourseList();
});

const loadCourseList = async () => {
  loading.value = true;
  try {
    const res = await fetchCourseList({
      keyword: searchKeyword.value,
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      courseList.value = res.records || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载课程列表失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadCourseList();
};

const handleCategoryChange = (categoryId: string) => {
  activeCategory.value = categoryId;
  pageNo.value = 1;
  loadCourseList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadCourseList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToCourseDetail = (id: string) => {
  router.push(`/college/course/detail/${id}`);
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<style scoped>
.college-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.college-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 40px 20px;
  border-radius: 12px;
  margin-bottom: 24px;
}

.header-content {
  display: flex;
  gap: 12px;
  max-width: 600px;
  margin: 0 auto;
}

.progress-card {
  margin-bottom: 24px;
  border-radius: 8px;
}

.progress-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.progress-info {
  flex: 1;
  max-width: 400px;
}

.progress-info h3 {
  margin: 0 0 12px 0;
  font-size: 16px;
}

.progress-stats {
  display: flex;
  gap: 32px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 12px;
  color: #999;
}

.sidebar-card {
  border-radius: 8px;
  height: fit-content;
  position: sticky;
  top: 20px;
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
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  color: #666;
}

.category-item:hover {
  background: var(--hover-bg-color);
}

.category-item.active {
  background: #e6f4ff;
  color: #1890ff;
}

.category-item .count {
  margin-left: auto;
  font-size: 12px;
  color: #999;
}

.content-tabs {
  margin-bottom: 20px;
}

.course-grid {
  min-height: 400px;
}

.grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}

.course-card {
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  border-radius: 8px;
  overflow: hidden;
}

.course-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.course-cover {
  position: relative;
  aspect-ratio: 16/9;
  overflow: hidden;
  border-radius: 6px;
}

.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.course-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
}

.course-card:hover .course-overlay {
  opacity: 1;
}

.course-tag {
  position: absolute;
  top: 8px;
  right: 8px;
}

.course-info {
  padding-top: 12px;
}

.course-name {
  font-size: 15px;
  font-weight: 500;
  color: #333;
  margin: 0 0 8px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.course-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}

.course-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.course-stats {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #666;
}

.course-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>

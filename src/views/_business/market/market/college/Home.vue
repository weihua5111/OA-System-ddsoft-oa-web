<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NGi,
  NGrid,
  NIcon,
  NList,
  NListItem,
  NProgress,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchCollegeCourseList, fetchCollegeMyLearning } from '@/service/api/market';
import CourseCard from './CourseCard.vue';

const router = useRouter();
const message = useMessage();

const activeCategory = ref('professional');
const activeSubCategory = ref('all');
const recommendCourses = ref<any[]>([]);
const myCourses = ref<any[]>([]);
const loading = ref(false);

const progressData = reactive({
  percentage: 0,
  courseCount: 0,
  completedCount: 0,
  weekHours: 0
});

const subCategories = computed(() => {
  const categoryMap: Record<string, any[]> = {
    professional: [
      { id: 'all', name: '全部' },
      { id: 'frontend', name: '前端开发' },
      { id: 'backend', name: '后端开发' },
      { id: 'devops', name: '运维部署' },
      { id: 'product', name: '产品设计' }
    ],
    column: [
      { id: 'all', name: '全部' },
      { id: 'tech', name: '技术专栏' },
      { id: 'manage', name: '管理专栏' }
    ],
    inner: [
      { id: 'all', name: '全部' },
      { id: 'new', name: '新人培训' },
      { id: 'skill', name: '技能提升' },
      { id: 'management', name: '管理培训' }
    ]
  };
  return categoryMap[activeCategory.value] || [];
});

const loadRecommendCourses = async () => {
  loading.value = true;
  try {
    const res = await fetchCollegeCourseList({
      pageNo: 1,
      pageSize: 8
    });
    if (res) {
      recommendCourses.value = res.list || [];
    }
  } catch (error) {
    message.error('加载推荐课程失败');
  } finally {
    loading.value = false;
  }
};

const loadMyLearning = async () => {
  try {
    const res = await fetchCollegeMyLearning();
    if (res) {
      myCourses.value = res.slice(0, 5);
    }
  } catch (error) {
    console.error('加载我的课程失败', error);
  }
};

const loadProgress = async () => {
  progressData.percentage = 35;
  progressData.courseCount = 3;
  progressData.completedCount = 2;
  progressData.weekHours = 8;
};

const handleCategoryChange = (value: string) => {
  activeSubCategory.value = 'all';
  loadRecommendCourses();
};

const handleSubCategoryChange = (id: string) => {
  activeSubCategory.value = id;
};

const goToDetail = (course: any) => {
  router.push(`/college/${activeCategory.value}/detail/${course.id}`);
};

const continueLearn = (course: any) => {
  router.push(`/college/${activeCategory.value}/detail/${course.id}`);
};

onMounted(() => {
  loadRecommendCourses();
  loadMyLearning();
  loadProgress();
});
</script>

<template>
  <div class="college-home">
    <!-- 顶部 Banner -->
    <div class="home-banner">
      <div class="banner-content">
        <h1>培训学院</h1>
        <p>专业课程 · 专栏学习 · 内部培训</p>
      </div>
    </div>

    <div class="home-container">
      <!-- 学习进度概览 -->
      <div class="progress-overview">
        <NCard class="progress-card">
          <div class="progress-header">
            <h3>我的学习进度</h3>
            <NButton text type="primary" @click="$router.push('/college/my-learning')">
              查看详情
              <template #icon>
                <NIcon aria-hidden="true"><ChevronForward /></NIcon>
              </template>
            </NButton>
          </div>
          <div class="progress-content">
            <div class="progress-ring">
              <NProgress type="circle" :percentage="progressData.percentage" :stroke-width="10" status="success">
                <span class="progress-text">{{ progressData.percentage }}%</span>
              </NProgress>
            </div>
            <div class="progress-stats">
              <div class="stat-item">
                <span class="stat-value">{{ progressData.courseCount }}</span>
                <span class="stat-label">学习中</span>
              </div>
              <div class="stat-item">
                <span class="stat-value">{{ progressData.completedCount }}</span>
                <span class="stat-label">已完成</span>
              </div>
              <div class="stat-item">
                <span class="stat-value">{{ progressData.weekHours }}</span>
                <span class="stat-label">本周学时</span>
              </div>
            </div>
          </div>
        </NCard>
      </div>

      <!-- 课程分类标签 -->
      <div class="category-tabs">
        <NTabs v-model:value="activeCategory" type="line" @update:value="handleCategoryChange">
          <NTabPane name="professional" tab="专业课程" />
          <NTabPane name="column" tab="专栏" />
          <NTabPane name="inner" tab="内部培训" />
        </NTabs>
      </div>

      <!-- 课程分类标签（子分类） -->
      <div class="sub-category">
        <NTag
          v-for="item in subCategories"
          :key="item.id"
          :type="activeSubCategory === item.id ? 'primary' : 'default'"
          :bordered="activeSubCategory !== item.id"
          checkable
          :checked="activeSubCategory === item.id"
          @update:checked="handleSubCategoryChange(item.id)"
        >
          {{ item.name }}
        </NTag>
      </div>

      <!-- 推荐课程 -->
      <div class="recommend-section">
        <div class="section-header">
          <h3>推荐课程</h3>
          <NButton text type="primary" @click="$router.push(`/college/${activeCategory}`)">
            查看更多
            <template #icon>
              <NIcon aria-hidden="true"><ChevronForward /></NIcon>
            </template>
          </NButton>
        </div>
        <div class="course-grid">
          <CourseCard
            v-for="course in recommendCourses"
            :key="course.id"
            :course="course"
            @click="goToDetail(course)"
          />
        </div>
      </div>

      <!-- 我的课程进度列表 -->
      <div class="my-course-section">
        <div class="section-header">
          <h3>我的课程</h3>
          <NButton text type="primary" @click="$router.push('/college/my-courses')">
            查看全部
            <template #icon>
              <NIcon aria-hidden="true"><ChevronForward /></NIcon>
            </template>
          </NButton>
        </div>
        <NList hoverable clickable>
          <NListItem v-for="item in myCourses" :key="item.id" @click="goToDetail(item)">
            <div class="my-course-item">
              <div class="course-cover">
                <img :src="item.coverImage || '/placeholder.png'" :alt="item.courseName" />
              </div>
              <div class="course-info">
                <h4>{{ item.courseName }}</h4>
                <p class="teacher">{{ item.teacherName }}</p>
                <NProgress
                  type="line"
                  :percentage="item.progress || 0"
                  :show-indicator="false"
                  :height="4"
                  status="success"
                />
              </div>
              <div class="course-action">
                <NButton type="primary" size="small" @click.stop="continueLearn(item)">
                  {{ (item.progress || 0) > 0 ? '继续学习' : '开始学习' }}
                </NButton>
              </div>
            </div>
          </NListItem>
        </NList>
      </div>
    </div>
  </div>
</template>

<style scoped>
.college-home {
  min-height: 100vh;
}

.home-banner {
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

.home-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px 40px;
}

.progress-overview {
  margin-bottom: 24px;
}

.progress-card {
  border-radius: 12px;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.progress-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.progress-content {
  display: flex;
  align-items: center;
  gap: 48px;
}

.progress-ring {
  flex-shrink: 0;
}

.progress-text {
  font-size: 24px;
  font-weight: 600;
  color: #18a058;
}

.progress-stats {
  display: flex;
  gap: 40px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
}

.category-tabs {
  margin-bottom: 16px;
}

.sub-category {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}

.recommend-section,
.my-course-section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 24px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.course-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
}

.my-course-item {
  display: flex;
  align-items: center;
  gap: 16px;
}

.course-cover {
  width: 120px;
  height: 68px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
}

.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.course-info {
  flex: 1;
  min-width: 0;
}

.course-info h4 {
  margin: 0 0 4px 0;
  font-size: 15px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.course-info .teacher {
  margin: 0 0 8px 0;
  font-size: 13px;
  color: var(--text-3);
}

.course-action {
  flex-shrink: 0;
}
</style>

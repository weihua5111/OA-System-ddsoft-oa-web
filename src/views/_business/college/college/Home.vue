<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NProgress,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchCollegeCategoryList, fetchCollegeColumnList, fetchCollegeCourseList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const activeCategory = ref('all');
const activeTab = ref('courses');
const activeRankingType = ref('hot');
const pageNo = ref(1);
const pageSize = ref(12);
const loading = ref(false);

const courseList = ref<any[]>([]);
const latestCourseList = ref<any[]>([]);
const rankingList = ref<any[]>([]);
const categoryList = ref<any[]>([]);
const teacherList = ref<any[]>([]);

const rankingTypes = [
  { label: '热门', value: 'hot' },
  { label: '最新', value: 'new' },
  { label: '评分', value: 'rating' }
];

const activeTabName = computed(() => {
  const tabMap: Record<string, string> = {
    courses: '专业',
    columns: '专栏',
    training: '内部'
  };
  return tabMap[activeTab.value] || '专业';
});

onMounted(() => {
  loadCategoryList();
  loadCourseList();
  loadLatestCourseList();
  loadRankingList();
  loadTeacherList();
});

const loadCategoryList = async () => {
  try {
    const res = await fetchCollegeCategoryList();
    if (res) {
      categoryList.value = [{ id: 'all', name: '全部' }, ...res];
    }
  } catch (error) {
    categoryList.value = [
      { id: 'all', name: '全部' },
      { id: 'frontend', name: '前端开发' },
      { id: 'backend', name: '后端开发' },
      { id: 'devops', name: '运维部署' },
      { id: 'product', name: '产品设计' }
    ];
  }
};

const loadCourseList = async () => {
  loading.value = true;
  try {
    const res = await fetchCollegeCourseList({
      keyword: searchKeyword.value,
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      type: activeTab.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      courseList.value = res.records || [];
    }
  } catch (error) {
    message.error('加载课程列表失败');
  } finally {
    loading.value = false;
  }
};

const loadLatestCourseList = async () => {
  try {
    const res = await fetchCollegeCourseList({
      pageNo: 1,
      pageSize: 4,
      sortBy: 'createTime'
    });
    if (res) {
      latestCourseList.value = res.records || [];
    }
  } catch (error) {
    latestCourseList.value = [];
  }
};

const loadRankingList = async () => {
  try {
    const res = await fetchCollegeCourseList({
      pageNo: 1,
      pageSize: 5,
      sortBy: activeRankingType.value
    });
    if (res) {
      rankingList.value = res.records || [];
    }
  } catch (error) {
    rankingList.value = [];
  }
};

const loadTeacherList = async () => {
  teacherList.value = [
    { id: '1', name: '张老师', title: '前端架构师', avatar: '', courseCount: 12, studentCount: 5000 },
    { id: '2', name: '李老师', title: 'Java高级工程师', avatar: '', courseCount: 8, studentCount: 3200 },
    { id: '3', name: '王老师', title: '架构师', avatar: '', courseCount: 15, studentCount: 6800 },
    { id: '4', name: '赵老师', title: '产品专家', avatar: '', courseCount: 6, studentCount: 2100 }
  ];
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

const handleRankingTypeChange = (type: string) => {
  activeRankingType.value = type;
  loadRankingList();
};

watch(activeTab, () => {
  pageNo.value = 1;
  loadCourseList();
});

const goToCourseDetail = (id: string | number) => {
  router.push(`/college/course/detail/${id}`);
};

const goToTeacherDetail = (id: string) => {
  message.info('讲师详情页开发中');
};

const goToList = () => {
  router.push({ path: '/college/list', query: { type: activeTab.value } });
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<template>
  <div class="college-home">
    <!-- 顶部搜索区域 -->
    <div class="home-header">
      <div class="header-content">
        <h1 class="header-title">培训学院</h1>
        <p class="header-subtitle">海量课程，助您成长</p>
        <div class="search-box">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索课程名称、讲师..."
            clearable
            size="large"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
          <NButton type="primary" size="large" @click="handleSearch">搜索</NButton>
        </div>
      </div>
    </div>

    <!-- 内容区域 -->
    <div class="home-content">
      <!-- Tab 切换 -->
      <div class="tab-section">
        <NTabs v-model:value="activeTab" type="line" animated class="main-tabs">
          <NTabPane name="courses" tab="专业课程" />
          <NTabPane name="columns" tab="专栏管理" />
          <NTabPane name="training" tab="内部培训" />
        </NTabs>
      </div>

      <!-- 课程分类筛选 -->
      <div class="category-filter">
        <div class="filter-label">专业分类：</div>
        <div class="filter-tags">
          <NTag
            v-for="item in categoryList"
            :key="item.id"
            :bordered="activeCategory !== item.id"
            :type="activeCategory === item.id ? 'primary' : 'default'"
            :checked="activeCategory === item.id"
            checkable
            @update:checked="handleCategoryChange(item.id)"
          >
            {{ item.name }}
          </NTag>
        </div>
      </div>

      <!-- 课程列表 -->
      <div class="section">
        <div class="section-header">
          <h3 class="section-title">
            <NIcon aria-hidden="true"><BookIcon /></NIcon>
            {{ activeTabName }}课程
          </h3>
          <NButton text type="primary" @click="goToList">
            查看更多
            <template #icon>
              <NIcon aria-hidden="true"><ArrowForwardIcon /></NIcon>
            </template>
          </NButton>
        </div>
        <div v-loading="loading" class="course-grid">
          <NEmpty v-if="!loading && courseList.length === 0" description="暂无课程" />
          <div v-else class="grid-container">
            <NCard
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
                    <NIcon size="40" color="#fff" aria-hidden="true"><PlayIcon /></NIcon>
                  </div>
                  <NTag class="course-tag" :type="item.isFree ? 'success' : 'warning'" size="small">
                    {{ item.isFree ? '免费' : '付费' }}
                  </NTag>
                  <div class="course-duration">
                    <NIcon size="12" aria-hidden="true"><TimeIcon /></NIcon>
                    {{ item.duration || 0 }}分钟
                  </div>
                </div>
              </template>
              <div class="course-info">
                <h4 class="course-name">{{ item.courseName }}</h4>
                <div class="course-intro">{{ item.description || '暂无简介' }}</div>
                <div class="course-meta">
                  <span class="teacher">
                    <NAvatar :size="20" :src="item.teacherAvatar" round />
                    {{ item.teacherName || '未知讲师' }}
                  </span>
                </div>
                <div class="course-stats">
                  <span>
                    <NIcon aria-hidden="true"><PeopleIcon /></NIcon>
                    {{ item.studentCount || 0 }}
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><StarIcon /></NIcon>
                    {{ formatRating(item.rating) }}
                  </span>
                  <span v-if="item.chapterCount">
                    <NIcon aria-hidden="true"><ListIcon /></NIcon>
                    {{ item.chapterCount }}章
                  </span>
                </div>
              </div>
            </NCard>
          </div>
        </div>
      </div>

      <!-- 名师推荐 -->
      <div class="section">
        <div class="section-header">
          <h3 class="section-title">
            <NIcon aria-hidden="true"><PersonIcon /></NIcon>
            名师推荐
          </h3>
        </div>
        <NGrid :cols="4" :x-gap="20" class="teacher-grid">
          <NGi v-for="teacher in teacherList" :key="teacher.id">
            <NCard class="teacher-card" hoverable @click="goToTeacherDetail(teacher.id)">
              <div class="teacher-avatar">
                <img :src="teacher.avatar || '/avatar-default.png'" :alt="teacher.name" />
              </div>
              <div class="teacher-info">
                <h4 class="teacher-name">{{ teacher.name }}</h4>
                <p class="teacher-title">{{ teacher.title || '资深讲师' }}</p>
                <div class="teacher-stats">
                  <span>{{ teacher.courseCount || 0 }}课程</span>
                  <span>{{ teacher.studentCount || 0 }}学员</span>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>

      <!-- 课程排行榜 -->
      <div class="section ranking-section">
        <div class="section-header">
          <h3 class="section-title">
            <NIcon aria-hidden="true"><TrophyIcon /></NIcon>
            课程排行榜
          </h3>
        </div>
        <div class="ranking-container">
          <div class="ranking-tabs">
            <NTag
              v-for="type in rankingTypes"
              :key="type.value"
              :bordered="activeRankingType !== type.value"
              :type="activeRankingType === type.value ? 'warning' : 'default'"
              :checked="activeRankingType === type.value"
              checkable
              @update:checked="handleRankingTypeChange(type.value)"
            >
              {{ type.label }}
            </NTag>
          </div>
          <div class="ranking-list">
            <div
              v-for="(item, index) in rankingList"
              :key="item.id"
              class="ranking-item"
              :class="[`rank-${index + 1}`]"
              role="button"
              tabindex="0"
              @click="goToCourseDetail(item.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="rank-number">{{ index + 1 }}</div>
              <div class="rank-cover">
                <img :src="item.coverUrl || '/placeholder.png'" :alt="item.courseName" />
              </div>
              <div class="rank-info">
                <h4 class="rank-name">{{ item.courseName }}</h4>
                <div class="rank-meta">
                  <span>
                    <NIcon aria-hidden="true"><PeopleIcon /></NIcon>
                    {{ item.studentCount || 0 }}
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><StarIcon /></NIcon>
                    {{ formatRating(item.rating) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 最新课程 -->
      <div class="section">
        <div class="section-header">
          <h3 class="section-title">
            <NIcon aria-hidden="true"><RocketIcon /></NIcon>
            最新课程
          </h3>
        </div>
        <div class="course-grid">
          <div class="grid-container">
            <NCard
              v-for="item in latestCourseList"
              :key="item.id"
              class="course-card"
              hoverable
              @click="goToCourseDetail(item.id)"
            >
              <template #header>
                <div class="course-cover">
                  <img :src="item.coverUrl || '/placeholder.png'" :alt="item.courseName" />
                  <div class="course-overlay">
                    <NIcon size="40" color="#fff" aria-hidden="true"><PlayIcon /></NIcon>
                  </div>
                  <NTag class="course-tag" type="info" size="small">最新</NTag>
                </div>
              </template>
              <div class="course-info">
                <h4 class="course-name">{{ item.courseName }}</h4>
                <div class="course-meta">
                  <span class="teacher">
                    <NAvatar :size="20" :src="item.teacherAvatar" round />
                    {{ item.teacherName || '未知讲师' }}
                  </span>
                </div>
                <div class="course-stats">
                  <span>
                    <NIcon aria-hidden="true"><TimeIcon /></NIcon>
                    {{ item.duration || 0 }}分钟
                  </span>
                </div>
              </div>
            </NCard>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.college-home {
  min-height: 100vh;
}

.home-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 60px 20px;
  text-align: center;
}

.header-content {
  max-width: 800px;
  margin: 0 auto;
}

.header-title {
  font-size: 36px;
  font-weight: 600;
  color: #fff;
  margin: 0 0 12px 0;
}

.header-subtitle {
  font-size: 16px;
  color: rgba(255, 255, 255, 0.9);
  margin: 0 0 24px 0;
}

.search-box {
  display: flex;
  gap: 12px;
  max-width: 600px;
  margin: 0 auto;
}

.home-content {
  max-width: 1400px;
  margin: 0 auto;
  padding: 24px 20px;
}

.tab-section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 0 20px;
  margin-bottom: 20px;
}

.main-tabs {
  padding: 16px 0;
}

.category-filter {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 20px;
}

.filter-label {
  font-size: 14px;
  color: var(--text-2);
  margin-right: 12px;
  white-space: nowrap;
}

.filter-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
}

.course-grid {
  min-height: 200px;
}

.grid-container {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.course-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 12px;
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
  border-radius: 8px;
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
  background: rgba(0, 0, 0, 0.4);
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
  left: 8px;
}

.course-duration {
  position: absolute;
  bottom: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.course-info {
  padding-top: 12px;
}

.course-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0 0 8px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.course-intro {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.course-meta {
  margin-bottom: 8px;
}

.course-meta .teacher {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.course-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.course-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.teacher-grid {
  margin-top: 16px;
}

.teacher-card {
  border-radius: 12px;
  text-align: center;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.teacher-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.teacher-avatar {
  width: 80px;
  height: 80px;
  margin: 0 auto 12px;
  border-radius: 50%;
  overflow: hidden;
}

.teacher-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.teacher-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0 0 4px 0;
}

.teacher-title {
  font-size: 12px;
  color: var(--text-3);
  margin: 0 0 8px 0;
}

.teacher-stats {
  display: flex;
  justify-content: center;
  gap: 16px;
  font-size: 12px;
  color: var(--text-2);
}

.ranking-section {
  background: linear-gradient(135deg, #fff9f0 0%, #fff 100%);
}

.ranking-container {
  display: flex;
  gap: 20px;
}

.ranking-tabs {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 100px;
}

.ranking-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.ranking-item:hover {
  background: var(--surface-bg-color);
  transform: translateX(4px);
}

.rank-number {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  border-radius: 50%;
  background: #eee;
  color: var(--text-3);
}

.rank-1 .rank-number {
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
  color: #fff;
}

.rank-2 .rank-number {
  background: linear-gradient(135deg, #c0c0c0 0%, #a8a8a8 100%);
  color: #fff;
}

.rank-3 .rank-number {
  background: linear-gradient(135deg, #cd7f32 0%, #b87333 100%);
  color: #fff;
}

.rank-cover {
  width: 80px;
  height: 50px;
  border-radius: 6px;
  overflow: hidden;
}

.rank-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rank-info {
  flex: 1;
}

.rank-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0 0 4px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.rank-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

@media (max-width: 1200px) {
  .grid-container {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 900px) {
  .grid-container {
    grid-template-columns: repeat(2, 1fr);
  }

  .teacher-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .ranking-container {
    flex-direction: column;
  }

  .ranking-tabs {
    flex-direction: row;
  }
}

@media (max-width: 600px) {
  .grid-container {
    grid-template-columns: 1fr;
  }

  .header-title {
    font-size: 28px;
  }

  .search-box {
    flex-direction: column;
  }
}
</style>

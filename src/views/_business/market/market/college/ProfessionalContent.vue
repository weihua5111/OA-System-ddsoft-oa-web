<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NCollapse, NCollapseItem, NIcon, NProgress, NRate, NTag, useMessage } from 'naive-ui';
import { fetchCollegeChapterList, fetchCollegeCourseDetail } from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();

const courseDetail = ref<any>({});
const chapters = ref<any[]>([]);
const reviews = ref<any[]>([
  {
    id: 1,
    userName: '张三',
    userAvatar: '',
    rating: 5,
    content: '课程讲解非常清晰，适合入门学习！',
    createTime: '2026-03-15'
  },
  {
    id: 2,
    userName: '李四',
    userAvatar: '',
    rating: 4,
    content: '内容很实用，老师讲得很详细。',
    createTime: '2026-03-10'
  }
]);
const reviewCount = ref(2);
const hasStarted = ref(false);
const isCollected = ref(false);
const loading = ref(false);

const getLevelType = (level: string) => {
  const typeMap: Record<string, any> = {
    beginner: 'success',
    intermediate: 'warning',
    advanced: 'error'
  };
  return typeMap[level] || 'info';
};

const getLevelText = (level: string) => {
  const textMap: Record<string, string> = {
    beginner: '初级',
    intermediate: '中级',
    advanced: '高级'
  };
  return textMap[level] || '初级';
};

const loadCourseDetail = async () => {
  loading.value = true;
  try {
    const id = route.params.id as string;
    const [detailRes, chapterRes] = await Promise.all([fetchCollegeCourseDetail(id), fetchCollegeChapterList(id)]);
    if (detailRes) {
      courseDetail.value = detailRes;
    }
    if (chapterRes) {
      chapters.value = chapterRes.map((ch: any) => ({
        ...ch,
        sections: [ch]
      }));
    }
  } catch (error) {
    message.error('加载课程详情失败');
  } finally {
    loading.value = false;
  }
};

const handlePlayPreview = () => {
  if (chapters.value.length > 0) {
    handleSectionClick(chapters.value[0]);
  }
};

const handleStartLearn = () => {
  hasStarted.value = true;
  if (chapters.value.length > 0) {
    handleSectionClick(chapters.value[0]);
  }
};

const handleCollect = () => {
  isCollected.value = !isCollected.value;
  message.success(isCollected.value ? '收藏成功' : '取消收藏');
};

const handleSectionClick = (section: any) => {
  router.push(`/college/professional/learn/${courseDetail.value.id}/${section.id}`);
};

onMounted(() => {
  loadCourseDetail();
});

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<template>
  <div class="professional-content">
    <div class="content-container">
      <!-- 返回按钮 -->
      <div class="back-nav">
        <NButton text @click="$router.back()">
          <template #icon>
            <NIcon aria-hidden="true"><ArrowBack /></NIcon>
          </template>
          返回课程
        </NButton>
      </div>

      <!-- 课程基本信息 -->
      <NCard class="course-header-card">
        <div class="course-header">
          <div class="course-cover">
            <img :src="courseDetail.coverImage || '/placeholder.png'" :alt="courseDetail.courseName" />
            <div
              class="cover-overlay"
              role="button"
              tabindex="0"
              @click="handlePlayPreview"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NIcon size="64" color="#fff" aria-hidden="true"><PlayCircleIcon /></NIcon>
            </div>
          </div>
          <div class="course-info">
            <h1 class="course-title">{{ courseDetail.courseName }}</h1>
            <p class="course-desc">{{ courseDetail.courseDesc || '暂无课程介绍' }}</p>
            <div class="course-tags">
              <NTag v-if="courseDetail.categoryName" type="primary" size="small">
                {{ courseDetail.categoryName }}
              </NTag>
              <NTag :type="getLevelType(courseDetail.level)" size="small">
                {{ getLevelText(courseDetail.level) }}
              </NTag>
              <NTag v-if="courseDetail.isFree" type="success" size="small">免费</NTag>
              <NTag v-else type="warning" size="small">付费</NTag>
            </div>
            <div class="course-stats">
              <div class="stat-item">
                <NIcon size="20" aria-hidden="true"><PeopleIcon /></NIcon>
                <span>{{ courseDetail.studentCount || 0 }} 人在学</span>
              </div>
              <div class="stat-item">
                <NIcon size="20" aria-hidden="true"><StarIcon /></NIcon>
                <span>{{ formatRating(courseDetail.rating) }} 评分</span>
              </div>
              <div class="stat-item">
                <NIcon size="20" aria-hidden="true"><TimeIcon /></NIcon>
                <span>{{ courseDetail.duration || 0 }} 分钟</span>
              </div>
            </div>
            <div class="teacher-info">
              <NAvatar :size="56" :src="courseDetail.teacherAvatar" />
              <div class="teacher-detail">
                <span class="teacher-name">{{ courseDetail.teacherName || '未知讲师' }}</span>
                <span class="teacher-title">课程讲师</span>
              </div>
            </div>
            <div class="course-action">
              <div class="price-info">
                <span v-if="!courseDetail.isFree" class="current-price">￥{{ courseDetail.price || 0 }}</span>
                <span v-else class="current-price free">免费</span>
              </div>
              <NButton type="primary" size="large" @click="handleStartLearn">
                <template #icon>
                  <NIcon aria-hidden="true"><PlayIcon /></NIcon>
                </template>
                {{ hasStarted ? '继续学习' : '开始学习' }}
              </NButton>
              <NButton size="large" @click="handleCollect">
                <template #icon>
                  <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                </template>
                {{ isCollected ? '已收藏' : '收藏' }}
              </NButton>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 课程大纲（章节树） -->
      <div class="outline-section">
        <NCard class="outline-card">
          <template #header>
            <div class="section-title">
              <span>课程大纲</span>
              <span class="outline-count">共 {{ chapters.length }} 章</span>
            </div>
          </template>
          <NCollapse>
            <NCollapseItem
              v-for="(chapter, index) in chapters"
              :key="chapter.id"
              :title="chapter.chapterName"
              :name="chapter.id"
            >
              <template #header-extra>
                <span class="chapter-duration">{{ chapter.duration || 0 }}分钟</span>
              </template>
              <div class="chapter-section-list">
                <div
                  v-for="section in chapter.sections"
                  :key="section.id"
                  class="section-item"
                  role="button"
                  tabindex="0"
                  @click="handleSectionClick(section)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div class="section-icon">
                    <NIcon v-if="section.learned" size="18" color="#52c41a" aria-hidden="true">
                      <CheckmarkCircle />
                    </NIcon>
                    <NIcon v-else size="18" aria-hidden="true"><PlayCircle /></NIcon>
                  </div>
                  <div class="section-info">
                    <span class="section-name">{{ section.chapterName }}</span>
                    <span class="section-duration">{{ section.duration || 0 }}分钟</span>
                  </div>
                  <NProgress
                    v-if="section.progress"
                    type="line"
                    :percentage="section.progress"
                    :show-indicator="false"
                    :height="3"
                    status="success"
                    style="width: 60px"
                  />
                </div>
              </div>
            </NCollapseItem>
          </NCollapse>
        </NCard>

        <!-- 课程评价 -->
        <NCard class="review-card">
          <template #header>
            <div class="section-title">
              <span>学员评价</span>
              <span class="review-count">共 {{ reviewCount }} 条</span>
            </div>
          </template>
          <div class="review-list">
            <div v-for="item in reviews" :key="item.id" class="review-item">
              <div class="review-header">
                <NAvatar :size="36" :src="item.userAvatar" />
                <div class="review-user">
                  <span class="user-name">{{ item.userName }}</span>
                  <NRate :value="item.rating" readonly size="small" />
                </div>
                <span class="review-date">{{ item.createTime }}</span>
              </div>
              <p class="review-content">{{ item.content }}</p>
            </div>
          </div>
        </NCard>
      </div>
    </div>
  </div>
</template>

<style scoped>
.professional-content {
  min-height: 100vh;
  background: var(--hover-bg-color);
  padding-bottom: 40px;
}

.content-container {
  max-width: 1000px;
  margin: 0 auto;
  padding: 20px;
}

.back-nav {
  margin-bottom: 20px;
}

.course-header-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.course-header {
  display: flex;
  gap: 24px;
}

.course-cover {
  width: 400px;
  height: 225px;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
  position: relative;
}

.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.3s;
}

.course-cover:hover .cover-overlay {
  opacity: 1;
}

.course-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.course-title {
  margin: 0 0 12px 0;
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.course-desc {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
}

.course-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.course-stats {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-2);
}

.teacher-info {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.teacher-detail {
  display: flex;
  flex-direction: column;
}

.teacher-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}

.teacher-title {
  font-size: 12px;
  color: var(--text-3);
}

.course-action {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: auto;
}

.price-info {
  display: flex;
  flex-direction: column;
}

.current-price {
  font-size: 28px;
  font-weight: 600;
  color: #f5222d;
}

.current-price.free {
  color: #52c41a;
}

.outline-section {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.outline-card,
.review-card {
  border-radius: 12px;
}

.section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.outline-count,
.review-count {
  font-size: 14px;
  color: var(--text-3);
  font-weight: normal;
}

.chapter-duration {
  font-size: 12px;
  color: var(--text-3);
}

.chapter-section-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.section-item:hover {
  background: var(--fill-3);
}

.section-icon {
  flex-shrink: 0;
}

.section-info {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.section-name {
  font-size: 14px;
  color: var(--text-1);
}

.section-duration {
  font-size: 12px;
  color: var(--text-3);
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.review-item {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.review-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.review-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.review-user {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.review-date {
  font-size: 12px;
  color: var(--text-3);
}

.review-content {
  margin: 0;
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
}
</style>

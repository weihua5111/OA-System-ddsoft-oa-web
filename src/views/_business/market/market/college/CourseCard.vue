<template>
  <div class="course-card" @click="handleClick" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
    <div class="card-cover">
      <img :src="course.coverImage || '/placeholder.png'" :alt="course.courseName" />
      <div class="cover-overlay">
        <n-icon size="32" color="#fff" aria-hidden="true"><play-circle-icon /></n-icon>
      </div>
      <div class="cover-tags">
        <n-tag v-if="course.isFree" class="free-tag" type="success" size="small">
          免费
        </n-tag>
        <n-tag v-else class="free-tag" type="warning" size="small">
          付费
        </n-tag>
        <n-tag v-if="course.categoryName" class="category-tag" size="small">
          {{ course.categoryName }}
        </n-tag>
      </div>
    </div>

    <div class="card-content">
      <h3 class="course-title">{{ course.courseName }}</h3>

      <div class="course-meta">
        <div class="teacher">
          <n-avatar :size="20" :src="course.teacherAvatar" />
          <span>{{ course.teacherName || '未知讲师' }}</span>
        </div>
        <div class="duration">
          <n-icon size="14" aria-hidden="true"><time-icon /></n-icon>
          <span>{{ course.duration || 0 }}分钟</span>
        </div>
      </div>

      <div class="course-stats">
        <div class="stat-left">
          <span class="stat-item">
            <n-icon size="14" aria-hidden="true"><people-icon /></n-icon>
            {{ course.studentCount || 0 }}
          </span>
          <span class="stat-item">
            <n-icon size="14" aria-hidden="true"><star-icon /></n-icon>
            {{ formatRating(course.rating) }}
          </span>
        </div>
        <div class="price" v-if="!course.isFree">
          <span class="current-price">￥{{ course.price || 0 }}</span>
        </div>
        <div class="price free" v-else>
          <span class="free-label">免费</span>
        </div>
      </div>

      <!-- 学习进度条 -->
      <div class="progress-section" v-if="course.progress !== undefined">
        <div class="progress-bar">
          <n-progress
            type="line"
            :percentage="course.progress"
            :show-indicator="false"
            :height="4"
            status="success"
          />
        </div>
        <span class="progress-text">{{ course.progress }}% 已学</span>
      </div>

      <!-- 操作按钮 -->
      <div class="action-buttons">
        <n-button
          type="primary"
          size="small"
          :disabled="!course.isFree && !hasPurchased"
          @click.stop="handleLearn"
        >
          {{ course.progress ? '继续学习' : '立即学习' }}
        </n-button>
        <n-button size="small" @click.stop="handleFavorite">
          <template #icon>
            <n-icon aria-hidden="true">
              <heart-icon v-if="isFavorite" color="#f5222d" />
              <heart-outline-icon v-else />
            </n-icon>
          </template>
        </n-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  NCard, NIcon, NTag, NAvatar, NProgress, NButton, useMessage
} from 'naive-ui';
;

interface Course {
  id: string | number;
  courseName: string;
  courseDesc?: string;
  coverImage?: string;
  teacherName?: string;
  teacherAvatar?: string;
  duration?: number;
  categoryName?: string;
  studentCount?: number;
  rating?: number;
  isFree?: boolean;
  price?: number;
  progress?: number;
}

interface Props {
  course: Course;
}

defineProps<Props>();
const emit = defineEmits(['click']);

const message = useMessage();
const isFavorite = ref(false);
const hasPurchased = ref(false);

const handleClick = () => {
  emit('click');
};

const handleLearn = () => {
  message.success('开始学习');
};

const handleFavorite = () => {
  isFavorite.value = !isFavorite.value;
  message.success(isFavorite.value ? '已收藏' : '取消收藏');
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<style scoped>
.course-card {
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.course-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.card-cover {
  position: relative;
  aspect-ratio: 16/9;
  overflow: hidden;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.course-card:hover .card-cover img {
  transform: scale(1.05);
}

.cover-overlay {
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

.course-card:hover .cover-overlay {
  opacity: 1;
}

.cover-tags {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 6px;
}

.free-tag {
  opacity: 0.9;
}

.category-tag {
  background: rgba(255, 255, 255, 0.9);
  color: #333;
}

.card-content {
  padding: 12px;
}

.course-title {
  margin: 0 0 10px 0;
  font-size: 15px;
  font-weight: 500;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.course-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.teacher {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}

.duration {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

.course-stats {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.stat-left {
  display: flex;
  gap: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

.price {
  font-size: 16px;
  font-weight: 600;
}

.current-price {
  color: #f5222d;
}

.free-label {
  color: #52c41a;
}

.progress-section {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.progress-bar {
  flex: 1;
}

.progress-text {
  font-size: 11px;
  color: #52c41a;
}

.action-buttons {
  display: flex;
  gap: 8px;
}

.action-buttons :deep(.n-button) {
  flex: 1;
}
</style>

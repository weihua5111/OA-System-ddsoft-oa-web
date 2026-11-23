<script setup lang="ts">
/**
 * 学习视图
 * j前端参考: learning.vue
 *
 * 功能说明：
 * 1. 学习资源展示
 * 2. 课程列表
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NProgress, NTag, useMessage } from 'naive-ui';
import { BookOutline, PlayCircleOutline } from '@vicons/ionicons5';

const message = useMessage();

interface Course {
  id: string;
  title: string;
  description: string;
  progress: number;
  coverImage?: string;
  duration: string;
}

const courses = ref<Course[]>([
  { id: '1', title: 'Vue3 实战课程', description: '从入门到精通', progress: 65, duration: '12小时' },
  { id: '2', title: 'TypeScript 进阶', description: '类型系统详解', progress: 30, duration: '8小时' },
  { id: '3', title: 'Naive UI 使用教程', description: '企业级UI组件库', progress: 0, duration: '6小时' }
]);

function startLearning(course: Course) {
  message.info(`开始学习: ${course.title}`);
}

onMounted(() => {
  // 加载课程
});
</script>

<template>
  <div class="learning-view">
    <NCard title="学习中心" :bordered="false" style="border-radius: 8px">
      <div class="course-grid">
        <div
          v-for="course in courses"
          :key="course.id"
          class="course-card"
          role="button"
          tabindex="0"
          @click="startLearning(course)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="course-cover">
            <div class="cover-placeholder">
              <NIcon :component="BookOutline" :size="48" aria-hidden="true" />
            </div>
            <div class="play-btn">
              <NIcon :component="PlayCircleOutline" :size="32" aria-hidden="true" />
            </div>
          </div>

          <div class="course-content">
            <div class="course-title">{{ course.title }}</div>
            <div class="course-desc">{{ course.description }}</div>
            <div class="course-meta">
              <span class="course-duration">{{ course.duration }}</span>
              <span class="course-progress">{{ course.progress }}%</span>
            </div>
            <NProgress
              type="line"
              :percentage="course.progress"
              :height="4"
              :border-radius="2"
              :fill-border-radius="2"
              :show-indicator="false"
              :status="course.progress === 100 ? 'success' : 'default'"
            />
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.learning-view {
  padding: 16px;
}

.course-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.course-card {
  background: var(--hover-bg-color);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.course-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.course-cover {
  position: relative;
  height: 160px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.cover-placeholder {
  opacity: 0.8;
}

.play-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #667eea;
  opacity: 0;
  transition: opacity 0.2s;
}

.course-card:hover .play-btn {
  opacity: 1;
}

.course-content {
  padding: 16px;
}

.course-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.course-desc {
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 12px;
}

.course-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.course-progress {
  color: #18a058;
  font-weight: 500;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

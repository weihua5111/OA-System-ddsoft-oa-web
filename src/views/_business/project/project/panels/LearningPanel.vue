<script setup lang="ts">
/**
 * 学习面板组件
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

const loading = ref(false);

interface Course {
  id: string;
  title: string;
  description: string;
  progress: number;
  coverImage?: string;
  duration: string;
}

const courses = ref<Course[]>([
  {
    id: '1',
    title: 'Vue3 实战课程',
    description: '从入门到精通',
    progress: 65,
    duration: '12小时'
  },
  {
    id: '2',
    title: 'TypeScript 进阶',
    description: '类型系统详解',
    progress: 30,
    duration: '8小时'
  }
]);

/**
 * 开始学习
 */
function startLearning(course: Course) {
  message.info(`开始学习: ${course.title}`);
}

/**
 * 刷新
 */
function handleRefresh() {
  // 重新加载数据
}

onMounted(() => {
  // 加载学习数据
});
</script>

<template>
  <div class="learning-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">学习中心</span>
        </div>
      </template>

      <div class="course-list">
        <NEmpty v-if="courses.length === 0" description="暂无学习课程" />

        <div
          v-for="course in courses"
          :key="course.id"
          class="course-item"
          role="button"
          tabindex="0"
          @click="startLearning(course)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="course-cover">
            <div class="cover-placeholder">
              <NIcon :component="BookOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="play-btn">
              <NIcon :component="PlayCircleOutline" :size="24" aria-hidden="true" />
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
              status="success"
            />
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.learning-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.course-list {
  padding: 12px;
  max-height: 400px;
  overflow-y: auto;
}

.course-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.course-item:last-child {
  margin-bottom: 0;
}

.course-item:hover {
  background: var(--fill-3);
}

.course-cover {
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  position: relative;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #667eea, #764ba2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.play-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #667eea;
  opacity: 0;
  transition: opacity 0.2s;
}

.course-item:hover .play-btn {
  opacity: 1;
}

.course-content {
  flex: 1;
  min-width: 0;
}

.course-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.course-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 8px;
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
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

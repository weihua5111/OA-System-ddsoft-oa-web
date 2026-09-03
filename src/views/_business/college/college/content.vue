<template>
  <div class="course-content">
    <!-- 面包屑导航 -->
    <div class="breadcrumb">
      <n-breadcrumb>
        <n-breadcrumb-item>
          <router-link to="/college">培训学院</router-link>
        </n-breadcrumb-item>
        <n-breadcrumb-item>{{ courseInfo.courseName || '课程详情' }}</n-breadcrumb-item>
      </n-breadcrumb>
    </div>

    <!-- 主内容区域 -->
    <div class="content-wrapper">
      <!-- 左侧：章节列表 -->
      <div class="sidebar" :class="{ collapsed: !showSidebar }">
        <div class="sidebar-header">
          <h3>课程目录</h3>
          <n-button text @click="showSidebar = !showSidebar">
            <n-icon aria-hidden="true">
              <chevron-back-icon v-if="showSidebar" />
              <chevron-forward-icon v-else />
            </n-icon>
          </n-button>
        </div>
        <div class="chapter-list" v-if="showSidebar">
          <div v-loading="chapterLoading">
            <div v-if="chapterList.length === 0" class="empty-chapters">
              <n-empty description="暂无章节" size="small" />
            </div>
            <n-collapse v-else @update:expanded-names="handleChapterExpand">
              <n-collapse-item
                v-for="chapter in chapterList"
                :key="chapter.id"
                :title="chapter.chapterName"
                :name="chapter.id"
              >
                <template #header>
                  <div class="chapter-header">
                    <span class="chapter-name">{{ chapter.chapterName }}</span>
                    <n-tag v-if="chapter.isCompleted" type="success" size="small">已完成</n-tag>
                  </div>
                </template>
                <div class="chapter-duration">
                  <n-icon aria-hidden="true"><time-icon /></n-icon>
                  {{ chapter.duration || 0 }}分钟
                </div>
                <div
                  v-for="section in chapter.sections || []"
                  :key="section.id"
                  :class="['section-item', { active: currentSectionId === section.id }]"
                  @click="playSection(section)"
                 role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <div class="section-info">
                    <n-icon size="14" aria-hidden="true">
                      <play-icon v-if="currentSectionId !== section.id" />
                      <pause-icon v-else />
                    </n-icon>
                    <span class="section-name">{{ section.sectionName }}</span>
                  </div>
                  <div class="section-meta">
                    <span>{{ section.duration || 0 }}'</span>
                    <n-icon v-if="section.isCompleted" size="14" color="#52c41a" aria-hidden="true">
                      <checkmark-circle-icon />
                    </n-icon>
                  </div>
                </div>
              </n-collapse-item>
            </n-collapse>
          </div>
        </div>
      </div>

      <!-- 右侧：视频和内容 -->
      <div class="main-content">
        <!-- 视频播放器区域 -->
        <div class="video-section">
          <div class="video-player">
            <div class="player-placeholder" v-if="!currentSectionId">
              <n-icon size="64" color="#ccc" aria-hidden="true"><play-circle-icon /></n-icon>
              <p>选择一个章节开始学习</p>
            </div>
            <video
              v-else
              ref="videoRef"
              class="video-element"
              controls
              :src="currentVideoUrl"
              @timeupdate="handleTimeUpdate"
              @ended="handleVideoEnded"
              @loadedmetadata="handleVideoLoaded"
            >
              您的浏览器不支持 video 标签。
            </video>
          </div>

          <!-- 视频控制栏 -->
          <div class="video-controls">
            <div class="progress-bar">
              <span class="time-current">{{ formatTime(currentTime) }}</span>
              <div class="progress-track" @click="seekVideo" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <div class="progress-fill" :style="{ width: `${progressPercent}%` }"></div>
                <div class="progress-thumb" :style="{ left: `${progressPercent}%` }"></div>
              </div>
              <span class="time-total">{{ formatTime(duration) }}</span>
            </div>
            <div class="control-buttons">
              <n-button-group size="small">
                <n-button @click="togglePlay">
                  <template #icon>
                    <n-icon aria-hidden="true"><play-icon v-if="!isPlaying" /><pause-icon v-else /></n-icon>
                  </template>
                </n-button>
              </n-button-group>
              <div class="speed-selector">
                <n-dropdown :options="speedOptions" @select="handleSpeedChange">
                  <n-button text size="small">{{ playbackSpeed }}x</n-button>
                </n-dropdown>
              </div>
            </div>
          </div>
        </div>

        <!-- 课程信息 -->
        <n-card class="course-info-card" :bordered="false">
          <div class="course-header">
            <div class="course-cover">
              <img :src="courseInfo.coverUrl || '/placeholder.png'" :alt="courseInfo.courseName" />
            </div>
            <div class="course-details">
              <h1 class="course-title">{{ courseInfo.courseName }}</h1>
              <div class="course-meta">
                <span><n-icon aria-hidden="true"><people-icon /></n-icon> {{ courseInfo.studentCount || 0 }}人在学</span>
                <span><n-icon aria-hidden="true"><star-icon /></n-icon> {{ formatRating(courseInfo.rating) }}分</span>
                <span><n-icon aria-hidden="true"><time-icon /></n-icon> {{ courseInfo.duration || 0 }}分钟</span>
              </div>
              <div class="course-tags">
                <n-tag v-if="courseInfo.isFree" type="success" size="small">免费课程</n-tag>
                <n-tag v-for="tag in courseInfo.tags" :key="tag" size="small">{{ tag }}</n-tag>
              </div>
            </div>
            <div class="course-actions">
              <n-button type="primary" size="large" @click="handleCollect">
                <template #icon>
                  <n-icon aria-hidden="true"><bookmark-icon /></n-icon>
                </template>
                {{ isCollected ? '已收藏' : '收藏课程' }}
              </n-button>
              <n-button size="large" @click="handleShare">
                <template #icon>
                  <n-icon aria-hidden="true"><share-icon /></n-icon>
                </template>
                分享
              </n-button>
            </div>
          </div>

          <!-- 学习进度 -->
          <div class="learning-progress" v-if="learningRecord">
            <div class="progress-label">
              <span>学习进度</span>
              <span class="progress-percent">{{ learningRecord.progress || 0 }}%</span>
            </div>
            <n-progress
              type="line"
              :percentage="learningRecord.progress || 0"
              :show-indicator="false"
              status="success"
              :height="8"
              :border-radius="4"
            />
            <div class="progress-info">
              <span>已学习 {{ learningRecord.completedCount || 0 }} / {{ totalChapterCount }} 章节</span>
            </div>
          </div>
        </n-card>

        <!-- 标签页内容 -->
        <n-card class="content-tabs-card" :bordered="false">
          <n-tabs type="line" animated>
            <n-tab-pane name="intro" tab="课程介绍">
              <div class="course-intro">
                <h3>课程简介</h3>
                <div class="intro-content" v-html="courseInfo.description"></div>

                <h3>课程大纲</h3>
                <div class="outline-list">
                  <div v-for="chapter in chapterList" :key="chapter.id" class="outline-chapter">
                    <div class="outline-chapter-title">
                      <n-icon aria-hidden="true"><folder-icon /></n-icon>
                      {{ chapter.chapterName }}
                      <span class="outline-duration">{{ chapter.duration || 0 }}分钟</span>
                    </div>
                    <div v-for="section in chapter.sections || []" :key="section.id" class="outline-section">
                      <n-icon aria-hidden="true"><play-icon /></n-icon>
                      {{ section.sectionName }}
                      <span class="outline-duration">{{ section.duration || 0 }}分钟</span>
                    </div>
                  </div>
                </div>
              </div>
            </n-tab-pane>

            <n-tab-pane name="teacher" tab="讲师介绍">
              <div class="teacher-intro">
                <div class="teacher-profile">
                  <n-avatar :size="80" :src="courseInfo.teacherAvatar" round />
                  <div class="teacher-info">
                    <h3>{{ courseInfo.teacherName }}</h3>
                    <p class="teacher-title">{{ courseInfo.teacherTitle || '资深讲师' }}</p>
                    <div class="teacher-stats">
                      <span>课程数：{{ courseInfo.teacherCourseCount || 0 }}</span>
                      <span>学员数：{{ courseInfo.teacherStudentCount || 0 }}</span>
                    </div>
                  </div>
                </div>
                <div class="teacher-bio" v-html="courseInfo.teacherBio"></div>
              </div>
            </n-tab-pane>

            <n-tab-pane name="notes" tab="学习笔记">
              <div class="notes-section">
                <div class="notes-input">
                  <n-input
                    v-model:value="noteContent"
                    type="textarea"
                    placeholder="记录你的学习笔记..."
                    :rows="4"
                  />
                  <div class="notes-actions">
                    <n-button type="primary" @click="handleSaveNote" :loading="noteSaving">
                      保存笔记
                    </n-button>
                  </div>
                </div>
                <div class="notes-list">
                  <n-empty v-if="notesList.length === 0" description="暂无笔记，开始学习后可以记录笔记" />
                  <div v-else>
                    <div v-for="note in notesList" :key="note.id" class="note-item">
                      <div class="note-header">
                        <span class="note-time">{{ note.createTime }}</span>
                        <span class="note-chapter">第{{ note.chapterIndex }}章</span>
                      </div>
                      <div class="note-content">{{ note.content }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </n-tab-pane>
          </n-tabs>
        </n-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard, NButton, NIcon, NInput, NTag, NAvatar, NProgress,
  NCollapse, NCollapseItem, NBreadcrumb, NBreadcrumbItem,
  NButtonGroup, NDropdown, NEmpty, useMessage, useDialog
} from 'naive-ui';
;
import {
  fetchCollegeCourseDetail,
  fetchCollegeChapterList,
  fetchCollegeMyLearning,
  fetchCollegeUpdateProgress
} from '@/service/api/market';
import { getLocale } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const courseId = computed(() => route.params.id as string);

const videoRef = ref<HTMLVideoElement | null>(null);
const courseInfo = ref<any>({});
const chapterList = ref<any[]>([]);
const learningRecord = ref<any>(null);
const notesList = ref<any[]>([]);
const noteContent = ref('');
const noteSaving = ref(false);

const chapterLoading = ref(false);
const showSidebar = ref(true);
const currentSectionId = ref<string | null>(null);
const currentVideoUrl = ref('');
const isPlaying = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const playbackSpeed = ref(1);
const isCollected = ref(false);

const totalChapterCount = computed(() => {
  return chapterList.value.reduce((sum, ch) => sum + (ch.sections?.length || 0), 0);
});

const progressPercent = computed(() => {
  if (duration.value === 0) return 0;
  return (currentTime.value / duration.value) * 100;
});

const speedOptions = [
  { label: '0.5x', key: 0.5 },
  { label: '0.75x', key: 0.75 },
  { label: '1.0x', key: 1 },
  { label: '1.25x', key: 1.25 },
  { label: '1.5x', key: 1.5 },
  { label: '2.0x', key: 2 }
];

onMounted(() => {
  loadCourseDetail();
  loadChapterList();
  loadLearningRecord();
});

onUnmounted(() => {
  saveCurrentProgress();
});

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};

const loadCourseDetail = async () => {
  try {
    const res = await fetchCollegeCourseDetail(courseId.value);
    if (res) {
      courseInfo.value = res;
      chapterList.value = res.chapters || [];
    }
  } catch (error) {
    message.error('加载课程详情失败');
  }
};

const loadChapterList = async () => {
  chapterLoading.value = true;
  try {
    const res = await fetchCollegeChapterList(courseId.value);
    if (res) {
      chapterList.value = res;
    }
  } catch (error) {
    message.error('加载章节列表失败');
  } finally {
    chapterLoading.value = false;
  }
};

const loadLearningRecord = async () => {
  try {
    const res = await fetchCollegeMyLearning();
    if (res) {
      const record = res.find((item: any) => item.courseId === courseId.value);
      if (record) {
        learningRecord.value = record;
      }
    }
  } catch (error) {
    console.error('加载学习记录失败');
  }
};

const playSection = (section: any) => {
  currentSectionId.value = section.id;
  currentVideoUrl.value = section.videoUrl || '';
  isPlaying.value = false;
  currentTime.value = 0;
};

const togglePlay = () => {
  if (!videoRef.value) return;
  if (isPlaying.value) {
    videoRef.value.pause();
  } else {
    videoRef.value.play();
  }
  isPlaying.value = !isPlaying.value;
};

const handleTimeUpdate = () => {
  if (videoRef.value) {
    currentTime.value = videoRef.value.currentTime;
  }
};

const handleVideoLoaded = () => {
  if (videoRef.value) {
    duration.value = videoRef.value.duration;
  }
};

const handleVideoEnded = async () => {
  isPlaying.value = false;
  await saveCurrentProgress();
  message.success('章节学习完成！');
};

const seekVideo = (e: MouseEvent) => {
  if (!videoRef.value) return;
  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const percent = (e.clientX - rect.left) / rect.width;
  videoRef.value.currentTime = percent * duration.value;
};

const handleSpeedChange = (key: number) => {
  playbackSpeed.value = key;
  if (videoRef.value) {
    videoRef.value.playbackRate = key;
  }
};

const handleChapterExpand = (keys: string[]) => {
  console.log('展开的章节:', keys);
};

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const saveCurrentProgress = async () => {
  if (!currentSectionId.value) return;
  try {
    const progress = Math.round(progressPercent.value);
    await fetchCollegeUpdateProgress(currentSectionId.value, progress);
  } catch (error) {
    console.error('保存进度失败');
  }
};

const handleCollect = () => {
  isCollected.value = !isCollected.value;
  message.success(isCollected.value ? '收藏成功' : '已取消收藏');
};

const handleShare = () => {
  const url = window.location.href;
  navigator.clipboard.writeText(url).then(() => {
    message.success('链接已复制到剪贴板');
  });
};

const handleSaveNote = async () => {
  if (!noteContent.value.trim()) {
    message.warning('请输入笔记内容');
    return;
  }
  noteSaving.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 500));
    notesList.value.unshift({
      id: Date.now().toString(),
      content: noteContent.value,
      createTime: new Date().toLocaleString(getLocale()),
      chapterIndex: 1
    });
    noteContent.value = '';
    message.success('笔记保存成功');
  } catch (error) {
    message.error('保存失败');
  } finally {
    noteSaving.value = false;
  }
};
</script>

<style scoped>
.course-content {
  min-height: 100vh;
}

.breadcrumb {
  background: rgb(var(--container-bg-color));
  padding: 16px 24px;
  border-bottom: 1px solid #eee;
}

.content-wrapper {
  display: flex;
  max-width: 1400px;
  margin: 0 auto;
  padding: 20px;
  gap: 20px;
}

.sidebar {
  width: 320px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  flex-shrink: 0;
  transition: width 0.3s;
}

.sidebar.collapsed {
  width: 48px;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #eee;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.chapter-list {
  height: calc(100vh - 300px);
  overflow-y: auto;
  padding: 16px;
}

.empty-chapters {
  padding: 40px 0;
}

.chapter-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.chapter-name {
  font-weight: 500;
}

.chapter-duration {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.section-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  margin: 4px 0;
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  background: var(--surface-bg-color);
}

.section-item:hover {
  background: #e6f4ff;
}

.section-item.active {
  background: #1890ff;
  color: #fff;
}

.section-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  overflow: hidden;
}

.section-name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
  flex-shrink: 0;
}

.main-content {
  flex: 1;
  min-width: 0;
}

.video-section {
  background: #000;
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 20px;
}

.video-player {
  aspect-ratio: 16/9;
  background: #1a1a1a;
  display: flex;
  align-items: center;
  justify-content: center;
}

.player-placeholder {
  text-align: center;
  color: #666;
}

.player-placeholder p {
  margin-top: 12px;
}

.video-element {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.video-controls {
  background: #2a2a2a;
  padding: 12px 20px;
}

.progress-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.time-current, .time-total {
  color: #fff;
  font-size: 12px;
  min-width: 45px;
}

.time-total {
  text-align: right;
}

.progress-track {
  flex: 1;
  height: 4px;
  background: #444;
  border-radius: 2px;
  position: relative;
  cursor: pointer;
}

.progress-fill {
  height: 100%;
  background: #1890ff;
  border-radius: 2px;
  transition: width 0.1s;
}

.progress-thumb {
  width: 12px;
  height: 12px;
  background: #1890ff;
  border-radius: 50%;
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  cursor: grab;
}

.control-buttons {
  display: flex;
  align-items: center;
  gap: 16px;
}

.speed-selector {
  margin-left: auto;
}

.course-info-card {
  margin-bottom: 20px;
  border-radius: 12px;
}

.course-header {
  display: flex;
  gap: 20px;
}

.course-cover {
  width: 200px;
  height: 120px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
}

.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.course-details {
  flex: 1;
}

.course-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 12px 0;
  color: #333;
}

.course-meta {
  display: flex;
  gap: 20px;
  font-size: 14px;
  color: #666;
  margin-bottom: 12px;
}

.course-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.course-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.course-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
}

.learning-progress {
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid #eee;
}

.progress-label {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 14px;
  color: #666;
}

.progress-percent {
  font-weight: 600;
  color: #1890ff;
}

.progress-info {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}

.content-tabs-card {
  border-radius: 12px;
}

.course-intro h3 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 16px 0;
  color: #333;
}

.intro-content {
  font-size: 14px;
  line-height: 1.8;
  color: #666;
  margin-bottom: 32px;
}

.outline-list {
  background: #f9f9f9;
  border-radius: 8px;
  padding: 16px;
}

.outline-chapter {
  margin-bottom: 16px;
}

.outline-chapter:last-child {
  margin-bottom: 0;
}

.outline-chapter-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  color: #333;
  padding: 8px 0;
}

.outline-duration {
  margin-left: auto;
  font-size: 12px;
  color: #999;
}

.outline-section {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #666;
  padding: 8px 0 8px 32px;
}

.teacher-intro {
  padding: 0 20px;
}

.teacher-profile {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.teacher-info h3 {
  margin: 0 0 8px 0;
  font-size: 18px;
}

.teacher-title {
  color: #666;
  margin: 0 0 12px 0;
}

.teacher-stats {
  display: flex;
  gap: 20px;
  font-size: 14px;
  color: #999;
}

.teacher-bio {
  font-size: 14px;
  line-height: 1.8;
  color: #666;
}

.notes-section {
  padding: 0 20px;
}

.notes-input {
  margin-bottom: 24px;
}

.notes-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.note-item {
  padding: 16px;
  background: #f9f9f9;
  border-radius: 8px;
  margin-bottom: 12px;
}

.note-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  color: #999;
}

.note-content {
  font-size: 14px;
  line-height: 1.6;
  color: #333;
}

@media (max-width: 1200px) {
  .sidebar {
    width: 280px;
  }

  .course-cover {
    width: 160px;
    height: 100px;
  }
}

@media (max-width: 900px) {
  .content-wrapper {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
  }

  .sidebar.collapsed {
    width: 100%;
    height: 48px;
  }

  .chapter-list {
    height: 300px;
  }

  .course-header {
    flex-direction: column;
  }

  .course-cover {
    width: 100%;
    height: 180px;
  }

  .course-actions {
    flex-direction: row;
  }
}
</style>

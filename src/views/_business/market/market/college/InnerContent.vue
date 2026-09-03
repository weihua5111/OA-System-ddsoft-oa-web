<template>
  <div class="inner-content">
    <div class="content-container">
      <!-- 返回按钮 -->
      <div class="back-nav">
        <n-button text @click="$router.back()">
          <template #icon>
            <n-icon aria-hidden="true"><arrow-back /></n-icon>
          </template>
          返回培训
        </n-button>
      </div>

      <!-- 内训课程详情 -->
      <n-card class="course-header-card">
        <div class="course-header">
          <div class="course-cover">
            <img :src="courseDetail.coverImage || '/placeholder.png'" :alt="courseDetail.courseName" />
            <div class="status-badge" :class="getStatusClass(courseDetail.status)">
              {{ getStatusText(courseDetail.status) }}
            </div>
          </div>
          <div class="course-info">
            <h1 class="course-title">{{ courseDetail.courseName }}</h1>
            <p class="course-desc">{{ courseDetail.courseDesc || '暂无培训介绍' }}</p>

            <div class="course-tags">
              <n-tag v-if="courseDetail.type" :type="getTypeTag(courseDetail.type)" size="small">
                {{ getTypeText(courseDetail.type) }}
              </n-tag>
              <n-tag v-if="courseDetail.isFree" type="success" size="small">免费</n-tag>
            </div>

            <!-- 培训信息 -->
            <div class="training-info">
              <div class="info-item">
                <div class="info-icon">
                  <n-icon size="24" color="#667eea" aria-hidden="true"><calendar-icon /></n-icon>
                </div>
                <div class="info-content">
                  <span class="info-label">培训时间</span>
                  <span class="info-value">{{ courseDetail.trainingDate || '待定' }}</span>
                </div>
              </div>
              <div class="info-item">
                <div class="info-icon">
                  <n-icon size="24" color="#667eea" aria-hidden="true"><location-icon /></n-icon>
                </div>
                <div class="info-content">
                  <span class="info-label">培训地点</span>
                  <span class="info-value">{{ courseDetail.trainingLocation || '线上培训' }}</span>
                </div>
              </div>
              <div class="info-item">
                <div class="info-icon">
                  <n-icon size="24" color="#667eea" aria-hidden="true"><time-icon /></n-icon>
                </div>
                <div class="info-content">
                  <span class="info-label">培训时长</span>
                  <span class="info-value">{{ courseDetail.duration || 0 }} 分钟</span>
                </div>
              </div>
              <div class="info-item">
                <div class="info-icon">
                  <n-icon size="24" color="#667eea" aria-hidden="true"><people-icon /></n-icon>
                </div>
                <div class="info-content">
                  <span class="info-label">报名人数</span>
                  <span class="info-value">{{ courseDetail.studentCount || 0 }} / {{ courseDetail.maxStudents || 50 }} 人</span>
                </div>
              </div>
            </div>

            <!-- 讲师信息 -->
            <div class="teacher-info">
              <n-avatar :size="56" :src="courseDetail.teacherAvatar" />
              <div class="teacher-detail">
                <span class="teacher-name">{{ courseDetail.teacherName || '内部讲师' }}</span>
                <span class="teacher-title">培训讲师</span>
              </div>
            </div>

            <!-- 报名操作 -->
            <div class="signup-action">
              <div class="price-info">
                <span class="current-price" v-if="!courseDetail.isFree">
                  ￥{{ courseDetail.price || 0 }}
                </span>
                <span class="current-price free" v-else>免费</span>
              </div>
              <n-button
                type="primary"
                size="large"
                :disabled="!canSignup"
                @click="handleSignup"
              >
                <template #icon>
                  <n-icon aria-hidden="true"><checkmark-icon /></n-icon>
                </template>
                {{ signupText }}
              </n-button>
              <n-button size="large" @click="handleCollect">
                <template #icon>
                  <n-icon aria-hidden="true"><heart-icon /></n-icon>
                </template>
                {{ isCollected ? '已收藏' : '收藏' }}
              </n-button>
            </div>
          </div>
        </div>
      </n-card>

      <!-- 课程大纲 -->
      <div class="outline-section">
        <n-card class="outline-card">
          <template #header>
            <div class="section-title">
              <span>培训大纲</span>
              <span class="outline-count">共 {{ chapters.length }} 章</span>
            </div>
          </template>
          <n-timeline>
            <n-timeline-item
              v-for="(chapter, index) in chapters"
              :key="chapter.id"
              :title="chapter.chapterName"
              :content="`时长：${chapter.duration || 0} 分钟`"
              :time="`第 ${index + 1} 章`"
              type="success"
            />
          </n-timeline>
        </n-card>

        <!-- 培训须知 -->
        <n-card class="notice-card">
          <template #header>
            <span>培训须知</span>
          </template>
          <div class="notice-list">
            <div class="notice-item">
              <n-icon size="20" color="#52c41a" aria-hidden="true"><checkmark-circle-icon /></n-icon>
              <span>培训前请准时参加，迟到超过15分钟将被视为放弃培训资格</span>
            </div>
            <div class="notice-item">
              <n-icon size="20" color="#52c41a" aria-hidden="true"><checkmark-circle-icon /></n-icon>
              <span>培训完成后需完成在线测试，合格后方可获得培训证书</span>
            </div>
            <div class="notice-item">
              <n-icon size="20" color="#52c41a" aria-hidden="true"><checkmark-circle-icon /></n-icon>
              <span>培训资料可在培训后下载，请注意保护知识产权</span>
            </div>
            <div class="notice-item">
              <n-icon size="20" color="#52c41a" aria-hidden="true"><checkmark-circle-icon /></n-icon>
              <span>如有特殊情况无法参加，请提前24小时请假</span>
            </div>
          </div>
        </n-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  NCard, NButton, NIcon, NTag, NAvatar, NTimeline, NTimelineItem,
  useMessage, useDialog
} from 'naive-ui';
;
import { fetchCollegeCourseDetail, fetchCollegeChapterList } from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

const courseDetail = ref<any>({
  status: 'signup'
});
const chapters = ref<any[]>([]);
const isCollected = ref(false);
const signed = ref(false);
const loading = ref(false);

const canSignup = computed(() => {
  const status = courseDetail.value.status;
  const currentCount = courseDetail.value.studentCount || 0;
  const maxCount = courseDetail.value.maxStudents || 50;
  return status === 'signup' && currentCount < maxCount && !signed.value;
});

const signupText = computed(() => {
  if (signed.value) return '已报名';
  if (courseDetail.value.status === 'ended') return '已结束';
  if ((courseDetail.value.studentCount || 0) >= (courseDetail.value.maxStudents || 50)) return '已满员';
  return '立即报名';
});

const getStatusClass = (status: string) => {
  return {
    signup: 'status-signup',
    ongoing: 'status-ongoing',
    ended: 'status-ended'
  }[status] || 'status-signup';
};

const getStatusText = (status: string) => {
  return {
    signup: '报名中',
    ongoing: '进行中',
    ended: '已结束'
  }[status] || '报名中';
};

const getTypeTag = (type: string) => {
  const tagMap: Record<string, any> = {
    new: 'success',
    skill: 'info',
    management: 'warning',
    special: 'error'
  };
  return tagMap[type] || 'info';
};

const getTypeText = (type: string) => {
  const textMap: Record<string, string> = {
    new: '新人培训',
    skill: '技能提升',
    management: '管理培训',
    special: '专题培训'
  };
  return textMap[type] || '专题培训';
};

const loadCourseDetail = async () => {
  loading.value = true;
  try {
    const id = route.params.id as string;
    const [detailRes, chapterRes] = await Promise.all([
      fetchCollegeCourseDetail(id),
      fetchCollegeChapterList(id)
    ]);
    if (detailRes) {
      courseDetail.value = { ...courseDetail.value, ...detailRes };
    }
    if (chapterRes) {
      chapters.value = chapterRes;
    }
  } catch (error) {
    message.error('加载培训详情失败');
  } finally {
    loading.value = false;
  }
};

const handleSignup = () => {
  if (canSignup.value) {
    dialog.confirm({
      title: '确认报名',
      content: `确定报名参加培训《${courseDetail.value.courseName}》吗？`,
      positiveText: '确认报名',
      negativeText: '取消',
      onPositiveClick: () => {
        signed.value = true;
        courseDetail.value.studentCount = (courseDetail.value.studentCount || 0) + 1;
        message.success('报名成功');
      }
    });
  }
};

const handleCollect = () => {
  isCollected.value = !isCollected.value;
  message.success(isCollected.value ? '收藏成功' : '取消收藏');
};

onMounted(() => {
  loadCourseDetail();
});
</script>

<style scoped>
.inner-content {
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
  width: 360px;
  height: 200px;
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

.status-badge {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 13px;
  color: #fff;
}

.status-signup {
  background: #52c41a;
}

.status-ongoing {
  background: #1890ff;
}

.status-ended {
  background: #999;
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
  color: #333;
}

.course-desc {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}

.course-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
}

.training-info {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin-bottom: 20px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.info-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.info-content {
  display: flex;
  flex-direction: column;
}

.info-label {
  font-size: 12px;
  color: #999;
}

.info-value {
  font-size: 14px;
  font-weight: 500;
  color: #333;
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
  color: #333;
}

.teacher-title {
  font-size: 12px;
  color: #999;
}

.signup-action {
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
.notice-card {
  border-radius: 12px;
}

.section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.outline-count {
  font-size: 14px;
  color: #999;
  font-weight: normal;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.notice-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 14px;
  color: #666;
  line-height: 1.5;
}
</style>

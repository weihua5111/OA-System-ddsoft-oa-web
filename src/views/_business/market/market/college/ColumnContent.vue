<template>
  <div class="column-content">
    <div class="content-container">
      <!-- 返回按钮 -->
      <div class="back-nav">
        <n-button text @click="$router.back()">
          <template #icon>
            <n-icon aria-hidden="true"><arrow-back /></n-icon>
          </template>
          返回专栏
        </n-button>
      </div>

      <!-- 专栏基本信息 -->
      <n-card class="column-header-card">
        <div class="column-header">
          <div class="column-cover">
            <img :src="columnDetail.coverImage || '/placeholder.png'" :alt="columnDetail.courseName" />
          </div>
          <div class="column-info">
            <h1 class="column-title">{{ columnDetail.courseName }}</h1>
            <p class="column-desc">{{ columnDetail.courseDesc || '暂无简介' }}</p>
            <div class="column-tags">
              <n-tag v-if="columnDetail.categoryName" type="primary" size="small">
                {{ columnDetail.categoryName }}
              </n-tag>
              <n-tag v-if="columnDetail.isFree" type="success" size="small">免费</n-tag>
              <n-tag v-else type="warning" size="small">付费</n-tag>
            </div>
            <div class="column-stats">
              <div class="stat-item">
                <n-icon size="20" aria-hidden="true"><people-icon /></n-icon>
                <span>{{ columnDetail.studentCount || 0 }} 订阅</span>
              </div>
              <div class="stat-item">
                <n-icon size="20" aria-hidden="true"><book-icon /></n-icon>
                <span>{{ chapters.length }} 节课程</span>
              </div>
              <div class="stat-item">
                <n-icon size="20" aria-hidden="true"><time-icon /></n-icon>
                <span>{{ totalDuration }} 分钟</span>
              </div>
            </div>
            <div class="teacher-info">
              <n-avatar :size="48" :src="columnDetail.teacherAvatar" />
              <div class="teacher-detail">
                <span class="teacher-name">{{ columnDetail.teacherName || '未知讲师' }}</span>
                <span class="teacher-title">专栏作者</span>
              </div>
            </div>
            <div class="column-action">
              <div class="price-info" v-if="!columnDetail.isFree">
                <span class="current-price">￥{{ columnDetail.price || 0 }}</span>
              </div>
              <n-button
                type="primary"
                size="large"
                :disabled="isSubscribed"
                @click="handleSubscribe"
              >
                {{ isSubscribed ? '已订阅' : '立即订阅' }}
              </n-button>
              <n-button size="large" @click="handleTrial">免费试看</n-button>
            </div>
          </div>
        </div>
      </n-card>

      <!-- 课程目录 -->
      <div class="chapter-section">
        <n-card class="chapter-card">
          <template #header>
            <div class="section-title">
              <span>课程目录</span>
              <span class="chapter-count">共 {{ chapters.length }} 节</span>
            </div>
          </template>
          <div class="chapter-list">
            <div
              v-for="(chapter, index) in chapters"
              :key="chapter.id"
              :class="['chapter-item', { locked: !isSubscribed && !chapter.isFree }]"
              @click="handleChapterClick(chapter)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="chapter-index">{{ index + 1 }}</div>
              <div class="chapter-info">
                <h4 class="chapter-name">{{ chapter.chapterName }}</h4>
                <div class="chapter-meta">
                  <span><n-icon size="14" aria-hidden="true"><time-icon /></n-icon> {{ chapter.duration || 0 }}分钟</span>
                  <span v-if="chapter.progress" class="progress-tag">
                    已学习 {{ chapter.progress }}%
                  </span>
                </div>
              </div>
              <div class="chapter-action">
                <n-button
                  v-if="isSubscribed || chapter.isFree"
                  type="primary"
                  size="small"
                  circle
                >
                  <template #icon>
                    <n-icon aria-hidden="true"><play-icon /></n-icon>
                  </template>
                </n-button>
                <n-icon v-else size="20" color="#999" aria-hidden="true"><lock-icon /></n-icon>
              </div>
            </div>
          </div>
        </n-card>
      </div>

      <!-- 相关推荐 -->
      <div class="related-section">
        <n-card class="related-card">
          <template #header>
            <span>相关专栏</span>
          </template>
          <div class="related-list">
            <div
              v-for="item in relatedColumns"
              :key="item.id"
              class="related-item"
              @click="goToColumn(item)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <img :src="item.coverImage || '/placeholder.png'" :alt="item.courseName" />
              <div class="related-info">
                <span class="related-title">{{ item.courseName }}</span>
                <span class="related-price" v-if="!item.isFree">￥{{ item.price || 0 }}</span>
                <span class="related-price free" v-else>免费</span>
              </div>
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
  NCard, NButton, NIcon, NTag, NAvatar, useMessage, useDialog
} from 'naive-ui';
;
import { fetchCollegeCourseDetail, fetchCollegeChapterList, fetchCollegeCourseList } from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

const columnDetail = ref<any>({});
const chapters = ref<any[]>([]);
const relatedColumns = ref<any[]>([]);
const isSubscribed = ref(false);
const loading = ref(false);

const totalDuration = computed(() => {
  return chapters.value.reduce((sum, ch) => sum + (ch.duration || 0), 0);
});

const loadColumnDetail = async () => {
  loading.value = true;
  try {
    const id = route.params.id as string;
    const [detailRes, chapterRes] = await Promise.all([
      fetchCollegeCourseDetail(id),
      fetchCollegeChapterList(id)
    ]);
    if (detailRes) {
      columnDetail.value = detailRes;
    }
    if (chapterRes) {
      chapters.value = chapterRes;
    }
  } catch (error) {
    message.error('加载专栏详情失败');
  } finally {
    loading.value = false;
  }
};

const loadRelatedColumns = async () => {
  try {
    const res = await fetchCollegeCourseList({ pageNo: 1, pageSize: 4 });
    if (res) {
      relatedColumns.value = (res.list || []).filter(
        (item: any) => item.id !== route.params.id
      ).slice(0, 4);
    }
  } catch (error) {
    console.error('加载相关专栏失败', error);
  }
};

const handleSubscribe = () => {
  dialog.confirm({
    title: '确认订阅',
    content: `确定订阅专栏《${columnDetail.value.courseName}》吗？`,
    positiveText: '确认订阅',
    negativeText: '取消',
    onPositiveClick: () => {
      isSubscribed.value = true;
      message.success('订阅成功');
    }
  });
};

const handleTrial = () => {
  if (chapters.value.length > 0) {
    const firstFreeChapter = chapters.value.find(ch => ch.isFree) || chapters.value[0];
    handleChapterClick(firstFreeChapter);
  }
};

const handleChapterClick = (chapter: any) => {
  if (!isSubscribed.value && !chapter.isFree) {
    message.warning('请先订阅专栏');
    return;
  }
  router.push(`/college/column/learn/${columnDetail.value.id}/${chapter.id}`);
};

const goToColumn = (item: any) => {
  router.push(`/college/column/detail/${item.id}`);
};

onMounted(() => {
  loadColumnDetail();
  loadRelatedColumns();
});
</script>

<style scoped>
.column-content {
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

.column-header-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.column-header {
  display: flex;
  gap: 24px;
}

.column-cover {
  width: 320px;
  height: 180px;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
}

.column-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.column-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.column-title {
  margin: 0 0 12px 0;
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.column-desc {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}

.column-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.column-stats {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #666;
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

.column-action {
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

.chapter-section {
  margin-bottom: 24px;
}

.chapter-card {
  border-radius: 12px;
}

.section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.chapter-count {
  font-size: 14px;
  color: #999;
  font-weight: normal;
}

.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chapter-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.chapter-item:hover {
  background: #f0f0f0;
}

.chapter-item.locked {
  opacity: 0.7;
  cursor: not-allowed;
}

.chapter-index {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #667eea;
  color: #fff;
  border-radius: 50%;
  font-size: 14px;
  font-weight: 500;
  flex-shrink: 0;
}

.chapter-item.locked .chapter-index {
  background: #d9d9d9;
}

.chapter-info {
  flex: 1;
}

.chapter-name {
  margin: 0 0 4px 0;
  font-size: 15px;
  font-weight: 500;
  color: #333;
}

.chapter-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 13px;
  color: #999;
}

.chapter-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.progress-tag {
  color: #52c41a;
}

.related-section {
  margin-bottom: 24px;
}

.related-card {
  border-radius: 12px;
}

.related-list {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.related-item {
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
  transition: transform 0.3s;
}

.related-item:hover {
  transform: translateY(-2px);
}

.related-item img {
  width: 100%;
  aspect-ratio: 16/9;
  object-fit: cover;
}

.related-info {
  padding: 8px;
  background: var(--hover-bg-color);
}

.related-title {
  display: block;
  font-size: 13px;
  color: #333;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-price {
  font-size: 14px;
  font-weight: 500;
  color: #f5222d;
}

.related-price.free {
  color: #52c41a;
}
</style>

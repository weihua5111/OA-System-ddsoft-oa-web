<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NCarousel, NCarouselItem, NEmpty, NGi, NGrid, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import { LockClosedOutline } from '@vicons/ionicons5';

// Banner项接口
interface BannerItem {
  articleTitle?: string;
  childTitle?: string;
  homePageImag?: string;
  infoId?: string;
}

// 课程项接口
interface CourseItem {
  articleTitle: string;
  homePageImag?: string;
  locked?: boolean;
  level?: string;
  infoId?: string;
}

// 阶段内容项接口
interface ContentItem {
  stageName: string;
  stageDesc?: string;
  courses?: CourseItem[];
}

const router = useRouter();
const message = useMessage();
const loading = ref(false);
const bannerList = ref<BannerItem[]>([]);
const contentList = ref<ContentItem[]>([]);

function handleBannerClick(item: BannerItem) {
  if (item.infoId) {
    router.push({ path: '/market/college/teachVideoContent', query: { id: item.infoId } });
  }
}

function goCourseDetail(course: CourseItem) {
  if (course.locked) {
    message.warning('请先完成前置课程');
    return;
  }
  router.push({ path: '/market/college/teachVideoContent', query: { id: course.infoId } });
}

onMounted(() => {
  // Mock data for demo
  bannerList.value = [
    { articleTitle: 'WPS表格入门', childTitle: '零基础学习电子表格', homePageImag: '' },
    { articleTitle: '数据分析实战', childTitle: '企业级数据处理技巧', homePageImag: '' }
  ];
  contentList.value = [
    {
      stageName: '第一阶段 表格基础',
      stageDesc: '10分钟上手电子表格',
      courses: [
        { articleTitle: '与表格初相识', infoId: '1', locked: false, level: '入门' },
        { articleTitle: '数据录入技巧', infoId: '2', locked: false, level: '入门' },
        { articleTitle: '格式与样式', infoId: '3', locked: true, level: '入门' }
      ]
    },
    {
      stageName: '第二阶段 函数应用',
      stageDesc: '常用函数详解',
      courses: [
        { articleTitle: 'SUM/AVG函数', infoId: '4', locked: true, level: '进阶' },
        { articleTitle: 'VLOOKUP实战', infoId: '5', locked: true, level: '进阶' }
      ]
    }
  ];
});
</script>

<template>
  <div class="specific-container">
    <div class="banner-wrap">
      <NCard :bordered="false" class="banner-card">
        <NCarousel effect="card" :interval="4000" class="course-carousel">
          <NCarouselItem v-for="(item, i) in bannerList" :key="i">
            <div
              class="carousel-item"
              role="button"
              tabindex="0"
              @click="handleBannerClick(item)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <img :src="item.homePageImag || '/placeholder-banner.png'" :alt="item.articleTitle" class="banner-img" />
              <div class="banner-overlay">
                <span class="banner-title">{{ item.articleTitle }}</span>
                <span class="banner-sub">{{ item.childTitle }}</span>
              </div>
            </div>
          </NCarouselItem>
        </NCarousel>
      </NCard>
    </div>
    <div class="content-wrap">
      <NCard v-for="(item, i) in contentList" :key="i" :bordered="false" class="stage-card">
        <template #header>
          <div class="stage-title">
            <span class="stage-line"></span>
            <span class="stage-name">{{ item.stageName }}</span>
            <NTag size="small" type="info">{{ item.stageDesc }}</NTag>
          </div>
        </template>
        <NSpin :show="loading">
          <NGrid v-if="item.courses && item.courses.length" :cols="3" :x-gap="20" :y-gap="20">
            <NGi v-for="(course, ci) in item.courses" :key="ci">
              <NCard hoverable @click="goCourseDetail(course)">
                <div class="course-cover">
                  <img :src="course.homePageImag || '/placeholder-course.png'" :alt="course.articleTitle" />
                  <div v-if="course.locked" class="course-locked">
                    <NIcon aria-hidden="true"><LockClosedOutline /></NIcon>
                  </div>
                </div>
                <div class="course-info">
                  <div class="course-level">{{ course.level || '入门' }}</div>
                  <div class="course-title">{{ course.articleTitle }}</div>
                  <div class="course-meta">
                    <span class="course-chapter">第 {{ ci + 1 }} 关</span>
                    <NButton type="primary" size="tiny" ghost>{{ course.locked ? '未解锁' : '开始学习' }}</NButton>
                  </div>
                </div>
              </NCard>
            </NGi>
          </NGrid>
          <NEmpty v-else description="暂无课程" />
        </NSpin>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.specific-container {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}
.banner-wrap {
  margin-bottom: 24px;
}
.banner-card {
  border-radius: 8px;
  overflow: hidden;
}
.course-carousel {
  text-align: center;
}
.carousel-item {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}
.banner-img {
  width: 100%;
  height: 300px;
  object-fit: cover;
  background: linear-gradient(135deg, #1684fc, #4da6ff);
}
.banner-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
}
.banner-title {
  display: block;
  font-size: 18px;
  font-weight: 600;
}
.banner-sub {
  font-size: 14px;
  opacity: 0.9;
}
.content-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.stage-card {
  border-radius: 8px;
}
.stage-title {
  display: flex;
  align-items: center;
  gap: 12px;
}
.stage-line {
  width: 4px;
  height: 24px;
  background: #1684fc;
  border-radius: 2px;
}
.stage-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}
.course-cover {
  position: relative;
  height: 160px;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 12px;
}
.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: #e0e0e0;
}
.course-locked {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.course-info {
  padding: 0 4px;
}
.course-level {
  font-size: 12px;
  color: #1684fc;
  margin-bottom: 4px;
}
.course-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.course-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.course-chapter {
  font-size: 12px;
  color: var(--text-3);
}
</style>

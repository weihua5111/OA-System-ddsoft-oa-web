<script setup lang="ts">
/**
 * 工作小组面板组件
 * j前端参考: slideshow.vue (D:\20250122\oa\旧tr\src\views\project\slideshow.vue)
 *
 * 功能说明：
 * 1. 轮播图展示工作小组内容
 * 2. 每页显示3个小组卡片
 * 3. 卡片包含：封面图、标题、描述
 * 4. 自动轮播 + 手动切换
 * 5. 点击卡片跳转详情
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NCard, NCarousel, NEmpty, useMessage } from 'naive-ui';
import PanelContainer from '../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const message = useMessage();
const loading = ref(false);
const currentSlide = ref(0);
let autoPlayTimer: ReturnType<typeof setInterval> | null = null;

/**
 * 工作小组接口
 */
interface WorkGroup {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  linkUrl?: string;
}

/**
 * 工作小组Mock数据 - 与j前端完全一致
 */
const workGroups: WorkGroup[] = [
  {
    id: '1',
    title: '企业岗位知识技能提升培训',
    description: '企业相关岗位知识与时俱进实时更新补充，为企业人才提供知识粮食',
    imageUrl: '/image/timg.jpg',
    linkUrl: '/group/detail/1'
  },
  {
    id: '2',
    title: '你的分享会丰富他人的人生',
    description: '您可以分享您在日常生活中、工作中的一些小经验，以提高大家的生活质量和工作效率',
    imageUrl: '/image/timg.jpg',
    linkUrl: '/group/detail/2'
  },
  {
    id: '3',
    title: '技术经验交流小组',
    description: '定期组织技术分享会，探讨新技术趋势，分享开发经验',
    imageUrl: '/image/timg.jpg',
    linkUrl: '/group/detail/3'
  },
  {
    id: '4',
    title: '企业岗位知识技能提升培训',
    description: '企业相关岗位知识与时俱进实时更新补充，为企业人才提供知识粮食',
    imageUrl: '/image/timg.jpg',
    linkUrl: '/group/detail/4'
  },
  {
    id: '5',
    title: '你的分享会丰富他人的人生',
    description: '您可以分享您在日常生活中、工作中的一些小经验，以提高大家的生活质量和工作效率',
    imageUrl: '/image/timg.jpg',
    linkUrl: '/group/detail/5'
  },
  {
    id: '6',
    title: '创新思维工作坊',
    description: '激发创新思维，鼓励员工提出改进建议，推动企业发展',
    imageUrl: '/image/timg.jpg',
    linkUrl: '/group/detail/6'
  }
];

/**
 * 获取轮播分组（每3个一组）
 */
function getSlideGroups() {
  const groups: WorkGroup[][] = [];
  for (let i = 0; i < workGroups.length; i += 3) {
    groups.push(workGroups.slice(i, i + 3));
  }
  return groups;
}

/**
 * 轮播分组数据
 */
const slideGroups = computed(() => getSlideGroups());

/**
 * 自动播放
 */
function startAutoPlay() {
  stopAutoPlay();
  autoPlayTimer = setInterval(() => {
    if (currentSlide.value < slideGroups.value.length - 1) {
      currentSlide.value++;
    } else {
      currentSlide.value = 0;
    }
  }, 3000);
}

/**
 * 停止自动播放
 */
function stopAutoPlay() {
  if (autoPlayTimer) {
    clearInterval(autoPlayTimer);
    autoPlayTimer = null;
  }
}

/**
 * 跳转到小组详情
 */
function goToGroupDetail(group: WorkGroup) {
  if (group.linkUrl) {
    window.open(group.linkUrl, '_blank');
  }
}

/**
 * 跳转到更多小组
 */
function goToMoreGroups() {
  window.open('/group/list', '_blank');
}

/**
 * 手动切换轮播
 */
function handleCarouselChange(index: number) {
  currentSlide.value = index;
  stopAutoPlay();
  startAutoPlay();
}

/**
 * 图片加载失败处理
 */
function handleImageError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/image/timg.jpg';
}

/**
 * 刷新
 */
function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    message.success('刷新成功');
  }, 500);
}

onMounted(() => {
  startAutoPlay();
});

onUnmounted(() => {
  stopAutoPlay();
});
</script>

<template>
  <div class="slideshow-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px; height: 350px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">工作小组</span>
          <div
            class="more-btn"
            role="button"
            tabindex="0"
            @click="goToMoreGroups"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <svg
              t="1672214486204"
              class="icon"
              viewBox="0 0 1024 1024"
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              xmlns:xlink="http://www.w3.org/1999/xlink"
              width="26"
              height="26"
            >
              <path
                d="M904 512c0 30.912-25.088 56-56 56H176c-30.912 0-56-25.088-56-56s25.088-56 56-56h672c30.912 0 56 25.088 56 56zM904 256c0 30.912-25.088 56-56 56H176c-30.912 0-56-25.088-56-56s25.088-56 56-56h672c30.912 0 56 25.088 56 56zM904 768c0 30.912-25.088 56-56 56H176c-30.912 0-56-25.088-56-56s25.088-56 56-56h672c30.912 0 56 25.088 56 56z"
                fill="currentColor"
              ></path>
            </svg>
          </div>
        </div>
      </template>

      <div class="carousel-container">
        <NEmpty v-if="workGroups.length === 0" description="暂无工作小组" />

        <div v-else class="carousel-wrapper">
          <NCarousel
            :current-index="currentSlide"
            :interval="3000"
            dot-placement="bottom"
            trigger="hover"
            autoplay
            @update:current-index="handleCarouselChange"
          >
            <div v-for="(group, index) in slideGroups" :key="index" class="carousel-slide">
              <div class="slide-row">
                <div
                  v-for="item in group"
                  :key="item.id"
                  class="group-card"
                  role="button"
                  tabindex="0"
                  @click="goToGroupDetail(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="card-image">
                    <img :src="item.imageUrl" :alt="item.title" @error="handleImageError" />
                  </div>
                  <div class="card-title">{{ item.title }}</div>
                  <div class="card-desc">{{ item.description }}</div>
                </div>
              </div>
            </div>
          </NCarousel>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.slideshow-panel {
  width: 100%;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 20px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: #878f9e;
}

.more-btn {
  cursor: pointer;
  color: #878f9e;
  transition: color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.more-btn:hover {
  color: var(--text-1);
}

.carousel-container {
  padding: 0 0 0 0;
}

.carousel-wrapper {
  position: relative;
}

.carousel-slide {
  padding: 0 10px;
  box-sizing: border-box;
}

.slide-row {
  display: flex;
  gap: 24px;
  margin-left: 0;
  margin-right: 0;
}

.group-card {
  flex: 1;
  height: 220px;
  display: inline-block;
  cursor: pointer;
  transition: transform 0.2s;
  border-radius: 4px;
  overflow: hidden;
}

.group-card:hover {
  transform: translateY(-2px);
}

.card-image {
  width: 100%;
  height: 150px;
  overflow: hidden;
  background: var(--fill-3);
}

.card-image img {
  width: 100%;
  height: 150px;
  object-fit: cover;
  transition: transform 0.3s;
  max-width: 100%;
}

.group-card:hover .card-image img {
  transform: scale(1.02);
}

.card-title {
  font-size: 14px;
  font-family:
    Microsoft YaHei,
    PingFang SC,
    sans-serif;
  font-weight: bold;
  color: #878f9e;
  margin-top: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 4px;
}

.card-desc {
  font-size: 12px;
  color: #878f9e;
  line-height: 1.4;
  margin-top: 4px;
  padding: 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  height: 34px;
}

/* 覆盖Naive UI轮播默认样式 */
:deep(.n-carousel) {
  padding-bottom: 0;
}

:deep(.n-carousel__slides) {
  padding-bottom: 0;
}

:deep(.n-carousel__dots) {
  display: none;
}

:deep(.n-carousel__arrow) {
  display: none;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-card-header) {
  padding: 0 20px;
  min-height: auto;
}

:deep(.n-card__content) {
  padding: 0;
}

/* 自定义指示器样式 - 与j前端slick-dots一致 */
:deep(.n-carousel) {
  position: relative;
}

:deep(.n-carousel)::after {
  content: '';
  display: block;
  clear: both;
}
</style>

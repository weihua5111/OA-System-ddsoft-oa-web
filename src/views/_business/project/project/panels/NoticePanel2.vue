<script setup lang="ts">
/**
 * 通知公告面板组件变体2
 *
 * 功能说明：
 * 1. 轮播图展示
 * 2. 公告列表展示
 * 3. 支持标题、时间、分类展示
 * 4. 支持点击查看详情
 * 5. 支持"更多"链接跳转
 *
 * j前端参考：
 * - 旧tr/src/components/CustomLayoutComponents/NewsPanel2/NewsPanel.vue (轮播图+列表)
 * - 旧tr/src/components/CustomLayoutComponents/BulletinPanels/newsPanel.vue (Tab+列表+多列布局)
 */
import { computed, onMounted, ref } from 'vue';
import { NBadge, NButton, NCard, NCarousel, NEmpty, NIcon, NSpin, NTag } from 'naive-ui';
import { EllipsisVerticalOutline, EyeOutline, PinOutline, TimeOutline } from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

interface NoticeItem {
  id: string | number;
  title: string;
  type: 'notice' | 'activity' | 'news';
  isTop: boolean;
  readStatus: number;
  publishTime: string;
  publisher: string;
  coverImage?: string;
  homePageImag?: string;
}

interface CarouselImage {
  src: string;
  infoId: string;
}

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({
    columnId: '',
    columnTitle: '通知公告',
    pageSize: 8,
    showCarousel: true
  }),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const notices = ref<NoticeItem[]>([]);
const carouselImages = ref<CarouselImage[]>([]);
const activeTab = ref<string>('all');
const tabs = ref<Array<{ key: string; title: string }>>([
  { key: 'all', title: '全部' },
  { key: 'notice', title: '公告' },
  { key: 'activity', title: '活动' },
  { key: 'news', title: '新闻' }
]);

// 是否显示轮播图
const showCarousel = computed(() => props.config.showCarousel !== false);

// Mock数据
const mockNotices: NoticeItem[] = [
  {
    id: 1,
    title: '关于系统升级维护的通知',
    type: 'notice',
    isTop: true,
    readStatus: 0,
    publishTime: '2026-04-02',
    publisher: '系统管理员'
  },
  {
    id: 2,
    title: '清明节放假安排',
    type: 'notice',
    isTop: true,
    readStatus: 0,
    publishTime: '2026-04-01',
    publisher: '人事部'
  },
  {
    id: 3,
    title: '新功能上线公告',
    type: 'notice',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-03-28',
    publisher: '产品部'
  },
  {
    id: 4,
    title: '安全漏洞修复通知',
    type: 'notice',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-03-25',
    publisher: '技术部'
  },
  {
    id: 5,
    title: '2026年度春季团建活动',
    type: 'activity',
    isTop: false,
    readStatus: 0,
    publishTime: '2026-03-20',
    publisher: '行政部'
  },
  {
    id: 6,
    title: '企业文化培训通知',
    type: 'activity',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-03-18',
    publisher: '人力资源部'
  },
  {
    id: 7,
    title: '公司荣获行业创新奖',
    type: 'news',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-03-15',
    publisher: '市场部'
  },
  {
    id: 8,
    title: '年度优秀员工表彰',
    type: 'news',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-03-10',
    publisher: '人事部'
  }
];

const mockCarouselImages: CarouselImage[] = [
  { src: '/image/carousel-1.jpg', infoId: '1' },
  { src: '/image/carousel-2.jpg', infoId: '2' },
  { src: '/image/carousel-3.jpg', infoId: '3' }
];

// 过滤后的公告
const filteredNotices = computed(() => {
  if (activeTab.value === 'all') {
    return notices.value;
  }
  return notices.value.filter(item => item.type === activeTab.value);
});

/**
 * 获取类型标签配置
 */
function getTypeTag(type: string): { text: string; color: string } {
  const typeMap: Record<string, { text: string; color: string }> = {
    notice: { text: '公告', color: '#0088fe' },
    activity: { text: '活动', color: '#18a058' },
    news: { text: '新闻', color: '#f0a020' }
  };
  return typeMap[type] || { text: type, color: '#909399' };
}

/**
 * 加载公告数据
 */
async function loadNotices() {
  loading.value = true;

  try {
    // 实际项目中替换为API调用
    // const res = await fetchNoticeList({ columnId: props.config.columnId, pageSize: props.config.pageSize || 8 });
    // if (res?.data) {
    //   notices.value = res.data;
    //   carouselImages.value = res.data.carouselImages || [];
    // }

    // 使用Mock数据
    notices.value = mockNotices;
    carouselImages.value = mockCarouselImages;
  } catch (error) {
    console.error('加载公告失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * Tab切换
 */
function handleTabChange(tabKey: string) {
  activeTab.value = tabKey;
}

/**
 * 查看公告详情
 */
function viewNotice(notice: NoticeItem) {
  // 标记为已读
  notice.readStatus = 1;
  // 跳转到详情页
  window.open(`/notice/detail/${notice.id}`, '_blank');
}

/**
 * 跳转公告中心
 */
function goToNoticeCenter() {
  const columnId = props.config.columnId;
  if (columnId) {
    window.open(`/question/column/detail?id=${columnId}&style=1`, '_blank');
  } else {
    window.open('/notice', '_blank');
  }
}

/**
 * 查看轮播图详情
 */
function viewCarouselDetail(image: CarouselImage) {
  window.open(`/article/${image.infoId}`, '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  loadNotices();
  emit('refresh');
}

/**
 * 格式化日期
 */
function formatDate(dateStr: string): string {
  return dateStr.slice(5, 10);
}

onMounted(() => {
  loadNotices();
});
</script>

<template>
  <PanelContainer
    :title="config.columnTitle || '通知公告'"
    icon="i-carbon-notification"
    :loading="loading"
    @refresh="handleRefresh"
  >
    <template #header-actions>
      <NButton quaternary circle size="tiny" @click="goToNoticeCenter">
        <template #icon>
          <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <div class="notice-panel2">
      <NSpin :show="loading">
        <div class="notice-content" :class="{ 'no-carousel': !showCarousel }">
          <!-- 轮播图区域 -->
          <div v-if="showCarousel && carouselImages.length > 0" class="carousel-section">
            <NCarousel :interval="4000" :show-arrow="true" :show-dots="true" autoplay class="notice-carousel">
              <div
                v-for="img in carouselImages"
                :key="img.infoId"
                class="carousel-item"
                role="button"
                tabindex="0"
                @click="viewCarouselDetail(img)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <img :src="img.src" alt="轮播图" />
              </div>
            </NCarousel>
          </div>

          <!-- Tab标签 -->
          <div class="tab-section">
            <div class="tab-list">
              <div
                v-for="tab in tabs"
                :key="tab.key"
                class="tab-item"
                :class="{ active: activeTab === tab.key }"
                role="button"
                tabindex="0"
                @click="handleTabChange(tab.key)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ tab.title }}
              </div>
            </div>
          </div>

          <!-- 公告列表 -->
          <div class="notice-list-container">
            <NEmpty v-if="filteredNotices.length === 0" description="暂无公告" />

            <div v-else class="notice-list">
              <div
                v-for="notice in filteredNotices"
                :key="notice.id"
                class="notice-item"
                role="button"
                tabindex="0"
                @click="viewNotice(notice)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="notice-icon">
                  <NBadge v-if="notice.readStatus === 0" dot color="#ff4d4f">
                    <Icon icon="ion:-notification-outline" aria-hidden="true" />
                  </NBadge>
                  <Icon icon="ion:-notification-outline" aria-hidden="true" />
                </div>

                <div class="notice-body">
                  <div class="notice-header">
                    <NTag v-if="notice.isTop" size="small" type="error">
                      <template #icon>
                        <NIcon :component="PinOutline" :size="12" aria-hidden="true" />
                      </template>
                      置顶
                    </NTag>
                    <NTag
                      size="small"
                      :style="{
                        backgroundColor: getTypeTag(notice.type).color + '20',
                        color: getTypeTag(notice.type).color
                      }"
                    >
                      {{ getTypeTag(notice.type).text }}
                    </NTag>
                    <span class="notice-title">{{ notice.title }}</span>
                  </div>
                  <div class="notice-meta">
                    <span class="notice-publisher">
                      <i class="i-carbon-user"></i>
                      {{ notice.publisher }}
                    </span>
                    <span class="notice-time">
                      <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                      {{ formatDate(notice.publishTime) }}
                    </span>
                    <span class="notice-views">
                      <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 更多按钮 -->
            <div class="more-btn-container">
              <NButton type="primary" text @click="goToNoticeCenter">
                查看全部
                <template #icon>
                  <NIcon :component="ChevronRightOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>
        </div>
      </NSpin>
    </div>
  </PanelContainer>
</template>

<style scoped>
.notice-panel2 {
  padding: 16px;
}

.notice-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.notice-content.no-carousel .carousel-section {
  display: none;
}

/* 轮播图 */
.carousel-section {
  height: 140px;
  border-radius: 8px;
  overflow: hidden;
}

.notice-carousel {
  height: 140px;
}

.carousel-item {
  height: 140px;
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
}

.carousel-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

:deep(.notice-carousel .n-carousel-arrow) {
  background: rgba(0, 0, 0, 0.4);
}

:deep(.notice-carousel .n-carousel-arrow:hover) {
  background: rgba(0, 0, 0, 0.6);
}

:deep(.notice-carousel .n-carousel-dots) {
  bottom: 8px;
}

:deep(.notice-carousel .n-carousel-dot) {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

/* Tab标签 */
.tab-section {
  border-bottom: 1px solid var(--line-color);
}

.tab-list {
  display: flex;
  gap: 4px;
}

.tab-item {
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.tab-item:hover {
  color: rgb(var(--primary-color));
}

.tab-item.active {
  color: rgb(var(--primary-color));
  border-bottom-color: rgb(var(--primary-color));
  font-weight: 500;
}

/* 公告列表 */
.notice-list-container {
  max-height: 300px;
  overflow-y: auto;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notice-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.notice-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  transform: translateX(4px);
}

.notice-icon {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  color: rgb(var(--primary-color));
}

.notice-body {
  flex: 1;
  min-width: 0;
}

.notice-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.notice-title {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
}

.notice-publisher,
.notice-time,
.notice-views {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 更多按钮 */
.more-btn-container {
  text-align: center;
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
  margin-top: 8px;
}
</style>

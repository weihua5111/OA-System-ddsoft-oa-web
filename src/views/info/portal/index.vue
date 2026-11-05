<script setup lang="ts">
/**
 * 信息平台 - 信息首页（门户）
 * 设计：顶部大图 banner + 右侧新闻摘要；下方 2x2 网格（集团/研发/人事/活动新闻）
 * 对接：GET /fe/info-c/home/index
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NCarousel, NCarouselItem, NIcon } from 'naive-ui';
import { fetchInfoHomeIndex } from '@/service/api/info/home';
import { fetchInfoSystemConfig } from '@/service/api/info/system';
import type { InfoArticle, InfoColumn } from '@/service/api/info/types';

defineOptions({ name: 'InfoPortal' });

const router = useRouter();

/** 首页栏目配置（从后台读取） */
interface HomeColumnConfig {
  columnId: string | number;
  columnName: string;
  subIds: (string | number)[];
}
const homeColumns = ref<HomeColumnConfig[]>([]);

/** 顶部 banner 占位图（SVG data URI，避免外部 URL 被 CSP 阻止） */
const bannerImg =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%235b9bff"/><stop offset="100%" stop-color="%2336cfc9"/></linearGradient></defs><rect fill="url(%23g)" width="1200" height="500"/></svg>';

/** 顶部 banner 轮播（后端返回） */
const bannerList = ref<InfoArticle[]>([]);

/** 右侧新闻摘要列表（后端热门文章） */
const topNewsList = ref<InfoArticle[]>([]);

/** 栏目树（后端返回） */
const columnList = ref<InfoColumn[]>([]);

/** 集团新闻 */
const groupNews = ref<any[]>([]);

/** 研发新闻 */
const rdNews = ref<any[]>([]);

/** 人事新闻 */
const hrNews = ref<any[]>([]);

/** 活动新闻占位图（SVG data URI，8 张不同色调） */
const activityImages = ref(
  ['%235b9bff', '%2336cfc9', '%237fb069', '%239b59b6', '%23f5a623', '%23e74c3c', '%233498db', '%2395a5a6'].map(
    color =>
      `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect fill="${color}" width="200" height="150"/></svg>`
  )
);

/** 加载门户聚合数据 */
async function loadHomeData() {
  try {
    const data = await fetchInfoHomeIndex();
    if (data) {
      bannerList.value = data.bannerList || [];
      topNewsList.value = (data.hotList || []).slice(0, 3);
      columnList.value = data.columnList || [];
    }
  } catch {
    // 接口失败时保留空数据，不阻塞页面
  }
  // 读取后台栏目配置
  try {
    const res = await fetchInfoSystemConfig();
    const configData = (res as any)?.data ?? {};
    if (configData.home_config) {
      homeColumns.value = JSON.parse(configData.home_config);
    }
  } catch {
    // 配置读取失败不阻塞页面
  }
}

onMounted(() => {
  loadHomeData();
});

/** 跳转列表 */
function goList() {
  window.open('/info/news/list', '_blank');
}

/** 跳转详情（新窗口打开） */
function goDetail(id: string | number) {
  window.open(`/info/news/detail/${id}`, '_blank');
}
</script>

<template>
  <div class="info-portal">
    <!-- 顶部：banner + 右侧摘要 -->
    <div class="top-section">
      <div class="banner-area">
        <NCarousel autoplay :interval="5000" class="banner-carousel">
          <NCarouselItem v-for="item in bannerList" :key="item.id">
            <div class="banner-img" :style="{ backgroundImage: `url(${item.image})` }">
              <div class="banner-title">{{ item.title }}</div>
            </div>
          </NCarouselItem>
        </NCarousel>
      </div>
      <div class="top-news-list">
        <div
          v-for="(item, idx) in topNewsList"
          :key="item.id"
          class="top-news-item"
          :class="{ active: idx === 0 }"
          @click="goDetail(item.id)"
        >
          <div class="top-news-title">{{ item.title }}</div>
          <div class="top-news-summary">{{ item.summary }}</div>
        </div>
      </div>
    </div>

    <!-- 下方栏目卡片网格（根据后台配置显示） -->
    <div class="grid-section">
      <!-- 如果有配置，显示配置的栏目卡片 -->
      <NCard v-for="column in homeColumns" :key="column.columnId" :bordered="false" class="news-card">
        <div class="card-header">
          <span class="card-title">{{ column.columnName }}</span>
          <span class="card-more" @click="goList">
            更多
            <NIcon size="12"><i class="i-ant-design-right-outlined" /></NIcon>
          </span>
        </div>
        <div class="news-empty">暂无数据</div>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.info-portal {
  padding: 16px;
  background: #f5f7fa;
  min-height: 100%;
}

.top-section {
  display: grid;
  grid-template-columns: 1fr 360px;
  gap: 16px;
  margin-bottom: 16px;
}

.banner-area {
  border-radius: 8px;
  overflow: hidden;
  height: 280px;
}

.banner-carousel {
  height: 100%;
}

.banner-img {
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  position: relative;
}

.banner-title {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 40px 20px 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.5));
  color: #fff;
  font-size: 18px;
  font-weight: 500;
}

.top-news-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.top-news-item {
  background: #fff;
  border-radius: 8px;
  padding: 14px 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.top-news-item.active {
  background: #e6f4ff;
}

.top-news-item:hover {
  background: #f0f5ff;
}

.top-news-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 6px;
}

.top-news-item.active .top-news-title {
  color: #1890ff;
}

.top-news-summary {
  font-size: 12px;
  color: #999;
  line-height: 1.5;
}

.grid-section {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.news-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.card-more {
  font-size: 13px;
  color: #1890ff;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 2px;
}

.news-item {
  padding: 10px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
}

.news-item:last-child {
  border-bottom: none;
}

.news-item-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-item-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #999;
}

.meta-divider {
  margin: 0 4px;
  color: #ddd;
}

.hr-news-body {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 12px;
}

.hr-carousel {
  border-radius: 6px;
  overflow: hidden;
  height: 200px;
}

.hr-carousel img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hr-news-list {
  display: flex;
  flex-direction: column;
}

.hr-news-item {
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
}

.hr-news-item:last-child {
  border-bottom: none;
}

.hr-news-title {
  font-size: 13px;
  color: #333;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hr-news-date {
  font-size: 12px;
  color: #999;
  display: flex;
  align-items: center;
  gap: 4px;
}

.activity-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.activity-img {
  aspect-ratio: 4/3;
  border-radius: 4px;
  background-size: cover;
  background-position: center;
  cursor: pointer;
  transition: transform 0.2s;
}

.activity-img:hover {
  transform: scale(1.05);
}
</style>

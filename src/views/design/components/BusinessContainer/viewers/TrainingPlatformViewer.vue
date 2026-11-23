<script setup>
import { computed, ref } from 'vue';

const searchQuery = ref('');
const activeTab = ref('all');
const current = ref(1);

const tabs = ref([
  { key: 'all', label: '全部' },
  { key: 'hot', label: '热门视频' },
  { key: 'marketing', label: '营销推广' },
  { key: 'feature', label: '特色栏目' },
  { key: 'punish', label: '违规处罚' },
  { key: 'order', label: '订单处理' },
  { key: 'tool', label: '经营工具' },
  { key: 'prepare', label: '开店准备' },
  { key: 'skill', label: '技能培训' },
  { key: 'rule', label: '规则政策' }
]);

const hotList = ref([
  {
    id: 1,
    title: '店铺真实体验分——商品负反馈率解读',
    tag: '小二请回答',
    duration: '12:35',
    author: '官方课程',
    views: '2.3万',
    gradient: 'linear-gradient(135deg, #ff6b6b, #ee5a5a)'
  },
  {
    id: 2,
    title: '2026店铺优惠叠加规则升级公告',
    tag: '官方公告',
    duration: '08:20',
    author: '官方课程',
    views: '1.8万',
    gradient: 'linear-gradient(135deg, #fbbf24, #f59e0b)'
  },
  {
    id: 3,
    title: '如何正确使用定金尾款工具？',
    tag: '淘宝 | 天猫',
    duration: '15:42',
    author: '运营专家',
    views: '9,234',
    gradient: 'linear-gradient(135deg, #a78bfa, #8b5cf6)'
  },
  {
    id: 4,
    title: '资损正在悄悄吃掉利润——防范指南',
    tag: '淘宝特价版',
    duration: '10:15',
    author: '财务顾问',
    views: '6,782',
    gradient: 'linear-gradient(135deg, #34d399, #10b981)'
  }
]);

const videoList = ref([
  {
    id: 1,
    title: '店铺真实体验分——商品好评率',
    color: '#4ade80',
    tag: '小二请回答',
    author: '官方课程',
    viewCount: '1,234'
  },
  { id: 2, title: 'SKU批量能力操作手册', color: '#4ade80', tag: '小二请回答', author: '运营专家', viewCount: '3,156' },
  { id: 3, title: '新版SKU商家使用手册', color: '#4ade80', tag: '小二请回答', author: '运营专家', viewCount: '2,890' },
  { id: 4, title: '资损正在悄悄吃掉利润', color: '#fff9e6', tag: '淘宝特价版', author: '财务顾问', viewCount: '1,890' },
  {
    id: 5,
    title: '商家版自助服务大厅配置指南',
    color: '#3b82f6',
    tag: '小二请回答',
    author: '官方课程',
    viewCount: '2,456'
  },
  {
    id: 6,
    title: '如何发起专利权-外观专利投诉',
    color: '#f472b6',
    tag: '小二请回答',
    author: '法务专家',
    viewCount: '1,567'
  },
  { id: 7, title: '新手开店必学10课', color: '#60a5fa', tag: '新手入门', author: '讲师：小王', viewCount: '5,678' },
  {
    id: 8,
    title: '客服沟通技巧与售后处理',
    color: '#fbbf24',
    tag: '技能培训',
    author: '讲师：李老师',
    viewCount: '3,234'
  },
  { id: 9, title: '爆款打造的黄金法则', color: '#f87171', tag: '营销推广', author: '讲师：张总监', viewCount: '4,567' },
  { id: 10, title: '数据化运营实战课', color: '#34d399', tag: '技能培训', author: '讲师：陈数据', viewCount: '2,890' }
]);

const totalVideos = computed(() => videoList.value.length + 199);
const completedVideos = ref(42);
const inProgressVideos = ref(15);
</script>

<template>
  <div class="training-platform">
    <!-- 顶部导航 -->
    <header class="tp-header">
      <div class="tp-header-left">
        <div class="tp-logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
        </div>
        <div class="tp-title">
          <span>培训平台</span>
          <small>Training Platform</small>
        </div>
      </div>
      <div class="tp-header-right">
        <div class="tp-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input v-model="searchQuery" type="text" placeholder="搜索课程、视频..." />
        </div>
      </div>
    </header>

    <!-- 主内容 -->
    <main class="tp-content">
      <!-- 标签栏 -->
      <div class="tp-tabs">
        <div
          v-for="item in tabs"
          :key="item.key"
          class="tp-tab"
          :class="{ active: activeTab === item.key }"
          role="button"
          tabindex="0"
          @click="activeTab = item.key"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          {{ item.label }}
        </div>
      </div>

      <!-- 统计概览 -->
      <div class="tp-overview">
        <div class="overview-item">
          <div class="overview-icon" style="background: linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
              <polygon points="23 7 16 12 23 17 23 7" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
          </div>
          <div class="overview-info">
            <div class="overview-num">{{ totalVideos }}</div>
            <div class="overview-label">全部课程</div>
          </div>
        </div>
        <div class="overview-item">
          <div class="overview-icon" style="background: linear-gradient(135deg, #10b981 0%, #34d399 100%)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div class="overview-info">
            <div class="overview-num">{{ completedVideos }}</div>
            <div class="overview-label">已完成</div>
          </div>
        </div>
        <div class="overview-item">
          <div class="overview-icon" style="background: linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div class="overview-info">
            <div class="overview-num">{{ inProgressVideos }}</div>
            <div class="overview-label">进行中</div>
          </div>
        </div>
        <div class="overview-item">
          <div class="overview-icon" style="background: linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div class="overview-info">
            <div class="overview-num">1,258</div>
            <div class="overview-label">参与人数</div>
          </div>
        </div>
      </div>

      <!-- 热门推荐 -->
      <div class="tp-section">
        <div class="section-header">
          <h3 class="section-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polygon
                points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
              />
            </svg>
            热门推荐
          </h3>
          <span class="section-more">查看更多 &gt;</span>
        </div>
        <div class="hot-grid">
          <div v-for="item in hotList" :key="item.id" class="hot-card">
            <div class="hot-cover" :style="{ background: item.gradient }">
              <div class="cover-play">
                <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </div>
              <div class="cover-duration">{{ item.duration }}</div>
              <div class="cover-tag">{{ item.tag }}</div>
            </div>
            <div class="hot-info">
              <div class="hot-title">{{ item.title }}</div>
              <div class="hot-meta">
                <span class="meta-author">{{ item.author }}</span>
                <span class="meta-views">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {{ item.views }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 视频列表 -->
      <div class="tp-section">
        <div class="section-header">
          <h3 class="section-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polygon points="23 7 16 12 23 17 23 7" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
            视频课程
          </h3>
          <span class="section-count">共 {{ totalVideos }} 个</span>
        </div>
        <div class="video-grid">
          <div v-for="item in videoList" :key="item.id" class="video-card">
            <div class="video-cover" :style="{ backgroundColor: item.color }">
              <div class="cover-play">
                <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </div>
              <div class="cover-tag">{{ item.tag }}</div>
            </div>
            <div class="video-title">{{ item.title }}</div>
            <div class="video-meta">
              <span class="video-author">{{ item.author }}</span>
              <span class="video-views">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                {{ item.viewCount }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- 分页 -->
      <div class="tp-pagination">
        <button class="page-btn" :disabled="current === 1">上一页</button>
        <span class="page-num active">1</span>
        <span class="page-num">2</span>
        <span class="page-num">3</span>
        <span class="page-num">...</span>
        <span class="page-num">10</span>
        <button class="page-btn">下一页</button>
      </div>
    </main>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
.training-platform {
  width: 100%;
  min-height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  background: var(--fill-3, rgb(240, 241, 245));
}

/* 顶部导航 */
.tp-header {
  background: linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%);
  color: #fff;
  padding: 0 24px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
  flex-shrink: 0;
}
.tp-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.tp-logo {
  width: 36px;
  height: 36px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tp-logo svg {
  color: #fff;
}
.tp-title {
  display: flex;
  flex-direction: column;
}
.tp-title span {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.2;
}
.tp-title small {
  font-size: 10px;
  opacity: 0.75;
  letter-spacing: 0.5px;
}
.tp-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.tp-search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 20px;
  padding: 6px 14px;
}
.tp-search svg {
  opacity: 0.8;
  flex-shrink: 0;
}
.tp-search input {
  background: none;
  border: none;
  outline: none;
  color: #fff;
  font-size: 13px;
  width: 180px;
}
.tp-search input::placeholder {
  color: rgba(255, 255, 255, 0.7);
}

/* 主内容 */
.tp-content {
  padding: 16px 24px;
  overflow-y: auto;
  max-height: calc(100vh - 56px);
}

/* 标签栏 */
.tp-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.tp-tab {
  padding: 7px 16px;
  border-radius: 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: #595959;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.tp-tab:hover {
  background: #eff6ff;
  color: #3b82f6;
}
.tp-tab.active {
  background: #3b82f6;
  color: #fff;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.35);
}

/* 统计概览 */
.tp-overview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}
.overview-item {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.overview-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}
.overview-num {
  font-size: 22px;
  font-weight: 700;
  color: #262626;
  line-height: 1.2;
}
.overview-label {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 2px;
}

/* 区块 */
.tp-section {
  margin-bottom: 24px;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #262626;
  display: flex;
  align-items: center;
  gap: 6px;
}
.section-title svg {
  color: #f59e0b;
}
.section-more {
  font-size: 12px;
  color: #3b82f6;
  cursor: pointer;
}
.section-count {
  font-size: 12px;
  color: #8c8c8c;
}

/* 热门推荐 */
.hot-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}
.hot-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.hot-cover {
  height: 130px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cover-play {
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-1, rgb(26, 26, 26));
  transition: transform 0.2s;
}
.hot-cover:hover .cover-play {
  transform: scale(1.1);
}
.cover-duration {
  position: absolute;
  bottom: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
}
.cover-tag {
  position: absolute;
  top: 8px;
  left: 8px;
  background: rgba(255, 255, 255, 0.25);
  color: #fff;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  backdrop-filter: blur(4px);
}
.hot-info {
  padding: 12px;
}
.hot-title {
  font-size: 13px;
  font-weight: 500;
  color: #262626;
  line-height: 1.4;
  margin-bottom: 6px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.hot-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #8c8c8c;
}
.meta-views {
  display: flex;
  align-items: center;
  gap: 3px;
}

/* 视频列表 */
.video-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 14px;
}
.video-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.video-cover {
  height: 120px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.video-cover .cover-play {
  width: 36px;
  height: 36px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-1, rgb(26, 26, 26));
  transition: transform 0.2s;
}
.video-cover:hover .cover-play {
  transform: scale(1.1);
}
.video-cover .cover-tag {
  position: absolute;
  bottom: 8px;
  left: 8px;
  background: rgba(255, 255, 255, 0.25);
  color: #fff;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  backdrop-filter: blur(4px);
}
.video-title {
  padding: 10px 10px 4px;
  font-size: 13px;
  line-height: 1.4;
  color: #262626;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.video-meta {
  padding: 0 10px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #8c8c8c;
}
.video-views {
  display: flex;
  align-items: center;
  gap: 3px;
}

/* 分页 */
.tp-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  padding: 16px 0;
}
.page-btn {
  padding: 6px 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 13px;
  color: #595959;
  cursor: pointer;
}
.page-btn:hover:not(:disabled) {
  border-color: #3b82f6;
  color: #3b82f6;
}
.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.page-num {
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 13px;
  color: #595959;
  cursor: pointer;
}
.page-num:hover {
  background: var(--fill-3, rgb(240, 241, 245));
}
.page-num.active {
  background: #3b82f6;
  color: #fff;
}
</style>

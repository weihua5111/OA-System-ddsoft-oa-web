<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import {
  type LibraryFileItem,
  type LibraryUserInfo,
  fetchLibraryFileList,
  fetchLibraryUserInfo
} from '@/service/api/market';

const emit = defineEmits(['upload']);

const router = useRouter();
const carouselTitle = ref('品牌内容');
const userInfo = ref<LibraryUserInfo>({
  fansCount: 0,
  followCount: 0,
  browseCount: 0,
  user: { name: '', photo: '' }
});
const bannerFiles = ref<LibraryFileItem[]>([]);
const activeSlide = ref(0);
const API_BASE = '/api';

const buildImgUrl = (path: string) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
};

// 顶部Banner（加精内容，取前4个）
const topBanners = computed(() => bannerFiles.value.slice(0, 4));

// 轮播分组（每组3个）
const bannerGroups = computed(() => {
  const files = bannerFiles.value;
  const groups: LibraryFileItem[][] = [];
  for (let i = 0; i < files.length; i += 3) {
    groups.push(files.slice(i, i + 3));
  }
  return groups.length ? groups : [[]];
});

const handlePrev = () => {
  const len = bannerGroups.value.length;
  if (len <= 1) return;
  activeSlide.value = (activeSlide.value - 1 + len) % len;
};

const handleNext = () => {
  const len = bannerGroups.value.length;
  if (len <= 1) return;
  activeSlide.value = (activeSlide.value + 1) % len;
};

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

let autoPlayTimer: ReturnType<typeof setInterval>;

const loadData = async () => {
  try {
    const [userRes, fileRes] = await Promise.all([
      fetchLibraryUserInfo(),
      fetchLibraryFileList({ managerAuth: 1, pageSize: 9 })
    ]);
    userInfo.value = userRes;
    bannerFiles.value = fileRes.fileDatas || [];
  } catch (e) {
    console.error('loadData error', e);
  }
};

onMounted(() => {
  loadData();
  autoPlayTimer = setInterval(() => handleNext(), 5000);
});

// 20260822-性能优化：修复内存泄漏。
// 原实现只有 setInterval 没有 clearInterval，路由切走后定时器仍在后台每 5 秒执行，
// 反复进出页面会叠加多个定时器。卸载时必须清理。
onUnmounted(() => {
  if (autoPlayTimer) {
    clearInterval(autoPlayTimer);
  }
});
</script>

<template>
  <div class="banner-mone">
    <!-- Banner轮播 + 用户信息侧边栏（对应旧 bannerMone.vue） -->
    <div class="banner-container">
      <!-- 左侧 Banner 轮播 -->
      <div class="banner-left">
        <!-- 顶部Banner图片组 -->
        <div class="top-banners">
          <div
            v-for="item in topBanners"
            :key="item.id"
            class="top-banner-item"
            role="button"
            tabindex="0"
            @click="goToDetail(item.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <img :src="buildImgUrl(item.cover)" :alt="item.title" />
          </div>
        </div>

        <!-- 轮播图区域 -->
        <div class="carousel-area">
          <div class="carousel-title">
            <span class="carousel-icon">⏰</span>
            <span class="carousel-label">{{ carouselTitle || '品牌内容' }}</span>
          </div>
          <div class="carousel-wrapper">
            <div
              class="carousel-nav left"
              role="button"
              tabindex="0"
              @click="handlePrev"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NIcon size="16" aria-hidden="true"><ChevronBackIcon /></NIcon>
            </div>
            <div class="carousel-track">
              <div v-for="(group, gi) in bannerGroups" v-show="activeSlide === gi" :key="gi" class="carousel-slide">
                <div
                  v-for="(item, ii) in group"
                  :key="item.id"
                  class="slide-item"
                  :class="{ 'slide-item-small': ii === 2 }"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(item.id)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div class="slide-img">
                    <img
                      v-if="item.cover || item.thumbnailPath"
                      :src="buildImgUrl(item.cover || item.thumbnailPath)"
                      :alt="item.title"
                    />
                    <span v-if="item.label" class="slide-label">{{ item.label }}</span>
                  </div>
                  <div v-if="ii !== 2" class="slide-text">
                    {{ item.title || item.fileName }}
                  </div>
                </div>
              </div>
            </div>
            <div
              class="carousel-nav right"
              role="button"
              tabindex="0"
              @click="handleNext"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NIcon size="16" aria-hidden="true"><ChevronForwardIcon /></NIcon>
            </div>
          </div>
          <!-- 指示器 -->
          <div class="carousel-dots">
            <span
              v-for="(_, i) in bannerGroups"
              :key="i"
              class="dot"
              :class="[{ active: activeSlide === i }]"
              role="button"
              tabindex="0"
              @click="activeSlide = i"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            ></span>
          </div>
        </div>
      </div>

      <!-- 右侧用户信息卡片 -->
      <div class="banner-right">
        <!-- 用户头像信息 -->
        <div class="user-card">
          <div class="user-avatar">
            <img v-if="userInfo.user?.photo" :src="buildImgUrl(userInfo.user.photo)" alt="avatar" />
            <div v-else class="avatar-placeholder">
              <NIcon size="24" aria-hidden="true"><PersonIcon /></NIcon>
            </div>
          </div>
          <div class="user-detail">
            <div class="user-name">{{ userInfo.user?.name || '未登录' }}</div>
            <div class="user-company">
              {{ userInfo.user?.company?.name || '' }}
              <span v-if="userInfo.user?.postName">- {{ userInfo.user.postName }}</span>
            </div>
          </div>
        </div>

        <!-- 用户统计 -->
        <div class="user-stats">
          <div class="stat-item">
            <div class="stat-value">{{ userInfo.fansCount || 0 }}</div>
            <div class="stat-label">粉丝</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ userInfo.followCount || 0 }}</div>
            <div class="stat-label">我关注</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ userInfo.browseCount || 0 }}</div>
            <div class="stat-label">浏览记录</div>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="user-actions">
          <div
            class="action-btn"
            role="button"
            tabindex="0"
            @click="$emit('upload')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <span class="action-icon">⬆</span>
            <span>我上传</span>
          </div>
          <div class="action-btn">
            <span class="action-icon">⭐</span>
            <span>我收藏</span>
          </div>
          <div class="action-btn">
            <span class="action-icon">⬇</span>
            <span>我下载</span>
          </div>
        </div>

        <!-- 广告占位 -->
        <div class="ad-banner">
          <NIcon size="32" color="#999" aria-hidden="true"><MegaphoneIcon /></NIcon>
          <span>广告位</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.banner-mone {
  margin-bottom: 20px;
}

.banner-container {
  display: flex;
  gap: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

/* 左侧 */
.banner-left {
  flex: 1;
  min-width: 0;
}

.top-banners {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.top-banner-item {
  flex: 1;
  height: 100px;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  background: #e6e6e6;
}

.top-banner-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carousel-area {
  background: var(--hover-bg-color);
  border-radius: 10px;
  padding: 16px 0 16px;
}

.carousel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
  color: #222;
  margin-bottom: 12px;
  padding-left: 16px;
}

.carousel-icon {
  font-size: 18px;
}

.carousel-wrapper {
  display: flex;
  align-items: center;
  position: relative;
  padding: 0 40px;
}

.carousel-track {
  flex: 1;
  overflow: hidden;
}

.carousel-slide {
  display: flex;
  gap: 16px;
  justify-content: center;
}

.slide-item {
  cursor: pointer;
  flex: 1;
  max-width: 240px;
}

.slide-item-small {
  max-width: 160px;
}

.slide-img {
  position: relative;
  width: 100%;
  height: 110px;
  border-radius: 8px;
  overflow: hidden;
  background: #ddd;
}

.slide-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.slide-label {
  position: absolute;
  left: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 0 8px 0 0;
}

.slide-text {
  font-size: 13px;
  color: #666;
  margin-top: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.carousel-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 40px;
  background: #e6e6e6;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
  z-index: 2;
}

.carousel-nav:hover {
  background: #999;
  color: #fff;
}

.carousel-nav.left {
  left: 0;
}
.carousel-nav.right {
  right: 0;
}

.carousel-dots {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ddd;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.dot.active {
  background: #667eea;
  width: 20px;
  border-radius: 4px;
}

/* 右侧用户卡片 */
.banner-right {
  width: 260px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.user-card {
  display: flex;
  gap: 14px;
  align-items: center;
}

.user-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
}

.user-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
}

.user-detail {
  min-width: 0;
}

.user-name {
  font-size: 15px;
  font-weight: 500;
  color: #222;
  margin-bottom: 6px;
}

.user-company {
  font-size: 12px;
  color: #999;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-stats {
  display: flex;
  justify-content: space-between;
  padding: 16px 0;
  border-top: 1px solid #f0f0f0;
  border-bottom: 1px solid #f0f0f0;
}

.stat-item {
  flex: 1;
  text-align: center;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.stat-label {
  font-size: 12px;
  color: #999;
}

.user-actions {
  display: flex;
  justify-content: space-between;
}

.action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #444;
  flex: 1;
}

.action-btn:hover {
  color: #667eea;
}

.action-icon {
  font-size: 20px;
}

.ad-banner {
  height: 80px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #999;
  font-size: 13px;
}
</style>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ElButton, ElInput } from 'element-plus';
import { fetchCarouselById } from '@/service/api/carousel';
import { useAuthStore } from '@/store/modules/auth';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import { type WeatherMeta, fetchWeatherMeta, formatToday } from '@/views/wecom/utils/weather';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';

// 纯展示组件：轮播自动切换仅演示外观，不触发业务跳转
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

/** 默认静态轮播图（与 /wecom/workbench 默认一致，位于 public/png） */
const defaultSlides = [
  { id: 1, img: '/png/1.jpg' },
  { id: 2, img: '/png/2.png' },
  { id: 3, img: '/png/3.png' }
];

const slides = ref<{ id: number | string; img: string }[]>(defaultSlides.map(s => ({ ...s })));
const slideIndex = ref(0);

/** 自动播放间隔（毫秒），与工作台一致 */
const CAROUSEL_INTERVAL = 5000;
let timer: ReturnType<typeof setInterval> | null = null;

/** 图片地址补全：绝对地址原样，其余补根路径 */
function normalizeImg(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  return url.startsWith('/') ? url : `/${url}`;
}

/** 加载绑定的轮播图（来自 /portal/portal/carousel）；空或失败时保持默认静态图 */
async function loadBoundCarouselSlides() {
  const carouselId = props.config?.carouselId;
  if (carouselId == null || carouselId === '') return;
  try {
    const detail = await fetchCarouselById(carouselId);
    const images = (detail?.images || []).filter(img => img?.imageUrl);
    if (images.length) {
      slides.value = images.map((img, i) => ({
        id: img.id ?? `b${Date.now()}-${i}`,
        img: normalizeImg(img.imageUrl)
      }));
      slideIndex.value = 0;
    }
  } catch (e) {
    // 绑定轮播图加载失败时回退默认图，不影响画布渲染
    console.error('[CarouselBannerViewer] 加载绑定轮播图失败，使用默认静态图', e);
  }
}

/** 打开后的最近搜索标签（静态演示，仅渲染外观） */
const recentSearches = ['氢能', '储能技术', '光伏组件', '风力发电', '碳捕集'];

const authStore = useAuthStore();
const userName = computed(() => authStore.userInfo?.user?.nickName || authStore.userInfo?.user?.userName || '同事');
const greetWord = computed(() => {
  const h = new Date().getHours();
  if (h < 6) return '凌晨好';
  if (h < 9) return '早上好';
  if (h < 12) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
});
/** 日期含星期，如「8月21日 · 周四」（与工作台一致） */
const todayText = formatToday();
/** 天气/位置：外部接口，加载失败保持 null（对应天气/位置徽章自动隐藏） */
const weatherMeta = ref<WeatherMeta | null>(null);

onMounted(() => {
  loadBoundCarouselSlides();
  // 天气/定位为外部接口，失败静默降级（与工作台一致）
  fetchWeatherMeta().then(meta => {
    weatherMeta.value = meta;
  });
  timer = setInterval(() => {
    slideIndex.value = (slideIndex.value + 1) % slides.value.length;
  }, CAROUSEL_INTERVAL);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <!--
 轮播横幅：复现 /wecom/workbench 顶部搜索轮播横幅外观（纯展示）
       未绑定时使用默认静态图（public/png），配置了 carouselId 则加载对应轮播图替换 
-->
  <div class="carousel-banner-viewer">
    <!-- 轮播背景图 -->
    <div class="cb-slides">
      <div
        v-for="(slide, idx) in slides"
        :key="slide.id"
        class="cb-slide"
        :class="{ active: idx === slideIndex }"
        :style="{ backgroundImage: `url(${slide.img})` }"
      ></div>
    </div>
    <!-- 半透明遮罩：保证文字可读性 -->
    <div class="cb-overlay"></div>

    <!-- 内容层：问候 + 搜索 + 统计 -->
    <div class="cb-content">
      <div class="cb-main">
        <h2 class="cb-title">
          <span class="cb-greet">{{ greetWord }}</span>
          <span class="cb-user">{{ userName }}</span>
          <span class="cb-welcome">，欢迎回来</span>
          <span class="cb-todo">
            今日待办
            <em>12</em>
            项
          </span>
        </h2>
        <div class="cb-meta">
          <span class="cb-badge">
            <WecomIcon name="calendar" :size="11" color="rgba(255,255,255,0.9)" />
            <span>{{ todayText }}</span>
          </span>
          <!-- 天气/位置：外部接口，失败时隐藏（与工作台一致） -->
          <template v-if="weatherMeta">
            <span class="cb-badge">
              <WecomIcon :name="weatherMeta.icon" :size="11" color="rgba(255,255,255,0.9)" />
              <span>{{ weatherMeta.weather }} {{ weatherMeta.temp }}°</span>
            </span>
            <span class="cb-badge">
              <WecomIcon name="pin" :size="11" color="rgba(255,255,255,0.9)" />
              <span>{{ weatherMeta.place }}</span>
            </span>
          </template>
        </div>
        <div class="cb-search">
          <ElInput class="cb-search-input" placeholder="请输入关键词，例如：氢能 储能 光伏 新材料..." size="large">
            <template #prefix>
              <WecomIcon name="search" :size="16" color="#999" />
            </template>
          </ElInput>
          <ElButton type="primary" size="large">搜索</ElButton>
        </div>
        <!-- 最近搜索（静态演示，与工作台搜索历史外观一致） -->
        <div class="cb-search-history">
          <span class="cb-search-tags-label">搜索历史：</span>
          <span v-for="h in recentSearches" :key="h" class="cb-search-tag">{{ h }}</span>
          <span class="cb-search-clear">清除</span>
        </div>
      </div>
      <div class="cb-stats">
        <div class="cb-stat-item">
          <span class="cb-stat-num">12</span>
          <span class="cb-stat-label">待办</span>
        </div>
        <div class="cb-stat-divider"></div>
        <div class="cb-stat-item">
          <span class="cb-stat-num">3</span>
          <span class="cb-stat-label">待阅</span>
        </div>
        <div class="cb-stat-divider"></div>
        <div class="cb-stat-item">
          <span class="cb-stat-num">5</span>
          <span class="cb-stat-label">通知</span>
        </div>
      </div>
    </div>

    <!-- 底部指示点 -->
    <div v-if="slides.length > 1" class="cb-dots">
      <span
        v-for="(slide, idx) in slides"
        :key="slide.id"
        class="cb-dot"
        :class="{ active: idx === slideIndex }"
      ></span>
    </div>
  </div>
</template>

<style scoped>
.carousel-banner-viewer {
  width: 100%;
  height: 100%;
  position: relative;
  /* 不设自带圆角：外轮廓由设计编辑器「样式-圆角」设置控制 */
  overflow: hidden;
  box-sizing: border-box;
}
.cb-slides {
  position: absolute;
  inset: 0;
}
.cb-slide {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  opacity: 0;
  transition: opacity 0.8s ease;
}
.cb-slide.active {
  opacity: 1;
}
.cb-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(10, 30, 80, 0.62) 0%,
    rgba(10, 30, 80, 0.35) 60%,
    rgba(10, 30, 80, 0.18) 100%
  );
}
.cb-content {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  box-sizing: border-box;
}
.cb-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-width: 0;
}
.cb-title {
  margin: 0;
  color: #fff;
  font-size: 22px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}
.cb-user {
  font-weight: 700;
}
.cb-todo {
  font-size: 14px;
  padding: 3px 9px;
  background: rgba(255, 255, 255, 0.22);
  border-radius: 20px;
  white-space: nowrap;
}
.cb-todo em {
  font-style: normal;
  font-weight: 700;
  color: #ffd700;
}
.cb-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.cb-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: #fff;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 20px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
  box-sizing: border-box;
}
.cb-search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  padding: 4px 4px 4px 12px;
  width: 460px;
  max-width: 100%;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  margin-top: 8px;
  box-sizing: border-box;
}
.cb-search-input {
  flex: 1;
  min-width: 0;
}
/* 消除 el-input 自带背景/边框，与整体白色圆角输入条融为一体 */
.cb-search-input :deep(.el-input__wrapper) {
  background: transparent;
  box-shadow: none;
  padding: 0 4px;
}
.cb-search-input :deep(.el-input__inner) {
  color: var(--text-1, rgb(26, 26, 26));
}
.cb-stats {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
  flex-shrink: 0;
}
.cb-stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 18px;
  position: relative;
  min-width: 60px;
  box-sizing: border-box;
  /* 与工作台 carousel-stat-item 一致的白色半透明毛玻璃背景 */
  background: rgb(255 255 255 / 20%);
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.cb-stat-num {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #fff;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
  letter-spacing: -0.5px;
}
.cb-stat-label {
  font-size: 11px;
  letter-spacing: 0.5px;
  color: rgba(255, 255, 255, 0.9);
  font-weight: 500;
  white-space: nowrap;
}
.cb-stat-divider {
  width: 1px;
  height: 32px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.35) 30%,
    rgba(255, 255, 255, 0.35) 70%,
    rgba(255, 255, 255, 0) 100%
  );
}
.cb-dots {
  position: absolute;
  bottom: 14px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
}
.cb-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.55);
  transition: all 0.2s;
}
.cb-dot.active {
  width: 18px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
</style>

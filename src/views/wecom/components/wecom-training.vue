<script setup lang="ts">
/**
 * 企业微信 - 视频培训库（帮助中心查看更多入口）
 * 视频卡片 + Tab 分类 + 分页
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { $t } from '@/locales';

defineOptions({ name: 'WecomTraining' });

interface VideoItem {
  id: number;
  title: string;
  color: string;
  tag: string;
  viewCount: number;
  coverText?: string;
}

const tabs = [
  { key: 'hot', label: $t('wecom.trainHot') },
  { key: 'marketing', label: $t('wecom.trainMarketing') },
  { key: 'feature', label: $t('wecom.trainFeature') },
  { key: 'punish', label: $t('wecom.trainPunish') },
  { key: 'order', label: $t('wecom.trainOrder') },
  { key: 'tool', label: $t('wecom.trainTool') },
  { key: 'prepare', label: $t('wecom.trainPrepare') }
];
const activeTab = ref('hot');

// 各 Tab 对应的视频 tag（与下方 _rawVideos 的种子数据 tag 保持一致，仅用于过滤，不展示）
const tabTagMap: Record<string, string> = {
  hot: '',
  marketing: $t('wecom.trainTagMarketing'),
  feature: $t('wecom.trainTagFeature'),
  punish: $t('wecom.trainTagPunish'),
  order: $t('wecom.trainTagOrder'),
  tool: $t('wecom.trainTagTool'),
  prepare: $t('wecom.trainTagPrepare')
};

/* ========== 20260812-主题色联动：视频封面 color 与根主题色同步 ==========
   原数据中 id 9/15/16 三卡写死 #3b82f6（品牌蓝），这三张属于"开店准备/经营工具"，
   语义上就是品牌色，所以把它们的 color 动态绑定到根 --primary-color。
   实现：读取 document.documentElement 上的 --primary-color（空格分隔 rgb 三元组），
   拼成 "rgb(r g b)" 或回退 "#165DFF"；并用 MutationObserver 监听主题变化，
   切换品牌色时 3 张封面会立即重算。其他 #ff6b6b/#4ade80 等语义色（红/绿/黄…）保持原样。
*/
const THEME_BLUE_HEX = '#3b82f6'; // 和源数据保持一致的占位值
function readPrimaryColor(): string {
  try {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue('--primary-color')
      .trim()
      .replace(/,/g, ' '); // 兼容逗号分隔
    if (!raw) return '#165DFF';
    return `rgb(${raw})`;
  } catch {
    return '#165DFF';
  }
}
const resolvedPrimary = ref<string>(readPrimaryColor());
let _mo: MutationObserver | undefined;
onMounted(() => {
  _mo = new MutationObserver(() => (resolvedPrimary.value = readPrimaryColor()));
  _mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
});
onBeforeUnmount(() => _mo?.disconnect());

// 全部视频库
const _rawVideos: VideoItem[] = [
  { id: 1, title: $t('wecom.trainCourse1Title'), color: '#ff6b6b', tag: $t('wecom.trainTagQA'), viewCount: 55 },
  { id: 2, title: $t('wecom.trainCourse2Title'), color: '#4ade80', tag: $t('wecom.trainTagQA'), viewCount: 19 },
  { id: 3, title: $t('wecom.trainCourse3Title'), color: '#fbbf24', tag: $t('wecom.trainTagQA'), viewCount: 154 },
  { id: 4, title: $t('wecom.trainCourse4Title'), color: '#fb923c', tag: $t('wecom.trainTagMarketing'), viewCount: 134 },
  { id: 5, title: $t('wecom.trainCourse5Title'), color: '#fb923c', tag: $t('wecom.trainTagMarketing'), viewCount: 143 },
  { id: 6, title: $t('wecom.trainCourse6Title'), color: '#4ade80', tag: $t('wecom.trainTagFeature'), viewCount: 1335 },
  { id: 7, title: $t('wecom.trainCourse7Title'), color: '#4ade80', tag: $t('wecom.trainTagFeature'), viewCount: 715 },
  { id: 8, title: $t('wecom.trainCourse8Title'), color: '#fff9e6', tag: $t('wecom.trainTagTool'), viewCount: 304 },
  { id: 9, title: $t('wecom.trainCourse9Title'), color: THEME_BLUE_HEX, tag: $t('wecom.trainTagTool'), viewCount: 594 },
  { id: 10, title: $t('wecom.trainCourse10Title'), color: '#f472b6', tag: $t('wecom.trainTagPunish'), viewCount: 241 },
  { id: 11, title: $t('wecom.trainCourse11Title'), color: '#f472b6', tag: $t('wecom.trainTagHot'), viewCount: 1280 },
  { id: 12, title: $t('wecom.trainCourse12Title'), color: '#f87171', tag: $t('wecom.trainTagPunish'), viewCount: 422 },
  { id: 13, title: $t('wecom.trainCourse13Title'), color: '#fb923c', tag: $t('wecom.trainTagOrder'), viewCount: 287 },
  { id: 14, title: $t('wecom.trainCourse14Title'), color: '#fb923c', tag: $t('wecom.trainTagOrder'), viewCount: 198 },
  {
    id: 15,
    title: $t('wecom.trainCourse15Title'),
    color: THEME_BLUE_HEX,
    tag: $t('wecom.trainTagPrepare'),
    viewCount: 712
  },
  {
    id: 16,
    title: $t('wecom.trainCourse16Title'),
    color: THEME_BLUE_HEX,
    tag: $t('wecom.trainTagPrepare'),
    viewCount: 654
  },
  { id: 17, title: $t('wecom.trainCourse17Title'), color: '#22c55e', tag: $t('wecom.trainTagFeature'), viewCount: 988 },
  {
    id: 18,
    title: $t('wecom.trainCourse18Title'),
    color: '#fbbf24',
    tag: $t('wecom.trainTagMarketing'),
    viewCount: 366
  },
  {
    id: 19,
    title: $t('wecom.trainCourse19Title'),
    color: '#fb923c',
    tag: $t('wecom.trainTagMarketing'),
    viewCount: 502
  },
  { id: 20, title: $t('wecom.trainCourse20Title'), color: '#f87171', tag: $t('wecom.trainTagPunish'), viewCount: 318 }
];
// 主题色派生：把原来写死蓝的卡，替换为当前主题色（品牌色一改，封面同步）
const allVideos = computed<VideoItem[]>(() =>
  _rawVideos.map(v => (v.color.toLowerCase() === THEME_BLUE_HEX ? { ...v, color: resolvedPrimary.value } : v))
);

// 根据当前 Tab 过滤视频（注意 allVideos 是 computed ref，需取 .value）
const videoList = computed(() => {
  if (activeTab.value === 'hot') return allVideos.value;
  const tag = tabTagMap[activeTab.value];
  return allVideos.value.filter(v => v.tag === tag);
});

const current = ref(1);
const pageSize = 10;
const totalPages = computed(() => Math.max(1, Math.ceil(videoList.value.length / pageSize)));
const pagedList = computed(() => {
  const start = (current.value - 1) * pageSize;
  return videoList.value.slice(start, start + pageSize);
});

function changePage(p: number) {
  if (p < 1 || p > totalPages.value) return;
  current.value = p;
}

const searchKw = ref('');
const searchedResults = computed(() => {
  const kw = searchKw.value.trim().toLowerCase();
  if (!kw) return null;
  return allVideos.value.filter(v => v.title.toLowerCase().includes(kw));
});
const displayedList = computed(() => searchedResults.value ?? pagedList.value);
const displayedTotal = computed(() => displayedList.value.length);
</script>

<template>
  <div class="video-library">
    <!-- 顶部 Tab -->
    <div class="tab-list">
      <div
        v-for="item in tabs"
        :key="item.key"
        class="tab-item"
        :class="{ active: activeTab === item.key }"
        role="button"
        tabindex="0"
        @click="
          activeTab = item.key;
          current = 1;
          searchKw = '';
        "
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        {{ item.label }}
      </div>
    </div>

    <!-- 标题 + 搜索 -->
    <div class="section-header">
      <div class="section-title">
        {{ tabs.find(t => t.key === activeTab)?.label }}
        <span class="count-tip">({{ displayedTotal }})</span>
      </div>
      <div class="search-bar">
        <span class="sb-icon">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" stroke-linecap="round" />
          </svg>
        </span>
        <input v-model="searchKw" type="text" class="sb-input" :placeholder="$t('wecom.searchVideoTitle')" />
      </div>
    </div>

    <!-- 卡片网格 -->
    <div v-if="displayedList.length" class="card-grid">
      <div v-for="item in displayedList" :key="item.id" class="card">
        <div class="card-cover" :style="{ backgroundColor: item.color }">
          <div class="cover-overlay" />
          <div class="cover-title">{{ item.title }}</div>
          <div class="cover-meta">
            <span class="cover-tag">{{ item.tag }}</span>
            <span class="cover-play">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
              {{ $t('wecom.play') }}
            </span>
          </div>
        </div>
        <div class="card-body">
          <div class="card-title" :title="item.title">{{ item.title }}</div>
          <div class="card-view">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            {{ $t('wecom.viewCount', { n: item.viewCount }) }}
          </div>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="empty">
      <div class="empty-icon">🎬</div>
      <div class="empty-text">{{ $t('wecom.noRelatedVideo') }}</div>
    </div>

    <!-- 分页 -->
    <div v-if="!searchKw && totalPages > 1" class="pagination">
      <button class="page-btn" :disabled="current === 1" @click="changePage(current - 1)">
        {{ $t('wecom.prevPage') }}
      </button>
      <span
        v-for="p in totalPages"
        :key="p"
        class="page-number"
        :class="{ active: current === p }"
        role="button"
        tabindex="0"
        @click="changePage(p)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        {{ p }}
      </span>
      <button class="page-btn" :disabled="current === totalPages" @click="changePage(current + 1)">
        {{ $t('wecom.nextPage') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 20260812-主题色联动：培训库 /wecom/training 整页所有品牌色（蓝/深浅蓝/浅蓝底/阴影蓝）改为从根主题色派生。
   项目中 --primary-color 是"空格分隔"的 rgb 三元组（见 loading.scss: rgb(var(--pc) / 75%)），
   所以 alpha 透明写法必须用 Level4 斜杠语法 rgb(r g b / a)；
   为了保险（老浏览器不支持 level4 时浅底别"消失"），同时给 color-mix 的不透明浅色作"双写兜底声明"。
*/
.video-library {
  /* ========== 主题派生变量 ========== */
  --tr-primary: rgb(var(--primary-color, 22 93 255));
  --tr-primary-dark: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 75%, #000);

  /* 渐变主色（tab.active / 分页.active 用，蓝-深蓝渐变） */
  --tr-gradient-start: rgb(var(--primary-color, 22 93 255));
  --tr-gradient-end: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 80%, #000000);

  /* 软底（10% alpha 透明 + color-mix fb，双层保证不消失）*/
  --tr-soft-10-fb: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 10%, var(--mix-base));
  --tr-soft-10: rgb(var(--primary-color, 22 93 255) / 10%);
  --tr-soft-18-fb: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 18%, var(--mix-base));
  --tr-soft-18: rgb(var(--primary-color, 22 93 255) / 18%);
  --tr-soft-20-fb: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 20%, var(--mix-base));
  --tr-soft-20: rgb(var(--primary-color, 22 93 255) / 20%);
  /* 30% alpha 阴影（box-shadow: rgba(primary, 0.3)）*/
  --tr-shadow-30: rgb(var(--primary-color, 22 93 255) / 30%);

  width: 100%;
  padding: 24px 28px;
  background: rgb(var(--container-bg-color));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

/* Tab */
.tab-list {
  display: flex;
  gap: 10px;
  margin-bottom: 22px;
  flex-wrap: wrap;
}
.tab-item {
  padding: 8px 18px;
  border-radius: 10px;
  background: var(--fill-3);
  font-size: 14px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    transform 0.18s ease,
    opacity 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
  user-select: none;
}
.tab-item:hover {
  background: var(--fill-3);
  color: var(--text-1);
}
.tab-item.active {
  /* 20260812-主题色联动：tab 选中蓝-深蓝渐变 → 主题色渐变 + 主题色阴影 */
  background: linear-gradient(135deg, var(--tr-gradient-start) 0%, var(--tr-gradient-end) 100%);
  color: #fff;
  box-shadow: 0 4px 12px var(--tr-shadow-30);
}

/* 标题 + 搜索 */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}
.section-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}
.count-tip {
  color: var(--text-3);
  font-weight: 400;
  font-size: 13px;
  margin-left: 4px;
}
.search-bar {
  display: flex;
  align-items: center;
  background: var(--fill-3);
  border-radius: 8px;
  padding: 6px 12px;
  width: 240px;
  transition:
    transform 0.18s ease,
    opacity 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
  color: var(--text-2);
}
.search-bar:focus-within {
  background: rgb(var(--container-bg-color));
  /* 20260812-主题色联动：搜索聚焦 2px 浅蓝 outline + 文字 蓝 → 主题派生 18% 软底 + 主题色 */
  box-shadow: var(--tr-soft-18-fb); /* fb 兜底 */
  box-shadow: 0 0 0 2px var(--tr-soft-18); /* 覆盖层：透明主题色 */
  color: var(--tr-primary);
}
.sb-icon {
  display: inline-flex;
  margin-right: 6px;
}
.sb-input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text-1);
}
.sb-input::placeholder {
  color: var(--text-3);
}

/* 卡片网格 */
.card-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 18px;
  margin-bottom: 30px;
}

.card {
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.06);
  transition:
    transform 0.22s ease,
    opacity 0.22s ease,
    background-color 0.22s ease,
    border-color 0.22s ease,
    color 0.22s ease,
    box-shadow 0.22s ease;
  cursor: pointer;
  border: 1px solid transparent;
}
.card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.1);
  /* 20260812-主题色联动：卡片悬停 20% 浅蓝 border → 主题派生 */
  border-color: var(--tr-soft-20-fb); /* fb 兜底 */
  border-color: var(--tr-soft-20); /* 覆盖层 */
}

/* 封面 */
.card-cover {
  position: relative;
  height: 150px;
  padding: 14px;
  color: white;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background-image: linear-gradient(135deg, rgba(0, 0, 0, 0.04), rgba(255, 255, 255, 0.08));
  overflow: hidden;
}
.cover-overlay {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 80% 20%, rgba(255, 255, 255, 0.25), transparent 50%),
    radial-gradient(circle at 20% 80%, rgba(0, 0, 0, 0.1), transparent 50%);
  pointer-events: none;
}
.cover-title {
  position: relative;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  z-index: 1;
}
.cover-meta {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 1;
}
.cover-tag {
  font-size: 12px;
  background: rgba(255, 255, 255, 0.25);
  padding: 2px 8px;
  border-radius: 4px;
  backdrop-filter: blur(4px);
}
.cover-play {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  background: rgba(0, 0, 0, 0.35);
  padding: 3px 8px;
  border-radius: 999px;
  backdrop-filter: blur(4px);
  transition: background 0.18s;
}
.card:hover .cover-play {
  background: rgba(0, 0, 0, 0.55);
}

/* 卡片正文 */
.card-body {
  padding: 12px;
}
.card-title {
  font-size: 14px;
  color: var(--text-1);
  line-height: 1.4;
  margin-bottom: 6px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card-view {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

/* 空状态 */
.empty {
  text-align: center;
  padding: 60px 0;
}
.empty-icon {
  font-size: 56px;
  margin-bottom: 12px;
  opacity: 0.5;
}
.empty-text {
  font-size: 14px;
  color: var(--text-3);
}

/* 分页 */
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}
.page-btn,
.page-number {
  padding: 6px 14px;
  border-radius: 6px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  cursor: pointer;
  font-size: 13px;
  color: var(--text-2);
  transition:
    transform 0.18s ease,
    opacity 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
  user-select: none;
}
.page-btn:hover:not(:disabled),
.page-number:hover {
  /* 20260812-主题色联动：分页悬停蓝边框/蓝字 → 主题色 */
  border-color: var(--tr-primary);
  color: var(--tr-primary);
}
.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.page-number.active {
  /* 20260812-主题色联动：分页选中 active 蓝渐变 + 主题阴影 */
  background: linear-gradient(135deg, var(--tr-gradient-start) 0%, var(--tr-gradient-end) 100%);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 2px 6px var(--tr-shadow-30);
}
</style>

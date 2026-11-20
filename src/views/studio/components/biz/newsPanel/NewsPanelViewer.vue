<!--
  20261006-chenweihua
  NewsPanelViewer — 新闻资讯
  顶部轮播图 + 新闻列表（浏览量/来源/时间）
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore + more 跳转）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 新闻资讯：轮播 + 列表
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Banner {
  id: number;
  title: string;
  tag: string;
  time: string;
  color1: string;
  color2: string;
}
interface News {
  id: number;
  title: string;
  source: string;
  time: string;
  views: number;
  cover: boolean;
  coverColor: string;
}
interface NewsPanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  banners?: Banner[];
  newsList?: News[];
  autoPlayMs?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: NewsPanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultBanners: Banner[] = [
  {
    id: 1,
    title: '公司2024年度战略规划发布',
    tag: '公司要闻',
    time: '2024-04-15',
    color1: '#667eea',
    color2: '#764ba2'
  },
  { id: 2, title: '新产品研发取得重大突破', tag: '科技动态', time: '2024-04-14', color1: '#f093fb', color2: '#f5576c' },
  { id: 3, title: '2024年Q1季度业绩创新高', tag: '经营动态', time: '2024-04-13', color1: '#4facfe', color2: '#00f2fe' }
];
const defaultNews: News[] = [
  {
    id: 1,
    title: '人力资源部举办新员工入职培训',
    source: '人力资源部',
    time: '2小时前',
    views: 1256,
    cover: true,
    coverColor: '#667eea'
  },
  {
    id: 2,
    title: '市场营销部召开季度工作总结会议',
    source: '市场营销部',
    time: '4小时前',
    views: 892,
    cover: false,
    coverColor: '#52c41a'
  },
  {
    id: 3,
    title: '技术研发团队获得年度创新奖',
    source: '技术研发部',
    time: '6小时前',
    views: 2341,
    cover: false,
    coverColor: '#f59e0b'
  },
  {
    id: 4,
    title: '公司健身房正式开放使用',
    source: '行政部',
    time: '1天前',
    views: 567,
    cover: false,
    coverColor: '#8b5cf6'
  },
  {
    id: 5,
    title: '财务部门完成年度审计工作',
    source: '财务部',
    time: '2天前',
    views: 423,
    cover: false,
    coverColor: '#06b6d4'
  }
];

const index = ref(0);
const banners = computed(() => resolveBizList<Banner>(props.config, 'banners', { mock: defaultBanners }));
const newsList = computed(() => resolveBizList<News>(props.config, 'newsList', { mock: defaultNews }));
const autoPlayMs = computed(() => props.config?.autoPlayMs ?? 5000);
const title = computed(() => props.config?.title || '新闻资讯');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));
const slideStyle = computed(() => {
  const b = banners.value[index.value] || banners.value[0];
  return { background: `linear-gradient(135deg, ${b.color1}, ${b.color2})` };
});

let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    index.value = (index.value + 1) % banners.value.length;
  }, autoPlayMs.value);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

function handleClick(_news: News) {
  /* 预留：点击打开新闻详情 */
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="nsp" :style="rootStyle">
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
    <div class="nsp__body">
      <div class="nsp__carousel">
        <div class="nsp__slide" :style="slideStyle">
          <div class="nsp__banner-tag">{{ banners[index].tag }}</div>
          <div class="nsp__banner-title">{{ banners[index].title }}</div>
          <div class="nsp__banner-time">{{ banners[index].time }}</div>
        </div>
        <div class="nsp__dots">
          <button
            v-for="(b, i) in banners"
            :key="b.id"
            class="nsp__dot"
            :class="{ 'nsp__dot--active': i === index }"
            type="button"
            @click="index = i"
          />
        </div>
      </div>
      <div class="nsp__list">
        <div v-for="news in newsList" :key="news.id" class="nsp__item" @click="handleClick(news)">
          <div v-if="news.cover" class="nsp__cover" :style="{ background: news.coverColor }">
            <span>{{ news.title.charAt(0) }}</span>
          </div>
          <div class="nsp__item-info">
            <div class="nsp__item-title">{{ news.title }}</div>
            <div class="nsp__item-meta">
              <span>{{ news.source }}</span>
              <span>{{ news.time }}</span>
              <span>{{ news.views }} 浏览</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nsp {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.nsp__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.nsp__carousel {
  position: relative;
  margin-bottom: 12px;
}
.nsp__slide {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 120px;
  border-radius: 8px;
  color: #fff;
  text-align: center;
  transition: background 0.3s;
}
.nsp__banner-tag {
  padding: 3px 12px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 12px;
  margin-bottom: 8px;
}
.nsp__banner-title {
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 4px;
}
.nsp__banner-time {
  font-size: 12px;
  opacity: 0.85;
}
.nsp__dots {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
}
.nsp__dot {
  width: 6px;
  height: 6px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
}
.nsp__dot--active {
  width: 14px;
  border-radius: 3px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.nsp__list {
  flex: 1;
  overflow-y: auto;
}
.nsp__item {
  display: flex;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid #f3f4f6;
  cursor: pointer;
  transition: background 0.15s;
}
.nsp__item:hover {
  background: #f9fafb;
}
.nsp__cover {
  width: 48px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: #fff;
  font-size: 12px;
  flex-shrink: 0;
}
.nsp__item-info {
  flex: 1;
  min-width: 0;
}
.nsp__item-title {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 4px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.nsp__item-meta {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: #9ca3af;
}
</style>

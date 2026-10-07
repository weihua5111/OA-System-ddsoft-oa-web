<!--
  20261006-chenweihua
  CarouselPanelViewer — 图片新闻轮播（带缩略图 + 信息叠加）
  原 422 行；精简为纯 CSS 实现
-->
<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 接入 PanelHeader 标题契约（title/showBuiltinTitle/builtinMore + more 事件分发）
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';

interface CarouselConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: CarouselConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 480 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const idx = ref(0);
const items = ref([
  {
    id: 1,
    title: '企业年度会议盛况',
    desc: '2024年度总结大会圆满召开，回顾过去一年的发展成果，展望新一年的战略规划。',
    category: '公司动态',
    date: '2024-04-15',
    views: 1234,
    color: '#667eea'
  },
  {
    id: 2,
    title: '团队拓展训练',
    desc: '市场部团队前往郊外开展为期两天的拓展训练，增强团队凝聚力。',
    category: '团队活动',
    date: '2024-04-10',
    views: 856,
    color: '#764ba2'
  },
  {
    id: 3,
    title: '新产品发布会',
    desc: '公司最新产品正式发布，引领行业技术创新潮流。',
    category: '产品动态',
    date: '2024-04-05',
    views: 2341,
    color: '#f56c6c'
  },
  {
    id: 4,
    title: '客户答谢晚宴',
    desc: '感谢广大客户一年来的支持与信任，共创美好未来。',
    category: '客户活动',
    date: '2024-03-28',
    views: 678,
    color: '#67c23a'
  }
]);

const total = computed(() => items.value.length);
const prev = () => {
  idx.value = (idx.value - 1 + total.value) % total.value;
};
const next = () => {
  idx.value = (idx.value + 1) % total.value;
};

const title = computed(() => props.config?.title || '图片轮播');

function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader
        :title="title"
        :show-title="props.config?.showBuiltinTitle"
        :more="props.config?.builtinMore"
        @more="handleMore"
      />
      <span class="ct">
        <b>{{ idx + 1 }}</b>
        / {{ total }}
      </span>
    </div>
    <div class="b">
      <div class="carousel">
        <div class="track" :style="{ transform: `translateX(-${idx * 100}%)` }">
          <div v-for="item in items" :key="item.id" class="slide">
            <div class="img" :style="{ background: `linear-gradient(135deg, ${item.color} 0%, ${item.color}dd 100%)` }">
              <div class="overlay" />
              <div class="info">
                <span class="cat">{{ item.category }}</span>
                <h3 class="title">{{ item.title }}</h3>
                <p class="desc">{{ item.desc }}</p>
                <div class="meta">
                  <span>{{ item.date }}</span>
                  <span>👁 {{ item.views }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <button class="arrow left" @click="prev">‹</button>
        <button class="arrow right" @click="next">›</button>
      </div>
      <div class="thumbs">
        <div
          v-for="(item, i) in items"
          :key="item.id"
          :class="{ active: i === idx }"
          :style="{ background: item.color }"
          @click="idx = i"
        >
          <div class="toverlay" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
  gap: 12px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.ct {
  font-size: 13px;
  color: #9ca3af;
}
.ct b {
  font-size: 16px;
  color: #667eea;
}
.b {
  flex: 1;
  padding: 14px;
  display: flex;
  flex-direction: column;
}
.carousel {
  flex: 1;
  overflow: hidden;
  border-radius: 10px;
  position: relative;
}
.track {
  display: flex;
  transition: transform 0.35s ease;
  height: 100%;
}
.slide {
  flex: 0 0 100%;
  height: 100%;
}
.img {
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 20px;
  color: #fff;
  box-sizing: border-box;
}
.overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, transparent 55%);
}
.info {
  position: relative;
  z-index: 1;
}
.cat {
  display: inline-block;
  padding: 3px 10px;
  background: rgba(102, 126, 234, 0.9);
  font-size: 11px;
  border-radius: 4px;
  margin-bottom: 6px;
}
.title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 6px;
}
.desc {
  font-size: 13px;
  opacity: 0.9;
  margin: 0 0 10px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.meta {
  display: flex;
  gap: 14px;
  font-size: 11px;
  opacity: 0.8;
}
.arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 34px;
  height: 34px;
  background: rgba(255, 255, 255, 0.9);
  border: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  z-index: 2;
}
.arrow:hover {
  background: #fff;
  transform: translateY(-50%) scale(1.08);
}
.arrow.left {
  left: 8px;
}
.arrow.right {
  right: 8px;
}
.thumbs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  overflow-x: auto;
}
.thumbs div {
  width: 72px;
  height: 52px;
  flex-shrink: 0;
  border-radius: 6px;
  position: relative;
  cursor: pointer;
  opacity: 0.55;
  transition: all 0.2s;
}
.thumbs div:hover {
  opacity: 0.8;
}
.thumbs div.active {
  opacity: 1;
  box-shadow: 0 0 0 2px #667eea;
}
.toverlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.15);
  border-radius: 6px;
}
</style>

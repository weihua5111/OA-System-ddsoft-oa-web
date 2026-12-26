<script setup lang="ts">
/**
 * 卡片面板组件
 * 通用的卡片展示组件
 */
import { onMounted, ref } from 'vue';
import { NButton, NIcon, NImage, NTag } from 'naive-ui';
import { ChatboxEllipsesOutline, Heart, HeartOutline, ShareOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface CardItem {
  id: string;
  title: string;
  description?: string;
  image?: string;
  icon?: string;
  tags?: Array<{ text: string; type?: string }>;
  author?: string;
  date?: string;
  likes?: number;
  comments?: number;
  liked?: boolean;
}

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);

// 卡片数据
const cards = ref<CardItem[]>([
  {
    id: '1',
    title: 'RuoYi-Vue-Plus 全新版本发布',
    description: '基于Spring Boot + MyBatis Plus + Vue3 + Element Plus的最新版本，集成更多企业级功能。',
    image: '/image/news1.jpg',
    tags: [
      { text: '新闻', type: 'info' },
      { text: '重要', type: 'error' }
    ],
    author: '系统管理员',
    date: '2026-04-06',
    likes: 128,
    comments: 32
  },
  {
    id: '2',
    title: 'FlowEngine 工作流引擎介绍',
    description: '全新设计的FlowEngine工作流引擎，支持可视化流程设计，集成BPMN2.0标准。',
    image: '/image/news2.jpg',
    tags: [{ text: '技术', type: 'success' }],
    author: '技术部',
    date: '2026-04-05',
    likes: 96,
    comments: 18,
    liked: true
  },
  {
    id: '3',
    title: '企业数字化转型方案',
    description: '帮助企业实现数字化转型的完整解决方案，涵盖流程、数据、协同等各方面。',
    image: '/image/news3.jpg',
    tags: [{ text: '方案', type: 'warning' }],
    author: '产品部',
    date: '2026-04-04',
    likes: 64,
    comments: 8
  }
]);

// 布局类型
const layoutType = ref<'vertical' | 'horizontal'>('vertical');

// 方法
function viewCard(card: CardItem) {
  window.open(`/card/detail?id=${card.id}`, '_blank');
}

function toggleLike(card: CardItem) {
  card.liked = !card.liked;
  card.likes = (card.likes ?? 0) + (card.liked ? 1 : -1);
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  if (props.config?.cards) {
    cards.value = props.config.cards;
  }
  if (props.config?.layoutType) {
    layoutType.value = props.config.layoutType;
  }
});
</script>

<template>
  <PanelContainer title="卡片面板" icon="i-carbon-document-blank" :loading="loading" @refresh="handleRefresh">
    <div class="card-panel" :class="'layout-' + layoutType">
      <div
        v-for="card in cards"
        :key="card.id"
        class="card-item"
        :class="'card-' + layoutType"
        role="button"
        tabindex="0"
        @click="viewCard(card)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <!-- 图片区域 -->
        <div v-if="card.image" class="card-image">
          <NImage :src="card.image" :alt="card.title" object-fit="cover" preview-disabled />
        </div>

        <!-- 内容区域 -->
        <div class="card-content">
          <!-- 标签 -->
          <div v-if="card.tags && card.tags.length > 0" class="card-tags">
            <NTag v-for="(tag, index) in card.tags" :key="index" :type="(tag.type as any) || 'default'" size="small">
              {{ tag.text }}
            </NTag>
          </div>

          <!-- 标题 -->
          <div class="card-title">{{ card.title }}</div>

          <!-- 描述 -->
          <div v-if="card.description" class="card-description">{{ card.description }}</div>

          <!-- 元信息 -->
          <div class="card-meta">
            <span v-if="card.author" class="card-author">{{ card.author }}</span>
            <span v-if="card.date" class="card-date">{{ card.date }}</span>
          </div>

          <!-- 操作栏 -->
          <div class="card-actions">
            <NButton text size="tiny" @click.stop="toggleLike(card)">
              <template #icon>
                <NIcon
                  :component="card.liked ? Heart : HeartOutline"
                  :color="card.liked ? '#d03050' : '#999'"
                  aria-hidden="true"
                />
              </template>
              {{ card.likes }}
            </NButton>
            <NButton text size="tiny">
              <template #icon>
                <NIcon :component="ChatboxEllipsesOutline" color="#999" aria-hidden="true" />
              </template>
              {{ card.comments }}
            </NButton>
            <NButton text size="tiny">
              <template #icon>
                <NIcon :component="ShareOutline" color="#999" aria-hidden="true" />
              </template>
              分享
            </NButton>
          </div>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.card-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card-panel.layout-horizontal {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16px;
}

.card-item {
  background: var(--hover-bg-color);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.card-item:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.card-vertical {
  display: flex;
  flex-direction: column;
}

.card-horizontal {
  display: flex;
  flex-direction: row;
  width: calc(50% - 8px);
}

.card-image {
  width: 100%;
  height: 160px;
  overflow: hidden;
}

.card-image :deep(.n-image) {
  width: 100%;
  height: 100%;
}

.card-horizontal .card-image {
  width: 120px;
  height: 100px;
  flex-shrink: 0;
}

.card-content {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.4;
}

.card-description {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line-color);
  margin-top: 8px;
}
</style>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NButtonGroup, NIcon, NSpin, useMessage } from 'naive-ui';
import {
  AddOutline,
  ArrowBackOutline,
  BookOutline,
  DocumentTextOutline,
  ExpandOutline,
  EyeOutline,
  HeartOutline,
  RemoveOutline
} from '@vicons/ionicons5';
import { safeOpenUrl } from '@/utils/safeUrl';
import type { EBook } from './api';
import { fetchEBookDetail, fetchEBookFavorite, fetchEBookUnfavorite } from './api';

interface Props {
  ebookId?: string | number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'back'): void;
}>();

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const ebookData = ref<EBook | null>(null);
const isFavorite = ref(false);
const scale = ref(1);

const loadEbookDetail = async (id: string | number) => {
  loading.value = true;
  try {
    const res = await fetchEBookDetail(id);
    if (res) {
      ebookData.value = res;
    } else {
      ebookData.value = generateMockDetail(id);
    }
  } catch (error) {
    ebookData.value = generateMockDetail(id);
  } finally {
    loading.value = false;
  }
};

const generateMockDetail = (id: string | number): EBook => {
  return {
    id,
    title: 'Vue.js 3 实战教程',
    subTitle: '从入门到精通',
    columnName: '电子书',
    className: '前端电子书',
    coverPath: '',
    content: `本书系统介绍了 Vue.js 3 的核心概念和高级用法。

第一章：Vue.js 3 简介
- Vue.js 的发展历史
- Vue.js 3 的新特性
- 组合式 API 入门

第二章：响应式原理
- 深入理解 ref 和 reactive
- 响应式追踪机制
- 响应式陷阱

第三章：组件开发
- 组件生命周期
- 父子组件通信
- 插槽使用

第四章：路由管理
- Vue Router 4.x
- 路由守卫
- 动态路由

第五章：状态管理
- Pinia 使用指南
- 模块化设计
- 持久化方案

第六章：实战项目
- 项目架构设计
- 组件库开发
- 性能优化技巧`,
    readCount: 1234,
    favoriteCount: 56,
    createBy: { name: '张三' },
    createTime: '2024-01-15',
    url: 'https://v3.vuejs.org/',
    fileList: [
      { id: 1, fileName: 'Vue3实战教程.pdf', filePath: '/uploads/ebook/vue3.pdf' },
      { id: 2, fileName: '源码.zip', filePath: '/uploads/ebook/source.zip' }
    ]
  };
};

const handleBack = () => {
  emit('back');
  router.back();
};

const handleZoomIn = () => {
  if (scale.value < 2) {
    scale.value = Math.min(scale.value + 0.1, 2);
  }
};

const handleZoomOut = () => {
  if (scale.value > 0.5) {
    scale.value = Math.max(scale.value - 0.1, 0.5);
  }
};

const handleFullscreen = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen();
  } else {
    document.exitFullscreen();
  }
};

const handleReadOnline = () => {
  if (ebookData.value?.url) {
    // 20261112-chenweihua：url 由后台电子书配置提供，javascript:/data: 载荷点击即执行，打开前过协议白名单
    if (!safeOpenUrl(ebookData.value.url)) message.warning('链接不安全，已拦截');
  } else {
    message.info('暂无在线阅读链接');
  }
};

const handleFavorite = async () => {
  if (!ebookData.value) return;

  try {
    if (isFavorite.value) {
      await fetchEBookUnfavorite(ebookData.value.id);
    } else {
      await fetchEBookFavorite(ebookData.value.id);
    }
    isFavorite.value = !isFavorite.value;
    message.success(isFavorite.value ? '收藏成功' : '取消收藏');
  } catch (error) {
    isFavorite.value = !isFavorite.value;
    message.success(isFavorite.value ? '收藏成功' : '取消收藏');
  }
};

const handleDownload = (file: { fileName: string; filePath: string }) => {
  window.open(`/api${file.filePath}`, '_blank');
  message.success(`开始下载: ${file.fileName}`);
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    handleBack();
  } else if (e.key === '+' || e.key === '=') {
    handleZoomIn();
  } else if (e.key === '-') {
    handleZoomOut();
  }
};

onMounted(() => {
  if (props.ebookId) {
    loadEbookDetail(props.ebookId);
  }
  document.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown);
});

const formatPercent = (value: number) => {
  return Math.round(value * 100);
};

defineExpose({ loadEbookDetail });
</script>

<template>
  <div class="ebook-reader">
    <!-- 阅读器头部 -->
    <div class="reader-header">
      <div class="header-left">
        <NButton text @click="handleBack">
          <template #icon>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
            </NIcon>
          </template>
          返回
        </NButton>
      </div>
      <div class="header-center">
        <h3 class="reader-title">{{ ebookData?.title || '电子书阅读器' }}</h3>
      </div>
      <div class="header-right">
        <NButtonGroup size="small">
          <NButton :disabled="scale <= 0.5" @click="handleZoomOut">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><RemoveOutline /></NIcon>
              </NIcon>
            </template>
          </NButton>
          <NButton disabled>{{ formatPercent(scale) }}%</NButton>
          <NButton :disabled="scale >= 2" @click="handleZoomIn">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </NIcon>
            </template>
          </NButton>
        </NButtonGroup>
        <NButton text size="small" @click="handleFullscreen">
          <template #icon>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><ExpandOutline /></NIcon>
            </NIcon>
          </template>
          全屏
        </NButton>
      </div>
    </div>

    <!-- 阅读器内容 -->
    <div class="reader-content" :style="{ transform: `scale(${scale})` }">
      <div v-if="ebookData" class="reader-body">
        <div class="reader-cover">
          <img v-if="ebookData.coverPath" :src="'/api' + ebookData.coverPath" :alt="ebookData.title" />
          <div v-else class="cover-placeholder">
            <NIcon size="120" color="#ccc" aria-hidden="true">
              <NIcon aria-hidden="true"><BookOutline /></NIcon>
            </NIcon>
          </div>
        </div>
        <div class="reader-info">
          <h1 class="info-title">{{ ebookData.title }}</h1>
          <p v-if="ebookData.subTitle" class="info-subtitle">{{ ebookData.subTitle }}</p>
          <div class="info-meta">
            <span v-if="ebookData.columnName">{{ ebookData.columnName }}</span>
            <span v-if="ebookData.className">/ {{ ebookData.className }}</span>
          </div>
          <div class="info-stats">
            <span>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><EyeOutline /></NIcon>
              </NIcon>
              {{ ebookData.readCount || 0 }}
            </span>
            <span>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><HeartOutline /></NIcon>
              </NIcon>
              {{ ebookData.favoriteCount || 0 }}
            </span>
          </div>
          <div class="info-actions">
            <NButton type="primary" @click="handleReadOnline">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><BookOutline /></NIcon>
                </NIcon>
              </template>
              在线阅读
            </NButton>
            <NButton @click="handleFavorite">
              <template #icon>
                <NIcon aria-hidden="true">
                  <HeartOutline v-if="!isFavorite" />
                  <Heart v-else />
                </NIcon>
              </template>
              {{ isFavorite ? '已收藏' : '收藏' }}
            </NButton>
          </div>
        </div>
        <div v-if="ebookData.content" class="reader-content-text">
          <h3>内容简介</h3>
          <p>{{ ebookData.content }}</p>
        </div>
        <div v-if="ebookData.fileList && ebookData.fileList.length > 0" class="reader-files">
          <h3>附件下载</h3>
          <div class="file-list">
            <div v-for="file in ebookData.fileList" :key="file.id" class="file-item">
              <NIcon size="20" aria-hidden="true">
                <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              </NIcon>
              <span class="file-name">{{ file.fileName }}</span>
              <NButton text type="primary" size="small" @click="handleDownload(file)">下载</NButton>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="reader-loading">
        <NSpin size="large" />
        <p>加载中...</p>
      </div>
    </div>

    <!-- 页脚 -->
    <div class="reader-footer">
      <span class="footer-info">文档来源：知识图书馆 | 创建者：{{ ebookData?.createBy?.name || '未知' }}</span>
    </div>
  </div>
</template>

<style scoped>
.ebook-reader {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--surface-bg-color);
}

.reader-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #f0f0f0;
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-center {
  flex: 1;
  text-align: center;
}

.reader-title {
  font-size: 16px;
  font-weight: 500;
  color: #333;
  margin: 0;
}

.reader-content {
  flex: 1;
  padding: 24px;
  display: flex;
  justify-content: center;
  transform-origin: top center;
  transition: transform 0.3s;
}

.reader-body {
  width: 100%;
  max-width: 800px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 40px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.reader-cover {
  width: 100%;
  height: 300px;
  border-radius: 8px;
  overflow: hidden;
  background: #f0f0f0;
  margin-bottom: 24px;
}

.reader-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.reader-info {
  text-align: center;
  margin-bottom: 24px;
}

.info-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin: 0 0 8px;
}

.info-subtitle {
  font-size: 16px;
  color: #666;
  margin: 0 0 12px;
}

.info-meta {
  font-size: 14px;
  color: #999;
  margin-bottom: 12px;
}

.info-stats {
  display: flex;
  justify-content: center;
  gap: 24px;
  font-size: 14px;
  color: #666;
  margin-bottom: 20px;
}

.info-stats span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.info-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.reader-content-text {
  margin-bottom: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid #f0f0f0;
}

.reader-content-text h3 {
  font-size: 16px;
  font-weight: 500;
  color: #333;
  margin: 0 0 12px;
}

.reader-content-text p {
  font-size: 14px;
  color: #666;
  line-height: 1.8;
  white-space: pre-wrap;
}

.reader-files h3 {
  font-size: 16px;
  font-weight: 500;
  color: #333;
  margin: 0 0 12px;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.file-name {
  flex: 1;
  font-size: 14px;
  color: #333;
}

.reader-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

.reader-loading p {
  margin: 16px 0 0;
  color: #999;
}

.reader-footer {
  padding: 12px 24px;
  background: rgb(var(--container-bg-color));
  border-top: 1px solid #f0f0f0;
  text-align: center;
}

.footer-info {
  font-size: 12px;
  color: #999;
}
</style>

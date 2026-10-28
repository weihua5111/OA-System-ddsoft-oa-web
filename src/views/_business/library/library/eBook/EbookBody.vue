<script setup lang="ts">
import { computed, ref } from 'vue';
import { NCard, NEmpty, NIcon, NPagination, NTabPane, NTabs } from 'naive-ui';
import { BookOutline, EyeOutline } from '@vicons/ionicons5';
// 20261025-chenweihua-Docker 部署实测：原先写作 './EBookModal.vue'，
// 与磁盘实际文件名（EbookModal.vue）大小写不一致 —— Windows 能编，Linux（Docker/CI）不能。
import EBookModal from './EbookModal.vue';
import type { EBook } from './api';

interface Props {
  ebookList: EBook[];
  classifyList: { id: string | number; name: string }[];
  totalCount: number;
  pageNo: number;
  pageSize: number;
  defaultKey?: string | number | null;
}

interface Emits {
  (e: 'changePage', page: number): void;
  (e: 'getClassEbookList', classId: string | number): void;
  (e: 'preview', ebook: EBook): void;
}

const props = withDefaults(defineProps<Props>(), {
  ebookList: () => [],
  classifyList: () => [],
  totalCount: 0,
  pageNo: 1,
  pageSize: 12,
  defaultKey: null
});

const emit = defineEmits<Emits>();

const currentPage = ref(props.pageNo);
const totalPages = computed(() => Math.ceil(props.totalCount / props.pageSize));
const ebookModalRef = ref();

const handleTabChange = (key: string | number) => {
  emit('getClassEbookList', key);
};

const handlePageChange = (page: number) => {
  currentPage.value = page;
  emit('changePage', page);
};

const handlePreview = (item: EBook) => {
  emit('preview', item);
  ebookModalRef.value?.show(item.id);
};

defineExpose({
  handlePreview
});
</script>

<template>
  <div class="ebook-body">
    <!-- 分类标签 -->
    <div v-if="classifyList.length > 0" class="classify-tabs">
      <NTabs :default-active-key="defaultKey" type="line" @update:active-key="handleTabChange">
        <NTabPane v-for="classify in classifyList" :key="classify.id" :tab="classify.name" />
      </NTabs>
    </div>

    <!-- 电子书列表 -->
    <div v-if="ebookList.length > 0" class="ebook-list-container">
      <div class="ebook-grid">
        <NCard
          v-for="item in ebookList"
          :key="item.id"
          class="ebook-card"
          hoverable
          :content-style="{ padding: '12px' }"
        >
          <div
            class="card-content"
            role="button"
            tabindex="0"
            @click="handlePreview(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="cover-wrapper">
              <img v-if="item.coverPath" :src="'/api' + item.coverPath" :alt="item.title" class="cover-image" />
              <div v-else class="cover-placeholder">
                <NIcon size="48" color="#ccc" aria-hidden="true">
                  <NIcon aria-hidden="true"><BookOutline /></NIcon>
                </NIcon>
              </div>
              <div class="cover-overlay">
                <NIcon size="32" color="#fff" aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
              </div>
            </div>
            <div class="book-info">
              <h4 class="book-title" :title="item.title">{{ item.title }}</h4>
              <p class="book-subtitle" :title="item.subTitle">{{ item.subTitle || '暂无副标题' }}</p>
              <p class="book-content" :title="item.content">{{ item.content || '暂无简介' }}</p>
            </div>
          </div>
        </NCard>
      </div>

      <!-- 分页 -->
      <div v-if="totalCount > pageSize" class="pagination-wrapper">
        <NPagination
          v-model:page="currentPage"
          :page-count="totalPages"
          :page-size="pageSize"
          show-quick-jumper
          size="small"
          @update:page="handlePageChange"
        />
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="empty-box">
      <NEmpty description="暂无电子书" />
    </div>

    <!-- 电子书详情弹窗 -->
    <EBookModal ref="ebookModalRef" />
  </div>
</template>

<style scoped>
.ebook-body {
  height: 100%;
  margin: 0;
  width: 100%;
}

.classify-tabs {
  background: rgb(var(--container-bg-color));
  margin-bottom: 16px;
  border-radius: 8px;
  padding: 0 16px;
}

.ebook-list-container {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.ebook-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;
}

.ebook-card {
  border-radius: 10px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  overflow: hidden;
}

.ebook-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-content {
  cursor: pointer;
}

.cover-wrapper {
  position: relative;
  aspect-ratio: 3/4;
  border-radius: 8px;
  overflow: hidden;
  background: #f0f0f0;
  margin-bottom: 12px;
}

.cover-image {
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

.cover-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
}

.cover-wrapper:hover .cover-overlay {
  opacity: 1;
}

.book-info {
  padding: 0 4px;
}

.book-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 0 0 6px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-subtitle {
  font-size: 12px;
  color: #999;
  margin: 0 0 8px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-content {
  font-size: 12px;
  color: #666;
  margin: 0;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 36px;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

.empty-box {
  background: rgb(var(--container-bg-color));
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}
</style>

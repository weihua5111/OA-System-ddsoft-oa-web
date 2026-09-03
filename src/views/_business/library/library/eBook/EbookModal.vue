<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    title="电子书详情"
    style="width: 400px; max-width: 90%;"
    :mask-closable="true"
    @after-leave="handleAfterLeave"
  >
    <div class="ebook-detail" v-if="ebookData">
      <!-- 封面 -->
      <div class="detail-cover">
        <img
          v-if="ebookData.coverPath"
          :src="'/api' + ebookData.coverPath"
          :alt="ebookData.title"
          class="cover-img"
        />
        <div v-else class="cover-placeholder">
          <n-icon size="64" color="#ccc" aria-hidden="true">
            <NIcon aria-hidden="true"><BookOutline /></NIcon>
          </n-icon>
        </div>
      </div>

      <!-- 基本信息 -->
      <div class="detail-info">
        <h3 class="detail-title">{{ ebookData.title }}</h3>
        <p class="detail-subtitle" v-if="ebookData.subTitle">{{ ebookData.subTitle }}</p>
        
        <div class="detail-meta">
          <n-tag v-if="ebookData.columnName" size="small" type="info">
            {{ ebookData.columnName }}
          </n-tag>
          <n-tag v-if="ebookData.className" size="small" type="success">
            {{ ebookData.className }}
          </n-tag>
        </div>

        <!-- 内容简介 -->
        <div class="detail-content" v-if="ebookData.content">
          <h4>内容简介</h4>
          <p>{{ ebookData.content }}</p>
        </div>

        <!-- 附件列表 -->
        <div class="detail-files" v-if="ebookData.fileList && ebookData.fileList.length > 0">
          <h4>附件列表</h4>
          <div class="file-list">
            <a
              v-for="file in ebookData.fileList"
              :key="file.id"
              :href="'/api' + file.filePath"
              target="_blank"
              class="file-item"
            >
              <n-icon size="16" aria-hidden="true"><NIcon aria-hidden="true"><DocumentTextOutline /></NIcon></n-icon>
              <span>{{ file.fileName }}</span>
            </a>
          </div>
        </div>

        <!-- 统计数据 -->
        <div class="detail-stats">
          <div class="stat-item">
            <n-icon size="18" color="#666" aria-hidden="true">
              <NIcon aria-hidden="true"><EyeOutline /></NIcon>
            </n-icon>
            <span>{{ ebookData.readCount || 0 }} 阅读</span>
          </div>
          <div class="stat-item">
            <n-icon size="18" color="#666" aria-hidden="true">
              <NIcon aria-hidden="true"><HeartOutline /></NIcon>
            </n-icon>
            <span>{{ ebookData.favoriteCount || 0 }} 收藏</span>
          </div>
        </div>
      </div>
    </div>

    <div class="loading-state" v-else>
      <n-spin size="large" />
      <p>加载中...</p>
    </div>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">关闭</n-button>
        <n-button type="primary" @click="handleRead" :disabled="!ebookData">
          <template #icon>
            <n-icon aria-hidden="true"><NIcon aria-hidden="true"><BookOutline /></NIcon></n-icon>
          </template>
          在线阅读
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import {
  NModal,
  NCard,
  NTag,
  NIcon,
  NButton,
  NSpin
} from 'naive-ui';
import {
  EyeOutline,
  DocumentTextOutline,
  HeartOutline,
  BookOutline
} from '@vicons/ionicons5';;;
import type { EBook } from './api';
import { fetchEBookDetail } from './api';

const props = defineProps<{
  ebookId?: string | number;
}>();

const emit = defineEmits<{
  (e: 'read', ebook: EBook): void;
}>();

const message = useMessage();

const visible = ref(false);
const loading = ref(false);
const ebookData = ref<EBook | null>(null);
const currentEbookId = ref<string | number | null>(null);

const handleAfterLeave = () => {
  ebookData.value = null;
};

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
    content: '本书系统介绍了 Vue.js 3 的核心概念和高级用法，包括组合式 API、响应式原理、路由管理、状态管理等。通过大量实例，帮助读者快速掌握 Vue.js 3 开发技能。',
    readCount: 1234,
    favoriteCount: 56,
    createBy: { name: '张三' },
    createTime: '2024-01-15',
    fileList: [
      { id: 1, fileName: 'Vue3实战教程.pdf', filePath: '/uploads/ebook/vue3.pdf' },
      { id: 2, fileName: '源码.zip', filePath: '/uploads/ebook/source.zip' }
    ]
  };
};

const show = (id: string | number) => {
  currentEbookId.value = id;
  visible.value = true;
  loadEbookDetail(id);
};

const handleClose = () => {
  visible.value = false;
};

const handleRead = () => {
  if (ebookData.value) {
    emit('read', ebookData.value);
    if (ebookData.value.url) {
      window.open(ebookData.value.url, '_blank');
    } else {
      message.info('暂无阅读链接');
    }
  }
};

watch(() => props.ebookId, (newId) => {
  if (newId) {
    show(newId);
  }
});

defineExpose({ show });
</script>

<style scoped>
.ebook-detail {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-cover {
  width: 100%;
  height: 200px;
  border-radius: 8px;
  overflow: hidden;
  background: #f0f0f0;
}

.cover-img {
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

.detail-info {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin: 0;
  text-align: center;
}

.detail-subtitle {
  font-size: 14px;
  color: #666;
  margin: 0;
  text-align: center;
}

.detail-meta {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.detail-content h4,
.detail-files h4 {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin: 0 0 8px;
}

.detail-content p {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  margin: 0;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  color: #1890ff;
  text-decoration: none;
  transition: background 0.3s;
}

.file-item:hover {
  background: #e6f4ff;
}

.file-item span {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-stats {
  display: flex;
  justify-content: center;
  gap: 24px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
}

.loading-state p {
  margin: 16px 0 0;
  color: #999;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

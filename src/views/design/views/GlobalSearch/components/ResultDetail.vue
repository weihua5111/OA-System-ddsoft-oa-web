<script setup lang="ts">
import dayjs from 'dayjs';
import { Clock, Close, Download, Share, User, View } from '@element-plus/icons-vue';
import relativeTime from 'dayjs/plugin/relativeTime';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import 'dayjs/locale/zh-cn';

defineProps<Props>();
const emit = defineEmits<Emits>();
dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

interface Props {
  result: any;
}

interface Emits {
  (e: 'close'): void;
}

const getTypeName = (type: string) => {
  const nameMap: Record<string, string> = {
    document: '文档',
    process: '流程',
    user: '用户',
    department: '部门',
    file: '文件',
    default: '其他'
  };
  return nameMap[type] || nameMap.default;
};

const getTypeTagType = (type: string) => {
  const tagTypeMap: Record<string, any> = {
    document: 'primary',
    process: 'danger',
    user: 'info',
    department: 'success',
    file: 'warning',
    default: ''
  };
  return tagTypeMap[type] || tagTypeMap.default;
};

const formatTime = (time: string) => {
  try {
    return dayjs(time).fromNow();
  } catch {
    return time;
  }
};

const handleClose = () => {
  emit('close');
};
</script>

<template>
  <div class="result-detail">
    <div class="detail-header">
      <h2>{{ result._source.title }}</h2>
      <ElButton text circle :icon="Close" @click="handleClose" />
    </div>

    <div class="detail-meta">
      <ElTag :type="getTypeTagType(result._source.type)">
        {{ getTypeName(result._source.type) }}
      </ElTag>
      <span class="meta-item">
        <ElIcon><User /></ElIcon>
        {{ result._source.author }}
      </span>
      <span class="meta-item">
        <ElIcon><Clock /></ElIcon>
        {{ formatTime(result._source.createTime) }}
      </span>
    </div>

    <ElDivider />

    <div class="detail-content">
      <div v-if="result._source.description" class="content-section">
        <h4>描述</h4>
        <p>{{ result._source.description }}</p>
      </div>

      <div v-if="result._source.content" class="content-section">
        <h4>内容</h4>
        <div class="content-text" v-html="sanitizeRichTextHtml(result._source.content)"></div>
      </div>

      <div v-if="result._source.tags && result._source.tags.length" class="content-section">
        <h4>标签</h4>
        <div class="tags-list">
          <ElTag v-for="tag in result._source.tags" :key="tag" size="small" effect="plain">
            {{ tag }}
          </ElTag>
        </div>
      </div>
    </div>

    <div class="detail-actions">
      <ElButton type="primary" :icon="View">查看详情</ElButton>
      <ElButton :icon="Download">下载</ElButton>
      <ElButton :icon="Share">分享</ElButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.result-detail {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  height: 100%;
  overflow-y: auto;

  .detail-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 16px;

    h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
      color: #303133;
      flex: 1;
    }
  }

  .detail-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;

    .meta-item {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 14px;
      color: #606266;
    }
  }

  .detail-content {
    .content-section {
      margin-bottom: 24px;

      h4 {
        margin: 0 0 12px 0;
        font-size: 16px;
        font-weight: 600;
        color: #303133;
      }

      p {
        margin: 0;
        line-height: 1.6;
        color: #606266;
      }

      .content-text {
        line-height: 1.8;
        color: #606266;
      }

      .tags-list {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
    }
  }

  .detail-actions {
    display: flex;
    gap: 12px;
    padding-top: 24px;
    border-top: 1px solid #f0f0f0;
  }
}
</style>

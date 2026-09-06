<template>
  <div class="result-detail">
    <div class="detail-header">
      <h2>{{ result._source.title }}</h2>
      <el-button text circle :icon="Close" @click="handleClose" />
    </div>

    <div class="detail-meta">
      <el-tag :type="getTypeTagType(result._source.type)">
        {{ getTypeName(result._source.type) }}
      </el-tag>
      <span class="meta-item">
        <el-icon><User /></el-icon>
        {{ result._source.author }}
      </span>
      <span class="meta-item">
        <el-icon><Clock /></el-icon>
        {{ formatTime(result._source.createTime) }}
      </span>
    </div>

    <el-divider />

    <div class="detail-content">
      <div v-if="result._source.description" class="content-section">
        <h4>描述</h4>
        <p>{{ result._source.description }}</p>
      </div>

      <div v-if="result._source.content" class="content-section">
        <h4>内容</h4>
        <div class="content-text" v-html="result._source.content"></div>
      </div>

      <div v-if="result._source.tags && result._source.tags.length" class="content-section">
        <h4>标签</h4>
        <div class="tags-list">
          <el-tag
            v-for="tag in result._source.tags"
            :key="tag"
            size="small"
            effect="plain"
          >
            {{ tag }}
          </el-tag>
        </div>
      </div>
    </div>

    <div class="detail-actions">
      <el-button type="primary" :icon="View">查看详情</el-button>
      <el-button :icon="Download">下载</el-button>
      <el-button :icon="Share">分享</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Close, User, Clock, View, Download, Share } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/zh-cn'

dayjs.extend(relativeTime)
dayjs.locale('zh-cn')

interface Props {
  result: any
}

interface Emits {
  (e: 'close'): void
}

defineProps<Props>()
const emit = defineEmits<Emits>()

const getTypeName = (type: string) => {
  const nameMap: Record<string, string> = {
    document: '文档',
    process: '流程',
    user: '用户',
    department: '部门',
    file: '文件',
    default: '其他'
  }
  return nameMap[type] || nameMap.default
}

const getTypeTagType = (type: string) => {
  const tagTypeMap: Record<string, any> = {
    document: 'primary',
    process: 'danger',
    user: 'info',
    department: 'success',
    file: 'warning',
    default: ''
  }
  return tagTypeMap[type] || tagTypeMap.default
}

const formatTime = (time: string) => {
  try {
    return dayjs(time).fromNow()
  } catch {
    return time
  }
}

const handleClose = () => {
  emit('close')
}
</script>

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

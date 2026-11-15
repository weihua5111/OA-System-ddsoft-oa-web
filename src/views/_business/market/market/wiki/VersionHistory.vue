<script setup lang="ts">
import { ref } from 'vue';
import { NAvatar, NButton, NIcon, NPopconfirm, NTag, useDialog, useMessage } from 'naive-ui';
import { AddOutline, DocumentTextOutline, EyeOutline, RefreshOutline, RemoveOutline } from '@vicons/ionicons5';

interface WikiVersion {
  id: string | number;
  version: string;
  editorId: string | number;
  editorName: string;
  editorAvatar?: string;
  changeContent?: string;
  createTime: string;
  viewDiff: number;
  additions: number;
  deletions: number;
}

interface Props {
  entryId: string | number;
  initialVersions?: WikiVersion[];
}

interface Emits {
  (e: 'rollback', version: WikiVersion): void;
  (e: 'loadMore'): void;
}

const props = withDefaults(defineProps<Props>(), {
  initialVersions: () => []
});

const emit = defineEmits<Emits>();
const message = useMessage();
const dialog = useDialog();

const versions = ref<WikiVersion[]>(props.initialVersions);
const loading = ref(false);
const hasMore = ref(true);

const formatDate = (date: string) => {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return date.split(' ')[0];
};

const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1);
};

const handleRollback = (version: WikiVersion) => {
  dialog.warning({
    title: '回滚确认',
    content: `确定要将词条回滚到 V${version.version} 版本吗？`,
    positiveText: '确定回滚',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('rollback', version);
      message.success('回滚成功');
    }
  });
};

const handleLoadMore = () => {
  loading.value = true;
  emit('loadMore');
  setTimeout(() => {
    loading.value = false;
    hasMore.value = false;
  }, 1000);
};

// 添加模拟数据用于演示
if (versions.value.length === 0) {
  versions.value = [
    {
      id: 1,
      version: '2.1',
      editorId: 1,
      editorName: '张工程师',
      editorAvatar: 'https://i.pravatar.cc/100?img=1',
      changeContent: '完善了工作流配置章节，增加了流程图示例',
      createTime: new Date().toISOString(),
      viewDiff: 156,
      additions: 892,
      deletions: 45
    },
    {
      id: 2,
      version: '2.0',
      editorId: 2,
      editorName: '李产品',
      editorAvatar: 'https://i.pravatar.cc/100?img=2',
      changeContent: '重构了整体架构描述，增加了微服务相关内容',
      createTime: new Date(Date.now() - 86400000 * 2).toISOString(),
      viewDiff: 234,
      additions: 1234,
      deletions: 567
    },
    {
      id: 3,
      version: '1.5',
      editorId: 3,
      editorName: '王技术',
      editorAvatar: 'https://i.pravatar.cc/100?img=3',
      changeContent: '修正了部分技术术语，补充了数据库设计说明',
      createTime: new Date(Date.now() - 86400000 * 5).toISOString(),
      viewDiff: 89,
      additions: 456,
      deletions: 123
    },
    {
      id: 4,
      version: '1.4',
      editorId: 1,
      editorName: '张工程师',
      editorAvatar: 'https://i.pravatar.cc/100?img=1',
      changeContent: '增加了API接口文档部分',
      createTime: new Date(Date.now() - 86400000 * 10).toISOString(),
      viewDiff: 67,
      additions: 789,
      deletions: 0
    },
    {
      id: 5,
      version: '1.3',
      editorId: 2,
      editorName: '李产品',
      editorAvatar: 'https://i.pravatar.cc/100?img=2',
      changeContent: '补充了产品功能特性介绍',
      createTime: new Date(Date.now() - 86400000 * 15).toISOString(),
      viewDiff: 45,
      additions: 567,
      deletions: 89
    }
  ];
}
</script>

<template>
  <div class="version-history">
    <div class="timeline">
      <div
        v-for="(version, index) in versions"
        :key="version.id"
        class="timeline-item"
        :class="{ latest: index === 0 }"
      >
        <div class="timeline-marker">
          <div class="marker-dot" :class="{ 'latest-dot': index === 0 }" />
          <div v-if="index < versions.length - 1" class="marker-line" />
        </div>

        <div class="timeline-content">
          <div class="version-header">
            <div class="version-info">
              <NTag :bordered="false" size="small" :type="index === 0 ? 'success' : 'default'">
                V{{ version.version }}
              </NTag>
              <span class="version-time">{{ formatDate(version.createTime) }}</span>
            </div>
            <div v-if="index > 0" class="version-actions">
              <NPopconfirm @positive-click="handleRollback(version)">
                <template #trigger>
                  <NButton size="small" type="warning" ghost>
                    <template #icon>
                      <NIcon aria-hidden="true">
                        <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                      </NIcon>
                    </template>
                    回滚
                  </NButton>
                </template>
                <template #default>
                  <div style="max-width: 280px">
                    <p style="margin: 0 0 8px; font-weight: 600">确定要回滚到此版本吗？</p>
                    <p style="margin: 0; font-size: 12px; color: #999">
                      此操作将把词条恢复到 V{{ version.version }} 版本，当前版本（V{{
                        versions[0].version
                      }}）将被保存为历史版本。
                    </p>
                  </div>
                </template>
              </NPopconfirm>
            </div>
            <NTag v-else :bordered="false" size="small" type="success">当前版本</NTag>
          </div>

          <div class="version-editor">
            <NAvatar size="small" :src="version.editorAvatar" round>
              {{ getAvatarText(version.editorName) }}
            </NAvatar>
            <span class="editor-name">{{ version.editorName }}</span>
          </div>

          <div class="version-summary">
            <NIcon size="14" color="#666" aria-hidden="true">
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            </NIcon>
            <span>{{ version.changeContent || '无修改摘要' }}</span>
          </div>

          <div class="version-stats">
            <span class="stat-item">
              <NIcon size="12" aria-hidden="true">
                <NIcon aria-hidden="true"><EyeOutline /></NIcon>
              </NIcon>
              {{ version.viewDiff > 0 ? '+' : '' }}{{ version.viewDiff }}
            </span>
            <span class="stat-item">
              <NIcon size="12" aria-hidden="true">
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </NIcon>
              {{ version.additions }} 字
            </span>
            <span class="stat-item">
              <NIcon size="12" aria-hidden="true">
                <NIcon aria-hidden="true"><RemoveOutline /></NIcon>
              </NIcon>
              {{ version.deletions }} 字
            </span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="hasMore" class="load-more">
      <NButton :loading="loading" @click="handleLoadMore">加载更多历史</NButton>
    </div>
  </div>
</template>

<style scoped>
.version-history {
  padding: 16px;
}

.timeline {
  position: relative;
}

.timeline-item {
  display: flex;
  gap: 16px;
  padding-bottom: 24px;
  position: relative;
}

.timeline-item:last-child {
  padding-bottom: 0;
}

.timeline-item.latest .timeline-content {
  background: linear-gradient(135deg, #f8f9ff 0%, #f0f2ff 100%);
  border-color: #667eea;
}

.timeline-marker {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 20px;
  flex-shrink: 0;
}

.marker-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #ddd;
  border: 2px solid #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.marker-dot.latest-dot {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  width: 16px;
  height: 16px;
}

.marker-line {
  flex: 1;
  width: 2px;
  background: var(--hover-bg-color);
  margin-top: 8px;
}

.timeline-content {
  flex: 1;
  background: var(--hover-bg-color);
  border-radius: 12px;
  padding: 16px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.timeline-content:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.version-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.version-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.version-time {
  font-size: 13px;
  color: var(--text-2);
}

.version-editor {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.editor-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.version-summary {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
}

.version-stats {
  display: flex;
  gap: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.load-more {
  text-align: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px dashed var(--line-color);
}
</style>

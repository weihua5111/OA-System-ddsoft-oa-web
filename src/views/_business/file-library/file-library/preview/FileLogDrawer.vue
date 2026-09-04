<script setup lang="tsx">
/**
 * 文件操作日志抽屉组件
 */
import { computed } from 'vue';
import { NTimeline, NTimelineItem, NTag, NEmpty, NIcon } from 'naive-ui';


defineOptions({
  name: 'FileLogDrawer'
});

interface LogFile {
  id: string | number;
  fileId: string | number;
  operationType: string;
  operatorName: string;
  operationTime: string;
  description?: string;
}

interface Props {
  /** 日志列表 */
  files: LogFile[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

/**
 * 操作类型映射
 */
const operationTypeMap: Record<string, { label: string; type: 'success' | 'info' | 'warning' | 'error' }> = {
  upload: { label: '上传', type: 'success' },
  download: { label: '下载', type: 'info' },
  delete: { label: '删除', type: 'error' },
  share: { label: '分享', type: 'warning' },
  rename: { label: '重命名', type: 'info' },
  move: { label: '移动', type: 'info' },
  copy: { label: '复制', type: 'info' },
  preview: { label: '预览', type: 'info' },
  collect: { label: '收藏', type: 'warning' },
  uncollect: { label: '取消收藏', type: 'info' },
  edit: { label: '编辑', type: 'success' }
};

/**
 * 获取操作类型标签
 */
function getOperationLabel(type: string): string {
  const item = operationTypeMap[type.toLowerCase()];
  return item?.label || type || '未知操作';
}

/**
 * 获取操作类型颜色
 */
function getOperationType(type: string): 'success' | 'info' | 'warning' | 'error' {
  const item = operationTypeMap[type.toLowerCase()];
  return item?.type || 'info';
}

/**
 * 格式化时间
 */
function formatTime(time: string): string {
  if (!time) return '';
  const date = new Date(time);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * 获取操作图标
 */
function getOperationIcon(type: string): string {
  const iconMap: Record<string, string> = {
    upload: 'material-symbols:cloud-upload',
    download: 'material-symbols:cloud-download',
    delete: 'material-symbols:delete',
    share: 'material-symbols:share',
    rename: 'material-symbols:edit',
    move: 'material-symbols:drive-file-move',
    copy: 'material-symbols:content-copy',
    preview: 'material-symbols:visibility',
    collect: 'material-symbols:favorite',
    uncollect: 'material-symbols:favorite-outline',
    edit: 'material-symbols:edit-square'
  };
  return iconMap[type.toLowerCase()] || 'material-symbols:history';
}

const logList = computed(() => {
  return props.files.map((file) => ({
    ...file,
    timeStr: formatTime(file.operationTime),
    typeLabel: getOperationLabel(file.operationType),
    typeColor: getOperationType(file.operationType),
    icon: getOperationIcon(file.operationType)
  }));
});
</script>

<template>
  <div class="file-log-drawer">
    <!-- 空状态 -->
    <NEmpty v-if="!logList || logList.length === 0" description="暂无操作记录">
      <template #icon>
        <NIcon size="48" aria-hidden="true">
          <icon-material-symbols:history />
        </NIcon>
      </template>
    </NEmpty>

    <!-- 日志列表 -->
    <NTimeline v-else placement="left">
      <NTimelineItem
        v-for="log in logList"
        :key="log.id"
        :type="log.typeColor"
        :content="log.typeLabel"
        :time="log.timeStr"
      >
        <template #header>
          <div class="log-header">
            <NIcon size="18" :class="`log-icon-${log.typeColor}`" aria-hidden="true">
              <component :is="log.icon" />
            </NIcon>
            <span class="log-type">{{ log.typeLabel }}</span>
            <NTag v-if="log.description" size="small" :type="log.typeColor">
              {{ log.description }}
            </NTag>
          </div>
        </template>
        <template #default>
          <div class="log-content">
            <div class="log-operator">
              <span class="label">操作人：</span>
              <span class="value">{{ log.operatorName || '未知' }}</span>
            </div>
            <div v-if="log.description" class="log-desc">
              <span class="label">备注：</span>
              <span class="value">{{ log.description }}</span>
            </div>
          </div>
        </template>
      </NTimelineItem>
    </NTimeline>
  </div>
</template>

<style scoped lang="scss">
.file-log-drawer {
  padding: 16px;

  .log-header {
    display: flex;
    align-items: center;
    gap: 8px;

    .log-icon-success {
      color: #18a058;
    }

    .log-icon-info {
      color: #2080f0;
    }

    .log-icon-warning {
      color: #f0ad4e;
    }

    .log-icon-error {
      color: #d03050;
    }

    .log-type {
      font-weight: 600;
      color: #333;
    }
  }

  .log-content {
    margin-top: 8px;
    padding-left: 26px;

    .log-operator,
    .log-desc {
      font-size: 13px;
      line-height: 1.8;
      color: #666;

      .label {
        color: #999;
      }

      .value {
        color: #333;
      }
    }
  }
}
</style>

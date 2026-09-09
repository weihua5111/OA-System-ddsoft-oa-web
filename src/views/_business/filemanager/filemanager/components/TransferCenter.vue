<script setup lang="ts">
/**
 * 传输中心：右下角悬浮的上传任务面板。
 *
 * 之所以不用内联面板：原先进度条与任务列表直接插在面包屑和文件列表之间，
 * 上传时整块内容被向下顶，列表高度反复变化（CLS），视觉上非常廉价。
 * 悬浮层把「传输」降级为常驻但不占位的后台反馈，同时支持折叠、跨目录保留。
 */
import { computed, ref } from 'vue';
import { NBadge, NButton, NIcon, NProgress, NScrollbar } from 'naive-ui';
import { ChevronDownOutline, ChevronUpOutline, CloudUploadOutline, TrashOutline } from '@vicons/ionicons5';
import type { UploadErrorType, UploadTask } from '@/utils/chunkedUpload';

interface Props {
  tasks: UploadTask[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'pause', id: string): void;
  (e: 'resume', id: string): void;
  (e: 'cancel', id: string): void;
  (e: 'retry', id: string): void; // 20260909-陈伟华：新增重试事件
  (e: 'clear'): void;
}>();

defineOptions({
  name: 'TransferCenter'
});

const minimized = ref(false);

/** 进行中的任务数，收起时用它做角标，避免用户以为传输丢了 */
const activeCount = computed(() => props.tasks.filter(t => t.status === 'uploading' || t.status === 'pending').length);

const hasDone = computed(() => props.tasks.some(t => t.status === 'completed' || t.status === 'error'));

function formatSize(bytes: number) {
  if (!bytes) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** 状态文案与进度条配色：错误态单独成色，成功态保持主色避免视觉噪音 */
function statusText(task: UploadTask) {
  if (task.status === 'completed') return task.isDuplicate ? '秒传完成' : '已完成';
  if (task.status === 'error') {
    // 20260909-陈伟华：根据错误类型提供更具体的错误提示
    const errorMessages: Record<UploadErrorType, string> = {
      [UploadErrorType.NETWORK_ERROR]: '网络失败',
      [UploadErrorType.TIMEOUT_ERROR]: '上传超时',
      [UploadErrorType.FILE_TOO_LARGE]: '文件过大',
      [UploadErrorType.SERVER_ERROR]: '服务器错误',
      [UploadErrorType.HASH_CALC_ERROR]: '校验失败',
      [UploadErrorType.PERMISSION_ERROR]: '权限不足',
      [UploadErrorType.UNKNOWN_ERROR]: '上传失败'
    };
    return task.errorType ? errorMessages[task.errorType] : task.errorMessage || '上传失败';
  }
  if (task.status === 'paused') return '已暂停';
  if (task.status === 'pending') return '排队中';
  return `${task.progress}%`;
}

function progressStatus(task: UploadTask) {
  if (task.status === 'error') return 'error' as const;
  if (task.status === 'completed') return 'success' as const;
  return 'default' as const;
}
</script>

<template>
  <div v-if="tasks.length > 0" class="transfer-center" :class="{ minimized }">
    <header class="transfer-header" @click="minimized = !minimized">
      <NIcon class="transfer-logo" :size="18">
        <CloudUploadOutline />
      </NIcon>
      <span class="transfer-title">
        传输中心
        <NBadge v-if="activeCount > 0" :value="activeCount" :max="99" class="transfer-badge" />
      </span>
      <span v-if="!minimized" class="transfer-count">{{ tasks.length }} 个任务</span>
      <div class="transfer-actions">
        <NButton
          v-if="!minimized && hasDone"
          quaternary
          circle
          size="tiny"
          title="清理已完成"
          @click.stop="emit('clear')"
        >
          <template #icon>
            <NIcon :size="14">
              <TrashOutline />
            </NIcon>
          </template>
        </NButton>
        <NButton
          quaternary
          circle
          size="tiny"
          :title="minimized ? '展开' : '收起'"
          @click.stop="minimized = !minimized"
        >
          <template #icon>
            <NIcon :size="14">
              <ChevronUpOutline v-if="!minimized" />
              <ChevronDownOutline v-else />
            </NIcon>
          </template>
        </NButton>
      </div>
    </header>

    <NScrollbar v-if="!minimized" class="transfer-body">
      <ul class="transfer-list">
        <li v-for="task in tasks" :key="task.id" class="transfer-item">
          <div class="transfer-item-main">
            <span class="transfer-name" :title="task.file.name">{{ task.file.name }}</span>
            <span class="transfer-meta">
              <span>{{ formatSize(task.uploadedSize) }} / {{ formatSize(task.totalSize) }}</span>
              <span v-if="task.status === 'uploading' && task.speed > 0">{{ formatSize(task.speed) }}/s</span>
              <span v-else-if="!task.isDuplicate && task.totalChunks > 1">
                {{ task.uploadedChunks }}/{{ task.totalChunks }} 分片
              </span>
              <span v-if="task.isDuplicate" class="transfer-flag">秒传</span>
            </span>
          </div>
          <NProgress
            class="transfer-progress"
            :percentage="task.progress"
            :status="progressStatus(task)"
            :height="4"
            :show-indicator="false"
          />
          <div class="transfer-item-foot">
            <span class="transfer-status" :class="task.status">{{ statusText(task) }}</span>
            <div class="transfer-item-ops">
              <NButton
                v-if="task.status === 'uploading' || task.status === 'pending'"
                text
                size="tiny"
                @click="emit('pause', task.id)"
              >
                暂停
              </NButton>
              <NButton v-if="task.status === 'paused'" text size="tiny" type="primary" @click="emit('resume', task.id)">
                继续
              </NButton>
              <!-- 20260909-陈伟华：失败任务提供重试按钮 -->
              <NButton v-if="task.status === 'error'" text size="tiny" type="primary" @click="emit('retry', task.id)">
                重试
              </NButton>
              <NButton
                v-if="task.status !== 'completed'"
                text
                size="tiny"
                type="error"
                @click="emit('cancel', task.id)"
              >
                取消
              </NButton>
              <NButton v-if="task.status === 'completed'" text size="tiny" @click="emit('clear')">清除</NButton>
            </div>
          </div>
        </li>
      </ul>
    </NScrollbar>
  </div>
</template>

<style scoped lang="scss">
.transfer-center {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2000;
  width: 340px;
  max-height: 60vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--n-border-color, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 12%);

  &.minimized {
    width: 200px;
    max-height: none;
  }
}

.transfer-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--n-border-color, rgba(0, 0, 0, 0.06));

  .minimized & {
    border-bottom: none;
  }
}

.transfer-logo {
  color: var(--n-primary-color);
}

.transfer-title {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 500;
}

.transfer-badge {
  margin-left: 6px;
}

.transfer-count {
  flex: 1;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.transfer-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.transfer-body {
  max-height: 46vh;
}

.transfer-list {
  margin: 0;
  padding: 4px 0;
  list-style: none;
}

.transfer-item {
  padding: 8px 12px;

  & + & {
    border-top: 1px solid var(--n-border-color, rgba(0, 0, 0, 0.04));
  }
}

.transfer-item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.transfer-name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.transfer-meta {
  display: flex;
  gap: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.transfer-flag {
  color: var(--n-primary-color);
}

.transfer-progress {
  margin: 6px 0 4px;
}

.transfer-item-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.transfer-status {
  font-size: 12px;
  color: var(--n-text-color-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.error {
    color: var(--n-error-color);
  }

  &.completed {
    color: var(--n-success-color, #18a058);
  }
}

.transfer-item-ops {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
</style>

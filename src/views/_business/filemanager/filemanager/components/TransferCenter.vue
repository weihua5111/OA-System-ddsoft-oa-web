<script setup lang="ts">
/**
 * 传输中心：右下角悬浮的上传任务面板。
 *
 * 之所以不用内联面板：原先进度条与任务列表直接插在面包屑和文件列表之间，
 * 上传时整块内容被向下顶，列表高度反复变化（CLS），视觉上非常廉价。
 * 悬浮层把「传输」降级为常驻但不占位的后台反馈，同时支持折叠、跨目录保留。
 */
import { computed, ref } from 'vue';
import { NBadge, NButton, NIcon, NProgress } from 'naive-ui';
import { ChevronDownOutline, ChevronUpOutline, CloudUploadOutline, TrashOutline } from '@vicons/ionicons5';
// 20261126-chenweihua：UploadErrorType 是枚举，statusText 里要用它的运行时值做错误文案映射，
// 不能放进 import type（类型导入编译后被擦除，渲染时抛 ReferenceError: UploadErrorType is not defined）
import { UploadErrorType, type UploadTask } from '@/utils/chunkedUpload';
import { formatSize as formatBytes } from '@/utils/format-size';
import { $t } from '@/locales';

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
  // 传输进度条空间紧凑，沿用 1 位小数；无体积时用 '-' 占位
  return formatBytes(bytes, { empty: '-', decimals: 1 });
}

/** 状态文案与进度条配色：错误态单独成色，成功态保持主色避免视觉噪音 */
function statusText(task: UploadTask) {
  if (task.status === 'completed') {
    return task.isDuplicate ? $t('filemanager.transfer.instantUploadDone') : $t('filemanager.transfer.completed');
  }
  if (task.status === 'error') {
    // 20260909-陈伟华：根据错误类型提供更具体的错误提示
    const errorMessages: Record<UploadErrorType, string> = {
      [UploadErrorType.NETWORK_ERROR]: $t('filemanager.transfer.error.network'),
      [UploadErrorType.TIMEOUT_ERROR]: $t('filemanager.transfer.error.timeout'),
      [UploadErrorType.FILE_TOO_LARGE]: $t('filemanager.transfer.error.fileTooLarge'),
      [UploadErrorType.SERVER_ERROR]: $t('filemanager.transfer.error.server'),
      [UploadErrorType.HASH_CALC_ERROR]: $t('filemanager.transfer.error.hashCalc'),
      [UploadErrorType.PERMISSION_ERROR]: $t('filemanager.transfer.error.permission'),
      [UploadErrorType.UNKNOWN_ERROR]: $t('filemanager.transfer.error.unknown')
    };
    return task.errorType
      ? errorMessages[task.errorType]
      : task.errorMessage || $t('filemanager.transfer.error.unknown');
  }
  if (task.status === 'paused') return $t('filemanager.transfer.paused');
  if (task.status === 'pending') return $t('filemanager.transfer.queuing');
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
        {{ $t('filemanager.transfer.title') }}
        <NBadge v-if="activeCount > 0" :value="activeCount" :max="99" class="transfer-badge" />
      </span>
      <span v-if="!minimized" class="transfer-count">
        {{ $t('filemanager.transfer.taskCount', { n: tasks.length }) }}
      </span>
      <div class="transfer-actions">
        <NButton
          v-if="!minimized && hasDone"
          quaternary
          circle
          size="tiny"
          :title="$t('filemanager.transfer.clearCompleted')"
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
          :title="minimized ? $t('common.ariaLabel.expand') : $t('common.ariaLabel.collapse')"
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

    <!--
      20261111-chenweihua：改用原生滚动容器。NScrollbar 的根节点是 height:100%，
      而外层 .transfer-center 只有 max-height（高度随内容自适应），百分比高度无处可依，
      内容一多就整块被 overflow:hidden 裁掉且拖不动。原生 overflow-y:auto 由元素自身
      钳制高度，任务再多也能滚到底。
    -->
    <div v-if="!minimized" class="transfer-body">
      <ul class="transfer-list">
        <li v-for="task in tasks" :key="task.id" class="transfer-item">
          <div class="transfer-item-main">
            <span class="transfer-name" :title="task.file.name">{{ task.file.name }}</span>
            <span class="transfer-meta">
              <span>{{ formatSize(task.uploadedSize) }} / {{ formatSize(task.totalSize) }}</span>
              <span v-if="task.status === 'uploading' && task.speed > 0">{{ formatSize(task.speed) }}/s</span>
              <span v-else-if="!task.isDuplicate && task.totalChunks > 1">
                {{ task.uploadedChunks }}/{{ task.totalChunks }} {{ $t('filemanager.transfer.chunks') }}
              </span>
              <span v-if="task.isDuplicate" class="transfer-flag">{{ $t('filemanager.transfer.instantUpload') }}</span>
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
                {{ $t('filemanager.transfer.pause') }}
              </NButton>
              <NButton v-if="task.status === 'paused'" text size="tiny" type="primary" @click="emit('resume', task.id)">
                {{ $t('filemanager.transfer.resume') }}
              </NButton>
              <!-- 20260909-陈伟华：失败任务提供重试按钮 -->
              <NButton v-if="task.status === 'error'" text size="tiny" type="primary" @click="emit('retry', task.id)">
                {{ $t('filemanager.transfer.retry') }}
              </NButton>
              <NButton
                v-if="task.status !== 'completed'"
                text
                size="tiny"
                type="error"
                @click="emit('cancel', task.id)"
              >
                {{ $t('common.cancel') }}
              </NButton>
              <NButton v-if="task.status === 'completed'" text size="tiny" @click="emit('clear')">
                {{ $t('common.clear') }}
              </NButton>
            </div>
          </div>
        </li>
      </ul>
    </div>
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
  border: 1px solid var(--fm-line-alpha);
  border-radius: 12px;
  box-shadow: var(--fm-shadow-panel);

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
  border-bottom: 1px solid var(--fm-line-alpha-soft);

  .minimized & {
    border-bottom: none;
  }
}

.transfer-logo {
  color: var(--fm-primary-inherit);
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
  color: var(--fm-text-inherit-muted);
}

.transfer-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.transfer-body {
  // 面板整体已被 .transfer-center 的 max-height 限制，这里作为 flex 子项吃掉剩余空间；
  // min-height: 0 是关键 —— 默认 min-height:auto 会让它撑到内容高度，滚动条失效
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.transfer-list {
  margin: 0;
  padding: 4px 0;
  list-style: none;
}

.transfer-item {
  padding: 8px 12px;

  & + & {
    border-top: 1px solid var(--fm-line-alpha-faint);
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
  color: var(--fm-text-inherit-muted);
}

.transfer-flag {
  color: var(--fm-primary-inherit);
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
  color: var(--fm-text-inherit-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.error {
    color: var(--fm-error-inherit);
  }

  &.completed {
    color: var(--fm-success);
  }
}

.transfer-item-ops {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
</style>

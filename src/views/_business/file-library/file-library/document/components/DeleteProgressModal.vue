<script setup lang="ts">
/**
 * 删除进度弹窗组件
 * 【对齐旧tr 旧tr/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】
 */
import { computed } from 'vue';
import { NButton, NProgress, NResult } from 'naive-ui';

interface Props {
  visible: boolean;
  totalCount: number;
  deletedCount: number;
  failedCount: number;
  isCompleted: boolean;
  hasError: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  totalCount: 0,
  deletedCount: 0,
  failedCount: 0,
  isCompleted: false,
  hasError: false
});

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const progressPercent = computed(() => {
  if (props.totalCount === 0) return 0;
  return Math.round(((props.deletedCount + props.failedCount) / props.totalCount) * 100);
});

const statusText = computed(() => {
  if (!props.isCompleted) {
    return '正在删除...';
  }
  if (props.hasError) {
    return '删除完成（部分失败）';
  }
  return '删除完成';
});

const statusType = computed(() => {
  if (!props.isCompleted) return 'info';
  if (props.hasError) return 'warning';
  return 'success';
});

function handleClose() {
  emit('close');
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="删除进度"
    :style="{ width: '420px' }"
    :mask-closable="false"
    :closable="isCompleted"
    @close="handleClose"
  >
    <NSpace vertical :size="24">
      <div class="progress-info">
        <div class="info-row">
          <span class="label">总数量：</span>
          <span class="value">{{ totalCount }} 个</span>
        </div>
        <div class="info-row">
          <span class="label">已删除：</span>
          <span class="value success">{{ deletedCount }} 个</span>
        </div>
        <div v-if="failedCount > 0" class="info-row">
          <span class="label">失败：</span>
          <span class="value error">{{ failedCount }} 个</span>
        </div>
      </div>

      <NProgress
        v-if="!isCompleted"
        type="line"
        :percentage="progressPercent"
        :status="statusType"
        :processing="true"
        :show-indicator="true"
        :height="20"
      />

      <NResult
        v-if="isCompleted"
        :status="hasError ? 'warning' : 'success'"
        :title="statusText"
        :description="`成功删除 ${deletedCount} 个文件${failedCount > 0 ? `，${failedCount} 个文件删除失败` : ''}`"
      />
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton v-if="isCompleted" type="primary" @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.progress-info {
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;

  .label {
    color: #666;
    font-size: 14px;
  }

  .value {
    font-size: 14px;
    font-weight: 500;

    &.success {
      color: #18a058;
    }

    &.error {
      color: #d03050;
    }
  }
}
</style>

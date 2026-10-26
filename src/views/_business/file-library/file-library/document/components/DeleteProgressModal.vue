<script setup lang="ts">
/**
 * 删除进度弹窗组件
 * 【对齐旧tr 旧tr/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】
 */
import { computed } from 'vue';
import { NButton, NProgress, NResult } from 'naive-ui';
import { $t } from '@/locales';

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
    return $t('fileLibrary.deleteProgress.deleting');
  }
  if (props.hasError) {
    return $t('fileLibrary.deleteProgress.completedPartial');
  }
  return $t('fileLibrary.deleteProgress.completed');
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
    :title="$t('fileLibrary.deleteProgress.title')"
    :style="{ width: '420px' }"
    :mask-closable="false"
    :closable="isCompleted"
    @close="handleClose"
  >
    <NSpace vertical :size="24">
      <div class="progress-info">
        <div class="info-row">
          <span class="label">{{ $t('fileLibrary.deleteProgress.totalCount') }}</span>
          <span class="value">{{ $t('fileLibrary.deleteProgress.countUnit', { n: totalCount }) }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{ $t('fileLibrary.deleteProgress.deletedCount') }}</span>
          <span class="value success">{{ $t('fileLibrary.deleteProgress.countUnit', { n: deletedCount }) }}</span>
        </div>
        <div v-if="failedCount > 0" class="info-row">
          <span class="label">{{ $t('fileLibrary.deleteProgress.failedCount') }}</span>
          <span class="value error">{{ $t('fileLibrary.deleteProgress.countUnit', { n: failedCount }) }}</span>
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
        :description="
          failedCount > 0
            ? $t('fileLibrary.deleteProgress.summaryWithFailure', { deleted: deletedCount, failed: failedCount })
            : $t('fileLibrary.deleteProgress.summary', { deleted: deletedCount })
        "
      />
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton v-if="isCompleted" type="primary" @click="handleClose">{{ $t('common.close') }}</NButton>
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

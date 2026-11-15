<script setup lang="ts">
/**
 * 网格设置组件
 * 网格列数、描述显示配置
 */
import { NInputNumber, NSpace, NSwitch } from 'naive-ui';
import { $t } from '@/locales';

const props = defineProps<{
  gridColumns: number;
  showDescription: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:gridColumns', value: number): void;
  (e: 'update:showDescription', value: boolean): void;
}>();

function updateGridColumns(value: number | null) {
  if (value !== null && value > 0) {
    emit('update:gridColumns', value);
  }
}

function updateShowDescription(value: boolean) {
  emit('update:showDescription', value);
}
</script>

<template>
  <div class="grid-settings">
    <NSpace vertical :size="12">
      <div class="setting-item">
        <span class="setting-label">{{ $t('portal.carousel.gridColumns') }}</span>
        <NInputNumber
          :value="gridColumns"
          :min="1"
          :max="10"
          size="small"
          style="width: 120px"
          @update:value="updateGridColumns"
        />
      </div>

      <div class="setting-item">
        <span class="setting-label">{{ $t('portal.carousel.showDescription') }}</span>
        <NSwitch :value="showDescription" @update:value="updateShowDescription" />
      </div>
    </NSpace>
  </div>
</template>

<style scoped>
.grid-settings {
  width: 100%;
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0;
}

.setting-label {
  font-size: 14px;
  color: var(--text-2);
}
</style>

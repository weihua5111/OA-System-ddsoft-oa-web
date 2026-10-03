<script setup lang="ts">
import { reactive, watch } from 'vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { DEFAULT_NOTICE_COLUMNS, noticeColumnOptions, useCarouselOptions } from '../workbenchShared';

// 信息栏目配置：管理「顶部轮播图绑定 + 展示栏目多选」
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>();

const { options, loading, load } = useCarouselOptions();
load();

const form = reactive<{ noticeCarouselId: number | string | null; noticeColumns: string[] }>({
  noticeCarouselId: props.modelValue.noticeCarouselId ?? null,
  noticeColumns: props.modelValue.noticeColumns?.length ? props.modelValue.noticeColumns : [...DEFAULT_NOTICE_COLUMNS]
});

watch(
  () => [props.modelValue.noticeCarouselId, props.modelValue.noticeColumns] as const,
  ([cid, cols]) => {
    form.noticeCarouselId = cid ?? null;
    form.noticeColumns = cols?.length ? [...cols] : [...DEFAULT_NOTICE_COLUMNS];
  }
);

function emitAll() {
  emit('update:modelValue', {
    ...props.modelValue,
    noticeCarouselId: form.noticeCarouselId,
    noticeColumns: [...form.noticeColumns]
  });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">顶部轮播图：</span>
      <ElSelect
        v-model="noticeCarouselId"
        :loading="loading"
        clearable
        filterable
        placeholder="选择轮播图（不选则默认渐变）"
        style="min-width: 260px"
        @change="emitAll"
      >
        <ElOption v-for="opt in options" :key="opt.value" :label="opt.label" :value="opt.value" />
      </ElSelect>
      <ElButton size="small" :loading="loading" @click="load">刷新</ElButton>
    </div>
    <div class="config-row">
      <span class="config-label">信息栏目：</span>
      <ElSelect
        v-model="noticeColumns"
        multiple
        filterable
        placeholder="选择展示的栏目"
        style="min-width: 260px"
        @change="emitAll"
      >
        <ElOption v-for="opt in noticeColumnOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </ElSelect>
    </div>
    <p class="config-tip">「信息栏目」决定卡片顶部展示的 tab 分类（通知公告 / 重要信息）。</p>
  </div>
</template>

<style scoped>
.config-panel {
  padding: 8px 0;
}
.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.config-label {
  font-size: 14px;
  color: #666;
  white-space: nowrap;
}
.config-tip {
  font-size: 12px;
  color: #999;
  margin: 0;
}
</style>

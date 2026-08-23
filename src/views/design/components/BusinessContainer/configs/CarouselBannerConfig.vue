<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">轮播图：</span>
      <el-select
        v-model="form.carouselId"
        :loading="loading"
        clearable
        filterable
        placeholder="选择轮播图（不选则默认渐变）"
        style="min-width: 260px"
        @change="emitAll"
      >
        <el-option
          v-for="opt in options"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
        />
      </el-select>
      <el-button size="small" :loading="loading" @click="load">刷新</el-button>
    </div>
    <p class="config-tip">选择工作台中用户看到的轮播图数据源，保存后即在工作台该卡片展示。</p>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer'
import { useCarouselOptions } from '../workbenchShared'

// 轮播横幅配置：仅管理「绑定轮播图」数据源
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>()

const { options, loading, load } = useCarouselOptions()
load()

const form = reactive<{ carouselId: number | string | null }>({
  carouselId: props.modelValue.carouselId ?? null
})

watch(() => props.modelValue.carouselId, v => { form.carouselId = v ?? null })

function emitAll() {
  emit('update:modelValue', { ...props.modelValue, carouselId: form.carouselId })
}
</script>

<style scoped>
.config-panel { padding: 8px 0; }
.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.config-label { font-size: 14px; color: #666; white-space: nowrap; }
.config-tip { font-size: 12px; color: #999; margin: 0; }
</style>
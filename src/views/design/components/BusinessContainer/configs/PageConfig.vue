<template>
  <div class="page-config">
    <div class="config-group">
      <div class="config-content">
        <el-input 
          v-model="primaryUrl" 
          placeholder="请输入URL (如:https://www.example.com)"
          class="flex-input"
          clearable
        >
          <template #prepend>URL</template>
        </el-input>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, watch } from 'vue'
import { PageConfig } from '@/views/design/types/businessContainer'

const props = defineProps<{
  modelValue: PageConfig
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: PageConfig): void
}>()

// 配置
const primaryUrl = ref('')

// 从父组件同步到本地状态
watch(
  () => props.modelValue,
  (val) => {
    if (val && val.primary) {
      const newUrl = val.primary.url || ''
      // 只有当URL真的不同时才更新，避免循环
      if (primaryUrl.value !== newUrl) {
        primaryUrl.value = newUrl
      }
    }
  },
  { deep: true, immediate: true }
)

// 同步到父组件
watch(primaryUrl, (val) => {
  // 构造更新数据
  const newValue = {
    primary: {
      mode: 'url' as const,
      url: val
    }
  }
  
  emit('update:modelValue', newValue)
}, { flush: 'post' })
</script>

<style lang="scss" scoped>
.page-config {
  padding: 8px 0;
}

.config-group {
  margin-bottom: 16px;
}

.config-content {
  display: flex;
  align-items: center;
}

.flex-input {
  width: 100%;
}
</style>

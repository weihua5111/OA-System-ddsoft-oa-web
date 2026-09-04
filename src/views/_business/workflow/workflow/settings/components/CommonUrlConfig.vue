<template>
  <n-form label-placement="left" label-width="80">
    <n-form-item label="目标URL">
      <n-input
        :value="modelValue"
        placeholder="请输入链接地址，如: http://www.baidu.com"
        style="width: 650px"
        @update:value="$emit('update:modelValue', $event)"
      />
    </n-form-item>
  </n-form>
</template>

<script setup lang="ts">
import { NForm, NFormItem, NInput } from 'naive-ui';



defineProps<{
  modelValue: string
}>()

defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()
</script>

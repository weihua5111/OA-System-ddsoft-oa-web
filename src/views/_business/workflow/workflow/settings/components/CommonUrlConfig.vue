<script setup lang="ts">
import { NForm, NFormItem, NInput } from 'naive-ui';

defineProps<{
  modelValue: string;
}>();

defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();
</script>

<template>
  <NForm label-placement="left" label-width="80">
    <NFormItem label="目标URL">
      <NInput
        :value="modelValue"
        placeholder="请输入链接地址，如: http://www.baidu.com"
        style="width: 650px"
        @update:value="$emit('update:modelValue', $event)"
      />
    </NFormItem>
  </NForm>
</template>

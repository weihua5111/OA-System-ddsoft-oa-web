<script setup lang="ts">
/**
 * 用户选择器（Mock 环境内置用户，后续可替换为项目 UserSelector 组件）
 */
import { computed } from 'vue';
import { NSelect } from 'naive-ui';
import { mockUsers } from '@/views/collab-task/mock/data';

const props = withDefaults(
  defineProps<{
    value?: string | string[] | null;
    multiple?: boolean;
    placeholder?: string;
    size?: 'small' | 'medium' | 'large';
  }>(),
  { multiple: false, placeholder: '请选择用户', size: 'medium' }
);

const emit = defineEmits<{ (e: 'update:value', v: string | string[] | null): void }>();

/** 选项：部门分组展示 */
const options = computed(() =>
  [...new Set(mockUsers.map(u => u.deptName).filter(Boolean))].map(dept => ({
    type: 'group',
    label: dept,
    key: dept,
    children: mockUsers.filter(u => u.deptName === dept).map(u => ({ label: u.name, value: u.id }))
  }))
);
</script>

<template>
  <NSelect
    :value="value"
    :options="options"
    :multiple="multiple"
    :size="size"
    :placeholder="placeholder"
    :clearable="true"
    :filterable="true"
    @update:value="v => emit('update:value', v)"
  />
</template>

<script setup lang="ts">
/**
 * 会议室选择组件
 */
import { computed } from 'vue';
import { NSelect } from 'naive-ui';

import type { MeetingRoom } from '../../types';

const props = defineProps<{
  modelValue?: string;
  roomList: MeetingRoom[];
  placeholder?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

/** 会议室选项 */
const options = computed(() =>
  props.roomList.map(r => ({
    label: r.name,
    value: r.id
  }))
);
</script>

<template>
  <NSelect
    :value="modelValue"
    :options="options"
    :placeholder="placeholder || '请选择会议室'"
    @update:value="(val) => emit('update:modelValue', val)"
  />
</template>

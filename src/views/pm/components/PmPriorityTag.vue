<script setup lang="ts">
// 20261127-chenweihua：优先级标签 P0–P3
import { computed } from 'vue';

const props = defineProps<{ priority?: string }>();

const type = computed(() => {
  switch (props.priority) {
    case 'P0':
      return 'error';
    case 'P1':
      return 'warning';
    case 'P2':
      return 'info';
    default:
      return 'default';
  }
});
</script>

<template>
  <NTag size="small" :type="type" :bordered="false">{{ priority || 'P2' }}</NTag>
</template>

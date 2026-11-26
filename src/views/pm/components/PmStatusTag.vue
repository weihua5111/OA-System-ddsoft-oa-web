<script setup lang="ts">
// 20261127-chenweihua：状态标签——按四类别单一视觉编码（颜色），不叠加图标/底色双重编码
import { computed } from 'vue';

const props = defineProps<{ category?: string; name?: string }>();

const type = computed(() => {
  switch (props.category) {
    case 'doing':
      return 'info';
    case 'done':
      return 'success';
    case 'closed':
      return 'default';
    default:
      return 'warning';
  }
});
</script>

<template>
  <NTag size="small" :type="type" :bordered="false">{{ name || category || '待处理' }}</NTag>
</template>

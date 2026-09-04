<script setup lang="ts">
import { NAlert } from 'naive-ui';


defineOptions({ name: 'TableRowCheckAlert' });

interface Props {
  count: number;
}

defineProps<Props>();
</script>

<template>
  <NAlert v-if="count > 0" type="warning" class="mb-4">
    已选择 {{ count }} 项
  </NAlert>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}
</style>

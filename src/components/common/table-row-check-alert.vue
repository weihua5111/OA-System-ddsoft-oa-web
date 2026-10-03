<script setup lang="ts">
import { NAlert } from 'naive-ui';

defineProps<Props>();

defineOptions({ name: 'TableRowCheckAlert' });

interface Props {
  count: number;
}
</script>

<template>
  <NAlert v-if="count > 0" type="warning" class="mb-4">已选择 {{ count }} 项</NAlert>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}
</style>

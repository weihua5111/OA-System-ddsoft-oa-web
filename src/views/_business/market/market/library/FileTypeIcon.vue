<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  type?: string;
}>();

const typeLabel = computed(() => {
  const t = (props.type || 'x').toLowerCase();
  if (t === 'w' || t === 'docx' || t === 'doc') return 'W';
  if (t === 'p' || t === 'pptx' || t === 'ppt') return 'P';
  if (t === 'x' || t === 'xlsx' || t === 'xls') return 'X';
  return 'F';
});
</script>

<template>
  <span class="file-type-icon" :class="`file-${fileType || 'x'}`">
    <span class="file-text">{{ typeLabel }}</span>
  </span>
</template>

<style scoped>
.file-type-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 20px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
}

.file-w {
  background: #4e80fd;
}
.file-p {
  background: #4caf50;
}
.file-x {
  background: #ff9800;
}
.file-f {
  background: #999;
}
</style>

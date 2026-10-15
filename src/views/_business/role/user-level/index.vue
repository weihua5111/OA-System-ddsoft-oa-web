<script setup lang="ts">
import UserControl from '../role/components/UserControl.vue';

defineOptions({ name: 'UserLevelPage' });
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <UserControl />
  </div>
</template>

<style scoped></style>

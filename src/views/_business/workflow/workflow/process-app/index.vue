<template>
  <div class="process-app-container">
    <ProcessAppHome />
  </div>
</template>

<script setup lang="ts">
import ProcessAppHome from './Home/index.vue';
</script>

<style scoped lang="scss">
.process-app-container {
  width: 100%;
  min-height: calc(100vh - 120px);
  background: #f5f7fa;
  padding: 20px;
}
</style>

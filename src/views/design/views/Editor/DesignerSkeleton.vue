<script setup lang="ts">
defineOptions({
  name: 'DesignerSkeleton'
});
</script>

<template>
  <div class="designer-skeleton">
    <div class="skeleton-header">
      <div class="skeleton-logo"></div>
      <div class="skeleton-menu"></div>
    </div>
    <div class="skeleton-body">
      <div class="skeleton-sidebar">
        <div v-for="i in 5" :key="i" class="skeleton-block"></div>
      </div>
      <div class="skeleton-content">
        <div class="skeleton-canvas"></div>
        <div class="skeleton-panels">
          <div class="skeleton-panel skeleton-left"></div>
          <div class="skeleton-panel skeleton-right"></div>
        </div>
      </div>
    </div>
    <div class="skeleton-footer">
      <div class="skeleton-text"></div>
    </div>
  </div>
</template>

<style scoped>
.designer-skeleton {
  width: 100%;
  height: 100%;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.skeleton-header {
  height: 60px;
  background: #fff;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  padding: 0 20px;
  gap: 20px;
}

.skeleton-logo {
  width: 120px;
  height: 32px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
  border-radius: 4px;
}

.skeleton-menu {
  flex: 1;
  height: 32px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
  border-radius: 4px;
}

.skeleton-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.skeleton-sidebar {
  width: 280px;
  background: #fff;
  border-right: 1px solid #e0e0e0;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skeleton-block {
  height: 40px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
  border-radius: 4px;
}

.skeleton-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 20px;
  gap: 20px;
}

.skeleton-canvas {
  flex: 1;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
  border-radius: 8px;
  min-height: 400px;
}

.skeleton-panels {
  display: flex;
  gap: 20px;
  height: 300px;
}

.skeleton-panel {
  flex: 1;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
  border-radius: 8px;
}

.skeleton-left {
  width: 280px;
}

.skeleton-right {
  flex: 1;
}

.skeleton-footer {
  height: 40px;
  background: #fff;
  border-top: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 20px;
}

.skeleton-text {
  width: 200px;
  height: 16px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
  border-radius: 4px;
}

@keyframes skeleton-loading {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>

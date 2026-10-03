<script setup lang="ts">
import { ref } from 'vue';

const userInfo = ref({
  name: '王芳',
  department: '技术研发部',
  avatar:
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2367c23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">王</text></svg>'
});

const statItems = ref([
  { value: 15, label: '待办' },
  { value: 8, label: '在办' },
  { value: 42, label: '已完成' }
]);
</script>

<template>
  <div class="user-info-three-viewer">
    <div class="user-bar">
      <div class="user-left">
        <ElAvatar :size="40" :src="userInfo.avatar" />
        <div class="user-info">
          <div class="user-name">{{ userInfo.name }}</div>
          <div class="user-dept">{{ userInfo.department }}</div>
        </div>
      </div>
      <div class="user-right">
        <div v-for="item in statItems" :key="item.label" class="stat-item">
          <div class="stat-value">{{ item.value }}</div>
          <div class="stat-label">{{ item.label }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.user-info-three-viewer {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
  overflow: hidden;
}
.user-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
}
.user-left {
  display: flex;
  gap: 12px;
  align-items: center;
}
.user-info {
  color: #fff;
}
.user-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 2px;
}
.user-dept {
  font-size: 12px;
  opacity: 0.9;
}
.user-right {
  display: flex;
  gap: 20px;
}
.stat-item {
  text-align: center;
  color: #fff;
}
.stat-value {
  font-size: 20px;
  font-weight: 700;
}
.stat-label {
  font-size: 11px;
  opacity: 0.85;
}
</style>

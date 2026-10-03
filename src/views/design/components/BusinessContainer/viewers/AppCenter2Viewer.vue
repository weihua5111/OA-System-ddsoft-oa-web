<script setup></script>

<template>
  <div class="app-center">
    <div class="placeholder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
      <p>应用中心</p>
      <span>功能开发中...</span>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
.app-center {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(135deg, #1a2a6c 0%, #2d5bff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.placeholder {
  text-align: center;
  color: rgba(255, 255, 255, 0.9);
}
.placeholder svg {
  margin-bottom: 16px;
  opacity: 0.6;
}
.placeholder p {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 6px;
}
.placeholder span {
  font-size: 13px;
  opacity: 0.6;
}
</style>

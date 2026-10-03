<script setup></script>

<template>
  <div class="home-template">
    <div class="placeholder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
      <p>主页模板</p>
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
.home-template {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(135deg, #165dff 0%, #4080ff 100%);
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

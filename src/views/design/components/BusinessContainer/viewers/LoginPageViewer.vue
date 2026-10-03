<script setup></script>

<template>
  <div class="login-page">
    <div class="placeholder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
        <polyline points="10 17 15 12 10 7" />
        <line x1="15" y1="12" x2="3" y2="12" />
      </svg>
      <p>登录页面</p>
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
.login-page {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(135deg, #1890ff 0%, #70b8ff 100%);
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

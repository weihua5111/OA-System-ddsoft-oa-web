<template>
  <div class="empty-placeholder" :class="size">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" class="empty-icon">
      <!-- 文档/列表图标 -->
      <rect x="12" y="8" width="40" height="48" rx="4" fill="#f0f0f0" stroke="#d9d9d9" stroke-width="2"/>
      <!-- 顶部线条 -->
      <line x1="20" y1="20" x2="44" y2="20" stroke="#bfbfbf" stroke-width="2" stroke-linecap="round"/>
      <!-- 中间线条 -->
      <line x1="20" y1="28" x2="36" y2="28" stroke="#d9d9d9" stroke-width="2" stroke-linecap="round"/>
      <line x1="20" y1="36" x2="40" y2="36" stroke="#d9d9d9" stroke-width="2" stroke-linecap="round"/>
      <line x1="20" y1="44" x2="32" y2="44" stroke="#d9d9d9" stroke-width="2" stroke-linecap="round"/>
    </svg>
    <p v-if="text" class="empty-text">{{ text }}</p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  text?: string
  size?: 'small' | 'large'
}>()
</script>

<style scoped lang="scss">
.empty-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: rgb(var(--container-bg-color));

  &.small {
    padding: 16px 8px;
    
    .empty-icon {
      width: 40px;
      height: 40px;
    }
    
    .empty-text {
      font-size: 12px;
    }
  }

  .empty-icon {
    width: 56px;
    height: 56px;
    margin-bottom: 8px;
    opacity: 0.7;
  }

  .empty-text {
    margin: 0;
    font-size: 13px;
    color: var(--text-3);
    text-align: center;
  }
}
</style>

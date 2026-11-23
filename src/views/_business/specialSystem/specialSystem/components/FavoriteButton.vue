<script setup lang="ts">
/**
 * 收藏按钮组件
 * 支持收藏/取消收藏状态切换
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import { NIcon } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

const emit = defineEmits<{
  toggle: [];
}>();

defineOptions({ name: 'FavoriteButton' });

interface Props {
  collected: boolean;
  loading?: boolean;
}

function handleClick() {
  if (!props.loading) {
    emit('toggle');
  }
}
</script>

<template>
  <div
    class="favorite-btn"
    :class="{ 'is-active': collected, 'is-loading': loading }"
    :title="collected ? '取消收藏' : '收藏'"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <div class="favorite-icon">
      <img v-if="collected" src="/images/specialSystem/star.svg" alt="已收藏" class="star-icon filled" />
      <img v-else src="/images/specialSystem/star-outline.svg" alt="未收藏" class="star-icon outline" />
    </div>
    <span class="favorite-label">{{ collected ? '已收藏' : '收藏' }}</span>
    <div v-if="loading" class="loading-spinner"></div>
  </div>
</template>

<style scoped>
.favorite-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
  position: relative;
}

.favorite-btn:hover {
  background: var(--hover-bg-color);
  color: #667eea;
}

.favorite-btn.is-active {
  color: #ed6a6a;
}

.favorite-btn.is-active:hover {
  color: #ed6a6a;
}

.favorite-btn.is-loading {
  pointer-events: none;
  opacity: 0.7;
}

.favorite-icon {
  width: 24px;
  height: 24px;
}

.star-icon {
  width: 100%;
  height: 100%;
}

.favorite-label {
  font-size: 12px;
}

.loading-spinner {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  width: 16px;
  height: 16px;
  border: 2px solid #f3f3f3;
  border-top: 2px solid #667eea;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  0% {
    transform: translateX(-50%) rotate(0deg);
  }
  100% {
    transform: translateX(-50%) rotate(360deg);
  }
}
</style>

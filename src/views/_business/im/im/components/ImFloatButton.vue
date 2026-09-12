<script setup lang="ts">
/**
 * FlowEngine IM 悬浮球组件
 * 对齐j前端样式: 白色圆形固定右侧中央, 带头像徽章/消息图标
 */
import { computed, ref } from 'vue';
import { NIcon } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { resolveImStaticUrl } from '../utils/media-url';

const emit = defineEmits<{
  (e: 'click'): void;
}>();

const authStore = useAuthStore();
const systemDesignStore = useSystemDesignStore();

// 未读数 - 直接使用 Pinia store
const unreadCount = computed(() => {
  return systemDesignStore.imBadgeSum || systemDesignStore.totalUnread || 0;
});

// 消息列表 - 直接使用 Pinia store
const imMsgObj = computed(() => {
  const messageList = systemDesignStore.messageList || [];
  const newArr = messageList.filter((item: any) => item.badge);
  return newArr[0] || {};
});

// 头像地址
const avatarUrl = computed(() => {
  if (imMsgObj.value?.avatar) {
    return resolveImStaticUrl(imMsgObj.value.avatar);
  }
  return authStore.userInfo?.avatar || '';
});

// 头像加载失败
const avatarError = ref(false);
function onAvatarError() {
  avatarError.value = true;
}

// 是否显示头像模式（有未读消息）
const showAvatar = computed(() => {
  return unreadCount.value > 0 && avatarUrl.value && !avatarError.value;
});

// 点击事件
function handleClick() {
  emit('click');
}
</script>

<template>
  <div
    class="im-box"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <!-- 有未读消息且有头像时显示头像+徽章 -->
    <div v-if="showAvatar" class="im-avatar-wrapper">
      <div class="im-badge">
        <span class="badge-count">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
      </div>
      <img :src="avatarUrl" class="im-avatar twinkle" alt="avatar" @error="onAvatarError" />
    </div>
    <!-- 无未读时显示固定图标 -->
    <svg
      class="im-icon"
      style="color: rgb(var(--primary-color))"
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      xmlns:xlink="http://www.w3.org/1999/xlink"
    >
      <path
        d="M900.32 909.62c-14.668 9.906 8.32 106.111-8.217 113.56-21.018 9.473-82.074-70.553-105.472-65.612-22.605 4.787-46.208 7.347-70.451 7.347-78.413 0-149.965-26.547-204.314-70.195 0 0 405.018-48.077 465.818-355.277 10.06-50.816 46.336 93.03 46.336 146.995 0 91.341-48.615 172.39-123.7 223.181z m-416.563-48.334c-32.41 0-64.051-2.841-94.669-8.243-32.69-5.76-139.212 110.234-169.19 98.919-32.23-12.186 1.74-159.284-15.846-169.908C75.462 704.282 0.02 575.693 0.02 430.644 0.02 192.793 216.596 0 483.757 0 750.893 0 967.47 192.794 967.47 430.643S750.893 861.286 483.757 861.286z m-219.34-479.692c-31.156 0-56.397 26.163-56.397 58.393 0 32.256 25.241 58.42 56.396 58.42 31.156 0 56.397-26.164 56.397-58.42 0-32.23-25.241-58.393-56.397-58.393z m225.203 0c-31.36 0-56.807 26.163-56.807 58.393 0 32.256 25.447 58.42 56.807 58.42 31.36 0 56.806-26.164 56.806-58.42 0-32.23-25.446-58.393-56.806-58.393z m213.606 0c-31.386 0-56.806 26.163-56.806 58.393 0 32.256 25.42 58.42 56.806 58.42 31.36 0 56.78-26.164 56.78-58.42 0-32.23-25.42-58.393-56.78-58.393z"
        fill="currentColor"
      />
    </svg>
  </div>
</template>

<style scoped>
.im-box {
  z-index: 1000;
  position: fixed;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  text-decoration: none;
  box-shadow: 8px 8px 20px rgba(55, 99, 170, 0.3);
  user-select: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.im-avatar-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.im-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: #ee4d47;
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  z-index: 1;
}

.badge-count {
  display: inline-block;
}

.im-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
}

.im-icon {
  width: 24px;
  height: 24px;
  color: rgb(var(--primary-color));
  fill: rgb(var(--primary-color));
}

/* im头像闪烁 - 与j前端保持一致 */
@keyframes twinkle {
  from {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
  to {
    opacity: 1;
  }
}

.twinkle {
  animation: twinkle 1s infinite;
}
</style>

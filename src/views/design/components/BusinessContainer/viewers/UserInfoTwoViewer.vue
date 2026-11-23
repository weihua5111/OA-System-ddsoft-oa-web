<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Bell, Check, Clock, Document, Folder, Star } from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

interface QuickItem {
  id: number;
  label: string;
  icon: string;
  bgColor: string;
  count: number;
}

const userInfo = {
  name: '李华',
  avatar:
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23764ba2"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">李</text></svg>'
};

const currentTime = ref('');
const currentDate = ref('');

interface ReactiveUserInfo {
  name: string;
  avatar: string;
}

function reactive<T extends object>(obj: T): T {
  return obj;
}

const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
});

const quickItems = ref<QuickItem[]>([
  { id: 1, label: '发起申请', icon: 'Document', bgColor: '#1890ff', count: 0 },
  { id: 2, label: '待办任务', icon: 'Check', bgColor: '#52c41a', count: 8 },
  { id: 3, label: '我的流程', icon: 'Clock', bgColor: '#faad14', count: 3 },
  { id: 4, label: '我的收藏', icon: 'Star', bgColor: '#f5222d', count: 0 },
  { id: 5, label: '文件管理', icon: 'Folder', bgColor: '#722ed1', count: 0 },
  { id: 6, label: '消息通知', icon: 'Bell', bgColor: '#eb2f96', count: 12 }
]);

let timer: ReturnType<typeof setInterval> | null = null;

const updateTime = () => {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  currentDate.value = now.toLocaleDateString('zh-CN', { week: 'long', year: 'numeric', month: 'long', day: 'numeric' });
};

onMounted(() => {
  updateTime();
  timer = setInterval(updateTime, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

const handleClick = (item: QuickItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="user-info-two-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '快捷工作台' }}</span>
      <span class="time">{{ currentTime }}</span>
    </div>
    <div class="panel-content">
      <div class="gradient-bg">
        <div class="user-welcome">
          <ElAvatar :size="48" :src="userInfo.avatar" />
          <div class="welcome-text">
            <div class="greeting">{{ greeting }}，{{ userInfo.name }}！</div>
            <div class="date">{{ currentDate }}</div>
          </div>
        </div>
        <div class="weather-info">
          <span class="weather-icon">☀️</span>
          <span class="temperature">26°C</span>
        </div>
      </div>
      <div class="quick-grid">
        <div
          v-for="item in quickItems"
          :key="item.id"
          class="quick-item"
          role="button"
          tabindex="0"
          @click="handleClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="quick-icon" :style="{ background: item.bgColor }">
            <ElIcon :size="24"><component :is="item.icon" /></ElIcon>
          </div>
          <div class="quick-label">{{ item.label }}</div>
          <div v-if="item.count > 0" class="quick-count">{{ item.count }}</div>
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
.user-info-two-viewer {
  width: 100%;
  min-height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.time {
  font-size: 14px;
  color: #1890ff;
  font-weight: 500;
}
.panel-content {
  padding: 16px;
}
.gradient-bg {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  margin-bottom: 16px;
}
.user-welcome {
  display: flex;
  gap: 12px;
  align-items: center;
}
.welcome-text {
  color: #fff;
}
.greeting {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}
.date {
  font-size: 12px;
  opacity: 0.9;
}
.weather-info {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
}
.weather-icon {
  font-size: 28px;
}
.temperature {
  font-size: 20px;
  font-weight: 600;
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.quick-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.quick-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.quick-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  margin-bottom: 8px;
  color: #fff;
}
.quick-label {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
}
.quick-count {
  position: absolute;
  top: 8px;
  right: 8px;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  background: #f5222d;
  color: #fff;
  font-size: 11px;
  border-radius: 9px;
  padding: 0 5px;
}
</style>

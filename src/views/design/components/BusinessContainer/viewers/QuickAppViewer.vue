<script setup lang="ts">
import { ref } from 'vue';
import {
  Calendar,
  Camera,
  ChatDotRound,
  Document,
  Folder,
  Mail,
  Setting,
  ShoppingCart,
  Ticket,
  User,
  VideoCamera,
  Wallet
} from '@element-plus/icons-vue';

// 20260428-支持动态标题配置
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

interface AppItem {
  id: number;
  name: string;
  icon: string;
  bgColor: string;
}

const appList = ref<AppItem[]>([
  { id: 1, name: '公文审批', icon: 'Document', bgColor: '#1890ff' },
  { id: 2, name: '文件管理', icon: 'Folder', bgColor: '#52c41a' },
  { id: 3, name: '日程安排', icon: 'Calendar', bgColor: '#fa8c16' },
  { id: 4, name: '邮件收发', icon: 'Mail', bgColor: '#eb2f96' },
  { id: 5, name: '在线沟通', icon: 'ChatDotRound', bgColor: '#722ed1' },
  { id: 6, name: '系统设置', icon: 'Setting', bgColor: '#8c8c8c' },
  { id: 7, name: '个人中心', icon: 'User', bgColor: '#13c2c2' },
  { id: 8, name: '采购管理', icon: 'ShoppingCart', bgColor: '#f5222d' },
  { id: 9, name: '费用报销', icon: 'Wallet', bgColor: '#faad14' },
  { id: 10, name: '考勤打卡', icon: 'Ticket', bgColor: '#2f54d9' },
  { id: 11, name: '视频会议', icon: 'VideoCamera', bgColor: '#a0d911' },
  { id: 12, name: '拍照巡检', icon: 'Camera', bgColor: '#d9f7be' }
]);

const handleClick = (app: AppItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="quick-app-viewer">
    <!-- 20260428-支持动态标题配置：showBuiltinTitle 为 true 或 undefined(默认)时显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '快捷应用' }}</span>
      <span
        v-if="builtinMore?.enabled !== false"
        class="more"
        role="button"
        tabindex="0"
        @click="handleBuiltinMore"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        {{ builtinMore?.text || '更多' }}
        <i class="el-icon-arrow-right"></i>
      </span>
    </div>
    <div class="panel-content">
      <div class="app-grid">
        <div
          v-for="app in appList"
          :key="app.id"
          class="app-item"
          role="button"
          tabindex="0"
          @click="handleClick(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="app-icon" :style="{ background: app.bgColor }">
            <ElIcon :size="28"><component :is="app.icon" /></ElIcon>
          </div>
          <div class="app-name">{{ app.name }}</div>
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
.quick-app-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.more {
  font-size: 12px;
  color: #999;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
}
.more:hover {
  color: #1890ff;
}
.panel-content {
  padding: 16px;
}
.app-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition: all 0.3s;
}
.app-item:hover {
  transform: scale(1.05);
}
.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: 8px;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.app-name {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
}
</style>

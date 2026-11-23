<script setup lang="ts">
import { ref } from 'vue';
import { Calendar, ChatDotRound, Document, Folder, Mail, Wallet } from '@element-plus/icons-vue';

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

interface RecentApp {
  id: number;
  name: string;
  icon: string;
  bgColor: string;
  useTime: string;
  useCount: number;
  status: number;
}

const recentApps = ref<RecentApp[]>([
  { id: 1, name: '公文审批', icon: 'Document', bgColor: '#1890ff', useTime: '10分钟前', useCount: 156, status: 1 },
  { id: 2, name: '请假申请', icon: 'Calendar', bgColor: '#52c41a', useTime: '30分钟前', useCount: 89, status: 1 },
  { id: 3, name: '费用报销', icon: 'Wallet', bgColor: '#fa8c16', useTime: '1小时前', useCount: 67, status: 2 },
  { id: 4, name: '邮件收发', icon: 'Mail', bgColor: '#eb2f96', useTime: '2小时前', useCount: 234, status: 1 },
  { id: 5, name: '文件管理', icon: 'Folder', bgColor: '#722ed1', useTime: '3小时前', useCount: 45, status: 1 },
  { id: 6, name: '在线沟通', icon: 'ChatDotRound', bgColor: '#13c2c2', useTime: '5小时前', useCount: 512, status: 1 }
]);

const getStatusType = (status: number) => {
  const types = ['', 'success', 'warning', 'info'];
  return types[status] || 'info';
};

const getStatusText = (status: number) => {
  const texts = ['', '进行中', '已暂停', '已归档'];
  return texts[status] || '未知';
};

const handleClick = (app: RecentApp) => {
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
  <div class="recent-app-viewer">
    <!-- 20260428-支持动态标题配置：showBuiltinTitle 为 true 或 undefined(默认)时显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '最近使用' }}</span>
      <ElButton v-if="builtinMore?.enabled !== false" type="primary" text size="small" @click="handleBuiltinMore">
        {{ builtinMore?.text || '更多' }}
        <i class="el-icon-arrow-right"></i>
      </ElButton>
    </div>
    <div class="panel-content">
      <ElEmpty v-if="recentApps.length === 0" description="暂无最近使用的应用" />
      <div v-else class="app-list">
        <div
          v-for="app in recentApps"
          :key="app.id"
          class="app-item"
          role="button"
          tabindex="0"
          @click="handleClick(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="app-icon" :style="{ background: app.bgColor }">
            <ElIcon :size="20"><component :is="app.icon" /></ElIcon>
          </div>
          <div class="app-info">
            <div class="app-name">{{ app.name }}</div>
            <div class="app-meta">
              <span class="app-time">{{ app.useTime }}</span>
              <span class="app-count">使用{{ app.useCount }}次</span>
            </div>
          </div>
          <ElTag :type="getStatusType(app.status)" size="small">{{ getStatusText(app.status) }}</ElTag>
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
.recent-app-viewer {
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
.panel-content {
  padding: 8px 0;
}
.app-list {
  max-height: 300px;
  overflow-y: auto;
}
.app-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.2s;
}
.app-item:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  color: #fff;
  flex-shrink: 0;
}
.app-info {
  flex: 1;
  min-width: 0;
}
.app-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}
.app-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
</style>

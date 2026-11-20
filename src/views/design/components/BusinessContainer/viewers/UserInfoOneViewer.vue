<script setup lang="ts">
import { reactive, ref } from 'vue';
import { Bell, Clock, Document, Message, Setting, User } from '@element-plus/icons-vue';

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

interface QuickAction {
  id: number;
  label: string;
  icon: string;
}

const unreadCount = ref(3);

const userInfo = reactive({
  name: '张明',
  position: '产品经理',
  department: '产品研发部',
  avatar:
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23667eea"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">张</text></svg>',
  taskCount: 8,
  approveCount: 5,
  messageCount: 12
});

const quickActions = ref<QuickAction[]>([
  { id: 1, label: '发起流程', icon: 'Document' },
  { id: 2, label: '消息中心', icon: 'Message' },
  { id: 3, label: '个人设置', icon: 'Setting' }
]);

const handleAction = (action: QuickAction) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="user-info-one-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '个人信息' }}</span>
      <ElBadge :value="unreadCount" :hidden="unreadCount === 0" class="badge">
        <ElIcon><Bell /></ElIcon>
      </ElBadge>
    </div>
    <div class="panel-content">
      <div class="user-card">
        <div class="avatar-section">
          <ElAvatar :size="64" :src="userInfo.avatar" />
          <div class="online-status">
            <span class="status-dot"></span>
            在线
          </div>
        </div>
        <div class="info-section">
          <div class="user-name">{{ userInfo.name }}</div>
          <div class="user-position">{{ userInfo.position }} · {{ userInfo.department }}</div>
          <div class="user-stats">
            <div class="stat-item">
              <span class="stat-value">{{ userInfo.taskCount }}</span>
              <span class="stat-label">待办任务</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ userInfo.approveCount }}</span>
              <span class="stat-label">待审批</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ userInfo.messageCount }}</span>
              <span class="stat-label">未读消息</span>
            </div>
          </div>
        </div>
      </div>
      <div class="quick-actions">
        <ElButton v-for="action in quickActions" :key="action.id" size="small" @click="handleAction(action)">
          <ElIcon><component :is="action.icon" /></ElIcon>
          {{ action.label }}
        </ElButton>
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
.user-info-one-viewer {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
}
.title {
  color: #fff;
  font-weight: 600;
  font-size: 16px;
}
.badge {
  cursor: pointer;
}
.badge :deep(.el-badge__content) {
  background: #ff4d4f;
}
.panel-content {
  padding: 16px;
}
.user-card {
  display: flex;
  gap: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.avatar-section {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.online-status {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 12px;
  color: #52c41a;
}
.status-dot {
  width: 8px;
  height: 8px;
  background: #52c41a;
  border-radius: 50%;
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}
.info-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.user-name {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.user-position {
  font-size: 14px;
  color: #666;
  margin-bottom: 12px;
}
.user-stats {
  display: flex;
  gap: 16px;
}
.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: #667eea;
}
.stat-label {
  font-size: 12px;
  color: #999;
}
.quick-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.quick-actions .el-button {
  flex: 1;
  min-width: 80px;
}
</style>

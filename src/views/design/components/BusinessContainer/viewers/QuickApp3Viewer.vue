<script setup lang="ts">
import { ref } from 'vue';
import {
  ArrowRight,
  Calendar,
  ChatDotRound,
  Delete,
  Document,
  Folder,
  Setting,
  User,
  VideoCamera,
  Wallet
} from '@element-plus/icons-vue';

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

interface AppItem {
  id: number;
  name: string;
  icon: string;
  bgColor: string;
  desc: string;
}

const showManage = ref(false);

const appList = ref<AppItem[]>([
  { id: 1, name: '通知公告', icon: 'Document', bgColor: '#409eff', desc: '公司通知公告' },
  { id: 2, name: '在线沟通', icon: 'ChatDotRound', bgColor: '#67c23a', desc: '即时通讯聊天' },
  { id: 3, name: '员工管理', icon: 'User', bgColor: '#e6a23c', desc: '员工信息管理' },
  { id: 4, name: '费用报销', icon: 'Wallet', bgColor: '#f56c6c', desc: '日常报销流程' },
  { id: 5, name: '文件管理', icon: 'Folder', bgColor: '#909399', desc: '文件存储中心' },
  { id: 6, name: '视频会议', icon: 'VideoCamera', bgColor: '#9c27b0', desc: '远程视频会议' }
]);

const handleClick = (app: AppItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const removeApp = (index: number) => {
  appList.value.splice(index, 1);
};
</script>

<template>
  <div class="quick-app3-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '快捷应用' }}</span>
      <div class="header-actions">
        <ElButton size="small" text @click="showManage = true">
          <ElIcon><Setting /></ElIcon>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="app-list">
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
            <ElIcon :size="20"><component :is="app.icon" /></ElIcon>
          </div>
          <div class="app-info">
            <div class="app-name">{{ app.name }}</div>
            <div class="app-desc">{{ app.desc }}</div>
          </div>
          <div class="app-action">
            <ElIcon class="action-icon"><ArrowRight /></ElIcon>
          </div>
        </div>
      </div>
    </div>
    <ElDialog v-model="showManage" title="编辑快捷应用" width="500px">
      <div class="manage-list">
        <div v-for="(app, index) in appList" :key="app.id" class="manage-item">
          <div class="manage-icon" :style="{ background: app.bgColor }">
            <ElIcon :size="16"><component :is="app.icon" /></ElIcon>
          </div>
          <div class="manage-name">{{ app.name }}</div>
          <ElButton size="small" text type="danger" @click="removeApp(index)">
            <ElIcon><Delete /></ElIcon>
          </ElButton>
        </div>
      </div>
      <template #footer>
        <ElButton @click="showManage = false">关闭</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.quick-app3-viewer {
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
.header-actions {
  display: flex;
  gap: 8px;
}
.panel-content {
  padding: 12px 16px;
}
.app-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.app-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #f9fafb;
  cursor: pointer;
  transition: all 0.2s;
}
.app-item:hover {
  background: #ecf5ff;
  transform: translateX(4px);
}
.app-item:hover .action-icon {
  color: #409eff;
}
.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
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
.app-desc {
  font-size: 12px;
  color: #999;
}
.app-action {
  flex-shrink: 0;
}
.action-icon {
  color: var(--text-4, rgb(187, 187, 187));
  transition: color 0.2s;
}
.manage-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.manage-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: #f9fafb;
}
.manage-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: #fff;
}
.manage-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
</style>

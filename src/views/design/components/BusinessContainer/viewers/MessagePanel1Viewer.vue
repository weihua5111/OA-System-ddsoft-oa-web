<script setup lang="ts">
import { computed, ref } from 'vue';
import { Bell, Calendar, Clock, Document, User, Warning } from '@element-plus/icons-vue';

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

interface Message {
  id: number;
  title: string;
  content: string;
  time: string;
  isRead: boolean;
  icon: string;
  bgColor: string;
}

const activeTab = ref('todo');

const todoMessages = ref<Message[]>([
  {
    id: 1,
    title: '请假申请待审批',
    content: '张三提交了请假申请，请及时处理',
    time: '10分钟前',
    isRead: false,
    icon: 'Calendar',
    bgColor: '#1890ff'
  },
  {
    id: 2,
    title: '费用报销待审核',
    content: '李四提交了差旅报销单据，共2560元',
    time: '30分钟前',
    isRead: false,
    icon: 'Document',
    bgColor: '#52c41a'
  },
  {
    id: 3,
    title: '采购申请待审批',
    content: '王五提交了办公设备采购申请',
    time: '1小时前',
    isRead: true,
    icon: 'Document',
    bgColor: '#fa8c16'
  }
]);

const noticeMessages = ref<Message[]>([
  {
    id: 4,
    title: '系统更新通知',
    content: 'OA系统将于本周六凌晨进行版本更新',
    time: '2小时前',
    isRead: false,
    icon: 'Bell',
    bgColor: '#722ed1'
  },
  {
    id: 5,
    title: '会议通知',
    content: '明日上午10点召开季度总结会议',
    time: '3小时前',
    isRead: true,
    icon: 'Bell',
    bgColor: '#13c2c2'
  }
]);

const remindMessages = ref<Message[]>([
  {
    id: 6,
    title: '流程即将超期',
    content: '您有一个审批流程将在明天到期',
    time: '15分钟前',
    isRead: false,
    icon: 'Warning',
    bgColor: '#f5222d'
  },
  {
    id: 7,
    title: '资料待完善',
    content: '您的个人信息资料还需完善',
    time: '1天前',
    isRead: true,
    icon: 'User',
    bgColor: '#faad14'
  }
]);

const unreadTotal = computed(() => {
  return (
    todoMessages.value.filter(m => !m.isRead).length +
    noticeMessages.value.filter(m => !m.isRead).length +
    remindMessages.value.filter(m => !m.isRead).length
  );
});

const currentMessages = computed(() => {
  switch (activeTab.value) {
    case 'todo':
      return todoMessages.value;
    case 'notice':
      return noticeMessages.value;
    case 'remind':
      return remindMessages.value;
    default:
      return [];
  }
});

const handleTabChange = (tab: string) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleClick = (msg: Message) => {
  msg.isRead = true;
};
</script>

<template>
  <div class="message-panel1-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '消息中心' }}</span>
      <ElBadge :value="unreadTotal" :hidden="unreadTotal === 0" class="badge">
        <ElButton type="primary" link size="small">全部已读</ElButton>
      </ElBadge>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab" @tab-change="handleTabChange">
        <ElTabPane label="待办" name="todo">
          <template #label>
            <span class="tab-label">
              <ElIcon><Clock /></ElIcon>
              待办
              <ElBadge :value="todoMessages.length" :hidden="todoMessages.length === 0" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="通知" name="notice">
          <template #label>
            <span class="tab-label">
              <ElIcon><Bell /></ElIcon>
              通知
              <ElBadge :value="noticeMessages.length" :hidden="noticeMessages.length === 0" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="提醒" name="remind">
          <template #label>
            <span class="tab-label">
              <ElIcon><Warning /></ElIcon>
              提醒
              <ElBadge :value="remindMessages.length" :hidden="remindMessages.length === 0" />
            </span>
          </template>
        </ElTabPane>
      </ElTabs>
      <div class="message-list">
        <div
          v-for="msg in currentMessages"
          :key="msg.id"
          class="message-item"
          :class="{ unread: !msg.isRead }"
          role="button"
          tabindex="0"
          @click="handleClick(msg)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="message-icon" :style="{ background: msg.bgColor }">
            <ElIcon :size="20"><component :is="msg.icon" /></ElIcon>
          </div>
          <div class="message-body">
            <div class="message-title">{{ msg.title }}</div>
            <div class="message-content">{{ msg.content }}</div>
            <div class="message-time">{{ msg.time }}</div>
          </div>
          <div v-if="!msg.isRead" class="unread-dot"></div>
        </div>
        <ElEmpty v-if="currentMessages.length === 0" description="暂无消息" />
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
.message-panel1-viewer {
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
.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
}
.panel-content {
  padding: 12px 16px;
}
.message-list {
  max-height: 320px;
  overflow-y: auto;
}
.message-item {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}
.message-item:hover {
  background: #f9fafb;
}
.message-item.unread {
  background: #e6f7ff;
}
.message-item.unread:hover {
  background: #bae7ff;
}
.message-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: #fff;
  flex-shrink: 0;
}
.message-body {
  flex: 1;
  min-width: 0;
}
.message-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.message-content {
  font-size: 13px;
  color: #666;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.message-time {
  font-size: 12px;
  color: #999;
}
.unread-dot {
  position: absolute;
  top: 16px;
  right: 0;
  width: 8px;
  height: 8px;
  background: #f5222d;
  border-radius: 50%;
}
</style>

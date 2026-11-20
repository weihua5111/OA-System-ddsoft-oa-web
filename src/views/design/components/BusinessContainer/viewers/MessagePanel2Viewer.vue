<script setup lang="ts">
import { computed, ref } from 'vue';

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
  sender: string;
  avatar: string;
  title: string;
  content: string;
  time: string;
  isRead: boolean;
  selected: boolean;
  tag?: string;
  tagType?: string;
}

const activeTab = ref('unread');
const currentPage = ref(1);
const pageSize = ref(10);
const total = ref(25);

const unreadMessages = ref<Message[]>([
  {
    id: 1,
    sender: '系统管理员',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23667eea"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">系</text></svg>',
    title: '您的账号信息已更新',
    content: '您的个人资料已更新成功，请确认相关信息是否正确。',
    time: '5分钟前',
    isRead: false,
    selected: false,
    tag: '系统',
    tagType: 'warning'
  },
  {
    id: 2,
    sender: '人事部',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23e6a23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">人</text></svg>',
    title: '月度考勤统计',
    content: '您4月份的考勤统计已完成，整体出勤率98.5%。',
    time: '1小时前',
    isRead: false,
    selected: false,
    tag: '人事',
    tagType: 'success'
  },
  {
    id: 3,
    sender: '财务部',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23f56c6c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">财</text></svg>',
    title: '报销款项已到账',
    content: '您提交的差旅报销申请已审批通过，款项将于3个工作日内到账。',
    time: '2小时前',
    isRead: false,
    selected: false,
    tag: '财务',
    tagType: 'danger'
  }
]);

const readMessages = ref<Message[]>([
  {
    id: 4,
    sender: '行政部',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2309c3fc"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">行</text></svg>',
    title: '会议室预定提醒',
    content: '您预定的A302会议室，明日上午10点有会议。',
    time: '昨天 15:30',
    isRead: true,
    selected: false
  },
  {
    id: 5,
    sender: 'IT支持',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23909eff"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">IT</text></svg>',
    title: '密码修改提醒',
    content: '您的账号密码已超过90天未修改，建议定期更换密码。',
    time: '昨天 10:00',
    isRead: true,
    selected: false
  }
]);

const systemMessages = ref<Message[]>([
  {
    id: 6,
    sender: '系统',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23667eea"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">系</text></svg>',
    title: '系统维护通知',
    content: '系统将于本周六凌晨2:00-6:00进行例行维护。',
    time: '3天前',
    isRead: true,
    selected: false,
    tag: '公告',
    tagType: 'info'
  },
  {
    id: 7,
    sender: '系统',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2367c23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">系</text></svg>',
    title: '版本更新',
    content: 'OA系统已更新至V2.5.0版本，新增多项功能优化。',
    time: '1周前',
    isRead: true,
    selected: false,
    tag: '更新',
    tagType: 'success'
  }
]);

const unreadCount = computed(() => unreadMessages.value.filter(m => !m.isRead).length);

const currentMessages = computed(() => {
  switch (activeTab.value) {
    case 'unread':
      return unreadMessages.value;
    case 'read':
      return readMessages.value;
    case 'system':
      return systemMessages.value;
    default:
      return [];
  }
});

const handleTabChange = (tab: string) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleSelect = (checked: boolean) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleView = (msg: Message) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleDelete = (msg: Message) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleAllRead = () => {
  unreadMessages.value.forEach(m => (m.isRead = true));
};

const handlePageChange = (page: number) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="message-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '消息管理' }}</span>
      <ElButton type="primary" link size="small" @click="handleAllRead">全部标记已读</ElButton>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab" @tab-change="handleTabChange">
        <ElTabPane>
          <template #label>
            <span class="tab-label">
              未读消息
              <ElBadge :value="unreadCount" :hidden="unreadCount === 0" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="已读消息" />
        <ElTabPane label="系统消息" />
      </ElTabs>
      <div class="message-list">
        <div v-for="msg in currentMessages" :key="msg.id" class="message-item" :class="{ unread: !msg.isRead }">
          <div v-if="activeTab === 'unread'" class="message-check">
            <ElCheckbox v-model="msg.selected" @change="handleSelect" />
          </div>
          <ElAvatar :size="40" :src="msg.avatar" class="message-avatar" />
          <div class="message-body">
            <div class="message-header">
              <span class="message-sender">{{ msg.sender }}</span>
              <ElTag v-if="msg.tag" :type="msg.tagType" size="small">{{ msg.tag }}</ElTag>
              <span class="message-time">{{ msg.time }}</span>
            </div>
            <div class="message-title">{{ msg.title }}</div>
            <div class="message-content">{{ msg.content }}</div>
          </div>
          <div class="message-actions">
            <ElButton type="primary" text size="small" @click="handleView(msg)">查看</ElButton>
            <ElButton text size="small" @click="handleDelete(msg)">删除</ElButton>
          </div>
        </div>
        <ElEmpty v-if="currentMessages.length === 0" description="暂无消息" />
      </div>
      <div v-if="total > pageSize" class="pagination-wrapper">
        <ElPagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next"
          size="small"
          @current-change="handlePageChange"
        />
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
.message-panel2-viewer {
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
  max-height: 360px;
  overflow-y: auto;
}
.message-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
}
.message-item.unread {
  background: linear-gradient(90deg, #e6f7ff 0%, transparent 100%);
}
.message-check {
  flex-shrink: 0;
}
.message-avatar {
  flex-shrink: 0;
}
.message-body {
  flex: 1;
  min-width: 0;
}
.message-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.message-sender {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.message-time {
  font-size: 12px;
  color: #999;
  margin-left: auto;
}
.message-title {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}
.message-content {
  font-size: 13px;
  color: #666;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.message-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}
</style>

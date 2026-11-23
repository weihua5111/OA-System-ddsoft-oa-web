<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NButton, NEmpty, NIcon, NInput, NTag, NTooltip } from 'naive-ui';
import { CallOutline, HappyOutline, SearchOutline } from '@vicons/ionicons5';
import { fetchPcImConfig } from '@/service/api/market';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { getLocale } from '@/utils/format';

interface Message {
  id: string;
  content: string;
  time: string;
  isSelf: boolean;
  avatar: string;
}

interface Conversation {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  online: boolean;
}

const searchKey = ref('');
const inputMessage = ref('');
const showEmoji = ref(false);
const messageListRef = ref<HTMLElement>();
const currentConvId = ref<string | null>(null);

// 模拟会话数据
const conversations = ref<Conversation[]>([
  {
    id: '1',
    name: '张三',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhangsan',
    lastMessage: '好的，明天见！',
    lastTime: '刚刚',
    unread: 3,
    online: true
  },
  {
    id: '2',
    name: '李四',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lisi',
    lastMessage: '项目方案已经发你了',
    lastTime: '10:30',
    unread: 0,
    online: false
  },
  {
    id: '3',
    name: '王五',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=wangwu',
    lastMessage: '收到，谢谢！',
    lastTime: '昨天',
    unread: 0,
    online: true
  },
  {
    id: '4',
    name: '产品交流群',
    avatar: 'https://api.dicebear.com/7.x/identicon/svg?seed=group',
    lastMessage: '赵六：大家看下这个需求',
    lastTime: '昨天',
    unread: 12,
    online: true
  },
  {
    id: '5',
    name: '赵七',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhaoqi',
    lastMessage: '[图片]',
    lastTime: '周一',
    unread: 0,
    online: true
  }
]);

// 模拟消息数据
const messages = ref<Record<string, Message[]>>({
  '1': [
    {
      id: '1-1',
      content: '你好，在吗？',
      time: '09:00',
      isSelf: false,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhangsan'
    },
    {
      id: '1-2',
      content: '在的，有什么事情？',
      time: '09:01',
      isSelf: true,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=me'
    },
    {
      id: '1-3',
      content: '明天的会议时间改到下午3点可以吗？',
      time: '09:02',
      isSelf: false,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhangsan'
    },
    {
      id: '1-4',
      content: '没问题，我记下了',
      time: '09:05',
      isSelf: true,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=me'
    },
    {
      id: '1-5',
      content: '好的，明天见！',
      time: '09:06',
      isSelf: false,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhangsan'
    }
  ],
  '2': [
    {
      id: '2-1',
      content: '方案做好了吗？',
      time: '10:00',
      isSelf: false,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lisi'
    },
    {
      id: '2-2',
      content: '马上就好',
      time: '10:15',
      isSelf: true,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=me'
    },
    {
      id: '2-3',
      content: '项目方案已经发你了',
      time: '10:30',
      isSelf: false,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lisi'
    }
  ]
});

const filteredConversations = computed(() => {
  if (!searchKey.value) return conversations.value;
  return conversations.value.filter(c => c.name.toLowerCase().includes(searchKey.value.toLowerCase()));
});

const currentContact = computed(() => {
  if (!currentConvId.value) return null;
  return conversations.value.find(c => c.id === currentConvId.value);
});

const currentMessages = computed(() => {
  if (!currentConvId.value) return [];
  return messages.value[currentConvId.value] || [];
});

// 按日期分组消息
const groupedMessages = computed(() => {
  const groups: { date: string; messages: Message[] }[] = [];
  const today = new Date().toLocaleDateString(getLocale());

  currentMessages.value.forEach(msg => {
    const lastGroup = groups[groups.length - 1];
    const msgDate = msg.time.includes('昨天') ? '昨天' : msg.time.includes('周一') ? '周一' : today;

    if (lastGroup && lastGroup.date === msgDate) {
      lastGroup.messages.push(msg);
    } else {
      groups.push({ date: msgDate, messages: [msg] });
    }
  });

  return groups;
});

const selectConversation = (conv: Conversation) => {
  currentConvId.value = conv.id;
  conv.unread = 0;
  nextTick(() => {
    scrollToBottom();
  });
};

const handleSearch = () => {
  // 搜索逻辑
};

const handleSendMessage = () => {
  if (!inputMessage.value.trim() || !currentConvId.value) return;

  const newMsg: Message = {
    id: `${Date.now()}`,
    content: inputMessage.value,
    time: new Date().toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' }),
    isSelf: true,
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=me'
  };

  if (!messages.value[currentConvId.value]) {
    messages.value[currentConvId.value] = [];
  }
  messages.value[currentConvId.value].push(newMsg);

  // 更新会话最后消息
  const conv = conversations.value.find(c => c.id === currentConvId.value);
  if (conv) {
    conv.lastMessage = inputMessage.value;
    conv.lastTime = '刚刚';
  }

  inputMessage.value = '';
  nextTick(() => {
    scrollToBottom();
  });
};

const scrollToBottom = () => {
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messageListRef.value.scrollHeight;
  }
};

const handleVoiceCall = () => {
  window.$message.info('语音通话功能开发中...');
};

const handleVideoCall = () => {
  window.$message.info('视频通话功能开发中...');
};

const handleFileUpload = () => {
  window.$message.info('文件上传功能开发中...');
};

const handleScreenshot = () => {
  window.$message.info('截图功能开发中...');
};

onMounted(async () => {
  try {
    const config = await fetchPcImConfig();
  } catch (error) {
    console.error('Failed to fetch PC IM config:', error);
  }

  // 默认选择第一个会话
  if (conversations.value.length > 0) {
    selectConversation(conversations.value[0]);
  }
});
</script>

<template>
  <div class="pcim-container">
    <!-- 左侧会话列表 -->
    <aside class="conversation-list">
      <div class="search-box">
        <NInput v-model:value="searchKey" placeholder="搜索会话" clearable @keyup.enter="handleSearch">
          <template #prefix>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </NIcon>
          </template>
        </NInput>
      </div>

      <div class="conversation-items">
        <div
          v-for="conv in filteredConversations"
          :key="conv.id"
          class="conversation-item"
          :class="[{ active: currentConvId === conv.id }]"
          role="button"
          tabindex="0"
          @click="selectConversation(conv)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="avatar-wrap">
            <NAvatar :src="conv.avatar" :size="48" round />
            <NBadge v-if="conv.unread > 0" :value="conv.unread" :max="99" class="unread-badge" />
          </div>
          <div class="conv-info">
            <div class="conv-header">
              <span class="conv-name">{{ conv.name }}</span>
              <span class="conv-time">{{ conv.lastTime }}</span>
            </div>
            <div class="conv-preview">{{ conv.lastMessage }}</div>
          </div>
        </div>

        <NEmpty v-if="filteredConversations.length === 0" description="暂无会话" />
      </div>
    </aside>

    <!-- 右侧聊天区 -->
    <main class="chat-area">
      <!-- 顶部联系人信息 -->
      <header class="chat-header">
        <div class="contact-info">
          <NAvatar :src="currentContact?.avatar" :size="40" round />
          <div class="contact-detail">
            <span class="contact-name">{{ currentContact?.name }}</span>
            <NTag v-if="currentContact" :type="currentContact.online ? 'success' : 'default'" size="small">
              {{ currentContact.online ? '在线' : '离线' }}
            </NTag>
          </div>
        </div>
        <div class="header-actions">
          <NTooltip>
            <template #trigger>
              <NButton quaternary circle @click="handleVoiceCall">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><CallOutline /></NIcon>
                  </NIcon>
                </template>
              </NButton>
            </template>
            语音通话
          </NTooltip>
          <NTooltip>
            <template #trigger>
              <NButton quaternary circle @click="handleVideoCall">
                <template #icon>
                  <NIcon aria-hidden="true"><Icon icon="ion:-videocam-outline" aria-hidden="true" /></NIcon>
                </template>
              </NButton>
            </template>
            视频通话
          </NTooltip>
        </div>
      </header>

      <!-- 消息列表 -->
      <div ref="messageListRef" class="message-list">
        <template v-for="(group, idx) in groupedMessages" :key="idx">
          <div class="message-date">{{ group.date }}</div>
          <div
            v-for="msg in group.messages"
            :key="msg.id"
            class="message-item"
            :class="[msg.isSelf ? 'self' : 'other']"
          >
            <NAvatar v-if="!msg.isSelf" :src="msg.avatar" :size="36" round />
            <div class="message-bubble">
              <div class="message-content" v-html="sanitizeRichTextHtml(msg.content)"></div>
              <div class="message-time">{{ msg.time }}</div>
            </div>
            <NAvatar v-if="msg.isSelf" :src="msg.avatar" :size="36" round />
          </div>
        </template>
      </div>

      <!-- 底部输入区 -->
      <footer class="chat-input">
        <div class="input-toolbar">
          <NTooltip>
            <template #trigger>
              <NButton quaternary circle @click="showEmoji = !showEmoji">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><HappyOutline /></NIcon>
                  </NIcon>
                </template>
              </NButton>
            </template>
            表情
          </NTooltip>
          <NTooltip>
            <template #trigger>
              <NButton quaternary circle @click="handleFileUpload">
                <template #icon>
                  <NIcon aria-hidden="true"><Icon icon="ion:-attach-outline" aria-hidden="true" /></NIcon>
                </template>
              </NButton>
            </template>
            文件
          </NTooltip>
          <NTooltip>
            <template #trigger>
              <NButton quaternary circle @click="handleScreenshot">
                <template #icon>
                  <NIcon aria-hidden="true"><Icon icon="ion:-scan-outline" aria-hidden="true" /></NIcon>
                </template>
              </NButton>
            </template>
            截图
          </NTooltip>
        </div>

        <NInput
          v-model:value="inputMessage"
          type="textarea"
          placeholder="输入消息..."
          :autosize="{ minRows: 2, maxRows: 5 }"
          @keydown.enter.exact.prevent="handleSendMessage"
        />

        <div class="input-actions">
          <span class="tip">Enter 发送，Shift+Enter 换行</span>
          <NButton type="primary" :disabled="!inputMessage.trim()" @click="handleSendMessage">
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="ion:-send-outline" aria-hidden="true" /></NIcon>
            </template>
            发送
          </NButton>
        </div>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.pcim-container {
  display: flex;
  height: calc(100vh - 140px);
  border-radius: 12px;
  overflow: hidden;
}

.conversation-list {
  width: 280px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
  display: flex;
  flex-direction: column;
}

.search-box {
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}

.conversation-items {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.conversation-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.conversation-item:hover {
  background: var(--surface-bg-color);
}

.conversation-item.active {
  background: #eef1ff;
}

.avatar-wrap {
  position: relative;
  margin-right: 12px;
}

.unread-badge {
  position: absolute;
  top: -4px;
  right: -4px;
}

.conv-info {
  flex: 1;
  min-width: 0;
}

.conv-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.conv-name {
  font-weight: 500;
  color: var(--text-1);
  font-size: 14px;
}

.conv-time {
  font-size: 12px;
  color: var(--text-3);
}

.conv-preview {
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
}

.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color);
}

.contact-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.contact-detail {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.contact-name {
  font-weight: 600;
  font-size: 16px;
  color: var(--text-1);
}

.header-actions {
  display: flex;
  gap: 8px;
}

.message-list {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.message-date {
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
  margin: 16px 0;
}

.message-item {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  max-width: 70%;
}

.message-item.self {
  flex-direction: row-reverse;
  margin-left: auto;
}

.message-item.other {
  flex-direction: row;
}

.message-bubble {
  padding: 12px 16px;
  border-radius: 12px;
  max-width: 100%;
}

.self .message-bubble {
  background: #667eea;
  color: #fff;
  border-bottom-right-radius: 4px;
}

.other .message-bubble {
  background: var(--surface-bg-color);
  color: var(--text-1);
  border-bottom-left-radius: 4px;
}

.message-content {
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
}

.message-time {
  font-size: 11px;
  margin-top: 4px;
  opacity: 0.7;
}

.chat-input {
  padding: 16px 20px;
  border-top: 1px solid var(--line-color);
}

.input-toolbar {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
}

.input-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.tip {
  font-size: 12px;
  color: var(--text-3);
}
</style>

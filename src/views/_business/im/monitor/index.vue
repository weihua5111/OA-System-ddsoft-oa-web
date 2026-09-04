<script setup lang="ts">
/**
 * FlowEngine IM 监控页面
 * 完整实现：IM 实时通信监控、连接状态、消息统计
 * @author chenweihua
 */
import { ref, onMounted, onUnmounted } from 'vue';
import { NCard, NStatistic, NTag, NButton, NTable } from 'naive-ui';

import { getLocale } from '@/utils/format';
import { getConnectionStats } from '../im/composables/useImWebSocket';

interface Props {
  // no props needed
}

const props = defineProps<Props>();

// ========== 响应式数据 ==========

/** 连接状态 */
const connectionState = ref({
  connected: false,
  reconnectAttempts: 0,
  lastHeartbeat: null as string | null,
  messageQueue: 0,
});

/** 消息统计 */
const messageStats = ref({
  sent: 0,
  received: 0,
  failed: 0,
  pending: 0,
});

/** 最近消息日志 */
const messageLogs = ref<any[]>([]);

/** WebSocket 实例（如果有） */
// 已移除，改用 useImWebSocket.ts 的 getConnectionStats()

/** 统计定时器 */
let statsTimer: ReturnType<typeof setInterval> | null = null;

// ========== 生命周期 ==========

onMounted(() => {
  // 启动统计定时器
  statsTimer = setInterval(() => {
    updateConnectionState();
  }, 3000);
});

onUnmounted(() => {
  if (statsTimer) {
    clearInterval(statsTimer);
  }
});

// ========== 方法 ==========

/** 更新连接状态 */
function updateConnectionState() {
  // 通过 useImWebSocket.ts 获取真实连接状态
  const stats = getConnectionStats();
  connectionState.value.connected = stats.connected;
  connectionState.value.reconnectAttempts = stats.reconnectAttempts;
  connectionState.value.messageQueue = stats.queuedMessages;

  // 从 systemDesignStore 获取消息统计
  const store = (window as any).$store;
  if (store?.state?.systemDesign?.messageList) {
    const list = store.state.systemDesign.messageList;
    messageStats.value.pending = list.reduce(
      (sum: number, item: any) => sum + (item.message?.filter((m: any) => m.status === 'sending').length || 0),
      0
    );
    messageStats.value.failed = list.reduce(
      (sum: number, item: any) => sum + (item.message?.filter((m: any) => m.status === 'error').length || 0),
      0
    );
  }
}

/** 强制重连 */
function reconnect() {
  const store = (window as any).$store;
  if (store) {
    store.dispatch?.('systemDesign/reconnect');
  }
}

/** 清空消息队列 */
function clearQueue() {
  messageStats.value.pending = 0;
  messageStats.value.failed = 0;
  messageLogs.value = [];
}

/** 添加日志 */
function addLog(type: 'info' | 'error' | 'success', content: string) {
  messageLogs.value.unshift({
    time: new Date().toLocaleTimeString(getLocale()),
    type,
    content,
  });
  // 限制日志数量
  if (messageLogs.value.length > 100) {
    messageLogs.value.pop();
  }
}
</script>

<template>
  <div class="monitor-page">
    <!-- 连接状态卡片 -->
    <NCard title="IM 实时通信监控" size="small">
      <div class="status-grid">
        <NStatistic label="WebSocket 连接" :value="connectionState.connected ? '已连接' : '未连接'">
          <template #suffix>
            <NTag :type="connectionState.connected ? 'success' : 'error'" size="small">
              {{ connectionState.connected ? '在线' : '离线' }}
            </NTag>
          </template>
        </NStatistic>

        <NStatistic label="重连次数" :value="connectionState.reconnectAttempts" />
        <NStatistic label="最后心跳" :value="connectionState.lastHeartbeat || '-'" />
        <NStatistic label="消息队列" :value="connectionState.messageQueue" />
      </div>

      <div class="status-actions">
        <NButton type="primary" size="small" @click="reconnect">
          <i class="i-carbon-renew mr-1" />
          强制重连
        </NButton>
        <NButton size="small" @click="clearQueue">
          <i class="i-carbon-cleaning mr-1" />
          清空队列
        </NButton>
      </div>
    </NCard>

    <!-- 消息统计卡片 -->
    <NCard title="消息统计" size="small" style="margin-top: 16px">
      <div class="stats-grid">
        <NStatistic label="待发送" :value="messageStats.pending">
          <template #suffix>
            <NTag type="warning" size="small">条</NTag>
          </template>
        </NStatistic>
        <NStatistic label="发送失败" :value="messageStats.failed">
          <template #suffix>
            <NTag type="error" size="small">条</NTag>
          </template>
        </NStatistic>
        <NStatistic label="已发送" :value="messageStats.sent">
          <template #suffix>
            <NTag type="success" size="small">条</NTag>
          </template>
        </NStatistic>
        <NStatistic label="已接收" :value="messageStats.received">
          <template #suffix>
            <NTag type="info" size="small">条</NTag>
          </template>
        </NStatistic>
      </div>
    </NCard>

    <!-- 消息日志 -->
    <NCard title="实时日志" size="small" style="margin-top: 16px">
      <div class="log-list">
        <div v-if="messageLogs.length === 0" class="empty-logs">
          <i class="i-carbon-document-blank" />
          <span>暂无日志</span>
        </div>
        <div
          v-for="(log, index) in messageLogs"
          :key="index"
          class="log-item"
          :class="`log-${log.type}`"
        >
          <span class="log-time">{{ log.time }}</span>
          <NTag :type="log.type === 'error' ? 'error' : log.type === 'success' ? 'success' : 'default'" size="small">
            {{ log.type === 'error' ? '错误' : log.type === 'success' ? '成功' : '信息' }}
          </NTag>
          <span class="log-content">{{ log.content }}</span>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.monitor-page {
  padding: 16px;
  min-height: 100vh;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.status-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.log-list {
  max-height: 400px;
  overflow-y: auto;
}

.empty-logs {
  text-align: center;
  padding: 32px;
  color: #999;
}

.empty-logs i {
  font-size: 32px;
  display: block;
  margin-bottom: 8px;
  opacity: 0.3;
}

.log-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 4px;
  font-size: 13px;
}

.log-item:hover {
  background: var(--hover-bg-color);
}

.log-error {
  background: #fff2f0;
}

.log-success {
  background: #f6ffed;
}

.log-time {
  color: #999;
  font-size: 12px;
  flex-shrink: 0;
}

.log-content {
  flex: 1;
  word-break: break-all;
}
</style>

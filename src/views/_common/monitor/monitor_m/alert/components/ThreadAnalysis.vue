<script setup lang="ts">
/**
 * 线程分析组件 - Thread Analysis
 *
 * 功能：
 * 1. 显示 Top 10 高CPU消耗线程组
 * 2. 线程组详细信息弹窗
 * 3. 线程列表和堆栈信息
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, h } from 'vue';
import { NCard, NList, NListItem, NTag, NButton, NModal, NDescriptions, NDescriptionsItem, NDataTable, NAlert, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;

defineOptions({ name: 'ThreadAnalysis' });

const props = defineProps<{
  threads?: Array<{
    groupName: string;
    threadCount: number;
    cpuTime?: number;
    userTime?: number;
    blockedCount?: number;
    blockedTime?: number;
    waitedCount?: number;
    waitedTime?: number;
    topThreads?: Array<{
      threadName: string;
      cpuTimeMs?: number;
      state?: string;
      stackTrace?: string[];
    }>;
  }>;
  loading?: boolean;
}>();

const message = useMessage();

// 状态
const detailVisible = ref(false);
const currentThread = ref<{
  groupName: string;
  threadCount: number;
  cpuTimeMs?: number;
  userTimeMs?: number;
  blockedCount?: number;
  blockedTimeMs?: number;
  waitedCount?: number;
  waitedTimeMs?: number;
  topThreads?: Array<{
    threadName: string;
    cpuTimeMs?: number;
    state?: string;
    stackTrace?: string[];
  }>;
} | null>(null);

// 线程列表定义
const threadColumns: DataTableColumns<{
  threadName: string;
  cpuTimeMs?: number;
  state?: string;
  stackTrace?: string[];
}> = [
  {
    title: '线程名称',
    key: 'threadName',
    ellipsis: { tooltip: true },
    width: 200
  },
  {
    title: 'CPU时间',
    key: 'cpuTimeMs',
    width: 100,
    render: (row) => formatTime(row.cpuTimeMs)
  },
  {
    title: '状态',
    key: 'state',
    width: 120,
    render: (row) => {
      return h(NTag, {
        type: getStateTagType(row.state),
        size: 'small'
      }, () => row.state || '-');
    }
  }
];

// 获取线程状态标签类型
function getStateTagType(state?: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    'RUNNABLE': 'success',
    'WAITING': 'warning',
    'TIMED_WAITING': 'info',
    'BLOCKED': 'error',
    'NEW': 'default',
    'TERMINATED': 'default'
  };
  return typeMap[state || ''] || 'default';
}

// 格式化时间
function formatTime(ms?: number): string {
  if (ms === undefined || ms === null || ms < 0) {
    return '0ms';
  }
  return `${ms}ms`;
}

// 显示详情
function showDetail(thread: typeof currentThread.value) {
  currentThread.value = thread;
  detailVisible.value = true;
}

// 获取排名样式
function getRankStyle(index: number): string {
  if (index === 0) return 'color: #f5222d;';
  if (index === 1) return 'color: #fa8c16;';
  if (index === 2) return 'color: #faad14;';
  return 'color: #1890ff;';
}
</script>

<template>
  <NCard title="线程分析 (Top 10 高CPU消耗)" size="small">
    <template #header-extra>
      <NSpace>
        <NTag type="info" size="small">
          共 {{ threads?.length || 0 }} 个线程组
        </NTag>
      </NSpace>
    </template>

    <!-- 线程列表 -->
    <NList v-if="threads && threads.length > 0" hoverable clickable>
      <NListItem
        v-for="(item, index) in threads.slice(0, 10)"
        :key="index"
        @click="showDetail(item)"
      >
        <template #prefix>
          <span :style="getRankStyle(index)" style="font-weight: bold; width: 24px; display: inline-block;">
            {{ index + 1 }}.
          </span>
        </template>
        <template #default>
          <div class="thread-item">
            <div class="thread-header">
              <span class="group-name">{{ item.groupName }}</span>
              <NTag color="blue" size="small">{{ item.threadCount }}线程</NTag>
            </div>
            <div class="thread-meta">
              <span v-if="item.cpuTime">
                CPU时间: {{ formatTime(item.cpuTime) }}
              </span>
              <span v-if="item.blockedCount">
                阻塞: {{ item.blockedCount }}次 {{ formatTime(item.blockedTime) }}
              </span>
              <span v-if="item.waitedCount">
                等待: {{ item.waitedCount }}次 {{ formatTime(item.waitedTime) }}
              </span>
            </div>
          </div>
        </template>
        <template #suffix>
          <NButton size="tiny" type="primary" text>详情</NButton>
        </template>
      </NListItem>
    </NList>

    <!-- 空状态 -->
    <div v-else class="empty-state">
      <p>暂无线程数据</p>
    </div>

    <!-- 详情窗口 -->
    <NModal
      v-model:show="detailVisible"
      preset="dialog"
      title="线程组详细信息"
      style="width: 800px"
    >
      <template v-if="currentThread">
        <!-- 基本信息 -->
        <NDescriptions :column="2" bordered size="small" class="mb-4">
          <NDescriptionsItem label="线程组名称" :span="2">
            {{ currentThread.groupName }}
          </NDescriptionsItem>
          <NDescriptionsItem label="线程数">
            {{ currentThread.threadCount }}
          </NDescriptionsItem>
          <NDescriptionsItem label="CPU时间">
            {{ formatTime(currentThread.cpuTimeMs) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="用户时间">
            {{ formatTime(currentThread.userTimeMs) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="系统时间">
            {{ formatTime((currentThread.cpuTimeMs || 0) - (currentThread.userTimeMs || 0)) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="阻塞次数">
            {{ currentThread.blockedCount }}
          </NDescriptionsItem>
          <NDescriptionsItem label="阻塞时间">
            {{ formatTime(currentThread.blockedTimeMs) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="等待次数">
            {{ currentThread.waitedCount }}
          </NDescriptionsItem>
          <NDescriptionsItem label="等待时间">
            {{ formatTime(currentThread.waitedTimeMs) }}
          </NDescriptionsItem>
        </NDescriptions>

        <!-- 线程列表 -->
        <div v-if="currentThread.topThreads && currentThread.topThreads.length > 0" class="thread-list">
          <h4>线程列表（Top 5 高CPU线程）</h4>
          <NDataTable
            :columns="threadColumns"
            :data="currentThread.topThreads.slice(0, 5)"
            :pagination="false"
            size="small"
            striped
          />

          <!-- 堆栈信息 -->
          <div v-for="(thread, idx) in currentThread.topThreads.slice(0, 3)" :key="idx" class="stack-info">
            <div class="stack-header">
              <span class="thread-name">{{ thread.threadName }}</span>
              <NTag :type="getStateTagType(thread.state)" size="small">
                {{ thread.state || '-' }}
              </NTag>
            </div>
            <div v-if="thread.stackTrace && thread.stackTrace.length > 0" class="stack-content">
              <div class="stack-label">堆栈信息（Top 10）：</div>
              <pre class="stack-trace">{{ thread.stackTrace.slice(0, 10).join('\n') }}</pre>
            </div>
            <div v-else class="stack-empty">暂无堆栈信息</div>
          </div>
        </div>
      </template>

      <template #action>
        <NButton @click="detailVisible = false">关闭</NButton>
      </template>
    </NModal>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.thread-item {
  flex: 1;
}

.thread-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.group-name {
  font-weight: 500;
}

.thread-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #8c8c8c;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
  color: #8c8c8c;
}

.thread-list h4 {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
}

.stack-info {
  margin-top: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.stack-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.thread-name {
  font-weight: 500;
  font-size: 13px;
}

.stack-label {
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
  font-weight: 500;
}

.stack-content {
  background: rgb(var(--container-bg-color));
  padding: 8px;
  border-radius: 4px;
}

.stack-trace {
  margin: 0;
  font-size: 11px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 200px;
  overflow-y: auto;
}

.stack-empty {
  color: #999;
  font-size: 12px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
}
</style>

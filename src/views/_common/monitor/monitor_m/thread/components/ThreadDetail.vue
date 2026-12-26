<script setup lang="ts">
/**
 * 线程详情组件 - Thread Detail
 *
 * 功能：* 1. 显示线程详细信息
 * 2. 显示线程堆栈
 * 3. 显示锁信息
 * */
import { defineOptions, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { CopyOutline, RefreshOutline } from '@vicons/ionicons5';
import {
  type ThreadInfo,
  type ThreadStackInfo,
  type ThreadState,
  fetchThreadDetail,
  fetchThreadStack,
  threadStateMap
} from '@/service/api/monitor/thread';

const props = defineProps<{
  threadId: number | string;
  loading?: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

defineOptions({ name: 'ThreadDetail' });

const message = useMessage();

const detailLoading = ref(false);
const stackLoading = ref(false);
const threadDetail = ref<ThreadInfo | null>(null);
const threadStack = ref<ThreadStackInfo | null>(null);
const errorMsg = ref('');

/** 获取线程详情和堆栈 */
async function loadThreadDetail() {
  if (!props.threadId) return;

  detailLoading.value = true;
  stackLoading.value = true;
  errorMsg.value = '';

  try {
    const [detailRes, stackRes] = await Promise.allSettled([
      fetchThreadDetail(props.threadId),
      fetchThreadStack(props.threadId)
    ]);

    if (detailRes.status === 'fulfilled' && detailRes.value?.data) {
      threadDetail.value = detailRes.value.data;
    } else {
      threadDetail.value = null;
    }

    if (stackRes.status === 'fulfilled' && Array.isArray(stackRes.value?.data) && stackRes.value.data.length) {
      threadStack.value = stackRes.value.data[0];
    } else {
      threadStack.value = null;
    }
  } catch {
    errorMsg.value = '加载线程详情失败';
    threadDetail.value = null;
    threadStack.value = null;
  } finally {
    detailLoading.value = false;
    stackLoading.value = false;
  }
}

/** 获取状态标签类型 */
function getStateTagType(state: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    RUNNABLE: 'success',
    WAITING: 'warning',
    TIMED_WAITING: 'default',
    BLOCKED: 'error',
    NEW: 'info'
  };
  return typeMap[state] || 'default';
}

/** 复制堆栈信息 */
function copyStack() {
  if (!threadStack.value) return;

  const stackText = threadStack.value.stackFrames
    .map(
      (frame, index) =>
        `  at ${frame.className}.${frame.methodName}(${frame.fileName || 'Unknown'}:${frame.lineNumber || '?'})`
    )
    .join('\n');

  const text = `Thread: ${threadStack.value.threadName} (ID: ${threadStack.value.threadId})
State: ${threadStack.value.threadState}
Stack:
${stackText}`;

  navigator.clipboard
    .writeText(text)
    .then(() => {
      message.success('已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败');
    });
}

/** 刷新 */
function handleRefresh() {
  loadThreadDetail();
}

watch(
  () => props.threadId,
  () => {
    if (props.threadId) {
      loadThreadDetail();
    }
  }
);

if (props.threadId) {
  loadThreadDetail();
}

const formatCpuTime = (cpuTimeNanos?: string | number) => {
  // 后端字段类型为 string | number，统一转数值；number 入参行为与原先完全一致
  const nanos = Number(cpuTimeNanos);
  if (!nanos) return '-';
  return `${(nanos / 1000000).toFixed(2)} ms`;
};
</script>

<template>
  <div class="thread-detail">
    <NSpin :show="detailLoading || stackLoading">
      <NAlert v-if="errorMsg" type="error" class="mb-4">
        {{ errorMsg }}
      </NAlert>

      <NCard title="基本信息" size="small" class="mb-4">
        <NDescriptions v-if="threadDetail" :column="3" bordered label-placement="left" size="small">
          <NDescriptionsItem label="线程ID">
            {{ threadDetail.threadId }}
          </NDescriptionsItem>
          <NDescriptionsItem label="线程名称">
            {{ threadDetail.name }}
          </NDescriptionsItem>
          <NDescriptionsItem label="线程状态">
            <NTag :type="getStateTagType(threadDetail.state)" size="small">
              {{ threadStateMap[threadDetail.state as ThreadState]?.label || threadDetail.state }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="守护线程">
            <NTag :type="threadDetail.daemon ? 'success' : 'default'" size="small">
              {{ threadDetail.daemon ? '是' : '否' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="优先级">
            {{ threadDetail.priority || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="线程组">
            {{ threadDetail.threadGroup || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="CPU时间">
            {{ formatCpuTime(threadDetail.cpuTimeNanos) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="阻塞次数">
            {{ threadDetail.blockedCount || 0 }}
          </NDescriptionsItem>
          <NDescriptionsItem label="等待次数">
            {{ threadDetail.waitedCount || 0 }}
          </NDescriptionsItem>
          <NDescriptionsItem label="类名">
            {{ threadDetail.className || '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard title="堆栈信息" size="small" class="mb-4">
        <template #header-extra>
          <NSpace>
            <NButton size="small" @click="copyStack">
              <template #icon>
                <NIcon aria-hidden="true"><CopyOutline /></NIcon>
              </template>
              复制
            </NButton>
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </template>

        <div v-if="threadStack" class="stack-container">
          <div class="stack-header">
            <NTag type="info" size="small">线程: {{ threadStack.threadName }}</NTag>
            <NTag :type="getStateTagType(threadStack.threadState)" size="small">
              {{ threadStateMap[threadStack.threadState as ThreadState]?.label || threadStack.threadState }}
            </NTag>
          </div>
          <div class="stack-frames">
            <div
              v-for="(frame, index) in threadStack.stackFrames"
              :key="index"
              class="stack-frame"
              :class="{ 'native-method': frame.nativeMethod }"
            >
              <span class="frame-index">{{ index + 1 }}</span>
              <span class="frame-content">
                at
                <span class="frame-class">{{ frame.className }}</span>
                .
                <span class="frame-method">{{ frame.methodName }}</span>
                <span class="frame-location">({{ frame.fileName || 'Unknown' }}:{{ frame.lineNumber || '?' }})</span>
              </span>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无堆栈信息" />
      </NCard>

      <NSpace justify="end">
        <NButton @click="emit('close')">关闭</NButton>
      </NSpace>
    </NSpin>
  </div>
</template>

<style scoped>
.thread-detail {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.stack-container {
  background: var(--hover-bg-color);
  border-radius: 4px;
  padding: 12px;
}

.stack-header {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.stack-frames {
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.6;
}

.stack-frame {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 2px 0;
}

.stack-frame.native-method {
  color: var(--text-3);
}

.frame-index {
  color: var(--text-3);
  min-width: 20px;
  text-align: right;
}

.frame-class {
  color: #4a90d9;
}

.frame-method {
  color: var(--text-1);
}

.frame-location {
  color: var(--text-3);
}
</style>

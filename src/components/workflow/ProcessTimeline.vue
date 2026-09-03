/**
 * ProcessTimeline - 流程时间线组件
 *
 * 功能:
 * 1. 展示流程流转记录
 * 2. 显示操作人信息
 * 3. 显示附件和印章
 * 4. 支持加载更多
 */
<script setup lang="ts">
import { getLocale } from '@/utils/format';
import { ref, computed, watch, onMounted } from 'vue';
import {
  NCard,
  NAvatar,
  NTag,
  NSpace,
  NImage,
  NImageGroup,
  NButton,
  NEmpty,
  NSpin,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { TimelineItem, TimelineItemType, TimelineStatus } from '@/service/api/workflow/types';
import { fetchProcessTimeline } from '@/service/api/workflow';

defineOptions({ name: 'ProcessTimeline' });

interface Props {
  /** 流程数据 */
  data?: TimelineItem[];
  /** 流程实例ID */
  instId?: string;
  /** 是否显示头像 */
  showAvatar?: boolean;
  /** 是否显示附件 */
  showAttachments?: boolean;
  /** 是否显示印章 */
  showStamps?: boolean;
  /** 加载状态 */
  loading?: boolean;
  /** 最大显示数量 */
  maxCount?: number;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  instId: '',
  showAvatar: true,
  showAttachments: true,
  showStamps: true,
  loading: false,
  maxCount: 0
});

const emit = defineEmits<{
  (e: 'itemClick', item: TimelineItem): void;
  (e: 'loadMore'): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 加载状态
const internalLoading = ref(false);
const timelineData = ref<TimelineItem[]>([]);

// 操作类型配置
const typeConfig: Record<TimelineItemType, { icon: string; color: string; label: string }> = {
  start: { icon: 'material-symbols:play-arrow', color: '#1890ff', label: '发起' },
  submit: { icon: 'material-symbols:send', color: '#1890ff', label: '提交' },
  approve: { icon: 'material-symbols:check-circle', color: '#52c41a', label: '审批' },
  reject: { icon: 'material-symbols:cancel', color: '#ff4d4f', label: '驳回' },
  withdraw: { icon: 'material-symbols:undo', color: '#faad14', label: '撤回' },
  delegate: { icon: 'material-symbols:swap-horiz', color: '#722ed1', label: '转交' },
  transfer: { icon: 'material-symbols:arrow-forward', color: '#13c2c2', label: '转发' },
  add_sign: { icon: 'material-symbols:person-add', color: '#fa8c16', label: '加签' },
  remove_sign: { icon: 'material-symbols:person-remove', color: '#8c8c8c', label: '减签' },
  cc: { icon: 'material-symbols:forward', color: '#eb2f96', label: '抄送' },
  urge: { icon: 'material-symbols:notifications-active', color: '#fa8c16', label: '催办' },
  end: { icon: 'material-symbols:stop-circle', color: '#52c41a', label: '结束' },
  suspend: { icon: 'material-symbols:pause-circle', color: '#faad14', label: '挂起' },
  activate: { icon: 'material-symbols:play-circle', color: '#1890ff', label: '激活' }
};

// 状态配置
const statusConfig: Record<TimelineStatus, { color: string; bg: string }> = {
  pending: { color: '#8c8c8c', bg: '#f5f5f5' },
  current: { color: '#1890ff', bg: '#e6f7ff' },
  completed: { color: '#52c41a', bg: '#f6ffed' },
  rejected: { color: '#ff4d4f', bg: '#fff2f0' },
  skipped: { color: '#faad14', bg: '#fffbe6' }
};

// 合并数据
const mergedData = computed(() => {
  const data = props.data?.length ? props.data : timelineData.value;
  return props.maxCount > 0 ? data.slice(0, props.maxCount) : data;
});

// 是否显示加载更多
const showLoadMore = computed(() => {
  const totalCount = props.data?.length || timelineData.value.length;
  return props.maxCount > 0 && totalCount > props.maxCount;
});

// 获取类型配置
function getTypeConfig(type: TimelineItemType) {
  return typeConfig[type] || typeConfig.approve;
}

// 获取状态配置
function getStatusConfig(status: TimelineStatus) {
  return statusConfig[status] || statusConfig.pending;
}

// 加载时间线数据
async function loadTimeline() {
  if (!props.instId || props.data?.length) return;

  internalLoading.value = true;
  try {
    const data = await fetchProcessTimeline(props.instId);
    timelineData.value = data || [];
  } catch (error) {
    console.error('加载时间线失败', error);
    message.error('加载时间线失败');
  } finally {
    internalLoading.value = false;
  }
}

// 点击事件
function handleItemClick(item: TimelineItem) {
  emit('itemClick', item);
}

// 加载更多
function loadMore() {
  emit('loadMore');
}

// 刷新
function refresh() {
  if (props.instId) {
    timelineData.value = [];
    loadTimeline();
  }
  emit('refresh');
}

// 格式化日期
function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    // 1分钟内
    if (diff < 60 * 1000) {
      return '刚刚';
    }
    // 1小时内
    if (diff < 60 * 60 * 1000) {
      return `${Math.floor(diff / (60 * 1000))} 分钟前`;
    }
    // 24小时内
    if (diff < 24 * 60 * 60 * 1000) {
      return `${Math.floor(diff / (60 * 60 * 1000))} 小时前`;
    }
    // 超过24小时返回具体时间
    return date.toLocaleString(getLocale(), {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return dateStr;
  }
}

// 格式化时长
function formatDuration(ms?: number): string {
  if (!ms) return '';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days} 天 ${hours % 24} 小时`;
  if (hours > 0) return `${hours} 小时 ${minutes % 60} 分钟`;
  if (minutes > 0) return `${minutes} 分钟`;
  return `${seconds} 秒`;
}

// 获取结果标签类型
function getResultTagType(result?: string): string {
  switch (result) {
    case 'pass': return 'success';
    case 'reject': return 'error';
    case 'return': return 'warning';
    case 'transfer': return 'info';
    case 'delegate': return 'info';
    case 'cancel': return 'default';
    default: return 'default';
  }
}

// 获取结果文本
function getResultText(result?: string): string {
  switch (result) {
    case 'pass': return '通过';
    case 'reject': return '驳回';
    case 'return': return '退回';
    case 'transfer': return '转发';
    case 'delegate': return '转交';
    case 'cancel': return '取消';
    default: return result || '';
  }
}

// 获取头像
function getAvatar(item: TimelineItem): string {
  return item.operatorAvatar || item.assigneeAvatar || '';
}

// 获取显示名称
function getDisplayName(item: TimelineItem): string {
  return item.operatorName || item.assigneeName || '未知';
}

// 挂载时加载
onMounted(() => {
  if (props.instId) {
    loadTimeline();
  }
});

// 监听实例ID变化
watch(() => props.instId, (val) => {
  if (val) {
    loadTimeline();
  }
});

// 暴露方法
defineExpose({
  loadTimeline,
  loadMore,
  refresh
});
</script>

<template>
  <div class="process-timeline">
    <NSpin :show="loading || internalLoading">
      <div v-if="mergedData.length > 0" class="timeline">
        <div
          v-for="(item, index) in mergedData"
          :key="item.id || index"
          class="timeline-item"
          :class="{ 'is-last': index === mergedData.length - 1 }"
          @click="handleItemClick(item)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <!-- 时间线 -->
          <div class="timeline-line" v-if="index < mergedData.length - 1" />

          <!-- 节点图标 -->
          <div class="timeline-node">
            <div
              class="node-icon"
              :style="{ backgroundColor: getTypeConfig(item.type).color }"
            >
              <Icon :icon="getTypeConfig(item.type).icon" aria-hidden="true" />
            </div>
          </div>

          <!-- 内容区 -->
          <div class="timeline-content">
            <NCard size="small" class="item-card">
              <!-- 头部信息 -->
              <div class="item-header">
                <NSpace align="center" :size="12">
                  <!-- 头像 -->
                  <NAvatar
                    v-if="showAvatar"
                    :src="getAvatar(item)"
                    :size="32"
                    round
                    class="item-avatar"
                  >
                    {{ getDisplayName(item).charAt(0) }}
                  </NAvatar>

                  <!-- 信息 -->
                  <div class="item-info">
                    <div class="item-names">
                      <span class="item-operator">{{ getDisplayName(item) }}</span>
                      <NTag
                        size="tiny"
                        :color="{ color: getTypeConfig(item.type).color + '20', textColor: getTypeConfig(item.type).color }"
                      >
                        {{ getTypeConfig(item.type).label }}
                      </NTag>
                      <NTag
                        v-if="item.result"
                        size="tiny"
                        :type="getResultTagType(item.result) as any"
                      >
                        {{ getResultText(item.result) }}
                      </NTag>
                    </div>
                    <div class="item-meta">
                      <span v-if="item.stepName" class="item-step">{{ item.stepName }}</span>
                      <span class="item-time">{{ formatDate(item.operateTime) }}</span>
                      <span v-if="item.duration" class="item-duration">
                        ({{ formatDuration(item.duration) }})
                      </span>
                    </div>
                  </div>
                </NSpace>

                <!-- 超时标识 -->
                <NTooltip v-if="item.overdue">
                  <template #trigger>
                    <NTag type="warning" size="small">
                      <template #icon>
                        <Icon icon="material-symbols:schedule" aria-hidden="true" />
                      </template>
                      已超时
                    </NTag>
                  </template>
                  该节点已超过规定处理时限
                </NTooltip>
              </div>

              <!-- 审批意见 -->
              <div v-if="item.opinion" class="item-opinion">
                <div class="opinion-label">意见:</div>
                <div class="opinion-content">{{ item.opinion }}</div>
              </div>

              <!-- 印章 -->
              <div v-if="showStamps && item.stamps?.length" class="item-stamps">
                <div class="stamps-label">印章:</div>
                <NImageGroup>
                  <NSpace>
                    <NImage
                      v-for="stamp in item.stamps"
                      :key="stamp.id"
                      :src="stamp.stampId"
                      width="40"
                      height="40"
                      object-fit="contain"
                      class="stamp-image"
                    />
                  </NSpace>
                </NImageGroup>
              </div>

              <!-- 附件 -->
              <div v-if="showAttachments && item.attachments?.length" class="item-attachments">
                <div class="attachments-label">附件:</div>
                <NSpace>
                  <NButton
                    v-for="attachment in item.attachments"
                    :key="attachment.id"
                    size="small"
                    quaternary
                    tag="a"
                    :href="attachment.fileUrl"
                    target="_blank"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:attach-file" aria-hidden="true" />
                    </template>
                    {{ attachment.fileName }}
                  </NButton>
                </NSpace>
              </div>
            </NCard>
          </div>
        </div>

        <!-- 加载更多 -->
        <div v-if="showLoadMore" class="load-more">
          <NButton quaternary type="primary" @click="loadMore">
            加载更多
          </NButton>
        </div>
      </div>

      <NEmpty v-else-if="!loading && !internalLoading" description="暂无流程记录">
        <template #extra>
          <NButton size="small" @click="refresh">刷新</NButton>
        </template>
      </NEmpty>
    </NSpin>
  </div>
</template>

<style scoped>
.process-timeline {
  width: 100%;
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.timeline-item {
  display: flex;
  position: relative;
  padding-bottom: 16px;
}

.timeline-item.is-last {
  padding-bottom: 0;
}

.timeline-line {
  position: absolute;
  left: 19px;
  top: 40px;
  bottom: 0;
  width: 2px;
  background: var(--n-border-color);
}

.timeline-item.is-last .timeline-line {
  display: none;
}

.timeline-node {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}

.node-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.timeline-content {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
}

.item-card {
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.item-card:hover {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-names {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.item-operator {
  font-weight: 500;
  font-size: 14px;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.item-step {
  color: var(--n-text-color-2);
}

.item-opinion {
  margin-top: 12px;
  padding: 12px;
  background: #fafafa;
  border-radius: 6px;
}

.opinion-label {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-bottom: 4px;
}

.opinion-content {
  font-size: 14px;
  color: var(--n-text-color-1);
  line-height: 1.6;
  white-space: pre-wrap;
}

.item-stamps,
.item-attachments {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.stamps-label,
.attachments-label {
  font-size: 12px;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}

.stamp-image {
  border: 1px solid var(--n-border-color);
  border-radius: 4px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding-top: 16px;
}
</style>

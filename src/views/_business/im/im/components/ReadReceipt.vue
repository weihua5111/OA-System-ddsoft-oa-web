<script setup lang="ts">
/**
 * FlowEngine IM 已读回执组件
 * 显示消息已读状态和已读人员列表
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NCard, NImage, NModal, NSpin, NTag } from 'naive-ui';
import { getLocale } from '@/utils/format';
import type { ReadRecord } from '../types/im';
import * as imApi from '../api/index';
import { resolveImStaticUrl } from '../utils/media-url';
import ImEmpty from './ImEmpty.vue';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 消息ID */
  msgId: string;
  /** 消息内容 */
  messageContent?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

// 加载状态
const loading = ref(false);

// 已读记录列表
const readRecords = ref<ReadRecord[]>([]);

// 统计数据
const stats = computed(() => ({
  total: readRecords.value.length,
  readNames: readRecords.value.map(r => r.userName).join('、')
}));

// 加载已读记录
async function loadReadRecords() {
  if (!props.msgId) return;

  loading.value = true;
  try {
    const res = await imApi.fetchMsgReadInfo({ msgId: props.msgId });
    readRecords.value = res.data || [];
  } catch {
    readRecords.value = [];
  } finally {
    loading.value = false;
  }
}

// 格式化时间
function formatTime(timeStr: string): string {
  if (!timeStr) return '';
  const date = new Date(timeStr);
  return date.toLocaleString(getLocale(), {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// 关闭对话框
function handleClose() {
  emit('update:show', false);
}

// 头像加载失败
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/touxiang.svg';
}

// 监听显示变化
watch(
  () => props.show,
  val => {
    if (val) {
      loadReadRecords();
    }
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="已读详情"
    :style="{ width: '400px' }"
    @update:show="v => emit('update:show', v)"
  >
    <NSpin :show="loading">
      <!-- 消息预览 -->
      <div v-if="messageContent" class="message-preview">
        <div class="preview-label">消息内容：</div>
        <div class="preview-content">{{ messageContent }}</div>
      </div>

      <!-- 统计信息 -->
      <div class="stats-section">
        <NTag type="success">已读 {{ stats.total }} 人</NTag>
      </div>

      <!-- 已读人员列表 -->
      <div class="read-list">
        <ImEmpty v-if="readRecords.length === 0" text="暂无已读记录" />

        <div v-else class="read-items">
          <div v-for="record in readRecords" :key="record.id" class="read-item">
            <div class="user-avatar">
              <NImage
                :src="record.userAvatar ? resolveImStaticUrl(record.userAvatar) : '/image/touxiang.svg'"
                width="40"
                height="40"
                round
                :img-props="{ onError: handleAvatarError }"
              >
                <template #error>
                  <img src="/image/touxiang.svg" alt="" width="40" height="40" />
                </template>
              </NImage>
            </div>
            <div class="user-info">
              <div class="user-name">{{ record.userName }}</div>
              <div class="read-time">{{ formatTime(record.readTime) }}</div>
            </div>
            <div class="read-status">
              <i class="i-carbon-checkmark text-green-500" />
            </div>
          </div>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">关闭</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.message-preview {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 16px;
}

.preview-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.preview-content {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.stats-section {
  margin-bottom: 16px;
}

.read-list {
  max-height: 300px;
  overflow-y: auto;
}

.read-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.read-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.read-item:hover {
  background: var(--hover-bg-color);
}

.user-avatar {
  flex-shrink: 0;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 14px;
  color: var(--text-1);
}

.read-time {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.read-status {
  flex-shrink: 0;
  font-size: 16px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
}
</style>

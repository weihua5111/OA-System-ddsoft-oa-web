<script setup lang="ts">
/**
 * 会议日志弹窗组件
 *
 * 展示会议的操作日志记录
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NCard,
  NList,
  NListItem,
  NSpace,
  NAvatar,
  NEmpty,
  NSpin,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
;
import type { MeetingLog } from '../../types';
import { fetchMeetingLog } from '../../api';

const props = defineProps<{
  visible: boolean;
  meetingId: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
}>();

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 日志列表 */
const logList = ref<MeetingLog[]>([]);

/** 格式化日志日期 */
function formatLogDate(createDate?: string): { date: string; time: string } {
  if (!createDate) return { date: '', time: '' };

  const dateObj = new Date(createDate);
  const date = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  const time = `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}:${String(dateObj.getSeconds()).padStart(2, '0')}`;

  return { date, time };
}

/** 加载日志 */
async function loadLogList() {
  if (!props.meetingId) return;

  loading.value = true;

  try {
    const res = await fetchMeetingLog({ tableId: props.meetingId });
    if (res?.code === '0' || res?.code === 0) {
      // 处理日志数据，格式化日期
      logList.value = (res.data || []).map(log => {
        const { date, time } = formatLogDate(log.createDate);
        return {
          ...log,
          _formattedDate: date,
          _formattedTime: time
        };
      });
    }
  } catch (error) {
    console.error('加载日志失败:', error);
    message.error('加载日志失败');
  } finally {
    loading.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 监听显示状态 */
watch(() => props.visible, (val) => {
  if (val) {
    loadLogList();
  }
}, { immediate: true });
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="会议日志"
    style="width: 600px;"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NEmpty v-if="!loading && logList.length === 0" description="暂无日志" />

      <div v-else class="log-timeline">
        <NTimeline>
          <NTimelineItem
            v-for="log in logList"
            :key="log.id"
            type="info"
            :title="log.userName"
            :content="log.memo"
          >
            <template #header>
              <NSpace align="center" :size="16">
                <NAvatar :size="32" round>{{ log.userName?.charAt(0) || 'U' }}</NAvatar>
                <div class="log-user-info">
                  <span class="log-username">{{ log.userName }}</span>
                  <span class="log-date">
                    {{ (log as any)._formattedDate }} {{ (log as any)._formattedTime }}
                  </span>
                </div>
              </NSpace>
            </template>
            <template #default>
              <div class="log-memo">{{ log.memo }}</div>
            </template>
          </NTimelineItem>
        </NTimeline>
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped lang="scss">
.log-timeline {
  padding: 8px 0;
  max-height: 500px;
  overflow-y: auto;
}

.log-user-info {
  display: flex;
  flex-direction: column;

  .log-username {
    font-weight: 600;
    color: #333;
  }

  .log-date {
    font-size: 12px;
    color: #999;
  }
}

.log-memo {
  margin-top: 8px;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  color: #666;
  font-size: 14px;
  line-height: 1.6;
}
</style>

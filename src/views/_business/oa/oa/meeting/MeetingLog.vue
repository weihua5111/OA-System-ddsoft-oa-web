<script setup lang="ts">
/**
 * 会议日志组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 操作日志时间线展示
 * 2. 按日期分组显示日志
 * 3. 显示操作用户和操作内容
 * 
 * @author chenweihua (对齐j前端 meetingLog.vue)
 */
import { ref, reactive, computed, watch } from 'vue';
import {
  NDrawer, NTimeline, NTimelineItem, NText, NEmpty, NIcon,
  NSpace
} from 'naive-ui';
;
import dayjs from 'dayjs';
import { fetchMeetingLog, type MeetingLog } from '@/service/api/oa';

// 消息实例
// const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 是否显示抽屉 */
  show: boolean;
  /** 会议ID */
  meetingId?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  meetingId: null
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

// ==================== 状态定义 ====================

/** 抽屉显示状态 */
const drawerShow = computed({
  get: () => props.show,
  set: (val) => emit('update:show', val)
});

/** 会议ID */
const meetingId = ref<string | null>(null);

/** 日志列表 */
const logList = ref<MeetingLog[]>([]);

// ==================== 方法定义 ====================

/**
 * 显示日志（对应j前端 show）
 */
async function handleShow(id: string) {
  if (!id) return;
  
  meetingId.value = id;
  drawerShow.value = true;
  
  try {
    const res = await fetchMeetingLog(id);
    const data = res?.rows || res || [];
    
    if (!Array.isArray(data)) {
      logList.value = [];
      return;
    }
    
    // 处理日期显示（对应j前端日期格式化逻辑）
    let oldDate = '';
    logList.value = data.map((log: any) => {
      const newDate = dayjs(log.createDate).format('YYYY-MM-DD');
      if (newDate === oldDate) {
        // 同一天只显示时间
        log.createDate = dayjs(log.createDate).format('HH:mm:ss');
      } else {
        // 不同日期显示完整日期
        oldDate = newDate;
        log.createDate = dayjs(log.createDate).format('YYYY-MM-DD/dddd HH:mm:ss');
      }
      return log;
    });
  } catch (error) {
    console.error('Load log error:', error);
    logList.value = [];
  }
}

/**
 * 关闭抽屉
 */
function handleClose() {
  drawerShow.value = false;
}

// 暴露方法给父组件
defineExpose({
  show: handleShow
});

/** 监听 props.meetingId 变化，自动加载数据 */
watch(() => props.meetingId, (val) => {
  if (val) {
    handleShow(val);
  }
});
</script>

<template>
  <n-drawer
    v-model:show="drawerShow"
    title="操作日志"
    placement="right"
    :width="700"
    :mask-closable="true"
    @update:show="(val) => emit('update:show', val)"
  >
    <div v-if="logList.length === 0" class="empty-box">
      <n-empty description="暂无日志" />
    </div>
    <n-timeline v-else class="log-timeline">
      <n-timeline-item
        v-for="log in logList"
        :key="log.id"
        :time="log.createDate"
        line-type="solid"
        type="info"
      >
        <template #header>
          <n-space align="center">
            <n-icon :component="PersonOutline" aria-hidden="true" />
            <n-text depth="3">【{{ log.userName }}】</n-text>
            <n-text>{{ log.memo }}</n-text>
          </n-space>
        </template>
      </n-timeline-item>
    </n-timeline>
  </n-drawer>
</template>

<style scoped>
.empty-box {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
}

.log-timeline {
  padding: 16px;
}

:deep(.n-timeline-item__header) {
  margin-bottom: 4px;
}
</style>

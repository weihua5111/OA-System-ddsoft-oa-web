<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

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

const currentTime = ref('');
const checkIn = ref({ startTime: '09:00', endTime: '', status: '正常' });
let timer: any;
onMounted(() => {
  const updateTime = () => {
    currentTime.value = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };
  updateTime();
  timer = setInterval(updateTime, 1000);
});
onUnmounted(() => clearInterval(timer));
const handleCheckIn = (type: string) => {
  const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (type === 'start') checkIn.value.startTime = now;
  else checkIn.value.endTime = now;
};
</script>

<template>
  <div class="checkin-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '考勤打卡' }}</span>
      <span class="current-time">{{ currentTime }}</span>
    </div>
    <div class="panel-content">
      <div class="checkin-buttons">
        <div class="checkin-btn">
          <ElButton type="primary" size="large" circle @click="handleCheckIn('start')">
            <ElIcon size="24"><Position /></ElIcon>
          </ElButton>
          <div class="btn-label">上班打卡</div>
          <div class="checkin-time">{{ checkIn.startTime || '--:--' }}</div>
        </div>
        <div class="checkin-btn">
          <ElButton type="success" size="large" circle @click="handleCheckIn('end')">
            <ElIcon size="24"><Position /></ElIcon>
          </ElButton>
          <div class="btn-label">下班打卡</div>
          <div class="checkin-time">{{ checkIn.endTime || '--:--' }}</div>
        </div>
      </div>
      <div class="checkin-status">
        <ElTag :type="checkIn.status === '正常' ? 'success' : 'warning'">{{ checkIn.status }}</ElTag>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
.checkin-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
}
.title {
  font-weight: 600;
  color: #fff;
}
.current-time {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
}
.panel-content {
  padding: 24px 16px;
  color: #fff;
}
.checkin-buttons {
  display: flex;
  justify-content: space-around;
  margin-bottom: 20px;
}
.checkin-btn {
  text-align: center;
}
.btn-label {
  margin-top: 12px;
  font-size: 14px;
}
.checkin-time {
  margin-top: 4px;
  font-size: 12px;
  opacity: 0.8;
}
.checkin-status {
  text-align: center;
}
</style>

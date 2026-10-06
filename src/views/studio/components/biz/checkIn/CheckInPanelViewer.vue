<!--
  20261006-chenweihua
  CheckInPanelViewer — 考勤打卡
  设计侧 131 行；保持极简，实时时钟 + 上下班打卡
-->
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

const { config, width, height } = defineProps<{
  config?: Record<string, unknown>;
  width?: number;
  height?: number;
}>();

const currentTime = ref('');
const startTime = ref('09:00');
const endTime = ref('');
const status = ref('正常');
let timer: ReturnType<typeof setInterval>;

const update = () => {
  currentTime.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const punch = (type: 'start' | 'end') => {
  const t = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (type === 'start') {
    startTime.value = t;
    status.value = '正常';
  } else {
    endTime.value = t;
    status.value = '已打卡';
  }
};

onMounted(() => {
  update();
  timer = setInterval(update, 1000);
});
onUnmounted(() => clearInterval(timer));
</script>

<template>
  <div class="c" :style="{ width: width ? `${width}px` : '100%', height: height ? `${height}px` : '100%' }">
    <div class="h">
      <span class="t">{{ (config?.title as string) || '考勤打卡' }}</span>
      <span class="tm">{{ currentTime }}</span>
    </div>
    <div class="b">
      <div class="r">
        <button class="btn s" @click="punch('start')">
          <span class="ic">上</span>
          <div class="l">上班打卡</div>
          <div class="v">{{ startTime || '--:--' }}</div>
        </button>
        <button class="btn e" @click="punch('end')">
          <span class="ic">下</span>
          <div class="l">下班打卡</div>
          <div class="v">{{ endTime || '--:--' }}</div>
        </button>
      </div>
      <div class="st" :class="status === '正常' ? 'ok' : 'dn'">{{ status }}</div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.t {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.tm {
  font-size: 14px;
  color: #6b7280;
  font-family: monospace;
}
.b {
  flex: 1;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}
.r {
  display: flex;
  gap: 24px;
}
.btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 24px;
  border: none;
  border-radius: 50%;
  width: 80px;
  height: 80px;
  cursor: pointer;
  color: #fff;
  font-size: 12px;
}
.btn.s {
  background: #409eff;
}
.btn.e {
  background: #67c23a;
}
.ic {
  font-size: 20px;
  font-weight: 700;
}
.l {
  font-size: 12px;
  margin-top: 2px;
}
.v {
  font-size: 12px;
  opacity: 0.9;
  margin-top: 2px;
}
.st {
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
}
.st.ok {
  background: #ecfdf5;
  color: #059669;
}
.st.dn {
  background: #fff7ed;
  color: #ea580c;
}
</style>

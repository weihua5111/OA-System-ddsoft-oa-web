<!--
  20261006-chenweihua
  CheckInPanelViewer — 考勤打卡
  设计侧 131 行；保持极简，实时时钟 + 上下班打卡
-->
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface CheckInConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const { config, width, height } = defineProps<{
  config?: CheckInConfig;
  width?: number;
  height?: number;
}>();

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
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

function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="c" :style="{ width: width ? `${width}px` : '100%', height: height ? `${height}px` : '100%' }">
    <div class="h">
      <PanelHeader
        :title="config?.title || '考勤打卡'"
        :show-title="config?.showBuiltinTitle"
        :more="config?.builtinMore"
        @more="handleMore"
      />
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
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tm {
  font-size: 14px;
  color: #6b7280;
  font-family: var(--font-mono);
  margin-right: 16px;
  flex-shrink: 0;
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

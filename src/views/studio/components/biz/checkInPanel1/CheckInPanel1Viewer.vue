<!--
  20261006-chenweihua
  CheckInPanel1Viewer — 考勤打卡详情（含今日打卡/最近记录）
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface CheckInPanel1Config {
  title?: string;
  /** 公司名称（配置可覆盖，缺省显示默认值） */
  company?: string;
  /** 员工姓名（配置可覆盖，缺省显示默认值） */
  user?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: CheckInPanel1Config;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '考勤打卡');
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const currentTime = ref('');
const currentDate = ref('');
const currentWeekday = ref('');
const hasIn = ref(false);
const hasOut = ref(false);
const inTime = ref('');
const outTime = ref('');
let timer: ReturnType<typeof setInterval>;

const records = ref([
  { id: 1, date: '今天', inTime: '08:32', outTime: '18:05', status: 'normal', text: '正常' },
  { id: 2, date: '昨天', inTime: '08:28', outTime: '18:12', status: 'normal', text: '正常' },
  { id: 3, date: '前天', inTime: '08:45', outTime: '18:03', status: 'late', text: '迟到' },
  { id: 4, date: '周一', inTime: '08:30', outTime: '17:58', status: 'normal', text: '正常' }
]);

const sc = (s: string) =>
  (({ normal: 'ok', late: 'wr', early: 'wr', absent: 'ab' }) as Record<string, string>)[s] || 'ok';

const tick = () => {
  const n = new Date();
  currentTime.value = n.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  currentDate.value = n.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
  currentWeekday.value = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][n.getDay()];
};

const punchIn = () => {
  if (!hasIn.value) {
    inTime.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    hasIn.value = true;
  }
};
const punchOut = () => {
  if (hasIn.value && !hasOut.value) {
    outTime.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    hasOut.value = true;
  }
};

onMounted(() => {
  tick();
  timer = setInterval(tick, 1000);
});
onUnmounted(() => clearInterval(timer));
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <span class="tm">{{ currentTime }}</span>
    </div>
    <div class="b">
      <div class="info">
        <div class="comp">{{ config?.company || '若依科技' }}</div>
        <div class="u">{{ config?.user || '张明' }} · {{ currentDate }} {{ currentWeekday }}</div>
        <div class="loc">📍 公司总部 · 距离 86m</div>
      </div>
      <div class="acts">
        <button class="btn in" :disabled="hasIn" @click="punchIn">上班打卡</button>
        <button class="btn out" :disabled="!hasIn || hasOut" @click="punchOut">下班打卡</button>
      </div>
      <div class="rec">
        <div class="rt">最近记录</div>
        <div v-for="r in records" :key="r.id" class="rr">
          <span class="rd">{{ r.date }}</span>
          <span class="rtm">{{ r.inTime }} - {{ r.outTime }}</span>
          <span class="rs" :class="sc(r.status)">{{ r.text }}</span>
        </div>
      </div>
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
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tm {
  margin-right: 16px;
  font-size: 13px;
  color: #6b7280;
  font-family: var(--font-mono);
  flex-shrink: 0;
}
.b {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}
.info {
  margin-bottom: 16px;
}
.comp {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
}
.u {
  font-size: 13px;
  color: #4b5563;
  margin-top: 4px;
}
.loc {
  font-size: 12px;
  color: #6b7280;
  margin-top: 4px;
}
.acts {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}
.btn {
  flex: 1;
  padding: 12px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  cursor: pointer;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.in {
  background: #409eff;
}
.btn.out {
  background: #67c23a;
}
.rec {
  border-top: 1px solid #e5e7eb;
  padding-top: 12px;
}
.rt {
  font-size: 14px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 8px;
}
.rr {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  font-size: 13px;
  color: #374151;
  border-bottom: 1px solid #f3f4f6;
}
.rd {
  color: #6b7280;
}
.rs {
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
}
.rs.ok {
  background: #ecfdf5;
  color: #059669;
}
.rs.wr {
  background: #fff7ed;
  color: #c2410c;
}
.rs.ab {
  background: #fef2f2;
  color: #dc2626;
}
</style>

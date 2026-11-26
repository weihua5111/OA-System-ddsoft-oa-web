<!--
  20261006-chenweihua
  CheckIn2PanelViewer — 周打卡（日历条 + 最近记录）
  原设计 551 行含 Math.random；改为确定性示例数据，精简到 ≤500 行
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface CheckIn2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const { config, width, height } = defineProps<{
  config?: CheckIn2Config;
  width?: number;
  height?: number;
}>();

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const currentTime = ref('');
const currentDate = ref('');
const selected = ref(new Date());
let timer: ReturnType<typeof setInterval>;

const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const weekDates = computed(() => {
  const now = new Date();
  const d = now.getDay() || 7;
  const mon = new Date(now);
  mon.setDate(now.getDate() - d + 1);
  const out = [];
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(mon);
    date.setDate(mon.getDate() + i);
    const isToday = date.toDateString() === now.toDateString();
    const isWeekend = i >= 5;
    out.push({
      day: date.getDate(),
      isToday,
      isWeekend,
      isSelected: date.toDateString() === selected.value.toDateString(),
      hasRecord: !isWeekend && i < 5
    });
  }
  return out;
});

const records = ref([
  { id: 1, text: '上班打卡', time: '08:25:32', loc: '公司总部', status: 'normal' },
  { id: 2, text: '下班打卡', time: '18:02:15', loc: '公司总部', status: 'normal' },
  { id: 3, text: '外出打卡', time: '14:30:00', loc: '客户现场', status: 'normal' }
]);

const sc = (s: string) => (({ normal: 'ok', late: 'wr', absent: 'ab' }) as Record<string, string>)[s] || 'ok';

const tick = () => {
  const n = new Date();
  currentTime.value = n.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  currentDate.value = n.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
};

onMounted(() => {
  tick();
  timer = setInterval(tick, 1000);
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
        :title="config?.title || '周打卡'"
        :show-title="config?.showBuiltinTitle"
        :more="config?.builtinMore"
        @more="handleMore"
      />
      <span class="tm">{{ currentTime }}</span>
    </div>
    <div class="b">
      <div class="info">{{ currentDate }} · 📍 公司总部 · 距离 128m</div>
      <div class="wd">
        <div
          v-for="(w, i) in weekDates"
          :key="i"
          class="wc"
          :class="{ sel: w.isSelected, today: w.isToday, weekend: w.isWeekend }"
          @click="selected = new Date(new Date().setDate(new Date().getDate() - (new Date().getDay() || 7) + 1 + i))"
        >
          <div class="wn">{{ weekDays[i] }}</div>
          <div class="wdn">{{ w.day }}</div>
          <div v-if="w.hasRecord" class="dot" />
        </div>
      </div>
      <div class="rec">
        <div class="rt">打卡记录</div>
        <div v-for="r in records" :key="r.id" class="rr">
          <span class="rtxt">{{ r.text }}</span>
          <span class="rtm">{{ r.time }}</span>
          <span class="rloc">{{ r.loc }}</span>
          <span class="rs" :class="sc(r.status)">{{ r.status === 'normal' ? '正常' : '异常' }}</span>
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
  gap: 8px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tm {
  font-size: 13px;
  color: #6b7280;
  font-family: var(--font-mono);
  margin-right: 16px;
  flex-shrink: 0;
}
.b {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}
.info {
  font-size: 13px;
  color: #4b5563;
  margin-bottom: 12px;
}
.wd {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.wc {
  flex: 1;
  text-align: center;
  padding: 8px 0;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid #e5e7eb;
  position: relative;
}
.wc.sel {
  border-color: #409eff;
  background: #eff6ff;
}
.wc.today {
  font-weight: 700;
  color: #2563eb;
}
.wc.weekend {
  color: #9ca3af;
}
.wn {
  font-size: 11px;
  color: #6b7280;
}
.wdn {
  font-size: 16px;
  margin-top: 2px;
}
.dot {
  width: 6px;
  height: 6px;
  background: #22c55e;
  border-radius: 50%;
  margin: 4px auto 0;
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
.rtxt {
  flex: 1;
}
.rtm {
  color: #6b7280;
  margin-right: 8px;
}
.rloc {
  color: #6b7280;
  margin-right: 8px;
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

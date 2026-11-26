<!--
  20261006-chenweihua
  CheckIn3PanelViewer — 月历打卡统计（原 543 行含 Math.random；改为确定性静态数据，精简 ≤500 行）
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface CheckIn3Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const { config, width, height } = defineProps<{
  config?: CheckIn3Config;
  width?: number;
  height?: number;
}>();

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const year = ref(new Date().getFullYear());
const month = ref(new Date().getMonth());
const currentTime = ref('');
let timer: ReturnType<typeof setInterval>;

const monthLabel = computed(() => `${year.value}年${month.value + 1}月`);

const days = computed(() => {
  const first = new Date(year.value, month.value, 1);
  const last = new Date(year.value, month.value + 1, 0);
  const start = first.getDay() || 7;
  const out = [];
  for (let i = 1; i < start; i += 1) out.push({ day: 0, isToday: false, isWeekend: false, hasRecord: false, type: '' });
  const today = new Date();
  for (let i = 1; i <= last.getDate(); i += 1) {
    const d = new Date(year.value, month.value, i);
    const wd = d.getDay();
    const isWeekend = wd === 0 || wd === 6;
    const isToday = d.toDateString() === today.toDateString();
    const hasRecord = !isWeekend && i <= 20 && i % 3 !== 0;
    let type = '';
    if (hasRecord) type = i % 7 === 0 ? 'late' : 'normal';
    out.push({ day: i, isToday, isWeekend, hasRecord, type });
  }
  return out;
});

const prev = () => {
  month.value -= 1;
  if (month.value < 0) {
    month.value = 11;
    year.value -= 1;
  }
};
const next = () => {
  month.value += 1;
  if (month.value > 11) {
    month.value = 0;
    year.value += 1;
  }
};

const tick = () => {
  currentTime.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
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
        :title="config?.title || '考勤月历'"
        :show-title="config?.showBuiltinTitle"
        :more="config?.builtinMore"
        @more="handleMore"
      />
      <span class="tm">{{ currentTime }}</span>
    </div>
    <div class="b">
      <div class="ctrl">
        <button class="nav" @click="prev">‹</button>
        <span class="ml">{{ monthLabel }}</span>
        <button class="nav" @click="next">›</button>
      </div>
      <div class="summary">
        <div class="si">
          <div class="sv">20</div>
          <div class="sl">应到天数</div>
        </div>
        <div class="si">
          <div class="sv ok">18</div>
          <div class="sl">正常</div>
        </div>
        <div class="si">
          <div class="sv wr">2</div>
          <div class="sl">迟到</div>
        </div>
        <div class="si">
          <div class="sv ab">0</div>
          <div class="sl">缺勤</div>
        </div>
      </div>
      <div class="cal">
        <div v-for="w in weekdays" :key="w" class="cw">{{ w }}</div>
        <div
          v-for="(d, i) in days"
          :key="i"
          class="cd"
          :class="{ today: d.isToday, weekend: d.isWeekend, late: d.type === 'late', normal: d.type === 'normal' }"
        >
          <span v-if="d.day">{{ d.day }}</span>
        </div>
      </div>
      <div class="leg">
        <span class="lg">
          <span class="dot ok" />
          正常
        </span>
        <span class="lg">
          <span class="dot wr" />
          迟到
        </span>
        <span class="lg">
          <span class="dot ab" />
          缺勤
        </span>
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
.ctrl {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 12px;
}
.nav {
  width: 28px;
  height: 28px;
  border: 1px solid #e5e7eb;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  cursor: pointer;
  font-size: 16px;
}
.ml {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
}
.summary {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}
.si {
  flex: 1;
  text-align: center;
  padding: 10px;
  border-radius: 8px;
  background: #f9fafb;
}
.sv {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
}
.sv.ok {
  color: #059669;
}
.sv.wr {
  color: #c2410c;
}
.sv.ab {
  color: #dc2626;
}
.sl {
  font-size: 11px;
  color: #6b7280;
  margin-top: 2px;
}
.cal {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 10px;
}
.cw {
  text-align: center;
  font-size: 12px;
  color: #9ca3af;
  padding: 4px;
}
.cd {
  text-align: center;
  padding: 6px 0;
  border-radius: 6px;
  font-size: 13px;
  color: #374151;
  min-height: 28px;
}
.cd.today {
  background: #eff6ff;
  color: #2563eb;
  font-weight: 700;
}
.cd.weekend {
  color: #9ca3af;
}
.cd.normal {
  background: #ecfdf5;
  color: #059669;
}
.cd.late {
  background: #fff7ed;
  color: #c2410c;
}
.leg {
  display: flex;
  gap: 16px;
  justify-content: center;
  font-size: 12px;
  color: #6b7280;
}
.lg {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.dot.ok {
  background: #22c55e;
}
.dot.wr {
  background: #f97316;
}
.dot.ab {
  background: #ef4444;
}
</style>

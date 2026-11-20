<!--
  20261006-chenweihua
  CheckIn4PanelViewer — 周工时统计（原 580 行含 Math.random；改为确定性数据，精简 ≤500 行）
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface CheckIn4Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: CheckIn4Config;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '周工时统计');
const handleMore = (action: MoreAction) => {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
};

const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const notes = ref([
  { id: 1, date: '周一', content: '正常打卡出勤' },
  { id: 2, date: '周二', content: '正常打卡出勤' },
  { id: 3, date: '周三', content: '正常打卡出勤' },
  { id: 4, date: '周四', content: '正常打卡出勤' },
  { id: 5, date: '周五', content: '正常打卡出勤' }
]);

const days = computed(() => {
  const today = new Date();
  const out = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date();
    d.setDate(today.getDate() - today.getDay() + 1 + i);
    const isToday = d.toDateString() === today.toDateString();
    const isWeekend = i >= 5;
    const checkin = !isWeekend ? `0${8 + (i % 2)}:${String(10 + i * 5).padStart(2, '0')}` : null;
    const checkout = checkin ? `1${7 + (i % 2)}:${String(30 + i * 3).padStart(2, '0')}` : null;
    let hours: number | null = null;
    if (checkin && checkout) {
      const [sh, sm] = checkin.split(':').map(Number);
      const [eh, em] = checkout.split(':').map(Number);
      hours = Number((eh + em / 60 - (sh + sm / 60)).toFixed(1));
    }
    let status = '';
    if (checkin && Number.parseInt(checkin, 10) >= 9) status = 'late';
    else if (checkin) status = 'normal';
    out.push({
      date: `${d.getMonth() + 1}/${d.getDate()}`,
      name: weekDays[i],
      isToday,
      isWeekend,
      checkin,
      checkout,
      hours,
      status,
      bar: hours ? Math.min((hours / 10) * 100, 100) : 0
    });
  }
  return out;
});
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
    <div class="b">
      <div class="sum">
        <div class="si">
          <div class="sv">5</div>
          <div class="sl">正常天数</div>
        </div>
        <div class="si">
          <div class="sv ab">0</div>
          <div class="sl">异常天数</div>
        </div>
        <div class="si">
          <div class="sv">40.5h</div>
          <div class="sl">总工时</div>
        </div>
      </div>
      <div class="days">
        <div v-for="d in days" :key="d.name" class="dc" :class="{ today: d.isToday, weekend: d.isWeekend }">
          <div class="dn">{{ d.name }} {{ d.date }}</div>
          <div class="dt">
            <span v-if="d.checkin" class="tin">{{ d.checkin }}</span>
            <span v-if="d.checkout" class="tout">{{ d.checkout }}</span>
            <span v-if="d.hours" class="th">{{ d.hours }}h</span>
          </div>
          <div class="bar"><div class="fill" :style="{ width: d.bar + '%' }" :class="d.status" /></div>
        </div>
      </div>
      <div class="notes">
        <div class="nt">备注</div>
        <div v-for="n in notes" :key="n.id" class="nr">{{ n.date }}：{{ n.content }}</div>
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
.b {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}
.sum {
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
.sv.ab {
  color: #dc2626;
}
.sl {
  font-size: 11px;
  color: #6b7280;
  margin-top: 2px;
}
.days {
  margin-bottom: 12px;
}
.dc {
  padding: 10px 0;
  border-bottom: 1px solid #f3f4f6;
}
.dc.today .dn {
  color: #2563eb;
  font-weight: 700;
}
.dc.weekend {
  opacity: 0.6;
}
.dn {
  font-size: 13px;
  color: #374151;
  margin-bottom: 4px;
}
.dt {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 6px;
}
.th {
  font-weight: 600;
  color: #111827;
}
.bar {
  height: 6px;
  background: #e5e7eb;
  border-radius: 3px;
  overflow: hidden;
}
.fill {
  height: 100%;
  border-radius: 3px;
}
.fill.normal {
  background: #22c55e;
}
.fill.late {
  background: #f97316;
}
.notes {
  border-top: 1px solid #e5e7eb;
  padding-top: 10px;
}
.nt {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 6px;
}
.nr {
  font-size: 12px;
  color: #6b7280;
  padding: 2px 0;
}
</style>

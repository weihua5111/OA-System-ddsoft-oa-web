<!--
  20261006-chenweihua
  Calendar1Viewer — 日程安排（迷你日历 + 今日日程 + 即将到来）
  原 558 行；精简为原生控件 + 紧凑 CSS
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface CalendarConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: CalendarConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '日程安排');
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const viewMode = ref('month');
const year = ref(2026);
const month = ref(4);
const showAdd = ref(false);
const form = ref({ title: '', start: '', end: '', category: '会议', address: '' });

const events = ref([
  { id: 1, date: '2026-04-28', title: '产品需求评审', start: '09:00', end: '10:30', cat: '会议', color: '#409eff' },
  { id: 2, date: '2026-04-28', title: '客户拜访', start: '14:00', end: '16:00', cat: '拜访', color: '#e6a23c' },
  { id: 3, date: '2026-04-29', title: '项目进度汇报', start: '10:00', end: '11:00', cat: '项目', color: '#67c23a' },
  { id: 4, date: '2026-04-30', title: '技术方案讨论', start: '15:00', end: '16:30', cat: '会议', color: '#409eff' },
  { id: 5, date: '2026-05-02', title: '团队周会', start: '09:30', end: '10:30', cat: '会议', color: '#409eff' },
  { id: 6, date: '2026-05-03', title: '代码评审', start: '14:00', end: '15:00', cat: '项目', color: '#67c23a' }
]);

const todayStr = computed(() => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
});

const days = computed(() => {
  const out = [];
  const first = new Date(year.value, month.value - 1, 1);
  const last = new Date(year.value, month.value, 0);
  const start = first.getDay();
  const today = new Date();
  for (let i = start - 1; i >= 0; i -= 1) {
    const d = new Date(year.value, month.value - 1, -i);
    out.push({ day: d.getDate(), date: fmt(d), current: false, today: false, ev: [] });
  }
  for (let i = 1; i <= last.getDate(); i += 1) {
    const d = new Date(year.value, month.value - 1, i);
    const isToday =
      d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
    out.push({ day: i, date: fmt(d), current: true, today: isToday, ev: events.value.filter(e => e.date === fmt(d)) });
  }
  const rem = 42 - out.length;
  for (let i = 1; i <= rem; i += 1) {
    const d = new Date(year.value, month.value, i);
    out.push({ day: i, date: fmt(d), current: false, today: false, ev: [] });
  }
  return out;
});

const todayEv = computed(() => events.value.filter(e => e.date === todayStr.value));
const upcoming = computed(() =>
  events.value
    .filter(e => e.date > todayStr.value)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3)
);

function fmt(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const pm = (d: number) => {
  month.value += d;
  if (month.value > 12) {
    month.value = 1;
    year.value += 1;
  }
  if (month.value < 1) {
    month.value = 12;
    year.value -= 1;
  }
};
const del = (id: number) => {
  events.value = events.value.filter(e => e.id !== id);
};
const save = () => {
  if (!form.value.title) return;
  const [sd, st] = form.value.start.split('T');
  const [, et] = form.value.end.split('T');
  const colors: Record<string, string> = { 会议: '#409eff', 项目: '#67c23a', 拜访: '#e6a23c', 其他: '#909399' };
  events.value.push({
    id: Date.now(),
    date: sd,
    title: form.value.title,
    start: st || '09:00',
    end: et || '10:00',
    cat: form.value.category,
    color: colors[form.value.category] || '#909399'
  });
  showAdd.value = false;
  form.value = { title: '', start: '', end: '', category: '会议', address: '' };
};
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="acts">
        <div class="tabs">
          <button :class="{ active: viewMode === 'week' }" @click="viewMode = 'week'">周</button>
          <button :class="{ active: viewMode === 'month' }" @click="viewMode = 'month'">月</button>
        </div>
        <button class="btn" @click="showAdd = true">+ 新建</button>
      </div>
    </div>
    <div class="b">
      <div class="cal">
        <div class="nav">
          <button @click="pm(-1)">‹</button>
          <span>{{ year }}-{{ String(month).padStart(2, '0') }}</span>
          <button @click="pm(1)">›</button>
        </div>
        <div class="wd">
          <span v-for="d in ['日', '一', '二', '三', '四', '五', '六']" :key="d">{{ d }}</span>
        </div>
        <div class="days">
          <span
            v-for="day in days"
            :key="day.date"
            class="d"
            :class="{ om: !day.current, td: day.today, hev: day.ev.length }"
          >
            {{ day.day }}
          </span>
        </div>
      </div>
      <div class="sch">
        <div class="st">
          今日日程
          <span class="bg">{{ todayEv.length }}</span>
        </div>
        <div v-if="!todayEv.length" class="empty">暂无日程安排</div>
        <div v-for="item in todayEv" :key="item.id" class="sc" :style="{ borderLeftColor: item.color }">
          <div class="tm">{{ item.start }} - {{ item.end }}</div>
          <div class="ti">{{ item.title }}</div>
          <div class="meta">
            <span class="tag">{{ item.cat }}</span>
          </div>
          <button class="dl" @click="del(item.id)">删除</button>
        </div>
        <div class="up">
          <div class="ut">即将到来</div>
          <div v-for="item in upcoming" :key="item.id" class="ui">
            <div class="bd">
              <div class="bdn">{{ item.date.slice(8) }}</div>
              <div class="bdm">{{ item.date.slice(5, 7) }}月</div>
            </div>
            <div class="ui2">
              <div class="uit">{{ item.title }}</div>
              <div class="uitm">{{ item.start }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div v-if="showAdd" class="dlg" @click.self="showAdd = false">
      <div class="db">
        <div class="dh">
          新建日程
          <button class="dc" @click="showAdd = false">×</button>
        </div>
        <div class="df">
          <label>标题</label>
          <input v-model="form.title" placeholder="请输入标题" />
        </div>
        <div class="df">
          <label>开始</label>
          <input v-model="form.start" type="datetime-local" />
        </div>
        <div class="df">
          <label>结束</label>
          <input v-model="form.end" type="datetime-local" />
        </div>
        <div class="df">
          <label>分类</label>
          <select v-model="form.category">
            <option>会议</option>
            <option>项目</option>
            <option>拜访</option>
            <option>其他</option>
          </select>
        </div>
        <div class="df">
          <label>地点</label>
          <input v-model="form.address" placeholder="地点" />
        </div>
        <div class="daf">
          <button @click="showAdd = false">取消</button>
          <button class="pr" @click="save">保存</button>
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
  position: relative;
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
.acts {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-right: 16px;
  flex-shrink: 0;
}
.tabs {
  display: flex;
  gap: 4px;
}
.tabs button {
  padding: 4px 10px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.tabs button.active {
  background: #2563eb;
  color: #fff;
  border-color: #2563eb;
}
.btn {
  padding: 5px 12px;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.b {
  flex: 1;
  padding: 12px 16px;
  display: flex;
  gap: 14px;
  overflow-y: auto;
}
.cal {
  width: 210px;
  flex-shrink: 0;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 10px;
}
.nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-weight: 600;
  font-size: 13px;
}
.nav button {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  color: #6b7280;
}
.wd {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 4px;
  font-size: 10px;
  color: #9ca3af;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}
.d {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  border-radius: 50%;
  cursor: pointer;
  color: #374151;
  position: relative;
}
.d:hover {
  background: #f3f4f6;
}
.d.om {
  color: #d1d5db;
}
.d.td {
  background: #2563eb;
  color: #fff;
}
.d.hev::after {
  content: '';
  position: absolute;
  bottom: 2px;
  width: 4px;
  height: 4px;
  background: #f59e0b;
  border-radius: 50%;
}
.sch {
  flex: 1;
  min-width: 0;
}
.st {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 10px;
  color: #374151;
}
.bg {
  background: #eff6ff;
  color: #2563eb;
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 11px;
}
.empty {
  text-align: center;
  padding: 20px;
  color: #9ca3af;
  font-size: 13px;
}
.sc {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: #f9fafb;
  border-radius: 6px;
  border-left: 3px solid;
  margin-bottom: 6px;
  font-size: 12px;
}
.tm {
  min-width: 70px;
  color: #6b7280;
  font-weight: 500;
}
.ti {
  flex: 1;
  color: #111827;
  font-weight: 500;
}
.meta {
  min-width: 50px;
}
.tag {
  background: #eff6ff;
  color: #2563eb;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
}
.dl {
  background: none;
  border: none;
  color: #dc2626;
  font-size: 11px;
  cursor: pointer;
}
.up {
  border-top: 1px solid #e5e7eb;
  padding-top: 10px;
  margin-top: 10px;
}
.ut {
  font-weight: 600;
  font-size: 13px;
  margin-bottom: 8px;
  color: #374151;
}
.ui {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
}
.bd {
  width: 36px;
  height: 36px;
  background: #eff6ff;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.bdn {
  font-size: 14px;
  font-weight: 700;
  color: #2563eb;
}
.bdm {
  font-size: 9px;
  color: #9ca3af;
}
.ui2 {
  flex: 1;
}
.uit {
  font-size: 13px;
  color: #111827;
}
.uitm {
  font-size: 11px;
  color: #9ca3af;
}
.dlg {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.db {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  width: 400px;
  padding: 16px;
}
.dh {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  margin-bottom: 12px;
}
.dc {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  color: #9ca3af;
}
.df {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.df label {
  width: 50px;
  font-size: 12px;
  color: #4b5563;
}
.df input,
.df select {
  flex: 1;
  padding: 6px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
}
.daf {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.daf button {
  padding: 6px 14px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.daf button.pr {
  background: #2563eb;
  color: #fff;
  border-color: #2563eb;
}
</style>

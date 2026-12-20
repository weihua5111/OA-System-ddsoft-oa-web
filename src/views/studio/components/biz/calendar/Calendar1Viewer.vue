<!--
  20261006-chenweihua
  Calendar1Viewer — 日程安排（迷你日历 + 今日日程 + 即将到来）
  原 558 行；精简为原生控件 + 紧凑 CSS

  20261217-chenweihua：接入真实日程数据（个人日历接口 /fe/oa/calendar/events）
  · 查询窗口：当前显示月份日历格子的 42 天，并向「今天」与「今天 + 31 天」扩边，
    保证今日日程与「即将到来」在任何月份视图下都有真实数据；
  · 新建 / 删除都走真实接口（createCalendarEvent / deleteCalendarEvent），成功后重新拉取；
  · 重复日程按后端约定用 seriesId 删除整条序列；取数失败保留上一次数据、不弹提示；
  · 交互：只有预览 / 运行态（interactive）才允许点按钮 / 新建 / 删除，编辑态整块不接指针。
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  type PersonalCalendarEvent,
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents
} from '@/service/api/oa/calendar';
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
    /** viewer 统一契约：编辑态由全局样式屏蔽指针，这里声明仅避免作为 attr 落到根元素 DOM */
    // eslint-disable-next-line vue/no-unused-properties -- BusinessContainerViewer 统一透传，不声明会作为 attr 落到根元素 DOM
    interactive?: boolean;
  }>(),
  { width: 640, height: 520, interactive: false }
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

const now = new Date();
const viewMode = ref('month');
const year = ref(now.getFullYear());
const month = ref(now.getMonth() + 1);
const showAdd = ref(false);
const saving = ref(false);
const form = ref({ title: '', start: '', end: '', category: '会议', address: '' });

/** 组件内部统一的日程行（与模板的今日日程 / 日历点 / 即将到来共用） */
interface CalendarItem {
  id: string;
  /** 删除时传给后端的 ID：重复日程用 seriesId 删整条序列 */
  delId: string;
  date: string;
  title: string;
  start: string;
  end: string;
  cat: string;
  color: string;
}

const events = ref<CalendarItem[]>([]);

/** 后端 eventType → 展示分类名与默认颜色 */
const EVENT_TYPE_META: Record<string, { label: string; color: string }> = {
  meeting: { label: '会议', color: '#409eff' },
  task: { label: '项目', color: '#67c23a' },
  personal: { label: '个人', color: '#909399' },
  birthday: { label: '生日', color: '#e6a23c' },
  holiday: { label: '节假日', color: '#f56c6c' }
};

/** 新建弹框的分类 → 后端 eventType / 颜色 */
const CATEGORY_META: Record<string, { eventType: string; color: string }> = {
  会议: { eventType: 'meeting', color: '#409eff' },
  项目: { eventType: 'task', color: '#67c23a' },
  拜访: { eventType: 'personal', color: '#e6a23c' },
  其他: { eventType: 'personal', color: '#909399' }
};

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
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
    .slice(0, 3)
);

function fmt(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 后端日程 → 组件行：startTime / endTime 是 "yyyy-MM-dd HH:mm:ss" 本地时间串 */
function toItem(e: PersonalCalendarEvent): CalendarItem {
  const startTime = e.startTime || '';
  const endTime = e.endTime || startTime;
  const meta = EVENT_TYPE_META[String(e.eventType || '')] || { label: '其他', color: '#909399' };
  return {
    id: String(e.id),
    delId: String(e.seriesId || e.id),
    date: startTime.slice(0, 10),
    title: e.title || '未命名日程',
    start: startTime.slice(11, 16),
    end: endTime.slice(11, 16),
    cat: e.eventTypeName || meta.label,
    color: e.color || meta.color
  };
}

/**
 * 当前要拉取的日程时间窗口：
 * 起点取「日历格子第一天」与今天中更早的一个（保证今日日程有数），
 * 终点取「日历格子最后一天」与今天 + 31 天中更晚的一个（保证「即将到来」有数）。
 */
function queryWindow(): { startTime: string; endTime: string } {
  const first = new Date(year.value, month.value - 1, 1);
  const gridStart = new Date(year.value, month.value - 1, 1 - first.getDay());
  const gridEnd = new Date(gridStart);
  gridEnd.setDate(gridStart.getDate() + 41);
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const upcomingEnd = new Date(todayStart);
  upcomingEnd.setDate(todayStart.getDate() + 31);
  const start = gridStart < todayStart ? gridStart : todayStart;
  const end = gridEnd > upcomingEnd ? gridEnd : upcomingEnd;
  return { startTime: `${fmt(start)} 00:00:00`, endTime: `${fmt(end)} 23:59:59` };
}

/** 请求序号：连续翻月时丢弃过期响应，避免旧月份数据盖掉新月份 */
let loadSeq = 0;

/** 拉取当前窗口内的真实日程；失败保留上一次数据，静默不提示 */
async function loadEvents() {
  const seq = ++loadSeq;
  try {
    const res = await fetchCalendarEvents(queryWindow());
    if (seq !== loadSeq) return;
    if (res.error || !res.data) return;
    events.value = res.data.map(toItem);
  } catch {
    /* 静默：画布组件取数失败不弹提示 */
  }
}

/** datetime-local 的值（yyyy-MM-ddTHH:mm）→ 后端要求的本地时间串 yyyy-MM-dd HH:mm:ss */
function toDateTime(value: string): string {
  if (!value) return '';
  const [date, time = '00:00'] = value.split('T');
  const normalized = time.length === 5 ? `${time}:00` : time;
  return `${date} ${normalized}`;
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

/** 删除日程：调真实接口，重复日程按 seriesId 删整条序列 */
async function del(item: CalendarItem) {
  try {
    const res = await deleteCalendarEvent(item.delId);
    if (res.error) return;
    events.value = events.value.filter(e => e.delId !== item.delId && e.id !== item.id);
  } catch {
    /* 静默：失败保留原列表 */
  }
}

/** 新建日程：走真实接口，成功后重新拉取窗口数据 */
async function save() {
  const titleText = form.value.title.trim();
  if (!titleText || saving.value) return;
  const startTime = toDateTime(form.value.start);
  if (!startTime) return;
  // 结束时间没填时默认加 1 小时，避免传给后端一个空值或早于开始时间的结束
  let endTime = toDateTime(form.value.end);
  if (!endTime) {
    const end = new Date(startTime.replace(/-/g, '/'));
    end.setHours(end.getHours() + 1);
    endTime = `${fmt(end)} ${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}:00`;
  }
  const meta = CATEGORY_META[form.value.category] || CATEGORY_META['其他'];
  saving.value = true;
  try {
    const res = await createCalendarEvent({
      title: titleText,
      startTime,
      endTime,
      eventType: meta.eventType,
      location: form.value.address.trim() || null,
      color: meta.color,
      recurrenceRule: 'NONE'
    });
    if (res.error) return;
    showAdd.value = false;
    form.value = { title: '', start: '', end: '', category: '会议', address: '' };
    await loadEvents();
  } catch {
    /* 静默：失败保留弹框让用户重试 */
  } finally {
    saving.value = false;
  }
}

watch([year, month], loadEvents);
onMounted(loadEvents);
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
          <button class="dl" @click="del(item)">删除</button>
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
    <!--
 20261217-chenweihua：弹框 Teleport 到 body —— 节点盒带 contain:paint 且 overflow:hidden，
        直接挂在组件内会让 position:fixed 被节点盒裁掉，预览里弹框只剩一小块、点不到保存 
-->
    <Teleport to="body">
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
            <button class="pr" :disabled="saving" @click="save">保存</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  /* 编辑态不接指针由全局样式统一屏蔽（studio.css 的 .studio-viewport:not(.is-readonly)
     .studio-node .business-container-viewer），这里不再自行写 pointer-events，
     否则预览态一旦没拿到 interactive 就整块点不动 */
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

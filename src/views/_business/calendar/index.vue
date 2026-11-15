<script lang="ts" setup>
/**
 * 全功能日历页（WPS 风格）
 *
 * 路由：/calendar
 * 左侧栏：小日历（点击月/日联动主日历）、添加日程按钮、"我的日历"分类勾选、主题切换。
 * 主区域：自定义工具栏（今日/上月/下月 + 年月标题 + 视图切换）+ FullCalendar（@fullcalendar/vue3），
 *         每个日格额外渲染农历日（通过 dayCellDidMount 注入）；
 *         事件按"我的日历"分类着色（oa系统继承的日历/待办/特别假/童文），未勾选的分类会被隐藏。
 *
 * 数据：当前用内存中的 mockEvents 演示，后续对接受控日历服务。
 */
import { computed, h, ref } from 'vue';
import { NButton, useDialog, useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { CalendarOptions, EventInput } from '@fullcalendar/core';
import { useThemeStore } from '@/store/modules/theme';
import { getLunarLabel } from '@/utils/lunar';

defineOptions({ name: 'CalendarMain' });

const message = useMessage();
const dialog = useDialog();
const themeStore = useThemeStore();

/** 日历视图切换枚举（与 FullCalendar initialView 对应） */
type CalendarViewKey = 'timeGridDay' | 'timeGridWeek' | 'dayGridMonth' | 'splitView';
const currentView = ref<CalendarViewKey>('dayGridMonth');

/** "我的日历"分类配置（4 项，方形色块复选框） */
interface CalendarCategory {
  id: string;
  label: string;
  enabled: boolean;
  color: string; // 复选框边框/勾选填充色
}
const categories = ref<CalendarCategory[]>([
  { id: 'oa', label: 'oa系统继承的日历', enabled: true, color: '#3a6df0' },
  { id: 'todo', label: '待办', enabled: false, color: '#f59e0b' },
  { id: 'special', label: '陪我华特别假', enabled: false, color: '#52c41a' },
  { id: 'child', label: '童文', enabled: false, color: '#13c2c2' }
]);

/** 演示事件数据（真实接入后从日历服务读取） */
const mockEvents = ref<EventInput[]>([
  {
    id: 'evt-1',
    title: '产品评审',
    start: '2026-09-25',
    backgroundColor: '#3a6df0',
    borderColor: '#3a6df0',
    textColor: '#fff',
    classNames: ['evt-oa'],
    extendedProps: { categoryId: 'oa' }
  },
  {
    id: 'evt-2',
    title: '客户回访',
    start: '2026-09-25',
    backgroundColor: '#3a6df0',
    borderColor: '#3a6df0',
    textColor: '#fff',
    classNames: ['evt-oa'],
    extendedProps: { categoryId: 'oa' }
  },
  {
    id: 'evt-3',
    title: '周报',
    start: '2026-09-26',
    backgroundColor: '#3a6df0',
    borderColor: '#3a6df0',
    textColor: '#fff',
    classNames: ['evt-oa'],
    extendedProps: { categoryId: 'oa' }
  },
  {
    id: 'evt-4',
    title: 'OA系统升级',
    start: '2026-09-28',
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
    textColor: '#fff',
    classNames: ['evt-todo'],
    extendedProps: { categoryId: 'todo' }
  },
  {
    id: 'evt-5',
    title: '车辆年检',
    start: '2026-09-30',
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
    textColor: '#fff',
    classNames: ['evt-todo'],
    extendedProps: { categoryId: 'todo' }
  },
  {
    id: 'evt-6',
    title: '国庆节',
    start: '2026-10-01',
    end: '2026-10-07',
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
    textColor: '#fff',
    classNames: ['evt-todo'],
    extendedProps: { categoryId: 'todo' }
  },
  {
    id: 'evt-7',
    title: '重阳节',
    start: '2026-10-04',
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
    textColor: '#fff',
    classNames: ['evt-todo'],
    extendedProps: { categoryId: 'todo' }
  }
]);

/** 实际喂给 FullCalendar 的事件（依据分类勾选过滤） */
const events = computed<EventInput[]>(() => {
  const enabled = new Set(categories.value.filter(c => c.enabled).map(c => c.id));
  return mockEvents.value.filter(e => {
    const cid = (e.extendedProps as { categoryId?: string })?.categoryId;
    return cid ? enabled.has(cid) : true;
  });
});

/** FullCalendar 实例引用（用于 prev/next/today 切换） */
const calendarRef = ref<InstanceType<typeof FullCalendar> | null>(null);

/** 当前激活日期（用于左栏小日历联动 + 顶部标题） */
const activeDate = ref<Date>(new Date(2026, 8, 3)); // 2026-09-03（演示）

/** 顶部年月显示：例如 "2026年9月" */
const headerTitle = computed(() => {
  const d = activeDate.value;
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
});

/**
 * FullCalendar 配置
 * - headerToolbar 设为 false，使用自定义工具栏（更贴近 WPS 排版）
 * - dayCellDidMount 在每格注入农历日（右上角小字）；保留原生日期数字
 */
const calendarOptions = computed<CalendarOptions>(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: 'dayGridMonth',
  initialDate: activeDate.value,
  headerToolbar: false,
  locale: 'zh-cn',
  firstDay: 1,
  fixedWeekCount: false,
  // 日/月视图 cellHeight 自适应，单元格最小高度保证有足够空间堆叠事件
  dayMaxEventRows: true,
  expandRows: true,
  height: '100%',
  events: events.value,
  dayCellDidMount(arg) {
    // WPS 在单元格左侧显示日期，右侧显示农历。这里左上放日期、右上加农历
    const cell = arg.el as HTMLElement;
    const day = arg.date.getDate();
    const lunar = getLunarLabel(arg.date) || '';
    // cellDates 与 fc-day-number 自带数字浮层，把它与我们的内置数字结合 => 重写
    const existing = cell.querySelector('.fc-daygrid-day-number') as HTMLElement | null;
    if (!existing) return;
    // 清掉框架默认日期数字，我们将日期放左侧、农历放右侧，整体风格自己控
    existing.textContent = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'wps-cell-inner';
    wrapper.innerHTML = `
      <span class="wps-cell-day">${day}</span>
      <span class="wps-cell-lunar">${lunar}</span>
    `;
    existing.appendChild(wrapper);
  },
  eventContent(arg) {
    // 默认带颜色背景的小 chip
    return h('div', { class: 'wps-event-chip' }, [
      h('span', { class: 'wps-event-dot' }, '·'),
      h('span', { class: 'wps-event-title' }, arg.event.title)
    ]);
  },
  eventClick(info) {
    dialog.info({
      title: '日程详情',
      content: `打开日程：${info.event.title}`,
      positiveText: '知道了'
    });
  }
}));

/** 点击"今天"回到当前真实日期 */
function gotoToday() {
  const cal = calendarRef.value?.getApi();
  if (!cal) return;
  cal.today();
  activeDate.value = new Date();
}

/** 上一段（月/周/日） */
function gotoPrev() {
  const cal = calendarRef.value?.getApi();
  if (!cal) return;
  cal.prev();
  syncActiveDate();
}

/** 下一段 */
function gotoNext() {
  const cal = calendarRef.value?.getApi();
  if (!cal) return;
  cal.next();
  syncActiveDate();
}

/** 切换视图（月/周/日） */
function switchView(view: CalendarViewKey) {
  currentView.value = view;
  const cal = calendarRef.value?.getApi();
  if (!cal) return;
  if (view === 'splitView') {
    // WPS "四分图"在 FC 中用 dayGridMonth + timeGridWeek 叠加；这里采用单视图降级为月
    cal.changeView('dayGridMonth');
    message.info('"四分图"在 FullCalendar 中降级为月视图');
  } else {
    cal.changeView(view);
  }
  syncActiveDate();
}

/** FullCalendar 切换后取回当前 view 的标题日期，作为同步给左栏小日历的来源 */
function syncActiveDate() {
  const cal = calendarRef.value?.getApi();
  if (!cal) return;
  const d = cal.getDate();
  if (d) activeDate.value = d;
}

/** 左栏小日历实现：完全本地计算，避免再启动一份 FullCalendar */
interface MiniCell {
  date: Date;
  /** 当前显示月份内：true 保留原色；其他月：dim 灰显 */
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
}
const miniYearMonth = computed(() => ({
  year: activeDate.value.getFullYear(),
  month: activeDate.value.getMonth()
}));
const miniCells = computed<MiniCell[][]>(() => {
  const y = miniYearMonth.value.year;
  const m = miniYearMonth.value.month;
  const first = new Date(y, m, 1);
  // 周一起始：getDay() 0=Sun，1..6=Mon..Sat，转成 0..6 from Mon
  const offsetFromMon = (first.getDay() + 6) % 7;
  const start = dayjs(first).add(-offsetFromMon, 'day').toDate();
  const rows: MiniCell[][] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const selKey = dayjs(activeDate.value).format('YYYY-MM-DD');
  for (let r = 0; r < 6; r++) {
    const row: MiniCell[] = [];
    for (let c = 0; c < 7; c++) {
      const d = dayjs(start)
        .add(r * 7 + c, 'day')
        .toDate();
      row.push({
        date: d,
        inMonth: d.getMonth() === m,
        isToday: d.getTime() === today.getTime(),
        isSelected: dayjs(d).format('YYYY-MM-DD') === selKey
      });
    }
    rows.push(row);
  }
  return rows;
});

/** 小日历翻页：deltaMonth 为 -1 上一月，+1 下一月（按当前激活日期所在月偏移） */
function miniShift(deltaMonth: number) {
  const next = new Date(activeDate.value);
  next.setDate(1);
  next.setMonth(next.getMonth() + deltaMonth);
  activeDate.value = next;
  // 同步到 FullCalendar
  const cal = calendarRef.value?.getApi();
  if (cal) cal.gotoDate(next);
}

/** 小日历点击某一天：跳转到该日期并同步到主日历 */
function selectMiniDay(d: Date) {
  activeDate.value = d;
  const cal = calendarRef.value?.getApi();
  if (cal) cal.gotoDate(d);
}

/** 视图切换按钮配置 */
const viewTabs = [
  { key: 'timeGridDay' as const, label: '日' },
  { key: 'timeGridWeek' as const, label: '周' },
  { key: 'dayGridMonth' as const, label: '月' },
  { key: 'splitView' as const, label: '四分图' }
];

/** 添加日程占位 */
function onAddSchedule() {
  message.info('新增日程 → 待接入日历服务');
}
/** 切换视图占位 */
function onJump() {
  message.info('快捷切换视图');
}
</script>

<template>
  <div class="wps-calendar">
    <!-- 左栏 -->
    <aside class="wps-sidebar">
      <div class="wps-sidebar-header">
        <span class="wps-sidebar-title">日历</span>
        <div class="wps-sidebar-actions">
          <button class="wps-link-btn" type="button" @click="onJump">切换</button>
          <button
            class="wps-icon-btn"
            type="button"
            aria-label="切换主题"
            :title="themeStore.darkMode ? '切换到浅色' : '切换到深色'"
            @click="themeStore.toggleThemeScheme()"
          >
            <span class="wps-iconfont">{{ themeStore.darkMode ? '☀' : '☾' }}</span>
          </button>
        </div>
      </div>

      <button class="wps-add-btn" type="button" @click="onAddSchedule">+ 添加日程</button>

      <!-- 小日历 -->
      <div class="wps-mini-cal">
        <div class="wps-mini-cal-head">
          <span class="wps-mini-cal-title">{{ miniYearMonth.year }}年{{ miniYearMonth.month + 1 }}月</span>
          <div class="wps-mini-cal-nav">
            <button class="wps-icon-btn" type="button" aria-label="上个月" @click="miniShift(-1)">‹</button>
            <button class="wps-icon-btn" type="button" aria-label="下个月" @click="miniShift(1)">›</button>
          </div>
        </div>
        <div class="wps-mini-cal-grid">
          <div v-for="wd in ['一', '二', '三', '四', '五', '六', '日']" :key="wd" class="wps-mini-cal-wd">{{ wd }}</div>
          <div
            v-for="(cell, idx) in miniCells.flat()"
            :key="idx"
            class="wps-mini-cal-cell"
            :class="{
              'is-dim': !cell.inMonth,
              'is-today': cell.isToday,
              'is-selected': cell.isSelected
            }"
            @click="selectMiniDay(cell.date)"
          >
            {{ cell.date.getDate() }}
          </div>
        </div>
      </div>

      <!-- 我的日历分类 -->
      <div class="wps-mini-categories">
        <div class="wps-mini-categories-head">
          <span class="wps-mini-cat-caret">▾</span>
          <span>我的日历</span>
          <button class="wps-icon-btn wps-mini-cat-add" type="button" aria-label="新增分类">+</button>
        </div>
        <div v-for="c in categories" :key="c.id" class="wps-mini-cat-row" @click="c.enabled = !c.enabled">
          <span
            class="wps-mini-cat-box"
            :class="{ 'is-checked': c.enabled }"
            :style="{ borderColor: c.color, background: c.enabled ? c.color : 'transparent' }"
            @click.stop="c.enabled = !c.enabled"
          >
            <span v-if="c.enabled" class="wps-mini-cat-tick" aria-hidden="true">✓</span>
          </span>
          <span class="wps-mini-cat-label">{{ c.label }}</span>
        </div>
      </div>
    </aside>

    <!-- 主区域 -->
    <main class="wps-main">
      <div class="wps-toolbar">
        <div class="wps-toolbar-left">
          <NButton size="small" tertiary @click="gotoToday">今日</NButton>
          <button class="wps-icon-btn" type="button" aria-label="上一段" @click="gotoPrev">‹</button>
          <button class="wps-icon-btn" type="button" aria-label="下一段" @click="gotoNext">›</button>
          <span class="wps-toolbar-title">{{ headerTitle }}</span>
        </div>
        <div class="wps-toolbar-right">
          <div class="wps-view-tabs">
            <button
              v-for="v in viewTabs"
              :key="v.key"
              type="button"
              class="wps-view-tab"
              :class="{ 'is-active': currentView === v.key }"
              @click="switchView(v.key)"
            >
              {{ v.label }}
            </button>
          </div>
          <button class="wps-icon-btn" type="button" aria-label="搜索">🔍</button>
          <button class="wps-icon-btn" type="button" aria-label="更多">⋯</button>
        </div>
      </div>

      <div class="wps-fc-wrap">
        <FullCalendar ref="calendarRef" :options="calendarOptions" @datesSet="syncActiveDate" />
      </div>
    </main>
  </div>
</template>

<style scoped>
/** ============================================================
 * 布局说明：
 * - 主容器 grid 两列：固定宽侧栏 (280px) + 自适应主区 (minmax(0, 1fr))
 * - 用 grid 而非 flex 是为了避免父容器宽度不足时左栏被收缩成窄条
 * - 主区域再分：工具栏 + 日历网格
 * - 自定义农历/事件 chip 直接覆盖 FullCalendar 默认 UI
 * ============================================================ */
.wps-calendar {
  /* Grid 两列布局：左栏固定 280px，右栏自动占满剩余空间。
     用 grid 而非 flex 是为了避免父容器宽度不足时左栏被 flex 收缩成窄条、
     工具栏被挤到下一行，变成「上下两块卡片」而不是「左右两块卡片」。 */
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  width: 100%;
  height: 100%;
  background: var(--surface-bg-color);
  font-size: 14px;
  color: #2a2a2a;
  overflow: hidden;
}

/* ---------- 左侧栏 ---------- */
.wps-sidebar {
  width: 280px;
  border-right: 1px solid #ececec;
  padding: 14px 14px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
  min-height: 0;
}
.wps-sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.wps-sidebar-title {
  font-size: 18px;
  font-weight: 600;
  color: #1f1f1f;
}
.wps-sidebar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.wps-add-btn {
  background: #3a6df0;
  color: #fff;
  border: 0;
  border-radius: 6px;
  padding: 9px 12px;
  font-size: 14px;
  cursor: pointer;
  text-align: center;
}
.wps-add-btn:hover {
  background: #2d59d1;
}

.wps-icon-btn {
  background: transparent;
  border: 0;
  color: #555;
  font-size: 14px;
  padding: 4px 6px;
  cursor: pointer;
  border-radius: 4px;
}
.wps-icon-btn:hover {
  background: var(--fill-3);
  color: var(--text-1);
}

/* 小日历 */
.wps-mini-cal {
  user-select: none;
}
.wps-mini-cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.wps-mini-cal-title {
  font-weight: 600;
  color: var(--text-1);
}
.wps-mini-cal-nav {
  display: flex;
  gap: 4px;
}
.wps-mini-cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  font-size: 12px;
  color: #555;
}
.wps-mini-cal-wd {
  text-align: center;
  padding: 4px 0;
  color: var(--text-3);
}
.wps-mini-cal-cell {
  text-align: center;
  padding: 4px 0;
  cursor: pointer;
  border-radius: 4px;
}
.wps-mini-cal-cell:hover {
  background: #f3f6ff;
}
.wps-mini-cal-cell.is-dim {
  color: #c5c5c5;
}
.wps-mini-cal-cell.is-today {
  background: #e8f0ff;
  color: #3a6df0;
  font-weight: 600;
}
.wps-mini-cal-cell.is-selected {
  background: #3a6df0;
  color: #fff;
  font-weight: 600;
}
.wps-mini-cal-cell.is-selected:hover {
  background: #3a6df0;
}

/* 侧栏链接按钮（"切换"） */
.wps-link-btn {
  background: transparent;
  border: 0;
  color: #3a6df0;
  font-size: 13px;
  padding: 4px 6px;
  cursor: pointer;
}
.wps-link-btn:hover {
  color: #2d59d1;
}

/* 分类勾选 */
.wps-mini-categories-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--text-1);
  padding: 6px 0 8px;
}
.wps-mini-cat-caret {
  color: var(--text-3);
}
.wps-mini-cat-add {
  margin-left: auto;
  color: var(--text-3);
}
.wps-mini-cat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px;
  border-radius: 4px;
  cursor: pointer;
}
.wps-mini-cat-row:hover {
  background: #f6f6f6;
}
/* 彩色方框复选框：边框=分类色；勾选后填充为分类色 + 白色 √ */
.wps-mini-cat-box {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  border: 1.5px solid;
  border-radius: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.wps-mini-cat-tick {
  color: #fff;
  font-size: 10px;
  line-height: 1;
  font-weight: 700;
}
.wps-mini-cat-label {
  color: var(--text-1);
}

/* ---------- 主区域 ---------- */
.wps-main {
  /* grid-template-columns: 280px minmax(0, 1fr) 已经分配了列宽，这里不再用 flex: 1 */
  min-width: 0;
  /* min-height: 0 让 flex 子项可以收缩到比内容（FullCalendar）自然高度更小，
     否则 FullCalendar 的 expandRows 会把主区域撑高、与左栏高度不一致 */
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface-bg-color);
  overflow: hidden;
}

/* 工具栏 */
.wps-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  border-bottom: 1px solid #ececec;
}
.wps-toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wps-toolbar-title {
  font-size: 17px;
  font-weight: 600;
  margin-left: 10px;
  color: #1f1f1f;
}
.wps-toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* 视图切换 */
.wps-view-tabs {
  display: inline-flex;
  border: 1px solid #d8d8d8;
  border-radius: 4px;
  overflow: hidden;
}
.wps-view-tab {
  background: var(--surface-bg-color);
  border: 0;
  padding: 5px 12px;
  font-size: 13px;
  cursor: pointer;
  color: #555;
  border-right: 1px solid #d8d8d8;
}
.wps-view-tab:last-child {
  border-right: 0;
}
.wps-view-tab:hover {
  background: #f3f6ff;
  color: #3a6df0;
}
.wps-view-tab.is-active {
  background: #3a6df0;
  color: #fff;
}

/* FullCalendar 容器 */
.wps-fc-wrap {
  flex: 1;
  min-height: 0;
  padding: 0 12px 12px;
}
.wps-fc-wrap :deep(.fc) {
  height: 100%;
}
/* 移除 FC 默认事件标题外框，让 chip 视觉一致 */
.wps-fc-wrap :deep(.fc-event) {
  border: 0;
  margin: 1px 4px;
  padding: 0;
  background: transparent;
}
.wps-fc-wrap :deep(.fc-event-main) {
  padding: 0;
}
.wps-fc-wrap :deep(.fc-event-title) {
  display: none;
}

/* FullCalendar 默认日格：去掉内边距，由我们自己的 inner 撑开 */
.wps-fc-wrap :deep(.fc-daygrid-day-frame) {
  padding: 6px 6px 4px;
  min-height: 110px;
}
.wps-fc-wrap :deep(.fc-daygrid-day-number) {
  position: static !important;
  padding: 0;
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
}
/* 自己的单元格内部布局：左侧日期 + 右侧农历 */
:deep(.wps-cell-inner) {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 4px;
}
:deep(.wps-cell-day) {
  font-size: 14px;
  color: #1f1f1f;
  font-weight: 500;
  line-height: 1;
}
:deep(.wps-cell-lunar) {
  font-size: 11px;
  color: #b9b9b9;
  line-height: 1;
}
:deep(.fc-day-today .wps-cell-day) {
  /* 今天：蓝底圆环风格的实现由日格父容器再加一个 head 圆 - 用 fc-day-today 的默认蓝色块 */
  color: #fff;
}
:deep(.fc-day-today .wps-cell-lunar) {
  color: rgba(255, 255, 255, 0.85);
}
/* fc-day-today 默认背景是浅蓝，按 WPS 风格覆盖为蓝底圆点 */
.wps-fc-wrap :deep(.fc-day-today) {
  background: rgba(58, 109, 240, 0.06) !important;
}
.wps-fc-wrap :deep(.fc-day-today .fc-daygrid-day-frame) {
  position: relative;
}
.wps-fc-wrap :deep(.fc-day-today .fc-daygrid-day-frame::before) {
  /* 在左上角包日期数字的胶囊 */
  content: '';
  position: absolute;
  top: 6px;
  left: 6px;
  width: 28px;
  height: 28px;
  background: #3a6df0;
  border-radius: 14px;
  z-index: 0;
}
.wps-fc-wrap :deep(.fc-day-today .fc-daygrid-day-number) {
  position: absolute !important;
  top: 6px;
  left: 6px;
  width: 28px;
  height: 28px;
  line-height: 28px;
  text-align: center;
  color: #fff;
  z-index: 1;
  font-weight: 600;
}
/* 调高优先级让自己的 day 文字不为白 */
.wps-fc-wrap :deep(.fc-day-today) .wps-cell-inner {
  position: relative;
  z-index: 2;
  margin-top: 32px;
}

/* 事件 chip */
:deep(.wps-event-chip) {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 3px;
  background: var(--evt-bg, #f59e0b);
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
:deep(.wps-event-chip .wps-event-title) {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* FC 标题行（星期）淡灰 */
.wps-fc-wrap :deep(.fc-col-header-cell-cushion) {
  padding: 8px 0;
  font-size: 13px;
  color: #555;
  font-weight: 400;
}

/* 隐藏 FC 默认时标 */
.wps-fc-wrap :deep(.fc-timegrid-axis-cushion),
.wps-fc-wrap :deep(.fc-timegrid-slot-label-cushion) {
  display: none;
}
</style>

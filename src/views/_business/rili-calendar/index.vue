<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页（页面外壳）
 *
 * 依赖：./components/CalendarSidebar.vue、./components/CalendarToolbar.vue、
 *      ./components/MonthCalendar.vue、./components/TimeGridCalendar.vue、
 *      ./composables/useCalendarGrid
 * 被依赖：src/router/routes/index.ts（view key: rili-calendar）
 * 约束：
 *  1. 本页是「按参考页 1:1 复刻」的静态页，不接后端：日程列表恒为空、日历管理为静态数据；
 *  2. 唯一有业务含义的交互是左上角「创建」下拉菜单，点击后跳到 OA 对应模块的新建入口；
 *  3. 右侧主视图支持 日 / 周 / 月 三种模式：日与周共用 TimeGridCalendar（1 列 / 7 列），
 *     月用 MonthCalendar（42 格）；三者的工具栏是同一个 CalendarToolbar。
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import CalendarSidebar from './components/CalendarSidebar.vue';
import CalendarToolbar from './components/CalendarToolbar.vue';
import MonthCalendar from './components/MonthCalendar.vue';
import TimeGridCalendar from './components/TimeGridCalendar.vue';
import { useCalendarGrid } from './composables/useCalendarGrid';
import type { CreateMenuItem } from './types';

defineOptions({ name: 'RiliCalendar' });

const router = useRouter();

const {
  viewMode,
  cells,
  timeGridDays,
  selectedIso,
  titleLabel,
  miniYearLabel,
  miniMonthLabel,
  selectedDateLabel,
  isCurrentMonth,
  shiftPeriod,
  goToday,
  selectDate,
  setViewMode
} = useCalendarGrid();

/** 左上角「创建」菜单项：跳到 OA 对应模块 */
function handleCreate(item: CreateMenuItem) {
  router.push(item.path);
}

/**
 * 键盘快捷键
 *
 * T = 回到今天 / ← → = 上一期·下一期 / M W D = 月·周·日
 *
 * 为什么要在输入框里让路：工具栏右侧的检索区有输入框，
 * 不排除的话用户打字会连带触发翻页 —— 这是键盘劫持最常见的翻车方式。
 */
function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const target = event.target as HTMLElement | null;
  const tag = target?.tagName ?? '';
  if (target?.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (event.key === 'ArrowLeft') {
    shiftPeriod(-1);
    return;
  }
  if (event.key === 'ArrowRight') {
    shiftPeriod(1);
    return;
  }

  /*
   * 字母快捷键用 if 链而不是 switch：
   * switch 的最后一个 case 里写 `return;` 会被 no-useless-return 当成「多余的返回」删掉
   * （从最后一个 case 落到 switch 末尾与 return 等价），删完 no-fallthrough 又会报 default 可达 ——
   * 两条规则在这个写法上互相打架。if 链没有这个问题。
   */
  const key = event.key.toLowerCase();
  if (key === 't') {
    goToday();
    return;
  }
  if (key === 'm') {
    setViewMode('month');
    return;
  }
  if (key === 'w') {
    setViewMode('week');
    return;
  }
  if (key === 'd') {
    setViewMode('day');
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown));

/**
 * 左侧栏是否收起
 *
 * 状态放在页面层而不是侧栏内部：切换按钮在主视图工具栏里（标题左侧），
 * 由它控制、由侧栏消费，放在任一子组件里都要跨组件通信。
 */
const sidebarCollapsed = ref(false);

/** 收起 / 展开左侧栏 */
function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value;
}
</script>

<template>
  <div class="rili-calendar">
    <div class="month-zone">
      <CalendarSidebar
        :cells="cells"
        :mini-year-label="miniYearLabel"
        :mini-month-label="miniMonthLabel"
        :selected-iso="selectedIso"
        :selected-date-label="selectedDateLabel"
        :collapsed="sidebarCollapsed"
        @shift="shiftPeriod"
        @select-date="selectDate"
        @create="handleCreate"
      />
      <div class="simple-month-zone">
        <div class="big-calendar simple-month">
          <CalendarToolbar
            :title="titleLabel"
            :is-current-month="isCurrentMonth"
            :view-mode="viewMode"
            :sidebar-collapsed="sidebarCollapsed"
            @shift="shiftPeriod"
            @today="goToday"
            @change-mode="setViewMode"
            @toggle-sidebar="toggleSidebar"
          />
          <MonthCalendar
            v-if="viewMode === 'month'"
            :cells="cells"
            :selected-iso="selectedIso"
            @select-date="selectDate"
          />
          <TimeGridCalendar v-else :days="timeGridDays" :selected-iso="selectedIso" @select-date="selectDate" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
/*
 参考页的数字使用 DIN 字体（腾讯日历从 CDN 加载）。
 CDN 不可达时浏览器自动回退到后面的本地字体栈，不影响布局。

 font-display: swap —— 不加的话字体加载期间数字会「隐形等待」（FOIT），
 在慢网下日历格子的日期会整片空白，等于首屏不可用；swap 则是先显示回退字体、到位再换。
 */
@font-face {
  font-family: DIN-Medium;
  font-display: swap;
  src: url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.d29afc0d.eot');
  src:
    url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.4d4aeeed.woff') format('woff'),
    url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.662d664c.ttf') format('truetype'),
    url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.8f3fec2e.svg') format('svg');
}

.rili-calendar {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rili-bg-page);
  font-family:
    PingFangSC-Regular,
    'PingFang SC',
    system-ui,
    -apple-system,
    'Microsoft YaHei',
    helvetica neue,
    arial,
    sans-serif;
}

.month-zone {
  width: 100%;
  height: 100%;
  display: flex;
}

/* ---------- 右侧主视图外壳 ---------- */
.simple-month-zone {
  flex: 1;
  height: 100%;
}

.big-calendar {
  display: flex;
  height: 100%;
  width: 100%;
  flex-direction: column;
}
</style>

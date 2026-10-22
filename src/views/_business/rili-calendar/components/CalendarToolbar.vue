<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：主视图工具栏
 *
 * 依赖：@/components/custom/svg-icon.vue、./CalendarSearchBar.vue、../types
 * 被依赖：index.vue
 * 约束：
 *  1. 标题、翻页按钮、「今天」按钮、视图切换（日/周/月）都在这里；
 *     左侧栏的收起 / 展开切换按钮也放在标题左侧（按钮在工具栏、状态在页面层）；
 *     检索区（关键词 + 人员/部门 + 业务数据）在行最右侧，状态自理、与本组件解耦；
 *  2. class 命名沿用参考页的 .big-calendar-header / .calendar-month-header 体系；
 *  3. 参考页的「周 / 月」分段控件是静态的（切不动），本页把它做成真正可切换的，
 *     并按使用习惯补上「日」视图 —— 三种视图共用同一套工具栏。
 */
import SvgIcon from '@/components/custom/svg-icon.vue';
import type { CalendarViewMode } from '../types';
import CalendarSearchBar from './CalendarSearchBar.vue';

interface Props {
  /** 标题：随视图模式变化（2026年10月 / 10月19日 - 10月25日 / 2026年10月21日 星期三） */
  title: string;
  /** 是否正展示当月（决定「今天」按钮是否为禁用态） */
  isCurrentMonth: boolean;
  /** 当前视图模式 */
  viewMode: CalendarViewMode;
  /** 左侧栏是否已收起（只决定切换按钮的图标方向与展开态，收起本身由页面层实现） */
  sidebarCollapsed: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 上一期 / 下一期（周期由当前模式决定） */
  shift: [offset: number];
  /** 回到今天 */
  today: [];
  /** 切换视图模式 */
  changeMode: [mode: CalendarViewMode];
  /** 收起 / 展开左侧栏 */
  toggleSidebar: [];
}>();

defineOptions({ name: 'RiliCalendarToolbar' });

/** 视图切换项：日 / 周 / 月（由细到粗） */
const VIEW_OPTIONS: { mode: CalendarViewMode; label: string }[] = [
  { mode: 'day', label: '日' },
  { mode: 'week', label: '周' },
  { mode: 'month', label: '月' }
];
</script>

<template>
  <div class="big-calendar-header">
    <div class="big-calendar-header-left">
      <div class="calendar-month-header">
        <!--
          侧栏收起 / 展开：放在标题左侧（与左侧栏相邻，符合「控制旁边那块区域」的直觉）。
          图标必须命中离线图标包（src/assets/iconify/local-icon-bundle.json），
          mdi:dock-left 不在包内，用 line-md:menu-fold-* 等价替代。
        -->
        <button
          id="calendar-sidebar-toggle"
          type="button"
          class="calendar-sidebar-toggle"
          :aria-expanded="!sidebarCollapsed"
          :aria-label="sidebarCollapsed ? '展开侧栏' : '收起侧栏'"
          :title="sidebarCollapsed ? '展开侧栏' : '收起侧栏'"
          @click="emit('toggleSidebar')"
        >
          <SvgIcon
            :icon="sidebarCollapsed ? 'line-md:menu-fold-right' : 'line-md:menu-fold-left'"
            class="iconfont icon-shousuo"
          />
        </button>
        <div class="big-calendar-header-month">{{ title }}</div>
        <div class="calendar-month-header-zone">
          <div>
            <div class="calendar-month-header-btn left-btn" @click="emit('shift', -1)">
              <SvgIcon icon="mdi:chevron-left" class="iconfont icon-shanjiantou-zuo" />
            </div>
          </div>
          <div>
            <div class="month-time" :class="{ 'over-time': isCurrentMonth }" @click="emit('today')">今天</div>
          </div>
          <div>
            <div class="calendar-month-header-btn right-btn" @click="emit('shift', 1)">
              <SvgIcon icon="mdi:chevron-right" class="iconfont icon-shanjiantou-you" />
            </div>
          </div>
        </div>
      </div>
      <div class="wecalendar-radio-group" role="radiogroup" aria-label="视图切换">
        <div
          v-for="option in VIEW_OPTIONS"
          :key="option.mode"
          class="wecalendar-radio-group-item"
          :class="{ selected: option.mode === viewMode }"
          role="radio"
          :aria-checked="option.mode === viewMode"
          tabindex="0"
          @click="emit('changeMode', option.mode)"
          @keydown.enter.prevent="emit('changeMode', option.mode)"
          @keydown.space.prevent="emit('changeMode', option.mode)"
        >
          {{ option.label }}
        </div>
      </div>
    </div>

    <!-- 行最右侧：关键词 + 人员/部门联动选择 + 业务数据多选 -->
    <div class="big-calendar-header-right">
      <CalendarSearchBar />
    </div>
  </div>
</template>

<style scoped lang="scss">
/* ---------- 工具栏 ---------- */
.big-calendar-header {
  display: flex;
  padding: 20px 24px;
  align-items: center;
  justify-content: space-between;
}

.big-calendar-header-left {
  display: flex;
  align-items: center;
}

/*
 * 右侧检索区：靠父级的 space-between 自然贴右。
 *
 * min-width: 0 是必须的 —— flex 子项默认 min-width: auto，收缩不到内容宽度以下，
 * 加了它才能让区内的搜索框/选择框在窗口变窄时先压缩自身，而不是把整行撑出横向滚动。
 */
.big-calendar-header-right {
  display: flex;
  align-items: center;
  min-width: 0;
}

/*
 * 侧栏收起 / 展开按钮
 *
 * 尺寸与标题行等高（.calendar-month-header-zone 为 32px），用 flex 居中保证图标
 * 在按钮里上下左右都居中 —— Chrome 给 button 内部匿名容器设了 align-items: flex-start，
 * 不显式改 flex + 居中的话图标会偏上。
 */
.calendar-sidebar-toggle {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 8px;
  padding: 0;
  color: #525564;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 2px;
  appearance: none;
}

/*
 * 同 .sideBar_mini-toggle：收起侧栏会让按钮自身左移 240px，
 * 指针不动时 :hover 不重算，底色会残留 —— 所以只做颜色反馈。
 */
.calendar-sidebar-toggle:hover {
  color: #0e62ff;
}

/* :focus-visible 只在键盘导航时画焦点环，鼠标点击后不留「常驻按下」态 */
.calendar-sidebar-toggle:focus-visible {
  outline: 1px solid #0e62ff;
  outline-offset: -1px;
}

.calendar-sidebar-toggle:active {
  color: #0044d6;
}

/* 图标随按钮放大一档（Iconify 的 svg 是 1em × 1em，靠 font-size 控制尺寸） */
.calendar-sidebar-toggle .iconfont {
  font-size: 20px;
}

/*
 * 标题宽度：参考页是固定 122px（只放「2026年10月」）。
 * 改成 min-width —— 月视图下渲染结果与 122px 完全一致，
 * 而周/日视图的标题更长（「10月19日 - 10月25日」）需要能撑开。
 */
.big-calendar-header-month {
  font-size: 18px;
  min-width: 122px;
  font-weight: 500;
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  white-space: nowrap;
}

.calendar-month-header {
  display: flex;
  justify-content: space-between;
  justify-items: center;
  margin-bottom: 0;
  font-size: 14px;
  align-items: center;
  color: #1f2233;
}

.calendar-month-header-zone {
  display: flex;
  height: 32px;
  line-height: 32px;
  font-weight: 400;
  cursor: pointer;
  margin-right: 24px;
}

.calendar-month-header .month-time {
  border-top: 1px solid rgba(0, 33, 133, 0.08);
  border-bottom: 1px solid rgba(0, 33, 133, 0.08);
  box-sizing: border-box;
  height: 32px;
  width: 52px;
  text-align: center;
}

.calendar-month-header .month-time:hover {
  color: #3683ff;
  border: 1px solid #3683ff;
}

.calendar-month-header .month-time:active {
  background-color: #f7f8fb;
  border: 1px solid rgba(0, 20, 92, 0.16);
  color: #525564;
}

.calendar-month-header .month-time.over-time {
  color: #cbccd2;
  border: 1px solid rgba(0, 33, 133, 0.08);
  border-right: none;
  border-left: none;
}

.calendar-month-header-btn {
  width: 32px;
  text-align: center;
  border: 1px solid rgba(0, 33, 133, 0.08);
  box-sizing: border-box;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.calendar-month-header-btn.left-btn {
  border-top-left-radius: 2px;
  border-bottom-left-radius: 2px;
}

.calendar-month-header-btn.right-btn {
  border-top-right-radius: 2px;
  border-bottom-right-radius: 2px;
}

.calendar-month-header-btn:hover {
  border-color: #3683ff;
  color: #3683ff;
}

.calendar-month-header-btn:active {
  background-color: #f7f8fb;
  border: 1px solid rgba(0, 20, 92, 0.16);
  color: #525564;
}

/* ---------- 日 / 周 / 月 切换 ---------- */
.wecalendar-radio-group {
  display: flex;
}

.wecalendar-radio-group-item {
  background-color: #f7f8fb;
  padding: 5px 12px;
  color: #1f2233;
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
  user-select: none;
}

.wecalendar-radio-group-item:first-child {
  border-top-left-radius: 2px;
  border-bottom-left-radius: 2px;
}

.wecalendar-radio-group-item:last-child {
  border-top-right-radius: 2px;
  border-bottom-right-radius: 2px;
}

.wecalendar-radio-group-item:hover {
  color: #3683ff;
}

.wecalendar-radio-group-item.selected {
  background-color: #0e62ff;
  color: #fff;
}

.wecalendar-radio-group-item.selected:hover {
  color: #fff;
}
</style>

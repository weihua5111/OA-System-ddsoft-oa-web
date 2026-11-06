<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：左侧栏
 *
 * 依赖：@/components/custom/svg-icon.vue、@vueuse/core、./CreateMenu.vue、
 *      ./MiniCalendar.vue、./SidebarCalendarManager.vue、./SidebarDayAgenda.vue、../types
 * 被依赖：index.vue
 * 约束：DOM 层级与 class 命名与参考页保持一一对应，样式按参考页原值 1:1 移植，
 *      只把 iconfont 字形换成离线图标包里的 Iconify 图标。
 *      迷你日历、日历管理、选中日日程均已拆为独立组件，避免本文件超过规范的新增 .vue 500 行上限
 */
import { ref } from 'vue';
import { onClickOutside, useEventListener } from '@vueuse/core';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import type { CalendarCell, CalendarSubscription, CreateMenuItem } from '../types';
import type { CalendarItem } from '../utils/calendarItems';
import CreateMenu from './CreateMenu.vue';
import MiniCalendar from './MiniCalendar.vue';
import SidebarCalendarManager from './SidebarCalendarManager.vue';
import SidebarDayAgenda from './SidebarDayAgenda.vue';

interface Props {
  /** 42 格日历数据 */
  cells: CalendarCell[];
  /** 迷你日历表头：2026年 */
  miniYearLabel: string;
  /** 迷你日历表头：10月 */
  miniMonthLabel: string;
  /** 当前选中的日期 */
  selectedIso: string;
  /** 左侧日程列表标题：今天 (周三) */
  selectedDateLabel: string;
  /**
   * 是否收起（宽度归零）
   *
   * 由页面层持有、工具栏的切换按钮控制：按钮已移到主视图标题左侧，
   * 放在本组件内部的话按钮就得跨组件回传状态。
   */
  collapsed: boolean;
  /** 选中日的条目（页面层已按来源 / 关键词 / 分类过滤） */
  dayItems: CalendarItem[];
  /** 选中日条目是否加载中 */
  dayLoading?: boolean;
  /** 选中日条目加载失败文案 */
  dayError?: string;
  /** 日历来源订阅状态（个人日程 / 流程实例 / 节假日） */
  sources: CalendarSubscription[];
}

withDefaults(defineProps<Props>(), {
  dayLoading: false,
  dayError: ''
});

const emit = defineEmits<{
  /** 上一期 / 下一期（周期由主视图模式决定） */
  shift: [offset: number];
  /** 点击迷你日历某天 */
  selectDate: [iso: string];
  /** 点击左上角「创建」菜单项 */
  create: [item: CreateMenuItem];
  /** 点击选中日的某个条目 */
  selectItem: [item: CalendarItem];
  /** 新建日程（侧栏日程列表的 + 按钮、空态按钮） */
  createEvent: [];
  /** 切换某个日历来源的可见性 */
  toggleSource: [id: string];
}>();

defineOptions({ name: 'RiliCalendarSidebar' });

/** 「创建」下拉菜单是否展开 */
const createMenuVisible = ref(false);

/**
 * 迷你日历是否收起（只显示选中日所在的一行）
 *
 * 与侧栏整体的 collapsed 是两回事：那个由工具栏按钮控制整条侧栏宽度，
 * 这个只压缩迷你日历的高度，纯侧栏内部状态，不必上移到页面层。
 */
const miniCollapsed = ref(false);

/** 收起 / 展开迷你日历 */
function toggleMiniCalendar() {
  miniCollapsed.value = !miniCollapsed.value;
}

/** 「创建」按钮的包裹层，用于点击外部关闭 */
const createWrapRef = ref<HTMLElement | null>(null);

/** 点击菜单外部 → 关闭菜单（否则菜单会一直悬浮在迷你日历上方遮挡日期格） */
onClickOutside(createWrapRef, () => {
  createMenuVisible.value = false;
});

/** ESC → 关闭菜单（监听在 document 上，焦点在页面任何位置都生效） */
useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    createMenuVisible.value = false;
  }
});

function toggleCreateMenu() {
  createMenuVisible.value = !createMenuVisible.value;
}

function closeCreateMenu() {
  createMenuVisible.value = false;
}

function handleCreate(item: CreateMenuItem) {
  closeCreateMenu();
  emit('create', item);
}
</script>

<template>
  <div class="sideBar_sideBarBox" :class="{ 'sideBar_sideBarBox--collapsed': collapsed }">
    <!-- 左上角「创建」按钮 + 下拉菜单（收起 / 展开侧栏的按钮在主视图工具栏里） -->
    <div ref="createWrapRef" class="sideBar_create-wrap">
      <button
        id="sidebar-create"
        type="button"
        class="sideBar_addSchedule"
        aria-haspopup="menu"
        :aria-expanded="createMenuVisible"
        @click="toggleCreateMenu"
      >
        <div class="sideBar_addSchedule-content">
          <SvgIcon icon="carbon:add" class="iconfont icon-tianjia" />
          <span class="sideBar_addSchedule-content-text">{{ $t('calendar.create') }}</span>
        </div>
      </button>
      <CreateMenu :visible="createMenuVisible" @select="handleCreate" />
    </div>

    <!-- 迷你日历 -->
    <MiniCalendar
      :cells="cells"
      :mini-year-label="miniYearLabel"
      :mini-month-label="miniMonthLabel"
      :selected-iso="selectedIso"
      :collapsed="miniCollapsed"
      @shift="emit('shift', $event)"
      @select-date="emit('selectDate', $event)"
    />

    <!-- 分隔线：正中嵌「收起 / 展开迷你日历」按钮，收起态显示展开图标、展开态显示收起图标 -->
    <div class="sideBar_borderBottom">
      <button
        id="sidebar-mini-toggle"
        type="button"
        class="sideBar_mini-toggle"
        :aria-expanded="!miniCollapsed"
        :aria-label="miniCollapsed ? $t('calendar.expandCalendar') : $t('calendar.collapseCalendar')"
        :title="miniCollapsed ? $t('calendar.expandCalendar') : $t('calendar.collapseCalendar')"
        @click="toggleMiniCalendar"
      >
        <SvgIcon :icon="miniCollapsed ? 'mdi:chevron-down' : 'mdi:chevron-up'" class="iconfont icon-shousuo" />
      </button>
    </div>

    <!-- 选中日的日程列表（空态 / 加载 / 失败都在组件内部呈现） -->
    <SidebarDayAgenda
      :date-label="selectedDateLabel"
      :items="dayItems"
      :loading="dayLoading"
      :error="dayError"
      @select-item="emit('selectItem', $event)"
      @create="emit('createEvent')"
    />

    <!-- 日历管理：勾选即从视图里移除该来源 -->
    <SidebarCalendarManager :sources="sources" @toggle="emit('toggleSource', $event)" />
  </div>
</template>

<style scoped lang="scss">
/* 参考页用 iconfont 字形，本页换成 Iconify 图标：保留同名 class 以复用参考页的字号/间距规则 */
.iconfont {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-style: normal;
  line-height: 1;
  vertical-align: middle;
}

/* ---------- 侧栏容器 ---------- */
.sideBar_sideBarBox {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  height: 100%;
  width: 240px;
  background: var(--rili-bg-panel);
  position: relative;
  overflow: hidden;
  /* 与右侧主区之间给一条边：原来只靠底色差分界，边界偏虚 */
  border-right: 1px solid var(--rili-line-3);
  /* visibility 无延迟：展开时立刻恢复可见，宽度动画期间内容是显示着的 */
  transition:
    width 0.2s ease,
    visibility 0s;
}

/*
 * 收起态：宽度归零，内容由容器的 overflow: hidden 裁掉，主视图自动占满。
 *
 * 不再像之前那样留 48px 窄轨 —— 切换按钮已移到工具栏标题左侧，窄轨里没有可点的东西，
 * 凭空占一条空白反而挤掉主视图。
 * visibility 延迟 0.2s（等宽度动画结束）再置 hidden：
 * 否则一点击内容就瞬间空白，动画看起来是「一条空轨道在收缩」；
 * 同时 hidden 让收起后内部的按钮、日期格不再参与 Tab 顺序。
 */
.sideBar_sideBarBox--collapsed {
  width: 0;
  visibility: hidden;
  transition:
    width 0.2s ease,
    visibility 0s linear 0.2s;
}

/* ---------- 左上角「创建」 ---------- */
/*
 * 上边距 16px 取代原先品牌区的占位空白（margin-top 24 + margin-bottom 24 = 48px），
 * 侧栏顶部留白因此压缩到原来的三分之一。
 *
 * 本元素是侧栏（flex-direction: column）的直接子元素：交叉轴（宽度）由默认的
 * align-items: stretch 撑满（240 - 16 - 16 = 208px），不能再写 flex: 1 ——
 * 主轴是纵向，flex: 1 会把创建区拉高到剩余全部高度。
 */
.sideBar_create-wrap {
  position: relative;
  margin: 16px 16px 4px;
}

.sideBar_addSchedule {
  background-color: var(--rili-bg-elevated);
  border: 1px solid var(--rili-primary);
  height: 32px;
  box-sizing: border-box;
  border-radius: 2px;
  cursor: pointer;
  /*
   * 触发器用 <button> 而非 <div>：原生可聚焦、可回车/空格触发，屏幕阅读器能读到展开态。
   * 下面几条是浏览器 button 默认样式的重置：Chrome 给 button 内部匿名容器设了
   * align-items: flex-start，不改成 flex + 居中的话「图标 + 文字」会在 32px 高度里偏上。
   */
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0;
  font-family: inherit;
  font-size: inherit;
  color: inherit;
  appearance: none;
}

.sideBar_addSchedule:hover {
  color: var(--rili-primary-hover);
  border: 1px solid var(--rili-primary-hover);
}

/*
 * 用 :focus-visible 而不是 :focus：
 * 鼠标点击会让 button 拿到焦点，若用 :focus，点完「创建」按钮会一直保持灰底「按下态」，
 * 与参考页（<div> 点击后不获得焦点）不一致。:focus-visible 只在键盘导航时生效。
 */
.sideBar_addSchedule:active,
.sideBar_addSchedule:focus-visible {
  border: 1px solid var(--rili-ring-strong);
  color: var(--rili-primary-active);
  background-color: var(--rili-bg-panel);
}

/* 图标与文字绑成一条 flex 基线：svg 不再按行盒基线对齐，与文字始终贴在一起（4px 间距见 text） */
.sideBar_addSchedule-content {
  display: flex;
  align-items: center;
  color: var(--rili-primary);
}

.sideBar_addSchedule-content-text {
  margin-left: 4px;
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  font-style: normal;
  font-weight: 400;
  font-size: 14px;
  line-height: 22px;
  text-align: center;
}

.sideBar_addSchedule-content:hover {
  color: var(--rili-primary-hover);
}

/* 参考页的按下反馈挂在 .sideBar_addSchedule-content 上，改用 <button> 后要由父级传递 */
.sideBar_addSchedule:active .sideBar_addSchedule-content,
.sideBar_addSchedule:focus-visible .sideBar_addSchedule-content {
  color: var(--rili-primary-active);
}

/* ---------- 选中日日程列表 ---------- */
/* 分隔线同时是「收起 / 展开迷你日历」按钮的定位基准 */
.sideBar_borderBottom {
  position: relative;
  margin: 8px 16px 0;
  border-bottom: 1px solid var(--rili-line-5);
}

/*
 * 按钮骑在分隔线正中：bottom: -10px 是按钮高度（20px）的一半，
 * 背景取侧栏底色 #f7f8fb 把线遮住，视觉上像在线里挖了个槽放按钮。
 * 向下溢出 10px 落在日程列表的 16px 上内边距里，不会盖住列表内容；
 * 本元素是定位元素，层叠上高于后面静态排布的日程列表，滚动内容也不会盖到它上面。
 */
.sideBar_mini-toggle {
  position: absolute;
  bottom: -10px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 20px;
  padding: 0;
  color: var(--rili-text-2);
  cursor: pointer;
  background: var(--rili-bg-panel);
  border: none;
  border-radius: 2px;
  appearance: none;
}

/*
 * hover / active 一律只改图标颜色，不给底色。
 *
 * 按钮一改状态就改写自己的布局：收起迷你日历会让分隔线（连同按钮）上移约 180px。
 * 指针静止时 Chrome 不会重新评估 :hover，底色就会「粘」在移走的按钮上，
 * 看起来像「鼠标没放上去也一直是悬停态」。颜色反馈不依赖布局，不受影响。
 */
.sideBar_mini-toggle:hover {
  color: var(--rili-primary);
}

.sideBar_mini-toggle:focus-visible {
  outline: 1px solid var(--rili-primary);
  outline-offset: -1px;
}

.sideBar_mini-toggle:active {
  color: var(--rili-primary-active);
}
</style>

<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：左侧栏「日历管理」区块
 *
 * 依赖：@/components/custom/svg-icon.vue、../types
 * 被依赖：components/CalendarSidebar.vue
 * 约束：DOM 层级与 class 命名与参考页保持一一对应，样式按参考页原值 1:1 移植。
 *      从 CalendarSidebar 拆出，因侧栏整体超过编码规范的新增 .vue 500 行上限；
 *      20261106 起订阅状态上移到页面层（它同时驱动主视图的来源过滤），本组件只渲染 + 回抛点击。
 */
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import type { CalendarSubscription } from '../types';

interface Props {
  /** 订阅项（个人日程 / 流程实例 / 节假日） */
  sources: CalendarSubscription[];
}

defineProps<Props>();

const emit = defineEmits<{
  /** 切换某个来源的可见性 */
  toggle: [id: string];
}>();

defineOptions({ name: 'RiliCalendarManager' });

/**
 * 勾选框的颜色绑定
 *
 * 改成 CSS 变量而不是直接给 background-color：
 *  - 参考页的复选框是「浅底 + 选中时只把图标变蓝」，从不出现实心高饱和色块；
 *    直接用日历色填满会让侧栏里三个色块比任何其它元素都跳。
 *  - 颜色身份交给 1px 描边和对勾，保留「这是哪个日历」的信息，代价只是色量的克制。
 */
const checkboxStyle = (item: CalendarSubscription) => ({ '--checkbox-color': item.color });
</script>

<template>
  <div class="popup-manager popup-manager-popup">
    <div class="popup-manager-header">
      <div class="popup-manager-header-txt">
        <SvgIcon icon="carbon:calendar" class="iconfont icon-rilicaishan icon-big" />
        {{ $t('calendar.calendarManage') }}
        <SvgIcon icon="mdi:chevron-down" class="iconfont icon-small icon-shanjiantou-xia" />
      </div>
      <div class="popup-manager-header-btn is-disabled" :title="$t('calendar.newCalendarUnsupported')">
        <!--
          「新建日历」在参考页里是入口，但本系统的日历来源由后端聚合（个人日程 / 流程实例 / 节假日），
          不支持用户自定义日历。做成禁用态而不是隐藏：保留参考页的布局节奏，
          悬停提示说明为什么点不了，避免用户以为是按钮坏了。
        -->
        <SvgIcon icon="carbon:add" class="iconfont icon-tianjia" />
        <span>{{ $t('calendar.newCalendar') }}</span>
      </div>
    </div>
    <div class="popup-manager-zone">
      <div class="calendar-manager-list-zone">
        <div class="calendar-manager-dtl">{{ $t('calendar.personalCalendar') }}</div>
        <div class="calendar-manager-list">
          <div v-for="item in sources" :key="item.id" class="calendar-manager-zone">
            <div class="calendar-checkbox-item">
              <div
                class="calendar-checkbox"
                :class="{ selected: item.enabled }"
                :style="checkboxStyle(item)"
                :title="item.enabled ? $t('calendar.sourceHide') : $t('calendar.sourceShow')"
                @click="emit('toggle', item.id)"
              >
                <SvgIcon v-if="item.enabled" icon="carbon:checkmark" class="iconfont" />
              </div>
              <div class="text">
                <div class="calendar-message-share-msg">
                  <div class="calendar-message-share-dtl">{{ $t(item.nameKey) }}</div>
                </div>
              </div>
              <div class="suffix-hover">
                <div class="calendar-message-share">
                  <SvgIcon icon="lucide:share-2" class="iconfont icon-fenxiang-2" />
                </div>
              </div>
            </div>
            <div class="calendar-message-width">{{ $t(item.nameKey) }}</div>
          </div>
        </div>
      </div>
    </div>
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

/* ---------- 日历管理 ---------- */
.popup-manager {
  box-sizing: border-box;
  background: var(--rili-bg-panel);
}

.popup-manager-popup {
  box-shadow: var(--rili-shadow-top);
}

.popup-manager-popup .popup-manager-header {
  border-top: none;
}

.popup-manager-header {
  cursor: pointer;
  padding: 0 16px;
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  display: flex;
  align-items: center;
  justify-content: center;
  border-top: 1px solid var(--rili-line-5);
}

.popup-manager-header-txt {
  height: 32px;
  display: flex;
  align-items: center;
  font-size: 14px;
  color: var(--rili-text-1);
  flex: 1;
}

.popup-manager-header-txt .icon-big {
  font-size: 16px;
  margin-right: 4px;
}

.popup-manager-header-txt .icon-small {
  font-size: 12px;
  margin-left: 4px;
}

.popup-manager-header-btn {
  font-weight: 400;
  font-size: 14px;
  color: var(--rili-primary);
  display: flex;
  align-items: center;
}

.popup-manager-header-btn .icon-tianjia {
  font-size: 16px;
  margin-right: 4px;
}

/* 禁用态：整组置灰 + 禁用光标，保留位置与布局节奏（见模板里的注释） */
.popup-manager-header-btn.is-disabled {
  color: var(--rili-text-3);
  cursor: not-allowed;
}

.popup-manager-zone {
  overflow-y: auto;
  padding-bottom: 10px;
  /*
   * 参考页这个节点带内联 max-height: 388px，靠 overflow-y 内部滚动。
   * 不加的话，矮视口下侧栏内容会被父级 overflow:hidden 裁掉且滚不到。
   */
  max-height: 388px;
}

.popup-manager .calendar-manager-list {
  padding: 0 8px;
}

.popup-manager .calendar-manager-list-zone {
  margin-bottom: 28px;
}

.popup-manager .calendar-manager-list .calendar-checkbox-item {
  padding-left: 8px;
  padding-right: 8px;
}

.calendar-manager-dtl {
  padding: 16px 16px 8px;
  font-size: 11px;
  line-height: 19px;
  color: var(--rili-text-3);
}

.calendar-manager-zone {
  position: relative;
}

.calendar-manager-zone:last-child .calendar-checkbox-item {
  margin-bottom: 0;
}

.calendar-message-width {
  visibility: hidden;
  position: fixed;
  top: -100px;
}

.calendar-checkbox {
  display: inline-flex;
  width: 16px;
  height: 16px;
  border-radius: 2px;
  line-height: 1;
  vertical-align: middle;
  cursor: pointer;
  /* 描边用日历自身颜色 —— 颜色身份靠 1px 线和对勾传达，不靠实心色块 */
  border: 1px solid var(--checkbox-color, var(--rili-text-3));
  background-color: var(--rili-bg-checkbox);
  color: var(--checkbox-color, var(--rili-primary));
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: box-shadow 0.15s ease;
}

/*
 * 选中态：内圈再加一道同色描边 + 彩色对勾。
 *
 * 用 inset box-shadow 而不是加粗 border：border 变粗会让 16px 的方块内容区缩 1px，
 * 三个复选框之间出现细微错位。
 */
.calendar-checkbox.selected {
  box-shadow: inset 0 0 0 1px var(--checkbox-color, var(--rili-primary));
}

.calendar-checkbox .iconfont {
  font-size: 14px;
}

.calendar-checkbox-item {
  display: flex;
  cursor: pointer;
  align-items: center;
  padding: 0 16px;
  line-height: 1;
  margin-bottom: 7px;
}

.calendar-checkbox-item:hover {
  background-color: var(--rili-bg-subtle);
}

.calendar-checkbox-item:hover .suffix-hover {
  display: block;
}

.calendar-checkbox-item .text {
  font-size: 14px;
  color: var(--rili-text-1);
  margin-left: 12px;
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  flex: 1;
  padding: 5px 0;
}

.calendar-checkbox-item .suffix-hover {
  display: none;
}

.calendar-message-share {
  font-size: 15px;
  color: var(--rili-text-3);
}

.calendar-message-share:hover {
  color: var(--rili-primary-hover);
}

.calendar-message-share:active {
  color: var(--rili-primary-active);
}

.calendar-message-share-msg {
  display: flex;
  align-items: center;
  line-height: 1.1;
}

.calendar-message-share-dtl {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>

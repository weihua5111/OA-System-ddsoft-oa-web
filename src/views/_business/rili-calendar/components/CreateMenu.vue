<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：左上角「创建」下拉菜单
 *
 * 依赖：@/components/custom/svg-icon.vue、../constants
 * 被依赖：components/CalendarSidebar.vue
 * 约束：视觉沿用参考页的浮层语言（白底 + 0 4px 30px rgba(0,20,92,.16) 投影 + 4px 圆角）
 */
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import { CREATE_MENU_ITEMS } from '../constants';
import type { CreateMenuItem } from '../types';

defineProps<{
  /** 是否展开 */
  visible: boolean;
}>();

const emit = defineEmits<{
  /** 选中某个菜单项 */
  select: [item: CreateMenuItem];
}>();

defineOptions({ name: 'RiliCalendarCreateMenu' });
</script>

<template>
  <div v-if="visible" class="create-menu" role="menu">
    <button
      v-for="item in CREATE_MENU_ITEMS"
      :key="item.key"
      type="button"
      class="create-menu-item"
      role="menuitem"
      @click="emit('select', item)"
    >
      <span class="create-menu-item-icon">
        <SvgIcon :icon="item.icon" />
      </span>
      <span class="create-menu-item-label">{{ $t(item.labelKey) }}</span>
    </button>
  </div>
</template>

<style scoped lang="scss">
.create-menu {
  position: absolute;
  top: 100%;
  left: 16px;
  right: 16px;
  z-index: 30;
  margin-top: 4px;
  padding: 6px 0;
  background: var(--rili-bg-elevated);
  border-radius: 4px;
  box-shadow: var(--rili-shadow-menu);
}

.create-menu-item {
  display: flex;
  align-items: center;
  width: 100%;
  height: 40px;
  padding: 0 16px;
  background: transparent;
  border: none;
  cursor: pointer;
  text-align: left;
}

.create-menu-item:hover {
  background-color: var(--rili-bg-subtle);
}

.create-menu-item-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-right: 12px;
  font-size: 16px;
  color: var(--rili-text-2);
}

.create-menu-item-label {
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--rili-text-1);
}
</style>

<script setup lang="ts">
import { computed, h, ref } from 'vue';
// NMenuItem / NSubmenu 在 naive-ui 2.45 不存在，菜单项通过 NMenu 的 options prop 传入，故删除这俩无效导入
import { NIcon, NMenu } from 'naive-ui';
import type { MenuOption } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    menuList: MenuInfo[];
    selectedKeys?: string[];
    openKeys?: string[];
    mode?: 'horizontal' | 'vertical' | 'popover';
    fixedLeft?: boolean;
    parentPLNum?: number;
    showDownIcon?: boolean;
  }>(),
  {
    menuList: () => [],
    selectedKeys: () => [],
    openKeys: () => [],
    mode: 'horizontal',
    fixedLeft: false,
    parentPLNum: 21,
    showDownIcon: true
  }
);

const emit = defineEmits<{
  (e: 'update:selectedKeys', keys: string[]): void;
  (e: 'update:openKeys', keys: string[]): void;
  (e: 'select', option: MenuOption): void;
}>();

defineOptions({
  name: 'SubMenuComponent'
});

interface MenuInfo {
  key: string;
  title: string;
  children?: MenuInfo[];
}

const currentSelectedKeys = computed({
  get: () => props.selectedKeys,
  set: val => emit('update:selectedKeys', val)
});

const currentOpenKeys = computed({
  get: () => props.openKeys,
  set: val => emit('update:openKeys', val)
});

const rootSubmenuKeys = computed(() => {
  return props.menuList.map(item => item.key);
});

const menuOptions = computed(() => {
  return buildMenuOptions(props.menuList, props.parentPLNum);
});

function buildMenuOptions(list: MenuInfo[], paddingLeft: number, depth = 0): MenuOption[] {
  return list.map(item => {
    const hasChildren = item.children && item.children.length > 0;
    const option: MenuOption = {
      key: item.key,
      label: item.title,
      showDownArrow: props.showDownIcon && hasChildren,
      style:
        props.mode === 'horizontal'
          ? {
              paddingLeft: `${paddingLeft}px`,
              paddingRight: '12px'
            }
          : undefined
    };

    if (hasChildren) {
      option.children = buildMenuOptions(item.children!, props.fixedLeft ? 15 : paddingLeft + 15, depth + 1);
    }

    return option;
  });
}

function handleSelect(option: MenuOption) {
  emit('select', option);
}

function handleOpenChange(option: MenuOption[], key: string) {
  const latestOpenKey = key;
  if (latestOpenKey && !rootSubmenuKeys.value.includes(latestOpenKey)) {
    currentOpenKeys.value = option.map(item => String(item.key));
  } else {
    currentOpenKeys.value = option.length > 0 ? [String(option[option.length - 1].key)] : [];
  }
}
</script>

<template>
  <NMenu
    v-model:value="currentSelectedKeys"
    :mode="mode"
    :options="menuOptions"
    :indent="props.fixedLeft ? 15 : 24"
    :root-indent="24"
    :icon-size="18"
    :show-arrow="props.showDownIcon"
    @update:value="(key, item) => handleSelect(item)"
    @update:expanded-keys="handleOpenChange"
  />
</template>

<style scoped>
:deep(.n-menu-item) {
  border-radius: 24px;
  margin: 4px 0;
}

:deep(.n-menu-item:hover) {
  background: rgba(0, 0, 0, 0.04);
}

:deep(.n-menu-item--selected) {
  background: rgb(var(--container-bg-color)) !important;
  color: var(--n-primary-color, #3186fb) !important;
}

:deep(.n-menu-item-content) {
  border-radius: 24px;
}

:deep(.n-menu-item-content--selected) {
  background: rgb(var(--container-bg-color)) !important;
}

:deep(.n-submenu) {
  border-radius: 24px;
}

:deep(.n-submenu:hover) {
  background: rgba(0, 0, 0, 0.04);
}

:deep(.n-menu-item-content-header) {
  font-size: 16px;
}

:deep(.n-menu--horizontal .n-menu-item-content) {
  padding-left: 24px !important;
  padding-right: 24px !important;
}

:deep(.n-menu--horizontal .n-submenu .n-menu-item-content) {
  padding-left: 24px !important;
}

:deep(.n-menu-item-content__icon) {
  font-size: 16px;
}
</style>

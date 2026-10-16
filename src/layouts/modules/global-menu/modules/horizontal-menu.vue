<script setup lang="ts">
import { GLOBAL_HEADER_MENU_ID } from '@/constants/app';
import { useMenu } from '../context';
// 20261016-chenweihua：横向布局原本渲染 routeStore.menus（权限路由派生菜单），
// 与 vertical 布局的「默认菜单」是两套数据，主题面板切换布局时菜单内容会跟着变。
// 现在六种布局统一消费 useDefaultMenu 的同一份生效菜单树与同一个点击分发。
import { useDefaultMenu } from '../composables/use-default-menu';

defineOptions({
  name: 'HorizontalMenu'
});

const { menuOptions, handleMenuSelect } = useDefaultMenu();
const { selectedKey } = useMenu();
</script>

<template>
  <Teleport :to="`#${GLOBAL_HEADER_MENU_ID}`">
    <NMenu
      mode="horizontal"
      :value="selectedKey"
      :options="menuOptions"
      :indent="18"
      responsive
      @update:value="handleMenuSelect"
    />
  </Teleport>
</template>

<style scoped></style>

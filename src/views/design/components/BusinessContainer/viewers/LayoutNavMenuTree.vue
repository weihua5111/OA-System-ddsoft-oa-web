<script lang="ts" setup>
export interface LayoutNavNode {
  id: string;
  name: string;
  target: string;
  children?: LayoutNavNode[];
}

withDefaults(
  defineProps<{
    items: LayoutNavNode[];
    /** 弹出层 class，用于挂载自定义背景等样式 */
    popperClass?: string;
  }>(),
  { popperClass: 'lc-layout-nav-popup' }
);

defineOptions({ name: 'LayoutNavMenuTree' });
</script>

<template>
  <!-- 20260914-chenweihua-递归渲染 el-sub-menu / el-menu-item -->
  <template v-for="item in items" :key="item.id">
    <ElSubMenu v-if="item.children?.length" :index="item.id" :popper-class="popperClass">
      <template #title>
        <span>{{ item.name }}</span>
      </template>
      <LayoutNavMenuTree :items="item.children" :popper-class="popperClass" />
    </ElSubMenu>
    <ElMenuItem v-else :index="item.id">
      {{ item.name }}
    </ElMenuItem>
  </template>
</template>

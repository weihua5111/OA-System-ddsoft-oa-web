<script lang="ts" setup>
export interface LayoutNavNode {
  id: string;
  name: string;
  target: string;
  /** 菜单图标 URL / 路径 */
  icon?: string;
  /** 简述：副名称1 等 */
  intro?: string;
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
  <!-- 20260914-chenweihua-递归渲染 el-sub-menu / el-menu-item（含图标） -->
  <template v-for="item in items" :key="item.id">
    <ElSubMenu v-if="item.children?.length" :index="item.id" :popper-class="popperClass">
      <template #title>
        <img v-if="item.icon" class="lc-nav-node-icon" :src="item.icon" alt="" />
        <span>{{ item.name }}</span>
      </template>
      <LayoutNavMenuTree :items="item.children" :popper-class="popperClass" />
    </ElSubMenu>
    <ElMenuItem v-else :index="item.id">
      <img v-if="item.icon" class="lc-nav-node-icon" :src="item.icon" alt="" />
      <span>{{ item.name }}</span>
    </ElMenuItem>
  </template>
</template>

<style scoped>
.lc-nav-node-icon {
  width: 1em;
  height: 1em;
  margin-right: 6px;
  object-fit: contain;
  vertical-align: middle;
}
</style>

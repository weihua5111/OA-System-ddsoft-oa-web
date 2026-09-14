<script lang="ts" setup>
export interface LayoutNavNode {
  id: string;
  name: string;
  target: string;
  children?: LayoutNavNode[];
}

defineProps<{
  items: LayoutNavNode[];
}>();

defineOptions({ name: 'LayoutNavMenuTree' });
</script>

<template>
  <!-- 20260914-chenweihua-递归渲染 el-sub-menu / el-menu-item -->
  <template v-for="item in items" :key="item.id">
    <ElSubMenu v-if="item.children?.length" :index="item.id">
      <template #title>
        <span>{{ item.name }}</span>
      </template>
      <LayoutNavMenuTree :items="item.children" />
    </ElSubMenu>
    <ElMenuItem v-else :index="item.id">
      {{ item.name }}
    </ElMenuItem>
  </template>
</template>

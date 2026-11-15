<script setup lang="ts">
/**
 * 树形表格组件
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { computed, ref, watch } from 'vue';
import TreeItem from './TreeItem.vue';
import type { GanttTaskNode } from './types';

const props = defineProps<{
  list?: GanttTaskNode[];
}>();

// 树形数据
const treeData = ref<GanttTaskNode[]>([]);

// 处理数据
function processTreeData(data: GanttTaskNode[]): GanttTaskNode[] {
  return data.map((item, level) => ({
    ...item,
    level,
    isExpand: true,
    children: item.children ? processTreeData(item.children) : undefined
  }));
}

// 监听数据变化
watch(
  () => props.list,
  newList => {
    if (newList && newList.length > 0) {
      treeData.value = processTreeData(newList);
    }
  },
  { immediate: true, deep: true }
);

// 处理展开/折叠
function handleExpand(model: GanttTaskNode) {
  const findAndToggle = (list: GanttTaskNode[]): boolean => {
    for (const item of list) {
      if (item.id === model.id) {
        item.isExpand = !item.isExpand;
        return true;
      }
      if (item.children) {
        if (findAndToggle(item.children)) {
          return true;
        }
      }
    }
    return false;
  };

  findAndToggle(treeData.value);
}
</script>

<template>
  <div class="tree-table">
    <div class="table-header">
      <div class="th th-name">节点名称</div>
      <div class="th th-manager">负责人</div>
      <div class="th th-status">状态</div>
      <div class="th th-date">开始时间</div>
      <div class="th th-date">结束时间</div>
    </div>

    <div class="table-body">
      <TreeItem
        v-for="(item, index) in treeData"
        :key="item.id || index"
        :model="item"
        :root="0"
        :nodes="treeData.length"
        :trees="treeData"
        @handler-expand="handleExpand"
      />

      <div v-if="treeData.length === 0" class="empty-placeholder">暂无数据</div>
    </div>
  </div>
</template>

<style scoped>
.tree-table {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
}

.table-header {
  display: flex;
  background: var(--hover-bg-color);
  border-bottom: 2px solid var(--line-color);
  font-weight: 500;
}

.table-header .th {
  padding: 12px 16px;
  text-align: center;
}

.th-name {
  flex: 1;
  text-align: left;
}

.th-manager {
  width: 100px;
}

.th-status {
  width: 100px;
}

.th-date {
  width: 120px;
}

.table-body {
  min-height: 200px;
}

.empty-placeholder {
  padding: 60px;
  text-align: center;
  color: var(--text-3);
}
</style>

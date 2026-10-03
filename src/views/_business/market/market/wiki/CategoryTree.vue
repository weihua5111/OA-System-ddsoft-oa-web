<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NTree, useMessage } from 'naive-ui';

interface Category {
  id: string;
  name: string;
  entryCount: number;
  children?: Category[];
}

interface TreeNode {
  key: string;
  label: string;
  entryCount: number;
  children?: TreeNode[];
  isLeaf?: boolean;
}

interface Props {
  categories: Category[];
  selectedCategory?: string | null;
}

interface Emits {
  (e: 'select', categoryId: string): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
const message = useMessage();

const expandedKeys = ref<string[]>([]);
const selectedKeys = ref<string[]>([]);

// 将分类数据转换为树形结构
const treeData = computed<TreeNode[]>(() => {
  return props.categories.map(cat => convertToTreeNode(cat));
});

const convertToTreeNode = (category: Category): TreeNode => {
  const node: TreeNode = {
    key: category.id,
    label: `${category.name} (${category.entryCount})`,
    entryCount: category.entryCount
  };

  if (category.children && category.children.length > 0) {
    node.children = category.children.map(child => convertToTreeNode(child));
  } else {
    node.isLeaf = true;
  }

  return node;
};

// 监听选中分类变化
watch(
  () => props.selectedCategory,
  newVal => {
    if (newVal) {
      selectedKeys.value = [newVal];
      // 确保父节点展开
      const parentKey = findParentKey(newVal);
      if (parentKey && !expandedKeys.value.includes(parentKey)) {
        expandedKeys.value.push(parentKey);
      }
    } else {
      selectedKeys.value = [];
    }
  },
  { immediate: true }
);

// 默认展开第一个分类
watch(
  () => props.categories,
  newCategories => {
    if (newCategories.length > 0 && expandedKeys.value.length === 0) {
      expandedKeys.value = [newCategories[0].id];
    }
  },
  { immediate: true }
);

const findParentKey = (key: string): string | null => {
  for (const cat of props.categories) {
    if (cat.children?.some(child => child.id === key)) {
      return cat.id;
    }
  }
  return null;
};

const handleSelect = (keys: string[]) => {
  if (keys.length > 0) {
    selectedKeys.value = keys;
    emit('select', keys[0]);
  }
};

const handleExpand = (keys: string[]) => {
  expandedKeys.value = keys;
};
</script>

<template>
  <div class="category-tree">
    <NTree
      :data="treeData"
      :selected-keys="selectedKeys"
      :expanded-keys="expandedKeys"
      block-line
      select-mode="single"
      @update:selected-keys="handleSelect"
      @update:expanded-keys="handleExpand"
    />
  </div>
</template>

<style scoped>
.category-tree {
  padding: 8px 0;
}

:deep(.n-tree-node) {
  padding: 6px 0;
}

:deep(.n-tree-node-content) {
  padding: 8px 12px;
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

:deep(.n-tree-node-content:hover) {
  background: var(--surface-bg-color);
}

:deep(.n-tree-node--selected .n-tree-node-content) {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

:deep(.n-tree-node--selected .n-tree-node-content .n-tree-node-content__text) {
  color: #fff;
}

:deep(.n-tree-node--selected .n-tree-node-content .n-tree-node-content__suffix) {
  color: #fff;
  opacity: 0.8;
}

:deep(.n-tree-node-switcher) {
  width: 24px;
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { ElTree } from 'element-plus';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

interface TreeNode {
  id: string;
  label: string;
  type: 'folder' | 'file' | 'item';
  count?: number;
  children?: TreeNode[];
  disabled?: boolean;
}

const searchText = ref('');
const treeRef = ref<InstanceType<typeof ElTree>>();
const selectedItems = ref<{ id: string; label: string }[]>([]);

const treeProps = {
  children: 'children',
  label: 'label'
};

const treeData = ref<TreeNode[]>([
  {
    id: '1',
    label: '部门数据',
    type: 'folder',
    children: [
      { id: '1-1', label: '技术研发部', type: 'item', count: 156 },
      { id: '1-2', label: '市场营销部', type: 'item', count: 89 },
      { id: '1-3', label: '人力资源部', type: 'item', count: 45 },
      { id: '1-4', label: '财务部', type: 'item', count: 67 }
    ]
  },
  {
    id: '2',
    label: '项目数据',
    type: 'folder',
    children: [
      { id: '2-1', label: '项目A', type: 'item', count: 234 },
      { id: '2-2', label: '项目B', type: 'item', count: 178 },
      { id: '2-3', label: '项目C', type: 'item', count: 123 }
    ]
  },
  {
    id: '3',
    label: '员工数据',
    type: 'folder',
    children: [
      { id: '3-1', label: '在职员工', type: 'item', count: 458 },
      { id: '3-2', label: '离职员工', type: 'item', count: 67 },
      { id: '3-3', label: '实习生', type: 'item', count: 32 }
    ]
  },
  {
    id: '4',
    label: '财务数据',
    type: 'folder',
    children: [
      { id: '4-1', label: '收入报表', type: 'file' },
      { id: '4-2', label: '支出报表', type: 'file' },
      { id: '4-3', label: '利润分析', type: 'file' }
    ]
  }
]);

const filterNode = (value: string, data: TreeNode) => {
  if (!value) return true;
  return data.label.includes(value);
};

watch(searchText, val => {
  treeRef.value?.filter(val);
});

const handleCheckChange = (data: TreeNode, checked: boolean) => {
  if (data.type === 'item') {
    if (checked) {
      if (!selectedItems.value.find(item => item.id === data.id)) {
        selectedItems.value.push({ id: data.id, label: data.label });
      }
    } else {
      selectedItems.value = selectedItems.value.filter(item => item.id !== data.id);
    }
  }
};

const handleRemove = (id: string) => {
  selectedItems.value = selectedItems.value.filter(item => item.id !== id);
  const node = treeRef.value?.getNode(id);
  if (node) {
    treeRef.value?.setChecked(node, false);
  }
};

const handleConfirm = () => {
  if (selectedItems.value.length === 0) {
    ElMessage.warning('请至少选择一项数据');
    return;
  }
  ElMessage.success(`已选择 ${selectedItems.value.length} 项数据`);
};

const selectAll = () => {
  const checkNodes = treeRef.value?.getCheckedNodes(true) || [];
  selectedItems.value = checkNodes
    .filter(node => node.type === 'item')
    .map(node => ({ id: node.id, label: node.label }));
  treeRef.value?.setCheckedNodes(treeRef.value?.getCheckedNodes(true).filter(node => node.type === 'item') || []);
};

const cancelAll = () => {
  selectedItems.value = [];
  treeRef.value?.setCheckedKeys([]);
};
</script>

<template>
  <div class="data-selector-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '数据选择器' }}</span>
      <ElButton type="primary" size="small" @click="handleConfirm">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        确认
      </ElButton>
    </div>
    <div class="panel-content">
      <div class="selected-info">
        <span class="label">已选择：</span>
        <ElTag
          v-for="item in selectedItems"
          :key="item.id"
          closable
          class="selected-tag"
          @close="handleRemove(item.id)"
        >
          {{ item.label }}
        </ElTag>
        <span v-if="selectedItems.length === 0" class="empty-text">请选择数据项</span>
      </div>

      <ElInput v-model="searchText" placeholder="搜索数据..." prefix-icon="Search" clearable class="search-input" />

      <div class="tree-container">
        <ElTree
          ref="treeRef"
          :data="treeData"
          :props="treeProps"
          node-key="id"
          :filter-node-method="filterNode"
          :default-expand-all="true"
          show-checkbox
          check-strictly
          class="data-tree"
          @check-change="handleCheckChange"
        >
          <template #default="{ node, data }">
            <div class="tree-node">
              <span class="node-icon">
                <svg
                  v-if="data.type === 'folder'"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
                <svg
                  v-else-if="data.type === 'file'"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <svg
                  v-else
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                </svg>
              </span>
              <span class="node-label">{{ data.label }}</span>
              <span v-if="data.count" class="node-count">{{ data.count }}</span>
            </div>
          </template>
        </ElTree>
      </div>

      <div class="quick-actions">
        <span class="actions-label">快捷选择：</span>
        <ElButton size="small" text @click="selectAll">全选</ElButton>
        <ElButton size="small" text @click="cancelAll">取消全选</ElButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.data-selector-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.panel-content {
  padding: 16px;
}

.selected-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  margin-bottom: 16px;
  min-height: 44px;

  .label {
    font-size: 13px;
    color: #666;
  }

  .empty-text {
    font-size: 13px;
    color: #999;
  }
}

.selected-tag {
  margin: 0;
}

.search-input {
  margin-bottom: 16px;
}

.tree-container {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 8px;
  max-height: 300px;
  overflow-y: auto;
}

.data-tree {
  background: transparent;

  :deep(.el-tree-node__content) {
    height: 36px;

    &:hover {
      background: var(--fill-2, rgb(247, 248, 250));
    }
  }

  :deep(.el-tree-node.is-checked > .el-tree-node__content) {
    background: #e6f7ff;
  }
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.node-icon {
  display: flex;
  align-items: center;
  color: #999;
}

.node-label {
  flex: 1;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.node-count {
  font-size: 12px;
  color: #999;
  background: #f5f5f5;
  padding: 2px 8px;
}

.quick-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .actions-label {
    font-size: 13px;
    color: #666;
  }
}
</style>

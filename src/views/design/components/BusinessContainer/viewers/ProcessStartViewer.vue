<script setup lang="ts">
import { computed, ref } from 'vue';
import { Calendar, Car, Document, Folder, ShoppingCart, Star, Ticket, User, Wallet } from '@element-plus/icons-vue';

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

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};

interface ProcessItem {
  id: number;
  name: string;
  icon: string;
  bgColor: string;
  category: string;
  usedCount: number;
  isFavorite: boolean;
}

const searchText = ref('');

const treeData = ref([
  {
    id: 1,
    label: '人事行政',
    icon: 'User',
    children: [
      { id: 11, label: '请假申请', icon: 'Calendar', count: 3 },
      { id: 12, label: '离职申请', icon: 'Document', count: 1 },
      { id: 13, label: '转正申请', icon: 'User', count: 2 }
    ]
  },
  {
    id: 2,
    label: '财务报销',
    icon: 'Wallet',
    children: [
      { id: 21, label: '费用报销', icon: 'Wallet', count: 5 },
      { id: 22, label: '差旅报销', icon: 'Car', count: 2 }
    ]
  },
  {
    id: 3,
    label: '采购管理',
    icon: 'ShoppingCart',
    children: [
      { id: 31, label: '物资采购', icon: 'ShoppingCart', count: 4 },
      { id: 32, label: '供应商入库', icon: 'Folder', count: 1 }
    ]
  },
  {
    id: 4,
    label: '日常办公',
    icon: 'Ticket',
    children: [
      { id: 41, label: '公文审批', icon: 'Document', count: 8 },
      { id: 42, label: '会议室预定', icon: 'Calendar', count: 0 }
    ]
  }
]);

const treeProps = {
  children: 'children',
  label: 'label'
};

const processList = ref<ProcessItem[]>([
  {
    id: 1,
    name: '请假申请',
    icon: 'Calendar',
    bgColor: '#52c41a',
    category: '人事行政',
    usedCount: 156,
    isFavorite: true
  },
  {
    id: 2,
    name: '费用报销',
    icon: 'Wallet',
    bgColor: '#fa8c16',
    category: '财务报销',
    usedCount: 89,
    isFavorite: false
  },
  {
    id: 3,
    name: '公文审批',
    icon: 'Document',
    bgColor: '#1890ff',
    category: '日常办公',
    usedCount: 234,
    isFavorite: true
  },
  {
    id: 4,
    name: '采购申请',
    icon: 'ShoppingCart',
    bgColor: '#f5222d',
    category: '采购管理',
    usedCount: 45,
    isFavorite: false
  },
  { id: 5, name: '离职申请', icon: 'User', bgColor: '#722ed1', category: '人事行政', usedCount: 23, isFavorite: false },
  { id: 6, name: '差旅报销', icon: 'Car', bgColor: '#13c2c2', category: '财务报销', usedCount: 67, isFavorite: true }
]);

const filteredProcessList = computed(() => {
  if (!searchText.value) return processList.value;
  return processList.value.filter(p => p.name.includes(searchText.value) || p.category.includes(searchText.value));
});

const handleNodeClick = (data: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleClick = (process: ProcessItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleStart = (process: ProcessItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleFavorite = (process: ProcessItem) => {
  process.isFavorite = !process.isFavorite;
};
</script>

<template>
  <div class="process-start-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '发起流程' }}</span>
      <div class="header-right">
        <ElInput v-model="searchText" placeholder="搜索流程" size="small" prefix-icon="Search" style="width: 140px" />
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="process-tree">
        <ElTree :data="treeData" :props="treeProps" node-key="id" default-expand-all @node-click="handleNodeClick">
          <template #default="{ node, data }">
            <span class="tree-node">
              <ElIcon><component :is="data.icon || 'Document'" /></ElIcon>
              <span>{{ node.label }}</span>
              <ElTag v-if="data.count" size="small" type="info" style="margin-left: 8px">{{ data.count }}</ElTag>
            </span>
          </template>
        </ElTree>
      </div>
      <div class="process-list">
        <div
          v-for="process in filteredProcessList"
          :key="process.id"
          class="process-item"
          role="button"
          tabindex="0"
          @click="handleClick(process)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="process-icon" :style="{ background: process.bgColor }">
            <ElIcon :size="24"><component :is="process.icon" /></ElIcon>
          </div>
          <div class="process-info">
            <div class="process-name">{{ process.name }}</div>
            <div class="process-meta">
              <span>{{ process.category }}</span>
              <span>·</span>
              <span>{{ process.usedCount }}次使用</span>
            </div>
          </div>
          <div class="process-actions">
            <ElButton type="primary" size="small" @click.stop="handleStart(process)">发起</ElButton>
            <ElButton size="small" @click.stop="handleFavorite(process)">
              <ElIcon :color="process.isFavorite ? '#ff4d4f' : '#999'"><Star /></ElIcon>
            </ElButton>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.process-start-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.panel-content {
  display: flex;
  height: calc(100% - 45px);
}
.process-tree {
  width: 40%;
  border-right: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 12px;
  overflow-y: auto;
}
.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
}
.process-list {
  flex: 1;
  padding: 12px;
  overflow-y: auto;
}
.process-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}
.process-item:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.process-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  color: #fff;
  flex-shrink: 0;
}
.process-info {
  flex: 1;
  min-width: 0;
}
.process-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.process-meta {
  display: flex;
  gap: 6px;
  font-size: 12px;
  color: #999;
}
.process-actions {
  display: flex;
  gap: 8px;
}
</style>

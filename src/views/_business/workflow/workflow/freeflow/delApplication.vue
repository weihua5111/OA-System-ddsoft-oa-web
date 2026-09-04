<script setup lang="ts">
/**
 * 删除应用分类弹窗
 * @description 用于管理和删除应用分类，支持树形结构展示
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import { NModal, NCard, NTree, NButton, NSpace, NPopconfirm, NSpin, NEmpty, NText, NAlert, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';


import { $t } from '@/locales';
import {
  fetchAppGroupTree,
  fetchDeleteAppGroup,
  type AppGroup
} from '@/service/api/freeflow';

defineOptions({ name: 'FreeFlowDelApplication' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<Emits>();

// ==================== 状态 ====================
const message = useMessage();
const loading = ref(false);
const submitting = ref(false);

/** 分类树数据 */
const treeData = ref<TreeOption[]>([]);

/** 当前选中的节点 */
const selectedKey = ref<string | null>(null);

/** 展开的节点 */
const expandedKeys = ref<string[]>([]);

// ==================== 计算属性 ====================

/** 当前选中的节点信息 */
const selectedNode = computed(() => {
  if (!selectedKey.value) return null;
  
  function findNode(nodes: TreeOption[]): TreeOption | null {
    for (const node of nodes) {
      if (node.key === selectedKey.value) return node;
      if (node.children) {
        const found = findNode(node.children);
        if (found) return found;
      }
    }
    return null;
  }
  
  return findNode(treeData.value);
});

/** 是否有子节点 */
const hasChildren = computed(() => {
  if (!selectedNode.value) return false;
  return !!(selectedNode.value as any).children?.length;
});

// ==================== 方法 ====================

/**
 * 加载分类树
 */
async function loadGroupTree() {
  loading.value = true;
  try {
    const res = await fetchAppGroupTree({ typeStatus: 1 });
    const data = res.data || [];
    
    // 转换为树形结构
    treeData.value = convertToTree(data);
    
    // 默认展开第一层
    if (treeData.value.length > 0) {
      expandedKeys.value = treeData.value.map(item => item.key as string);
    }
  } catch {
    message.error('加载分类列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 转换为树形结构
 */
function convertToTree(groups: AppGroup[]): TreeOption[] {
  return groups.map(group => ({
    key: group.key || '',
    label: group.title || group.key || '',
    children: group.children ? convertToTree(group.children) : undefined,
    // 保存原始数据
    ...group
  }));
}

/**
 * 处理节点选择
 */
function handleSelect(key: string[]) {
  selectedKey.value = key[0] || null;
}

/**
 * 处理节点展开
 */
function handleExpand(keys: string[]) {
  expandedKeys.value = keys;
}

/**
 * 删除分类
 */
async function handleDelete() {
  if (!selectedKey.value) {
    message.warning('请先选择要删除的分类');
    return;
  }

  submitting.value = true;
  try {
    await fetchDeleteAppGroup(selectedKey.value);
    message.success('删除成功');
    emit('success');
    loadGroupTree();
  } catch {
    message.error('删除失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  selectedKey.value = null;
  emit('update:visible', false);
}

// ==================== 监听器 ====================

/** 监听弹窗打开 */
watch(
  () => props.visible,
  (val) => {
    if (val) {
      selectedKey.value = null;
      loadGroupTree();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    title="删除应用分类"
    :style="{ width: '600px' }"
    @update:show="handleClose"
  >
    <NSpin :show="loading">
      <!-- 提示信息 -->
      <NAlert type="warning" class="mb-4" :show-icon="true">
        请选择要删除的分类，删除后该分类及其子分类都将被删除
      </NAlert>

      <div class="flex gap-4">
        <!-- 分类树 -->
        <div class="tree-container flex-1">
          <NTree
            v-if="treeData.length > 0"
            :data="treeData"
            :selected-keys="selectedKey ? [selectedKey] : []"
            :expanded-keys="expandedKeys"
            block-line
            selectable
            @update:selected-keys="handleSelect"
            @update:expanded-keys="handleExpand"
          />

          <NEmpty v-else :description="'暂无分类数据'" />
        </div>

        <!-- 选中信息 -->
        <div v-if="selectedNode" class="selected-info w-48 p-4 bg-gray-50 rounded">
          <NText strong>当前选择：</NText>
          <div class="mt-2">
            <NText>{{ (selectedNode as any).title || selectedNode.label }}</NText>
          </div>
          
          <template v-if="hasChildren">
            <NText type="warning" class="mt-2 block">
              该分类包含子分类
            </NText>
            <NText depth="3" class="mt-1 block text-sm">
              删除将同时删除所有子分类
            </NText>
          </template>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NPopconfirm
          :disabled="!selectedKey"
          @positive-click="handleDelete"
        >
          <template #trigger>
            <NButton
              type="error"
              :disabled="!selectedKey"
              :loading="submitting"
            >
              删除
            </NButton>
          </template>
          <template #default><span>确定删除选中的分类吗？</span></template>
        </NPopconfirm>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.flex {
  display: flex;
}

.flex-1 {
  flex: 1;
}

.gap-4 {
  gap: 16px;
}

.w-48 {
  width: 192px;
}

.p-4 {
  padding-left: 16px;
}

.bg-gray-50 {
  background-color: #f9fafb;
}

.rounded {
  border-radius: 8px;
}

.mt-2 {
  margin-top: 8px;
}

.block {
  display: block;
}

.text-sm {
  font-size: 12px;
}
</style>

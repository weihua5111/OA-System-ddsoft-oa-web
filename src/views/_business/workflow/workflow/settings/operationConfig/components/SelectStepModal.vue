/** * SelectStepModal - 节点选择弹窗组件 * @description 工作流节点选择组件，用于选择流程中的特定节点 */
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NModal, NSpace, NSpin, NTree, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { CheckCircleOutlined, CloseCircleOutlined } from '@vicons/antd';

const props = withDefaults(
  defineProps<{
    /** 是否显示 */
    visible: boolean;
    /** 流程节点数据 */
    stepList?: StepNode[];
    /** 已选择的节点ID */
    selectedKeys?: string[];
    /** 是否支持多选 */
    multiple?: boolean;
    /** 标题 */
    title?: string;
    /** 宽度 */
    width?: number | string;
  }>(),
  {
    visible: false,
    stepList: () => [],
    selectedKeys: () => [],
    multiple: false,
    width: 500,
    title: '选择节点'
  }
);

/** 节点项 */
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', selectedKeys: string[], selectedNodes: StepNode[]): void;
  (e: 'cancel'): void;
}>();

/** 节点项 */
defineOptions({ name: 'SelectStepModal' });

/** 节点项 */
export interface StepNode {
  key: string;
  label: string;
  type?: 'start' | 'end' | 'task' | 'gateway' | 'condition';
  children?: StepNode[];
  disabled?: boolean;
}

const message = useMessage();

// 加载状态
const loading = ref(false);

// 当前选中的节点
const selectedKeys = ref<string[]>([...props.selectedKeys]);

// 监听props变化
watch(
  () => props.selectedKeys,
  val => {
    selectedKeys.value = [...val];
  }
);

watch(
  () => props.visible,
  val => {
    if (val) {
      selectedKeys.value = [...props.selectedKeys];
    }
  }
);

// 获取节点类型标签
function getNodeTypeLabel(type?: string): string {
  const typeMap: Record<string, string> = {
    start: '开始',
    end: '结束',
    task: '任务',
    gateway: '网关',
    condition: '条件'
  };
  return typeMap[type || 'task'] || '节点';
}

// 获取节点类型颜色
function getNodeTypeColor(type?: string): 'success' | 'error' | 'info' | 'warning' | 'default' {
  const colorMap: Record<string, 'success' | 'error' | 'info' | 'warning' | 'default'> = {
    start: 'success',
    end: 'error',
    task: 'info',
    gateway: 'warning',
    condition: 'default'
  };
  return colorMap[type || 'task'] || 'info';
}

// 处理选择变化
function handleSelectionChange(keys: string[], option: TreeOption[]) {
  if (!props.multiple && keys.length > 1) {
    // 单选模式，只保留最后一个
    const lastKey = keys[keys.length - 1];
    selectedKeys.value = [lastKey];
  } else {
    selectedKeys.value = keys;
  }
}

// 确认选择
function handleConfirm() {
  if (selectedKeys.value.length === 0) {
    message.warning('请选择节点');
    return;
  }

  // 获取选中的节点对象
  const selectedNodes = getSelectedNodes(selectedKeys.value);

  emit('confirm', selectedKeys.value, selectedNodes);
  emit('update:visible', false);
}

// 取消选择
function handleCancel() {
  emit('update:visible', false);
  emit('cancel');
}

// 递归获取选中的节点
function getSelectedNodes(keys: string[]): StepNode[] {
  const result: StepNode[] = [];

  function traverse(nodes: StepNode[], targetKeys: string[]) {
    for (const node of nodes) {
      if (targetKeys.includes(node.key)) {
        result.push(node);
      }
      if (node.children?.length) {
        traverse(node.children, targetKeys);
      }
    }
  }

  traverse(props.stepList, keys);
  return result;
}

// 清空选择
function handleClear() {
  selectedKeys.value = [];
}

// 全选
function handleSelectAll() {
  const allKeys = getAllKeys(props.stepList);
  selectedKeys.value = allKeys;
}

// 递归获取所有key
function getAllKeys(nodes: StepNode[]): string[] {
  const keys: string[] = [];

  function traverse(nodeList: StepNode[]) {
    for (const node of nodeList) {
      if (!node.disabled) {
        keys.push(node.key);
      }
      if (node.children?.length) {
        traverse(node.children);
      }
    }
  }

  traverse(nodes);
  return keys;
}
</script>

<script lang="ts">
// 根据key获取节点名称
function getNodeNameByKey(key: string): string {
  // 实际应该在stepList中查找
  return key;
}
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="title"
    :width="width"
    :mask-closable="false"
    positive-text="确认"
    negative-text="取消"
    @update:show="val => emit('update:visible', val)"
    @positive-click="handleConfirm"
    @negative-click="handleCancel"
  >
    <NSpin :show="loading">
      <!-- 操作按钮 -->
      <div class="selection-toolbar">
        <NSpace>
          <NButton size="small" @click="handleSelectAll">全选</NButton>
          <NButton size="small" @click="handleClear">清空</NButton>
        </NSpace>
        <span class="selection-count">已选择: {{ selectedKeys.length }} / {{ stepList?.length || 0 }}</span>
      </div>

      <!-- 节点树 -->
      <div class="node-tree">
        <NEmpty v-if="!stepList?.length" description="暂无节点数据" />
        <NTree
          v-else
          v-model:selected-keys="selectedKeys"
          :data="stepList"
          checkable
          :multiple="multiple"
          expand-on-click
          block-line
          selectable
          :default-expand-all="true"
          @update:selected-keys="handleSelectionChange"
        >
          <template #label="{ label, option }">
            <div class="node-label">
              <span class="node-name">{{ label }}</span>
              <NTag
                v-if="(option as unknown as StepNode).type"
                size="tiny"
                :type="getNodeTypeColor((option as unknown as StepNode).type)"
              >
                {{ getNodeTypeLabel((option as unknown as StepNode).type) }}
              </NTag>
            </div>
          </template>
        </NTree>
      </div>

      <!-- 已选节点预览 -->
      <div v-if="selectedKeys.length > 0" class="selected-preview">
        <div class="preview-title">已选节点:</div>
        <div class="preview-tags">
          <NTag
            v-for="key in selectedKeys"
            :key="key"
            closable
            @close="selectedKeys = selectedKeys.filter(k => k !== key)"
          >
            {{ getNodeNameByKey(key) }}
          </NTag>
        </div>
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped>
.selection-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 12px;
}

.selection-count {
  font-size: 13px;
  color: var(--text-2);
}

.node-tree {
  max-height: 400px;
  overflow-y: auto;
  padding: 8px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
}

.node-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.node-name {
  flex: 1;
}

.selected-preview {
  margin-top: 16px;
  padding: 12px;
  background: #f0f9ff;
  border-radius: 8px;
}

.preview-title {
  font-size: 13px;
  color: var(--text-1);
  margin-bottom: 8px;
}

.preview-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

:deep(.n-tree-node) {
  padding: 4px 0;
}

:deep(.n-tree-node--selected) {
  background: rgb(var(--primary-color) / 0.06);
}
</style>

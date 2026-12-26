<script setup lang="ts">
/**
 * FlowEngine 组织架构树组件
 * 企业级通讯录-部门树组件
 * @author chenweihua
 */
import { computed, h, ref, watch } from 'vue';
import { NSpin, NTree } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import type { DeptTreeNode } from '../types';
import ImEmpty from './ImEmpty.vue';

interface Props {
  /** 树数据 */
  data?: DeptTreeNode[];
  /** 是否加载中 */
  loading?: boolean;
  /** 选中的节点Key */
  selectedKeys?: string[];
  /** 是否懒加载 */
  lazyLoad?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  loading: false,
  selectedKeys: () => [],
  lazyLoad: true
});

const emit = defineEmits<{
  (e: 'select', node: DeptTreeNode | null): void;
  (e: 'load', parentId: string): Promise<DeptTreeNode[]>;
}>();

/** 内部选中的keys（NTree key 支持 string | number） */
const internalSelectedKeys = ref<Array<string | number>>([]);

/** 监听外部selectedKeys变化 */
watch(
  () => props.selectedKeys,
  val => {
    internalSelectedKeys.value = val;
  },
  { immediate: true }
);

/** 转换部门数据为树组件格式 */
function transformToTreeOptions(nodes: DeptTreeNode[]): TreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.name,
    userCount: node.userCount,
    hasChildren: node.hasChildren,
    isLeaf: !node.hasChildren,
    children: node.children ? transformToTreeOptions(node.children) : undefined,
    raw: node
  }));
}

/** 树选项 */
const treeOptions = computed(() => transformToTreeOptions(props.data));

/** 部门节点附加字段 */
type DeptTreeOption = TreeOption & { userCount?: number };

/**
 * 自定义节点标签。
 * 注意：naive-ui 2.45 的 NTree 默认插槽不提供 option（类型为无参插槽），
 * 节点内容定制必须通过 render-label 完成，原 #default="{ option }" 在运行时也会取到 undefined。
 */
function renderLabel({ option }: { option: TreeOption }) {
  const deptOption = option as DeptTreeOption;
  return h('div', { class: 'tree-node-label' }, [
    h('span', { class: 'node-name', title: String(option.label ?? '') }, option.label as string),
    deptOption.userCount && deptOption.userCount > 0
      ? h('span', { class: 'user-count' }, `(${deptOption.userCount})`)
      : null
  ]);
}

/** 懒加载子节点 */
async function handleLoad(option: TreeOption) {
  if (!props.lazyLoad || !option.raw) {
    return;
  }
  try {
    const children = await emit('load', option.key as string);
    option.children = transformToTreeOptions(children || []);
  } catch {
    console.error('加载子部门失败');
  }
}

/** 处理选择 */
function handleSelect(keys: Array<string | number>, option: Array<TreeOption | null>) {
  internalSelectedKeys.value = keys;
  const first = option[0];
  if (first?.raw) {
    emit('select', first.raw as DeptTreeNode);
  } else {
    emit('select', null);
  }
}

/** 清除选择 */
function clearSelection() {
  internalSelectedKeys.value = [];
  emit('select', null);
}

/** 暴露方法 */
defineExpose({
  clearSelection
});
</script>

<template>
  <div class="dept-tree-container">
    <NSpin :show="loading">
      <div v-if="!loading && treeOptions.length === 0" class="empty-state">
        <ImEmpty text="暂无部门数据" />
      </div>
      <NTree
        v-else
        v-model:selected-keys="internalSelectedKeys"
        :data="treeOptions"
        :loadable="lazyLoad"
        :expand-on-click="false"
        block-line
        virtual-scroll
        class="dept-tree"
        :render-label="renderLabel"
        @load="handleLoad"
        @update:selected-keys="handleSelect"
      />
    </NSpin>
  </div>
</template>

<style scoped>
.dept-tree-container {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.dept-tree {
  max-height: calc(100vh - 250px);
  overflow-y: auto;
}

.tree-node-label {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 0;
}

.node-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 160px;
}

.user-count {
  color: #f5222d;
  font-size: 12px;
  flex-shrink: 0;
}

.empty-state {
  padding: 24px;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 120px;
}
</style>

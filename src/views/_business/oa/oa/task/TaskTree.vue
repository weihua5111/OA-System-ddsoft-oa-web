<script setup lang="ts">
/**
 * 任务树形视图组件
 * @author chenweihua
 * @description 任务树形视图，支持展开收起、搜索、操作
 */
import { type SlotsType, computed, defineComponent, h, onMounted, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NDropdown,
  NEmpty,
  NIcon,
  NInput,
  NPopconfirm,
  NScrollbar,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DropdownOption, TreeOption } from 'naive-ui';
import { AddOutline, CreateOutline, EyeOutline, PlayOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import {
  TASK_PRIORITY_MAP,
  TASK_STATUS_MAP,
  type Task,
  type TaskStatus,
  type TaskTreeNode,
  fetchTaskDelete,
  fetchTaskStart,
  fetchTaskTree
} from '@/service/api/oa/task';
import { $t } from '@/locales';

const props = defineProps<{
  projectId?: string;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'create', parentId?: string): void;
  (e: 'edit', task: Task): void;
  (e: 'detail', task: Task): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const treeData = ref<TreeOption[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedKey = ref<string | null>(null);
const searchKeyword = ref('');

// 监听 props 变化
watch(
  () => props.projectId,
  () => {
    loadData();
  }
);

// 获取状态信息
function getStatusInfo(status?: TaskStatus | number) {
  if (status === undefined || status === null) return null;
  return TASK_STATUS_MAP.value[status as TaskStatus];
}

/**
 * 当前 naive-ui 版本 NTree 的 default 插槽未声明作用域参数（SlotsType 为 () => VNode[]，
 * 运行时也不经过该插槽渲染节点）。这里仅为保留既有节点模板做精确形状断言，不改变运行时行为。
 */
function asTreeNodeSlot(slotProps: unknown): { node: TreeOption } {
  return (slotProps ?? {}) as { node: TreeOption };
}

/**
 * 类型化透传包装：为既有 #default 节点模板补充 { node } 插槽形状，
 * 运行时仍把全部 props/事件/插槽原样转发给 NTree，不改变渲染与交互。
 */
const TypedTree = defineComponent<Record<string, unknown>>({
  name: 'TypedTree',
  inheritAttrs: false,
  slots: Object as SlotsType<{
    default?: (slotProps: { node: TreeOption }) => unknown;
    empty?: () => unknown;
  }>,
  setup(_props, { attrs, slots }) {
    return () => h(NTree, attrs, slots);
  }
});

// 获取优先级信息
function getPriorityInfo(priority?: number) {
  if (!priority) return null;
  return TASK_PRIORITY_MAP[priority as keyof typeof TASK_PRIORITY_MAP];
}

// 转换为树形数据
function convertToTreeOptions(nodes: TaskTreeNode[]): TreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.title || (node.raw as Task)?.title || '',
    prefix: () => {
      const statusInfo = getStatusInfo(node.status);
      if (!statusInfo) return null;
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'tiny'
        },
        { default: () => statusInfo.label }
      );
    },
    suffix: () => {
      const priorityInfo = getPriorityInfo(node.priority);
      if (!priorityInfo) return null;
      return h(
        NTag,
        {
          type: priorityInfo.type,
          size: 'tiny'
        },
        { default: () => priorityInfo.label }
      );
    },
    children: node.children?.length ? convertToTreeOptions(node.children) : undefined,
    rawNode: node
  }));
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const { data: tree, error } = await fetchTaskTree({ projectId: props.projectId });
    if (error || !tree) {
      treeData.value = [];
      expandedKeys.value = [];
      return;
    }
    treeData.value = convertToTreeOptions(tree);

    // 默认展开第一层
    if (tree.length > 0) {
      expandedKeys.value = tree.map(node => node.id);
    }
  } catch (error) {
    message.error($t('oa.task.loadTreeFailed'));
  } finally {
    loading.value = false;
  }
}

// 搜索过滤
const filteredTreeData = computed(() => {
  if (!searchKeyword.value.trim()) {
    return treeData.value;
  }

  function filterTree(nodes: TreeOption[]): TreeOption[] {
    return nodes.reduce<TreeOption[]>((acc, node) => {
      const rawNode = node.rawNode as TaskTreeNode;
      const matchesKeyword = rawNode.title?.toLowerCase().includes(searchKeyword.value.toLowerCase());
      const filteredChildren = node.children ? filterTree(node.children) : undefined;

      if (matchesKeyword || (filteredChildren && filteredChildren.length > 0)) {
        acc.push({
          ...node,
          children: filteredChildren
        });
      }

      return acc;
    }, []);
  }

  return filterTree(treeData.value);
});

// 刷新
function handleRefresh() {
  loadData();
  emit('refresh');
}

// 新建
function handleCreate(parentId?: string) {
  emit('create', parentId);
}

// 展开/收起
function handleExpand(keys: string[]) {
  expandedKeys.value = keys;
}

// 选择
function handleSelect(key: string, option: TreeOption) {
  selectedKey.value = key;
  const task = option.rawNode as TaskTreeNode;
  if (task.raw) {
    emit('detail', task.raw as Task);
  }
}

// 查看详情
function handleDetail(task: Task) {
  emit('detail', task);
}

// 编辑
function handleEdit(task: Task) {
  emit('edit', task);
}

// 启用
async function handleStart(task: Task) {
  try {
    await fetchTaskStart(task.id);
    message.success($t('oa.task.started'));
    loadData();
    emit('refresh');
  } catch {
    message.error($t('common.operationFailed'));
  }
}

// 删除
async function handleDelete(task: Task) {
  try {
    await fetchTaskDelete(task.id);
    message.success($t('common.deleteSuccess'));
    loadData();
    emit('refresh');
  } catch {
    message.error($t('common.deleteFailed'));
  }
}

// 获取任务的操作按钮
function getTaskActions(task: Task): DropdownOption[] {
  const actions: DropdownOption[] = [
    {
      label: $t('oa.task.viewDetail'),
      key: 'detail',
      icon: () => h(NIcon, null, { default: () => h(EyeOutline) })
    },
    {
      label: $t('common.edit'),
      key: 'edit',
      icon: () => h(NIcon, null, { default: () => h(CreateOutline) })
    },
    {
      label: $t('oa.task.addSubTask'),
      key: 'addChild',
      icon: () => h(NIcon, null, { default: () => h(AddOutline) })
    }
  ];

  if (task.status === 2 || task.status === 9) {
    actions.push({
      type: 'divider',
      key: 'd1'
    } as DropdownOption);
    actions.push({
      label: $t('oa.task.startTask'),
      key: 'start',
      icon: () => h(NIcon, null, { default: () => h(PlayOutline) })
    });
  }

  actions.push({
    type: 'divider',
    key: 'd2'
  } as DropdownOption);
  actions.push({
    label: $t('common.delete'),
    key: 'delete'
  });

  return actions;
}

// 处理操作
function handleAction(action: string, task: Task) {
  switch (action) {
    case 'detail':
      handleDetail(task);
      break;
    case 'edit':
      handleEdit(task);
      break;
    case 'addChild':
      handleCreate(task.id);
      break;
    case 'start':
      handleStart(task);
      break;
    case 'delete':
      handleDelete(task);
      break;
  }
}

// 搜索防抖
let searchTimer: ReturnType<typeof setTimeout> | null = null;
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    // 搜索时自动展开所有匹配的节点
    const expanded: string[] = [];

    function collectExpanded(nodes: TreeOption[]) {
      for (const node of nodes) {
        const rawNode = node.rawNode as TaskTreeNode;
        if (rawNode.title?.toLowerCase().includes(searchKeyword.value.toLowerCase())) {
          expanded.push(node.key as string);
        }
        if (node.children) {
          collectExpanded(node.children);
        }
      }
    }

    collectExpanded(treeData.value);
    expandedKeys.value = [...new Set([...expandedKeys.value, ...expanded])];
  }, 300);
}

// 挂载时加载
onMounted(() => {
  loadData();
});

// 暴露方法
defineExpose({
  loadData,
  handleRefresh
});
</script>

<template>
  <div class="task-tree-view">
    <!-- 工具栏 -->
    <div class="tree-toolbar">
      <NSpace>
        <NButton type="primary" @click="handleCreate()">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          {{ $t('oa.task.createTask') }}
        </NButton>
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          {{ $t('common.refresh') }}
        </NButton>
      </NSpace>

      <NInput
        v-model:value="searchKeyword"
        :placeholder="$t('oa.task.searchPlaceholder')"
        clearable
        style="width: 200px"
        @update:value="handleSearch"
      >
        <template #prefix>
          <NIcon aria-hidden="true"><SearchOutline /></NIcon>
        </template>
      </NInput>
    </div>

    <!-- 树形列表 -->
    <NScrollbar style="max-height: calc(100vh - 200px)">
      <NSpin :show="loading">
        <NEmpty v-if="filteredTreeData.length === 0 && !loading" :description="$t('oa.task.emptyList')" />

        <TypedTree
          v-else
          v-model:expanded-keys="expandedKeys"
          :data="filteredTreeData"
          :selected-keys="selectedKey ? [selectedKey] : []"
          :cancelable="true"
          block-line
          expand-on-click
          virtual-scroll
          :default-expand-all="false"
          @update:expanded-keys="handleExpand"
          @update:selected-keys="
            (keys: string[]) =>
              keys[0] &&
              handleSelect(
                keys[0],
                filteredTreeData.find(n => n.key === keys[0])!
              )
          "
        >
          <template #default="slotProps">
            <template v-for="node in [asTreeNodeSlot(slotProps).node]" :key="node.key">
            <div class="tree-node-content" @click.stop>
              <span class="node-title">{{ node.label }}</span>
              <NSpace v-if="(node.rawNode as TaskTreeNode).id" class="node-actions" :size="4">
                <NButton size="tiny" quaternary @click="handleDetail((node.rawNode as TaskTreeNode).raw as Task)">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NButton>
                <NButton
                  size="tiny"
                  quaternary
                  :aria-label="$t('common.ariaLabel.more')"
                  @click="handleEdit((node.rawNode as TaskTreeNode).raw as Task)"
                >
                  <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                </NButton>
                <NButton
                  size="tiny"
                  quaternary
                  :aria-label="$t('common.ariaLabel.more')"
                  @click="handleCreate((node.rawNode as TaskTreeNode).id)"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </NButton>
                <NDropdown
                  trigger="click"
                  :options="getTaskActions((node.rawNode as TaskTreeNode).raw as Task)"
                  @select="(key: string) => handleAction(key, (node.rawNode as TaskTreeNode).raw as Task)"
                >
                  <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.more')">
                    <Icon icon="ion:-ellipsis-horizontal-outline" aria-hidden="true" />
                  </NButton>
                </NDropdown>
              </NSpace>
            </div>
            </template>
          </template>
        </TypedTree>
      </NSpin>
    </NScrollbar>
  </div>
</template>

<style scoped>
.task-tree-view {
  height: 100%;
}

.tree-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.tree-node-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding-right: 8px;
}

.node-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-actions {
  opacity: 0;
  transition: opacity 0.2s;
}

.tree-node-content:hover .node-actions {
  opacity: 1;
}
</style>

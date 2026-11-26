<script setup lang="ts">
// 20261127-chenweihua：文档目录树——NTree ≤5 层，右键/悬浮按钮出目录操作菜单
import { computed, h, ref } from 'vue';
import { NIcon } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import {
  AddOutline,
  EllipsisHorizontal,
  FolderOpenOutline,
  LockClosedOutline,
  RefreshOutline
} from '@vicons/ionicons5';
import type { PmDocDir } from '@/types/api/pm';

const props = defineProps<{
  dirs: PmDocDir[];
  loading: boolean;
  error: string;
  selectedId: string | null;
}>();

const emit = defineEmits<{
  (e: 'select', id: string | null): void;
  (e: 'create', parent: PmDocDir | null): void;
  (e: 'rename', dir: PmDocDir): void;
  (e: 'readonly', dir: PmDocDir): void;
  (e: 'remove', dir: PmDocDir): void;
  (e: 'retry'): void;
}>();

interface DirNode extends TreeOption {
  key: string;
  label: string;
  depth: number;
  raw: PmDocDir;
  children?: DirNode[];
}

const MAX_DEPTH = 5;

function toNodes(list: PmDocDir[], depth: number): DirNode[] {
  return list.map(d => ({
    key: String(d.id),
    label: d.name,
    depth,
    raw: d,
    children: d.children?.length ? toNodes(d.children, depth + 1) : undefined
  }));
}

const treeData = computed(() => toNodes(props.dirs, 1));
const selectedKeys = computed(() => (props.selectedId ? [props.selectedId] : []));

function onUpdateKeys(keys: Array<string | number>) {
  emit('select', keys.length ? String(keys[0]) : null);
}

// 右键菜单：单个共享 NDropdown，manual 定位到鼠标/按钮位置
const menuShow = ref(false);
const menuX = ref(0);
const menuY = ref(0);
const menuNode = ref<DirNode | null>(null);

const menuOptions = computed(() => {
  const n = menuNode.value;
  return [
    { label: '新建子目录', key: 'create', disabled: !n || n.depth >= MAX_DEPTH },
    { label: '重命名', key: 'rename' },
    { label: '设只读角色', key: 'readonly' },
    { label: '删除目录', key: 'remove' }
  ];
});

function openMenu(node: DirNode, x: number, y: number) {
  menuNode.value = node;
  menuX.value = x;
  menuY.value = y;
  menuShow.value = true;
}

function nodeProps({ option }: { option: TreeOption }) {
  return {
    onContextmenu(e: MouseEvent) {
      e.preventDefault();
      openMenu(option as DirNode, e.clientX, e.clientY);
    }
  };
}

/** NTree 无节点级 default slot（TreeSlots.default 不带 option），节点渲染必须走 render-label */
function renderLabel({ option }: { option: TreeOption }) {
  const node = option as DirNode;
  return h('div', { class: 'node-label' }, [
    h('span', { class: 'node-name', title: node.label }, node.label),
    node.raw.readonlyRole ? h(NIcon, { size: 13, class: 'node-lock' }, () => h(LockClosedOutline)) : null,
    h(
      'button',
      {
        class: 'node-more',
        type: 'button',
        title: '目录操作',
        onClick: (e: MouseEvent) => onMoreClick(node, e)
      },
      [h(NIcon, { size: 14 }, () => h(EllipsisHorizontal))]
    )
  ]);
}

function onMoreClick(node: DirNode, e: MouseEvent) {
  e.stopPropagation();
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  openMenu(node, rect.right, rect.bottom);
}

function onMenuSelect(key: string) {
  menuShow.value = false;
  const dir = menuNode.value?.raw;
  if (!dir) return;
  if (key === 'create') emit('create', dir);
  else if (key === 'rename') emit('rename', dir);
  else if (key === 'readonly') emit('readonly', dir);
  else if (key === 'remove') emit('remove', dir);
}
</script>

<template>
  <div class="dir-tree pv-panel">
    <div class="tree-head">
      <span class="tree-title">目录</span>
      <NButton size="tiny" quaternary @click="emit('create', null)">
        <template #icon>
          <NIcon><AddOutline /></NIcon>
        </template>
        根目录
      </NButton>
    </div>

    <button class="all-docs" :class="{ active: selectedId === null }" type="button" @click="emit('select', null)">
      <NIcon size="15" class="all-icon"><FolderOpenOutline /></NIcon>
      全部文档
    </button>

    <NSpin :show="loading" size="small">
      <NAlert v-if="error" type="error" :bordered="false" class="tree-alert">
        {{ error }}
        <NButton size="tiny" text type="primary" @click="emit('retry')">
          <template #icon>
            <NIcon><RefreshOutline /></NIcon>
          </template>
          重试
        </NButton>
      </NAlert>
      <NEmpty v-else-if="!loading && !treeData.length" description="暂无目录" size="small" class="tree-empty">
        <template #extra>
          <NButton size="small" @click="emit('create', null)">新建根目录</NButton>
        </template>
      </NEmpty>
      <NTree
        v-else
        block-line
        :data="treeData"
        :selected-keys="selectedKeys"
        :node-props="nodeProps"
        :render-label="renderLabel"
        default-expand-all
        :cancelable="false"
        @update:selected-keys="onUpdateKeys"
      />
    </NSpin>

    <NDropdown
      trigger="manual"
      placement="bottom-start"
      :show="menuShow"
      :x="menuX"
      :y="menuY"
      :options="menuOptions"
      @select="onMenuSelect"
      @clickoutside="menuShow = false"
    />
  </div>
</template>

<style scoped>
.dir-tree {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-self: flex-start;
  width: 100%;
}
.tree-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.tree-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.all-docs {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: var(--app-radius, 6px);
  transition: background-color 0.15s;
}
.all-docs:hover {
  background: var(--hover-bg-color);
}
.all-docs.active {
  color: rgb(var(--primary-color));
  background: var(--active-bg-color);
}
.all-icon {
  flex: 0 0 auto;
}
.tree-alert {
  margin: 4px 0;
}
.tree-empty {
  padding: 16px 0;
}
/* render-label 的 vnode 在 NTree 内部渲染（不带本组件 scope id），节点样式走 :deep 穿透 */
.dir-tree :deep(.node-label) {
  display: flex;
  flex: 1;
  gap: 4px;
  align-items: center;
  min-width: 0;
}
.dir-tree :deep(.node-name) {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dir-tree :deep(.node-lock) {
  flex: 0 0 auto;
  color: var(--text-3);
}
.dir-tree :deep(.node-more) {
  display: none;
  flex: 0 0 auto;
  align-items: center;
  padding: 2px;
  color: var(--text-3);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;
  transition: background-color 0.15s;
}
.dir-tree :deep(.node-more:hover) {
  background: var(--hover-bg-color);
}
.dir-tree :deep(.node-label:hover .node-more) {
  display: inline-flex;
}
</style>

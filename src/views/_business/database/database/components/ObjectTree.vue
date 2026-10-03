<script setup lang="ts">
/**
 * 数据库对象树（Navicat 风格）
 * 展示数据库下的表/视图/函数/存储过程/触发器
 */
import { computed, onMounted, ref, watch } from 'vue';
import { h } from 'vue';
import { NButton, NDropdown, NEmpty, NIcon, NInput, NSpace, NSpin, NTag, NTooltip, NTree, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import {
  fetchRoutineList,
  fetchSchemaListWithConn,
  fetchTableListWithType,
  fetchTriggerList,
  fetchViewList
} from '@/service/api/database';

interface Props {
  connectionId: string | null;
  onSelect?: (payload: {
    type: 'table' | 'view' | 'function' | 'procedure' | 'trigger' | 'database';
    name: string;
    schema?: string;
  }) => void;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const loading = ref(false);
const expandedKeys = ref<Array<string | number>>([]);
const checkedKeys = ref<Array<string | number>>([]);
const selectedKeys = ref<Array<string | number>>([]);

const searchKeyword = ref('');

/** 树节点 */
interface ObjectNode {
  key: string;
  label: string;
  type: 'connection' | 'database' | 'group' | 'table' | 'view' | 'function' | 'procedure' | 'trigger';
  schema?: string;
  isLeaf?: boolean;
  children?: ObjectNode[];
  prefix?: () => any;
}

const treeData = ref<ObjectNode[]>([]);

/** 渲染前缀图标 */
function renderPrefix(type: string) {
  const iconMap: Record<string, string> = {
    database: 'i-material-symbols-database',
    table: 'i-material-symbols-table',
    view: 'i-material-symbols-visibility',
    function: 'i-material-symbols-function',
    procedure: 'i-material-symbols-code-blocks',
    trigger: 'i-material-symbols-bolt',
    group: 'i-material-symbols-folder',
    connection: 'i-material-symbols-cable'
  };
  return () => h('n-icon', null, { default: () => h('i', { class: iconMap[type] || 'i-material-symbols-help' }) });
}

/** 加载连接下的所有对象 */
async function loadObjects() {
  if (!props.connectionId) {
    treeData.value = [];
    return;
  }
  loading.value = true;
  try {
    // 1. 获取 schema/database 列表
    const schemas = await fetchSchemaListWithConn({ connectionId: props.connectionId });
    const dbList = schemas.length > 0 ? schemas : ['']; // sqlite 等可能没有

    // 2. 为每个 db 加载子节点
    const dbNodes: ObjectNode[] = [];
    for (const schema of dbList) {
      const dbName = schema || 'default';
      const dbNode: ObjectNode = {
        key: `db-${dbName}`,
        label: dbName,
        type: 'database',
        schema: schema || undefined,
        prefix: renderPrefix('database'),
        children: []
      };

      // 表分组
      try {
        const tables = await fetchTableListWithType({
          connectionId: props.connectionId,
          database: schema || undefined,
          type: 'TABLE'
        });
        if (tables.length) {
          dbNode.children!.push({
            key: `group-${dbName}-tables`,
            label: `表 (${tables.length})`,
            type: 'group',
            prefix: renderPrefix('group'),
            children: tables.map(t => ({
              key: `table-${dbName}-${t.name}`,
              label: t.name + (t.comment ? `  -- ${t.comment}` : ''),
              type: 'table',
              schema: schema || undefined,
              isLeaf: true,
              prefix: renderPrefix('table')
            }))
          });
        }
      } catch (_) {
        /* ignore */
      }

      // 视图分组
      try {
        const views = await fetchViewList({ connectionId: props.connectionId, database: schema || undefined });
        if (views.length) {
          dbNode.children!.push({
            key: `group-${dbName}-views`,
            label: `视图 (${views.length})`,
            type: 'group',
            prefix: renderPrefix('group'),
            children: views.map(v => ({
              key: `view-${dbName}-${v.name}`,
              label: v.name,
              type: 'view',
              schema: schema || undefined,
              isLeaf: true,
              prefix: renderPrefix('view')
            }))
          });
        }
      } catch (_) {
        /* ignore */
      }

      // 函数分组
      try {
        const fns = await fetchRoutineList({
          connectionId: props.connectionId,
          database: schema || undefined,
          type: 'FUNCTION'
        });
        if (fns.length) {
          dbNode.children!.push({
            key: `group-${dbName}-functions`,
            label: `函数 (${fns.length})`,
            type: 'group',
            prefix: renderPrefix('group'),
            children: fns.map(f => ({
              key: `function-${dbName}-${f.name}`,
              label: f.name,
              type: 'function',
              schema: schema || undefined,
              isLeaf: true,
              prefix: renderPrefix('function')
            }))
          });
        }
      } catch (_) {
        /* ignore */
      }

      // 存储过程
      try {
        const procs = await fetchRoutineList({
          connectionId: props.connectionId,
          database: schema || undefined,
          type: 'PROCEDURE'
        });
        if (procs.length) {
          dbNode.children!.push({
            key: `group-${dbName}-procedures`,
            label: `存储过程 (${procs.length})`,
            type: 'group',
            prefix: renderPrefix('group'),
            children: procs.map(p => ({
              key: `procedure-${dbName}-${p.name}`,
              label: p.name,
              type: 'procedure',
              schema: schema || undefined,
              isLeaf: true,
              prefix: renderPrefix('procedure')
            }))
          });
        }
      } catch (_) {
        /* ignore */
      }

      // 触发器
      try {
        const triggers = await fetchTriggerList({ connectionId: props.connectionId, database: schema || undefined });
        if (triggers.length) {
          dbNode.children!.push({
            key: `group-${dbName}-triggers`,
            label: `触发器 (${triggers.length})`,
            type: 'group',
            prefix: renderPrefix('group'),
            children: triggers.map(t => ({
              key: `trigger-${dbName}-${t.name}`,
              label: t.name,
              type: 'trigger',
              schema: schema || undefined,
              isLeaf: true,
              prefix: renderPrefix('trigger')
            }))
          });
        }
      } catch (_) {
        /* ignore */
      }

      dbNodes.push(dbNode);
    }
    treeData.value = dbNodes;
    // 默认展开所有数据库
    expandedKeys.value = dbNodes.map(n => n.key);
  } catch (err) {
    message.error('加载对象列表失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.connectionId,
  () => {
    loadObjects();
  }
);

onMounted(() => {
  loadObjects();
});

defineExpose({ refresh: loadObjects });

/** 节点点击 */
function handleNodeClick(node: ObjectNode) {
  if (
    node.type === 'table' ||
    node.type === 'view' ||
    node.type === 'function' ||
    node.type === 'procedure' ||
    node.type === 'trigger'
  ) {
    props.onSelect?.({ type: node.type, name: node.label, schema: node.schema });
  }
}

/** 过滤后树 */
const pattern = computed(() => searchKeyword.value.toLowerCase());

/** 右键菜单 */
const contextMenu = ref<{ x: number; y: number; node: ObjectNode } | null>(null);

function handleContextMenu(e: MouseEvent, node: ObjectNode) {
  e.preventDefault();
  contextMenu.value = { x: e.clientX, y: e.clientY, node };
}

const contextMenuOptions = computed(() => {
  if (!contextMenu.value) return [];
  const n = contextMenu.value.node;
  if (n.type === 'table') {
    return [
      { label: '查看数据', key: 'view-data' },
      { label: '设计表', key: 'design' },
      { label: '转储 SQL', key: 'dump' },
      { label: '导出数据', key: 'export' },
      { label: '清空表', key: 'truncate' },
      { type: 'divider', key: 'd1' },
      { label: '删除表', key: 'drop' }
    ];
  }
  if (n.type === 'view') {
    return [
      { label: '查看定义', key: 'view-def' },
      { label: '删除视图', key: 'drop' }
    ];
  }
  if (n.type === 'function' || n.type === 'procedure') {
    return [
      { label: '查看定义', key: 'view-def' },
      { label: '删除', key: 'drop' }
    ];
  }
  if (n.type === 'database') {
    return [
      { label: '新建表', key: 'create-table' },
      { label: '刷新', key: 'refresh' }
    ];
  }
  return [];
});

function handleMenuSelect(key: string) {
  if (!contextMenu.value) return;
  const n = contextMenu.value.node;
  contextMenu.value = null;
  message.info(`操作: ${key} → ${n.label}`);
  emit('refresh');
}
</script>

<template>
  <div class="object-tree">
    <div class="tree-header">
      <NInput v-model:value="searchKeyword" placeholder="搜索对象..." size="small" clearable>
        <template #prefix>
          <NIcon aria-hidden="true"><i class="i-material-symbols-search" /></NIcon>
        </template>
      </NInput>
      <NTooltip>
        <template #trigger>
          <NButton size="tiny" @click="loadObjects">
            <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
          </NButton>
        </template>
        刷新对象
      </NTooltip>
    </div>

    <div class="tree-body">
      <NSpin :show="loading">
        <NTree
          v-if="treeData.length"
          block-line
          :data="treeData as unknown as TreeOption[]"
          :pattern="pattern"
          :expanded-keys="expandedKeys"
          :selected-keys="selectedKeys"
          @update:selected-keys="keys => (selectedKeys = keys)"
          @update:expanded-keys="keys => (expandedKeys = keys)"
          @click="node => handleNodeClick(node as unknown as ObjectNode)"
          @contextmenu="(e, node) => handleContextMenu(e, node as unknown as ObjectNode)"
        />
        <NEmpty v-else-if="!loading" description="请先选择数据库连接" size="small" />
      </NSpin>
    </div>

    <NDropdown
      trigger="manual"
      placement="bottom-start"
      :x="contextMenu?.x"
      :y="contextMenu?.y"
      :options="contextMenuOptions"
      :show="!!contextMenu"
      @clickoutside="contextMenu = null"
      @select="handleMenuSelect"
    />
  </div>
</template>

<style scoped>
.object-tree {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--card-color);
  border-radius: 6px;
  overflow: hidden;
}

.tree-header {
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 8px;
  border-bottom: 1px solid var(--border-color);
}

.tree-body {
  flex: 1;
  overflow: auto;
  padding: 4px;
}
</style>

<script setup lang="ts">
/**
 * 数据库对象树（Navicat 风格）
 * 展示数据库下的表/视图/函数/存储过程/触发器
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NDropdown, NEmpty, NIcon, NInput, NSpace, NSpin, NTooltip, NTree, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { fetchSchemaList, fetchTableList } from '@/service/api/database';
import { pickList } from '@/service/api/database-normalize';
import type { TableInfo } from '../types';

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
  /**
   * 20261013-chenweihua（F4.2）：请求查看某张表的建表 DDL。
   * 事件而不是组件内直接弹窗 —— ObjectTree 只管树，把弹层留给页面统一挂，
   * 避免树组件里塞一个只有它自己知道怎么用的弹层。
   */
  (e: 'viewDdl', payload: { tableName: string; schema?: string }): void;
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
  /** 原始表名（label 里可能拼了 `-- 注释`，拼 SQL 只能用这个） */
  tableName?: string;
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

/**
 * 🔴 20261013-chenweihua：把「单连接 + 单 schema + 表列表」的加载拆成小函数
 *
 * <p>原实现在一个 {@code for (const schema of dbList)} 循环里串行 await 了 5 组接口
 * （表/视图/函数/存储过程/触发器），圈复杂度 22 直接顶破 eslint 上限，
 * 而且**其中 4 组后端根本没有**（{@code /database/object/*} 全是死链）。
 * 现在只保留真实存在的两个端点：{@code /database/sql/schemas} 与
 * {@code /database/sql/tables}。</p>
 *
 * <p>视图/函数/存储过程/触发器：后端无接口，且《设计方案》§1.2 明确列为
 * 「明确不做」，故不展示 —— 宁可没有，不要有假按钮。</p>
 */

/** 加载单个 schema 下的表节点 */
async function loadTableGroup(
  connectionId: string | number,
  schema: string,
  dbName: string
): Promise<ObjectNode | null> {
  try {
    const { data } = await fetchTableList({ connectionId, schema: schema || undefined });
    const tables = pickList<TableInfo>(data);
    if (!tables.length) return null;

    return {
      key: `group-${dbName}-tables`,
      label: `表 (${tables.length})`,
      type: 'group',
      prefix: renderPrefix('group'),
      children: tables
        .filter(t => t.name)
        .map(t => ({
          key: `table-${dbName}-${t.name}`,
          // label 拼接了注释，click 时要用原始表名，故单独存 tableName
          label: t.name! + (t.comment ? `  -- ${t.comment}` : ''),
          tableName: t.name!,
          type: 'table' as const,
          schema: schema || undefined,
          isLeaf: true,
          prefix: renderPrefix('table')
        }))
    };
  } catch {
    // 单个 schema 加载失败不应让整棵树挂掉
    return null;
  }
}

/** 加载连接下的所有对象 */
async function loadObjects() {
  if (!props.connectionId) {
    treeData.value = [];
    return;
  }
  loading.value = true;
  try {
    // 1. 获取 schema 列表（后端无 databases 的等价端点时回落单节点）
    const { data: schemas } = await fetchSchemaList(props.connectionId);
    const dbList = pickList<string>(schemas);
    const schemaNames = dbList.length ? dbList : [''];

    // 2. 逐个 schema 加载表
    const dbNodes: ObjectNode[] = [];
    for (const schema of schemaNames) {
      const dbName = schema || 'default';
      const group = await loadTableGroup(props.connectionId, schema, dbName);

      dbNodes.push({
        key: `db-${dbName}`,
        label: dbName,
        type: 'database',
        schema: schema || undefined,
        prefix: renderPrefix('database'),
        children: group ? [group] : []
      });
    }

    treeData.value = dbNodes;
    // 默认展开所有 schema，否则用户看到的是一片空
    expandedKeys.value = dbNodes.map(n => n.key);
  } catch {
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
  if (node.type === 'table') {
    // 🔴 必须用 tableName 而不是 label：label 拼了 `-- 注释`，
    //    直接拿去拼 SQL 会被标识符白名单拒掉，用户看到的是「加载表数据失败」而不是原因
    props.onSelect?.({ type: 'table', name: node.tableName || node.label, schema: node.schema });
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
  // 🔴 FE4.6/FE5.5：右菜单里原来挂着「查看定义 / 转储 SQL / 删除表 / 清空表」等
  // 9 个动作，它们对应的 /database/object/* 接口后端全部不存在。
  // 原实现里 handleMenuSelect 只弹一句 message.info 就当作「已处理」，
  // 那正是「假按钮」的典型形态。现在只保留真正能做的两件事。
  if (n.type === 'table') {
    return [
      { label: '查看数据', key: 'view-data' },
      // 20261013-chenweihua（F4.2）：接的是真接口
      // GET /database/sql/tables/{name}/DDL，不是原来那种「点了只弹一句 info」的假按钮。
      { label: '查看建表语句', key: 'view-ddl' },
      { label: '刷新', key: 'refresh' }
    ];
  }
  return [{ label: '刷新', key: 'refresh' }];
});

function handleMenuSelect(key: string) {
  if (!contextMenu.value) return;
  const node = contextMenu.value.node;
  contextMenu.value = null;

  if (key === 'refresh') {
    loadObjects();
    emit('refresh');
    return;
  }
  if (key === 'view-data') {
    handleNodeClick(node);
    return;
  }
  if (key === 'view-ddl') {
    // 🔴 视图/物化视图同样能导出 DDL，但 contextMenuOptions 只对 table 挂了这个项，
    //    这里再兜一次类型判断：万一以后菜单复用到 view 上，也不该把 undefined 传下去。
    const tableName = node.tableName || node.label;
    if (!tableName) return;
    emit('viewDdl', { tableName, schema: node.schema });
  }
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

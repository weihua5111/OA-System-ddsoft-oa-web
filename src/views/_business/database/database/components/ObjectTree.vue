<script setup lang="ts">
/**
 * 数据库对象树（Navicat 风格）
 *
 * <p>层级：schema → 「表」分组 → 表 → 字段。</p>
 *
 * <p>20261014 修正三处「点了没反应」：</p>
 * <ol>
 *   <li><b>SQL 页点表完全没反应</b>：SQL 页写的是 {@code @select="onObjectSelect"}，
 *       而本组件只 emit 了 {@code refresh} / {@code viewDdl}，压根没有 {@code select}，
 *       那行监听是死代码。现在统一走 emit('select')，去掉 {@code onSelect} prop
 *       的双通道（双通道就是这种事的温床：一个页面走 prop、另一个页面走事件，
 *       改了一处另一处永远静默）。</li>
 *   <li><b>表节点展不开</b>：表此前是 {@code isLeaf: true}，根本没有子节点可展。
 *       现在表节点懒加载字段（首次展开时调 {@code /database/sql/tables/{name}/columns}）。
 *       懒加载而不是建树时全量拉——一个库几百张表，全量拉会把树变成卡死页面。</li>
 *   <li><b>schema / 表分组点了也不能展开</b>：{@code @click} 挂在了 {@code NTree} 根节点上，
 *       那是原生 DOM 监听而不是节点回调，handler 收到的是 {@code MouseEvent}，
 *       分流用的 {@code node.type} 恒为 {@code 'click'}，两个分支都进不去。
 *       改为 {@code expand-on-click}（点文字即切换展开）+ {@code @update:selected-keys}
 *       （选中态反查节点再派发 select），详见 {@link handleSelect}。</li>
 * </ol>
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NDropdown, NEmpty, NIcon, NInput, NSpin, NTag, NTooltip, NTree, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { fetchSchemaList, fetchTableColumns, fetchTableList } from '@/service/api/database';
import { pickList } from '@/service/api/database-normalize';
import type { TableColumn, TableInfo } from '../types';

interface Props {
  connectionId: string | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (
    e: 'select',
    payload: {
      type: 'table' | 'view' | 'function' | 'procedure' | 'trigger' | 'database';
      name: string;
      schema?: string;
    }
  ): void;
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
const selectedKeys = ref<Array<string | number>>([]);
const searchKeyword = ref('');

/** 树节点 */
interface ObjectNode {
  key: string;
  label: string;
  /** 原始表名（label 只放表名，注释单独存 —— 拼 SQL 只能用这个） */
  tableName?: string;
  type: 'database' | 'group' | 'table' | 'column' | 'placeholder';
  schema?: string;
  isLeaf?: boolean;
  children?: ObjectNode[];
  /** 表注释，渲染时作为次级灰字 */
  comment?: string;
  /** 列类型（column 节点） */
  columnType?: string;
  /** 是否主键（column 节点） */
  isPrimaryKey?: boolean;
  /** 分组下的对象数（group 节点，渲染成计数徽标） */
  count?: number;
  /** 字段是否已加载过（避免重复请求） */
  columnsLoaded?: boolean;
}

const treeData = ref<ObjectNode[]>([]);
/** key → 节点，用于展开时定位并回填子节点 */
const nodeIndex = new Map<string, ObjectNode>();

const ICONS: Record<string, string> = {
  database: 'i-material-symbols-database',
  group: 'i-material-symbols-folder-open',
  table: 'i-material-symbols-table',
  column: 'i-material-symbols-drag-handle',
  placeholder: 'i-material-symbols-more-horiz'
};

/**
 * 图标底色与字色一律走 CSS 类（见 <style> 里的 .obj-icon--*），不写行内 color
 *
 * <p>原实现的行内色取自 {@code ICON_COLORS} 表，而该表引用的变量在本项目里
 * 从未定义，解析失败后整张图标回落到继承色；更要命的是行内样式优先级高于类，
 * 后续在 <style> 里再怎么调都盖不住。改为类驱动后，由 color-mix 按当前底色
 * 现场混合，亮/暗两套皮肤都成立，各节点类型（主色 / 中性）也一目了然。</p>
 */
function renderPrefix(type: string) {
  // schema 与表用同一套主色图标，其余走中性色 —— 这里只做「分类名」，
  // 具体底色/字色由 <style> 里的 .obj-icon--* 决定
  const variant = type === 'database' ? 'db' : type;
  return () =>
    h('span', { class: `obj-icon obj-icon--${variant}` }, [
      h('i', { class: ICONS[type] || 'i-material-symbols-help' })
    ]);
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
): Promise<{ group: ObjectNode | null; count: number }> {
  try {
    const { data } = await fetchTableList({ connectionId, schema: schema || undefined });
    const tables = pickList<TableInfo>(data);
    if (!tables.length) return { group: null, count: 0 };

    return {
      group: {
        key: `group-${dbName}-tables`,
        label: '表',
        type: 'group',
        count: tables.length,
        prefix: renderPrefix('group'),
        children: tables
          .filter(t => t.name)
          .map(t => ({
            key: `table-${dbName}-${t.name}`,
            label: t.name!,
            tableName: t.name!,
            comment: t.comment || '',
            type: 'table' as const,
            schema: schema || undefined,
            // 🔴 不再是叶子：字段作为子节点懒加载（见 ensureColumns）
            isLeaf: false,
            children: [],
            prefix: renderPrefix('table')
          }))
      },
      count: tables.length
    };
  } catch {
    // 单个 schema 加载失败不应让整棵树挂掉
    return { group: null, count: 0 };
  }
}

/** 让 NTree 重新计算：顶层数组换引用，确保内部 flatten 的 computed 一定失效 */
function refreshTree() {
  treeData.value = treeData.value.slice();
}

function registerNodes(nodes: ObjectNode[]) {
  for (const n of nodes) {
    nodeIndex.set(n.key, n);
    if (n.children?.length) registerNodes(n.children);
  }
}

/** 列缓存：切连接时清空，避免张冠李戴 */
const columnCache = new Map<string, TableColumn[]>();

function cacheKeyOf(node: ObjectNode): string {
  return `${props.connectionId}|${node.schema ?? ''}|${node.tableName}`;
}

/** 加载某张表的字段，并就地回填为子节点 */
async function ensureColumns(node: ObjectNode) {
  if (node.columnsLoaded || !node.tableName || !props.connectionId) return;
  // 🔴 先置位再请求：展开态可能被快速切换，置位才能挡住并发重复请求
  node.columnsLoaded = true;
  node.children = [
    {
      key: `${node.key}__loading`,
      label: '加载字段…',
      type: 'placeholder',
      isLeaf: true,
      prefix: renderPrefix('placeholder')
    }
  ];
  refreshTree();

  const ck = cacheKeyOf(node);
  try {
    let cols = columnCache.get(ck);
    if (!cols) {
      const { data } = await fetchTableColumns(props.connectionId, node.tableName, node.schema);
      cols = pickList<TableColumn>(data);
      columnCache.set(ck, cols);
    }
    node.children = cols.length
      ? cols.map(c => ({
          key: `${node.key}__col__${c.columnName}`,
          label: c.columnName || '(未命名列)',
          type: 'column' as const,
          columnType: c.columnType || c.dataType || '',
          isPrimaryKey: Boolean(c.isPrimaryKey),
          isLeaf: true,
          prefix: renderPrefix('column')
        }))
      : [
          {
            key: `${node.key}__empty`,
            label: '（无字段信息）',
            type: 'placeholder',
            isLeaf: true,
            prefix: renderPrefix('placeholder')
          }
        ];
  } catch {
    // 让失败可见：宁可显示一行「加载失败」，也不要展开后一片空白让人以为是没字段
    node.children = [
      {
        key: `${node.key}__fail`,
        label: '字段加载失败',
        type: 'placeholder',
        isLeaf: true,
        prefix: renderPrefix('placeholder')
      }
    ];
    node.columnsLoaded = false; // 允许重试
  }
  registerNodes(node.children);
  refreshTree();
}

/** 展开态变化时，为已展开但尚未加载字段的表补加载 */
async function syncColumns(keys: Array<string | number>) {
  const pending: ObjectNode[] = [];
  for (const k of keys) {
    const n = nodeIndex.get(String(k));
    if (n && n.type === 'table' && !n.columnsLoaded) pending.push(n);
  }
  if (!pending.length) return;
  // 并行而不是串行：用户可能一次展开多个表，串行会让最后一个等到超时
  await Promise.all(pending.map(n => ensureColumns(n)));
}

/** 当前树里的表总数（底部状态栏用） */
const tableCount = computed(() => {
  let n = 0;
  const walk = (list: ObjectNode[]) => {
    for (const node of list) {
      if (node.type === 'table') n += 1;
      if (node.children?.length) walk(node.children);
    }
  };
  walk(treeData.value);
  return n;
});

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
      // eslint-disable-next-line no-await-in-loop -- 各 schema 的表列表无顺序依赖，但串行可避免并发打爆连接池
      const { group } = await loadTableGroup(props.connectionId, schema, dbName);

      dbNodes.push({
        key: `db-${dbName}`,
        label: dbName,
        type: 'database',
        schema: schema || undefined,
        prefix: renderPrefix('database'),
        children: group ? [group] : []
      });
    }

    // 换连接后 key 会重名（表名相同），索引与列缓存必须一起清
    nodeIndex.clear();
    columnCache.clear();
    treeData.value = dbNodes;
    registerNodes(dbNodes);
    // 默认展开 schema 与「表」分组，否则用户看到的是一片折叠状态
    expandedKeys.value = dbNodes.flatMap(n => [n.key, ...(n.children?.map(c => c.key) ?? [])]);
  } catch {
    message.error('加载对象列表失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.connectionId,
  () => {
    selectedKeys.value = [];
    loadObjects();
  }
);

onMounted(() => {
  loadObjects();
});

defineExpose({ refresh: loadObjects });

/**
 * 展开态变化：记录并按需补加载字段
 *
 * <p>这一条同时服务三个入口：点节点文字（{@code expand-on-click}）、点展开箭头、
 * 以及右键菜单的「展开字段」。三者最终都收敛到 {@code expandedKeys} 上，
 * 不需要各自实现一遍 toggle 逻辑。</p>
 */
async function handleUpdateExpandedKeys(keys: Array<string | number>) {
  expandedKeys.value = keys;
  await syncColumns(keys);
}

/** 节点点击 */
/**
 * 选中态变化 → 定位节点并向外派发「选了哪张表」
 *
 * <p>🔴 为什么不能挂 {@code @click}：{@code NTree} 的根节点是一个
 * {@code <div class="n-tree">}，写在组件上的 {@code @click} 会作为
 * fallthrough attr 落到这个 div 上，于是它是个<b>原生 DOM 监听</b>，
 * handler 收到的是 {@code MouseEvent} 而不是树节点。原实现写的是
 * {@code @click="node => handleNodeClick(...)"}，那个 {@code node}
 * 实际是 {@code MouseEvent}，{@code node.type} 恒等于 {@code 'click'}，
 * 于是「点表」和「点表分组」两个分支永远进不去 —— 这就是「点了没反应」的根因。
 * 且它不在 TS 类型里，编译期一声不响。</p>
 *
 * <p>naive-ui 没有 node-click 事件，节点交互只有两条正道：</p>
 * <ol>
 *   <li>{@code expand-on-click} —— 点非叶子节点切换展开（用户要的「点表分组能展开」）</li>
 *   <li>{@code @update:selected-keys} —— 选中态变化时反查节点（用户要的「点表看数据」）</li>
 * </ol>
 *
 * <p>两条都不依赖对组件内部事件机制的猜测。曾经考虑过 {@code node-props} 传
 * per-node onClick，但实测（{@code TreeNode.mjs}）那条路上 onClick 会被
 * {@code mergeProps} 与 {@code handleNodeClick} 各挂一次、每击触发两遍，
 * 所以不用。</p>
 */
function handleSelect(keys: Array<string | number>) {
  selectedKeys.value = keys;
  const key = keys[keys.length - 1];
  const node = key === undefined ? undefined : nodeIndex.get(String(key));
  if (!node || node.type !== 'table') return;
  // 🔴 必须用 tableName 而不是 label：拼 SQL 只能用原始标识符
  emit('select', { type: 'table', name: node.tableName || node.label, schema: node.schema });
}

/** 过滤后树 */
const pattern = computed(() => searchKeyword.value.trim().toLowerCase());

/** 把命中的片段包成高亮节点（只高亮首处，够用且避免复杂化） */
function withHighlight(text: string) {
  const p = pattern.value;
  if (!p) return text;
  const idx = text.toLowerCase().indexOf(p);
  if (idx === -1) return text;
  return [
    text.slice(0, idx),
    h('span', { class: 'tree-hit' }, text.slice(idx, idx + p.length)),
    text.slice(idx + p.length)
  ];
}

/** 自定义标签：表名 + 注释 / 列名 + 类型 + 主键徽标 */
function renderLabel({ option }: { option: TreeOption }) {
  const node = option as unknown as ObjectNode;

  if (node.type === 'column') {
    return h('span', { class: 'db-node db-node--column' }, [
      h('span', { class: 'db-node__name' }, withHighlight(node.label)),
      node.columnType ? h('span', { class: 'db-node__type', title: node.columnType }, node.columnType) : null,
      node.isPrimaryKey
        ? h(NTag, { size: 'tiny', type: 'warning', bordered: false, class: 'db-node__badge' }, () => 'PK')
        : null
    ]);
  }

  if (node.type === 'table') {
    return h('span', { class: 'db-node db-node--table' }, [
      h('span', { class: 'db-node__name' }, withHighlight(node.label)),
      node.comment ? h('span', { class: 'db-node__comment', title: node.comment }, node.comment) : null
    ]);
  }

  if (node.type === 'group') {
    return h('span', { class: 'db-node db-node--group' }, [
      h('span', { class: 'db-node__name' }, withHighlight(node.label)),
      h('span', { class: 'db-node__count' }, String(node.count ?? 0))
    ]);
  }

  // schema 节点：库名 + 「schema」小注，让它和「表」分组在视觉上分层
  if (node.type === 'database') {
    return h('span', { class: 'db-node db-node--db' }, [
      h('span', { class: 'db-node__name' }, withHighlight(node.label))
    ]);
  }

  return h('span', { class: 'db-node' }, withHighlight(node.label));
}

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
      { label: '展开字段', key: 'expand-columns' },
      // 20261013-chenweihua（F4.2）：接的是真接口
      // GET /database/sql/tables/{name}/DDL，不是原来那种「点了只弹一句 info」的假按钮。
      { label: '查看建表语句', key: 'view-ddl' },
      { label: '刷新', key: 'refresh' }
    ];
  }
  return [{ label: '刷新', key: 'refresh' }];
});

async function handleMenuSelect(key: string) {
  if (!contextMenu.value) return;
  const node = contextMenu.value.node;
  contextMenu.value = null;

  if (key === 'refresh') {
    loadObjects();
    emit('refresh');
    return;
  }
  if (key === 'view-data') {
    // 右键菜单同样要能「查看数据」——不走选中态，直接派发
    if (node.type === 'table') {
      emit('select', { type: 'table', name: node.tableName || node.label, schema: node.schema });
      return;
    }
    message.info('请右键选择一张表');
    return;
  }
  if (key === 'expand-columns') {
    if (!expandedKeys.value.includes(node.key)) {
      expandedKeys.value = [...expandedKeys.value, node.key];
    }
    // 这里 await：上一版写的是 void syncColumns(...)，await 后「展开字段」
    // 与点箭头展开走的是同一条 await 链，加载失败时的重试时机也一致。
    await syncColumns(expandedKeys.value);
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
    <!--
      面板头部收在组件里而不是各页面各写一遍：
      SQL 页原本有自己的「对象」标题，数据浏览页干脆没有头部，
      两个页面同一棵树长出两种外框。现在标题 + 页面级动作都从这里出，
      页面只负责往 #action 插槽里放按钮（要不要显示由页面按权限决定）。
    -->
    <div class="tree-header">
      <div class="tree-header__top">
        <span class="tree-title">对象</span>
        <div class="tree-header__actions">
          <slot name="action" />
          <NTooltip>
            <template #trigger>
              <NButton size="tiny" quaternary class="tree-refresh" aria-label="刷新对象" @click="loadObjects">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
                </template>
              </NButton>
            </template>
            刷新对象
          </NTooltip>
        </div>
      </div>

      <NInput v-model:value="searchKeyword" placeholder="搜索表 / 字段" size="small" clearable class="tree-search">
        <template #prefix>
          <NIcon aria-hidden="true"><i class="i-material-symbols-search" /></NIcon>
        </template>
      </NInput>
    </div>

    <div class="tree-body">
      <NSpin :show="loading">
        <NTree
          v-if="treeData.length"
          block-line
          block-node
          :data="treeData as unknown as TreeOption[]"
          :pattern="pattern"
          :expanded-keys="expandedKeys"
          :selected-keys="selectedKeys"
          :render-label="renderLabel"
          expand-on-click
          @update:selected-keys="handleSelect"
          @update:expanded-keys="handleUpdateExpandedKeys"
          @contextmenu="(e, node) => handleContextMenu(e, node as unknown as ObjectNode)"
        />
        <div v-else-if="!loading" class="tree-empty">
          <NEmpty description="尚未加载到任何对象" size="small">
            <template #extra>
              <span class="tree-empty__hint">请先选择数据库连接</span>
            </template>
          </NEmpty>
        </div>
      </NSpin>
    </div>

    <div class="tree-footer">
      <span class="tree-footer__count">{{ tableCount }} 张表</span>
      <span class="tree-footer__hint">点表看数据 · 点行展开字段</span>
    </div>

    <!--
      🔴 v-if 而不是 v-show + :show：naive-ui 的 NDropdown 走 Popover，
      当 trigger="manual" 但 x/y 尚未赋值（右键菜单没打开、contextMenu 为 null）时，
      Popover 的 positionManually 为 false，于是它会去渲染 <VTarget>，
      而这里没有 trigger slot → VTarget 的 default slot 为空 → vueuc 抛
      「slot[default] should have exactly one child」，整个 ObjectTree 的渲染被中断。

      也就是「左侧面板点了没反应」的真凶：不是树的问题，是这行下拉把整棵树带崩了。

      修法：右键菜单只在真有坐标时才挂载。v-if 之后 contextMenu 非空 ⇒ x/y 必然有值
      ⇒ positionManually 为 true ⇒ 不渲染 VTarget ⇒ 不会走到那条空 slot 路径。
    -->
    <NDropdown
      v-if="contextMenu"
      trigger="manual"
      placement="bottom-start"
      :x="contextMenu.x"
      :y="contextMenu.y"
      :options="contextMenuOptions"
      :show="true"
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
  min-height: 0;
  overflow: hidden;
}

/* ---------- 头部：标题 + 页面动作 + 搜索 ---------- */
.tree-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 2px 2px 10px;
  border-bottom: 1px solid color-mix(in srgb, var(--line-color) 60%, transparent);
}

.tree-header__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
}

.tree-header__actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* 标题前的小竖条：让侧栏标题与内容分层明确，不靠加重字重硬凑层次 */
.tree-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 13px;
  color: var(--text-1);
}

.tree-title::before {
  content: '';
  width: 3px;
  height: 12px;
  border-radius: 2px;
  background: var(--n-primary-color);
}

.tree-search {
  flex: 1;
  min-width: 0;
}

.tree-refresh {
  flex-shrink: 0;
  color: var(--text-2);
}

/* ---------- 树体 ---------- */
.tree-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 6px 2px 8px;
}

/*
 * 行高、圆角、hover / 选中底色统一收在这里，
 * 而不是散落到各节点类型上 —— naive-ui 的行容器是 .n-tree-node，
 * 只有打开 block-line / block-node 时它才是可点击的整行。
 *
 * hover 用 6% 品牌色、选中用 10%：两者都必须是「能被看见但不抢字」的程度，
 * 且暗色主题下同样成立（color-mix 会按当前底色混合，不需要为暗色单写一套）。
 */
.tree-body :deep(.n-tree-node) {
  height: 28px;
  border-radius: 6px;
  transition:
    background-color 0.12s ease,
    color 0.12s ease;
}

.tree-body :deep(.n-tree-node:hover) {
  background: color-mix(in srgb, var(--n-primary-color) 6%, transparent);
}

.tree-body :deep(.n-tree-node--selected) {
  background: color-mix(in srgb, var(--n-primary-color) 11%, transparent);
}

/* 选中行的文字跟随主色，让「当前在看哪张表」在一屏里能一眼定位 */
.tree-body :deep(.n-tree-node--selected) .db-node__name {
  color: var(--n-primary-color);
  font-weight: 500;
}

/* 展开箭头统一用弱化色，重点始终在节点文字上 */
.tree-body :deep(.n-tree-node-switcher) {
  color: var(--text-3);
}

/* ---------- 节点内部（render-label 渲染，需 :deep） ---------- */
.tree-body :deep(.db-node) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  overflow: hidden;
  font-size: 12.5px;
}

.tree-body :deep(.db-node__name) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-1);
}

/* 表注释 / 列类型：次级灰字，窄屏下先被裁掉的是它们而不是名字 */
.tree-body :deep(.db-node__comment),
.tree-body :deep(.db-node__type) {
  flex-shrink: 0;
  max-width: 42%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10.5px;
  color: var(--text-3);
}

/* 列类型用等宽：varchar(64) 这类值在等宽下更易读 */
.tree-body :deep(.db-node__type) {
  font-family: 'SF Mono', 'Monaco', 'Menlo', 'Consolas', monospace;
}

/* 「表」分组下的张数：小徽标而不是塞在标题里 */
.tree-body :deep(.db-node__count) {
  flex-shrink: 0;
  min-width: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: var(--fill-2);
  color: var(--text-3);
  font-size: 10px;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.tree-body :deep(.db-node--group) .db-node__name {
  color: var(--text-2);
  font-weight: 500;
}

/* 字段行比表行再弱一档，避免整棵树都是同一个视觉重量 */
.tree-body :deep(.db-node--column) .db-node__name {
  color: var(--text-2);
}

.tree-body :deep(.db-node__badge) {
  flex-shrink: 0;
  transform: scale(0.85);
}

/*
 * 高亮只用字色 + 字重，不铺背景：
 * 树节点内部取不到只在组件根部注入的主题变量，
 * 硬编码一个底色又会在暗色主题下变成糊成一团的色块。字色在两个主题下都成立。
 */
.tree-body :deep(.tree-hit) {
  color: var(--n-primary-color);
  font-weight: 600;
}

/* ---------- 图标 ---------- */
.tree-body :deep(.obj-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border-radius: 5px;
  font-size: 13px;
}

/* schema 与表用主色淡底；分组与字段用中性底，让层级一眼可分 */
.tree-body :deep(.obj-icon--db),
.tree-body :deep(.obj-icon--table) {
  background: color-mix(in srgb, var(--n-primary-color) 12%, transparent);
  color: var(--n-primary-color);
}

.tree-body :deep(.obj-icon--group),
.tree-body :deep(.obj-icon--column) {
  background: var(--fill-2);
  color: var(--text-3);
}

/* ---------- 空态与底部 ---------- */
.tree-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 180px;
  padding: 24px 0;
}

.tree-empty__hint {
  font-size: 12px;
  color: var(--text-3);
}

.tree-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid color-mix(in srgb, var(--line-color) 60%, transparent);
  font-size: 11.5px;
  color: var(--text-3);
}

.tree-footer__count {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.tree-footer__hint {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

<style scoped>
.object-tree {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.tree-header {
  display: flex;
  gap: 6px;
  align-items: center;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.tree-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 6px 2px;
}

.tree-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 24px 0;
}

.tree-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--line-color);
  font-size: 12px;
  color: var(--text-3);
}

.tree-footer__hint {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* render-label 渲染出的节点在 NTree 内部，需要 :deep 才能命中 */
.tree-body :deep(.db-node) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  overflow: hidden;
}

.tree-body :deep(.db-node__name) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tree-body :deep(.db-node__meta) {
  flex-shrink: 0;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--text-3);
}

.tree-body :deep(.db-node__badge) {
  flex-shrink: 0;
  transform: scale(0.85);
}

/*
 * 高亮只用字色 + 字重，不铺背景：
 * naive-ui 的 --n-primary-color-suppl 只在组件根部注入，树节点内部取不到，
 * 硬编码一个底色又会在暗色主题下变成糊成一团的色块。字色在两个主题下都成立。
 */
.tree-body :deep(.tree-hit) {
  color: var(--n-primary-color);
  font-weight: 600;
}

.tree-body :deep(.obj-icon) {
  display: inline-flex;
  align-items: center;
}
</style>

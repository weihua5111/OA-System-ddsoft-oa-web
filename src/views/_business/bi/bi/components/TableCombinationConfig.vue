<script setup lang="ts">
/**
 * 表格组合配置组件
 * @author chenweihua
 * 功能：复杂树形配置结构，用于配置表格组合关系
 */
import { computed, h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 已配置的数据 */
  configData?: TableCombinationData;
}

interface TableCombinationData {
  /** 表格组合树形结构 */
  tableTree: TableTreeNode[];
  /** 表格关系 */
  tableRelations: TableRelation[];
  /** 列映射配置 */
  columnMappings: ColumnMapping[];
}

interface TableTreeNode {
  /** 节点ID */
  id: string;
  /** 节点名称 */
  name: string;
  /** 节点标识 */
  code: string;
  /** 节点类型: datasource-数据源, table-表格, column-列 */
  nodeType: 'datasource' | 'table' | 'column';
  /** 父节点ID */
  parentId?: string;
  /** 子节点 */
  children?: TableTreeNode[];
  /** 关联的数据源ID */
  datasourceId?: string;
  /** 数据源名称 */
  datasourceName?: string;
  /** 表格配置 */
  tableConfig?: TableConfig;
  /** 列配置 */
  columnConfigs?: ColumnConfig[];
  /** 是否启用 */
  enabled?: boolean;
  /** 排序 */
  order?: number;
}

interface TableConfig {
  /** 表格名称 */
  tableName: string;
  /** 是否主表 */
  isMain?: boolean;
  /** 是否支持分页 */
  pagination?: boolean;
  /** 每页条数 */
  pageSize?: number;
  /** 是否支持排序 */
  sortable?: boolean;
  /** 是否支持筛选 */
  filterable?: boolean;
  /** 行高 */
  rowHeight?: number;
}

interface ColumnConfig {
  /** 列ID */
  id: string;
  /** 列名称 */
  label: string;
  /** 列字段 */
  fieldName: string;
  /** 列类型 */
  columnType: 'text' | 'number' | 'date' | 'select' | 'image' | 'action';
  /** 列宽度 */
  width?: number;
  /** 是否可排序 */
  sortable?: boolean;
  /** 是否可筛选 */
  filterable?: boolean;
  /** 对齐方式 */
  align?: 'left' | 'center' | 'right';
  /** 固定列 */
  fixed?: 'left' | 'right' | undefined;
  /** 格式化 */
  format?: string;
}

interface TableRelation {
  /** 关系ID */
  id: string;
  /** 关系类型: join-连接, reference-引用, aggregate-聚合 */
  relationType: 'join' | 'reference' | 'aggregate';
  /** 源表格ID */
  sourceTableId: string;
  /** 目标表格ID */
  targetTableId: string;
  /** 连接条件 */
  joinCondition?: JoinCondition;
  /** 聚合配置 */
  aggregateConfig?: AggregateConfig;
}

interface JoinCondition {
  /** 连接类型: INNER-内连接, LEFT-左连接, RIGHT-右连接, FULL-全连接 */
  joinType: 'INNER' | 'LEFT' | 'RIGHT' | 'FULL';
  /** 源字段 */
  sourceField: string;
  /** 目标字段 */
  targetField: string;
}

interface AggregateConfig {
  /** 聚合函数: SUM-求和, AVG-平均, COUNT-计数, MAX-最大, MIN-最小 */
  aggregateFunc: 'SUM' | 'AVG' | 'COUNT' | 'MAX' | 'MIN';
  /** 聚合字段 */
  aggregateField: string;
  /** 分组字段 */
  groupByField?: string;
}

interface ColumnMapping {
  /** 映射ID */
  id: string;
  /** 源表格ID */
  sourceTableId: string;
  /** 目标表格ID */
  targetTableId: string;
  /** 列映射关系 */
  columnMappings: FieldMapping[];
}

interface FieldMapping {
  /** 源列 */
  sourceColumn: string;
  /** 目标列 */
  targetColumn: string;
  /** 转换类型 */
  transformType: 'direct' | 'computed' | 'constant';
  /** 转换表达式 */
  transformExpression?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  configData: undefined
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: TableCombinationData): void;
  (e: 'cancel'): void;
  (e: 'selectDatasource', node: TableTreeNode): void;
}>();

const message = useMessage();
const loading = ref(false);

// 激活的Tab
const activeTab = ref('tree');

// 表格树数据
const tableTreeData = ref<TableTreeNode[]>([]);

// 展开的树节点
const expandedKeys = ref<string[]>([]);

// 选中的树节点
const selectedKeys = ref<string[]>([]);

// 当前编辑的节点
const currentNode = ref<Partial<TableTreeNode>>({});

// 是否显示节点编辑弹窗
const showNodeEditor = ref(false);

// 表格关系列表
const relationList = ref<TableRelation[]>([]);

// 是否显示关系编辑弹窗
const showRelationEditor = ref(false);
const currentRelation = ref<Partial<TableRelation>>({});

// 列映射列表
const mappingList = ref<ColumnMapping[]>([]);

// 节点类型选项
const nodeTypeOptions = [
  { label: '数据源', value: 'datasource' },
  { label: '表格', value: 'table' },
  { label: '列', value: 'column' }
];

// 关系类型选项
const relationTypeOptions = [
  { label: '连接查询', value: 'join' },
  { label: '引用查询', value: 'reference' },
  { label: '聚合查询', value: 'aggregate' }
];

// 连接类型选项
const joinTypeOptions = [
  { label: 'INNER JOIN', value: 'INNER' },
  { label: 'LEFT JOIN', value: 'LEFT' },
  { label: 'RIGHT JOIN', value: 'RIGHT' },
  { label: 'FULL JOIN', value: 'FULL' }
];

// 聚合函数选项
const aggregateFuncOptions = [
  { label: 'SUM 求和', value: 'SUM' },
  { label: 'AVG 平均', value: 'AVG' },
  { label: 'COUNT 计数', value: 'COUNT' },
  { label: 'MAX 最大', value: 'MAX' },
  { label: 'MIN 最小', value: 'MIN' }
];

// 列类型选项
const columnTypeOptions = [
  { label: '文本', value: 'text' },
  { label: '数字', value: 'number' },
  { label: '日期', value: 'date' },
  { label: '下拉', value: 'select' },
  { label: '图片', value: 'image' },
  { label: '操作', value: 'action' }
];

// 对齐方式选项
const alignOptions = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' }
];

// 树形数据转换
const treeOptions = computed<TreeOption[]>(() => {
  return tableTreeData.value.map(node => convertToTreeOption(node));
});

function convertToTreeOption(node: TableTreeNode): TreeOption {
  const iconMap: Record<string, string> = {
    datasource: 'i-ant-design-database-outlined',
    table: 'i-ant-design-table-outlined',
    column: 'i-ant-design-appstore-outlined'
  };

  const option: TreeOption = {
    key: node.id,
    label: () =>
      h('div', { class: 'tree-node-label' }, [
        h(NIcon, { class: iconMap[node.nodeType] || 'i-ant-design-file-outlined' }),
        h('span', {}, node.name),
        h(
          NTag,
          { size: 'tiny', type: getNodeTypeTag(node.nodeType), style: 'margin-left: 8px' },
          { default: () => getNodeTypeLabel(node.nodeType) }
        )
      ]),
    nodeType: node.nodeType,
    data: node
  };

  if (node.children && node.children.length > 0) {
    option.children = node.children.map(child => convertToTreeOption(child));
  }

  return option;
}

// 获取节点类型标签
function getNodeTypeLabel(nodeType: string): string {
  const labelMap: Record<string, string> = {
    datasource: '数据源',
    table: '表格',
    column: '列'
  };
  return labelMap[nodeType] || nodeType;
}

// 获取节点类型标签颜色
function getNodeTypeTag(nodeType: string): 'success' | 'warning' | 'info' | 'error' {
  const tagMap: Record<string, 'success' | 'warning' | 'info' | 'error'> = {
    datasource: 'success',
    table: 'warning',
    column: 'info'
  };
  return tagMap[nodeType] || 'info';
}

// 添加数据源节点
function addDatasourceNode() {
  currentNode.value = {
    id: `ds_${Date.now()}`,
    name: '新建数据源',
    code: `datasource_${Date.now()}`,
    nodeType: 'datasource',
    enabled: true,
    order: tableTreeData.value.length + 1
  };
  showNodeEditor.value = true;
}

// 添加表格节点
function addTableNode() {
  const parentId = selectedKeys.value[0];
  const parentNode = findNodeById(parentId);

  if (parentNode && parentNode.nodeType !== 'datasource') {
    message.warning('表格只能添加到数据源节点下');
    return;
  }

  currentNode.value = {
    id: `table_${Date.now()}`,
    name: '新建表格',
    code: `table_${Date.now()}`,
    nodeType: 'table',
    parentId: parentId || '',
    tableConfig: {
      tableName: '',
      isMain: false,
      pagination: true,
      pageSize: 20,
      sortable: true,
      filterable: true
    },
    columnConfigs: [],
    enabled: true,
    order: parentNode?.children?.length || 1
  };
  showNodeEditor.value = true;
}

// 添加列节点
function addColumnNode() {
  const parentId = selectedKeys.value[0];
  const parentNode = findNodeById(parentId);

  if (parentNode && parentNode.nodeType !== 'table') {
    message.warning('列只能添加到表格节点下');
    return;
  }

  currentNode.value = {
    id: `col_${Date.now()}`,
    name: '新建列',
    fieldName: `column_${Date.now()}`,
    nodeType: 'column',
    parentId: parentId || '',
    columnConfigs: [
      {
        id: `col_${Date.now()}`,
        label: '新建列',
        fieldName: `column_${Date.now()}`,
        columnType: 'text',
        width: 120,
        sortable: true,
        filterable: false,
        align: 'left'
      }
    ],
    enabled: true,
    order: parentNode?.columnConfigs?.length || 1
  };
  showNodeEditor.value = true;
}

// 根据ID查找节点
function findNodeById(nodeId: string): TableTreeNode | undefined {
  for (const node of tableTreeData.value) {
    const found = findNodeRecursive(node, nodeId);
    if (found) return found;
  }
  return undefined;
}

function findNodeRecursive(node: TableTreeNode, nodeId: string): TableTreeNode | undefined {
  if (node.id === nodeId) return node;
  if (node.children) {
    for (const child of node.children) {
      const found = findNodeRecursive(child, nodeId);
      if (found) return found;
    }
  }
  return undefined;
}

// 删除树节点
function deleteNode(nodeId: string) {
  deleteNodeFromTree(tableTreeData.value, nodeId);
  selectedKeys.value = [];
  message.success('删除成功');
}

function deleteNodeFromTree(nodes: TableTreeNode[], nodeId: string): boolean {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === nodeId) {
      nodes.splice(i, 1);
      return true;
    }
    if (nodes[i].children && deleteNodeFromTree(nodes[i].children, nodeId)) {
      return true;
    }
  }
  return false;
}

// 保存节点编辑
function saveNode() {
  if (!currentNode.value.name) {
    message.warning('请输入节点名称');
    return;
  }

  const node = currentNode.value as TableTreeNode;

  if (currentNode.value.parentId) {
    const parentNode = findNodeById(currentNode.value.parentId);
    if (parentNode) {
      if (!parentNode.children) {
        parentNode.children = [];
      }
      const existingIndex = parentNode.children.findIndex(n => n.id === node.id);
      if (existingIndex >= 0) {
        parentNode.children[existingIndex] = node;
      } else {
        parentNode.children.push(node);
      }
    }
  } else {
    const existingIndex = tableTreeData.value.findIndex(n => n.id === node.id);
    if (existingIndex >= 0) {
      tableTreeData.value[existingIndex] = node;
    } else {
      tableTreeData.value.push(node);
    }
  }

  showNodeEditor.value = false;
  message.success('保存成功');
}

// 取消节点编辑
function cancelNodeEdit() {
  showNodeEditor.value = false;
  currentNode.value = {};
}

// 处理树节点选择
function handleTreeSelect(keys: string[]) {
  selectedKeys.value = keys;
}

// 处理展开键变化
function handleExpandedKeys(keys: string[]) {
  expandedKeys.value = keys;
}

// 选择数据源
function handleSelectDatasource() {
  const node = findNodeById(selectedKeys.value[0]);
  if (node) {
    emit('selectDatasource', node);
  }
}

// 添加表格关系
function addRelation() {
  currentRelation.value = {
    id: `rel_${Date.now()}`,
    relationType: 'join',
    sourceTableId: '',
    targetTableId: '',
    joinCondition: {
      joinType: 'LEFT',
      sourceField: '',
      targetField: ''
    }
  };
  showRelationEditor.value = true;
}

// 保存关系
function saveRelation() {
  if (!currentRelation.value.sourceTableId) {
    message.warning('请选择源表格');
    return;
  }
  if (!currentRelation.value.targetTableId) {
    message.warning('请选择目标表格');
    return;
  }

  const relation = currentRelation.value as TableRelation;
  const existingIndex = relationList.value.findIndex(r => r.id === relation.id);
  if (existingIndex >= 0) {
    relationList.value[existingIndex] = relation;
  } else {
    relationList.value.push(relation);
  }

  showRelationEditor.value = false;
  message.success('保存成功');
}

// 删除关系
function deleteRelation(relId: string) {
  relationList.value = relationList.value.filter(r => r.id !== relId);
  message.success('删除成功');
}

// 获取选中的节点
const selectedNode = computed(() => {
  if (selectedKeys.value.length === 0) return null;
  return findNodeById(selectedKeys.value[0]);
});

// 计算统计信息
const statistics = computed(() => {
  let datasourceCount = 0;
  let tableCount = 0;
  let columnCount = 0;

  function countNodes(nodes: TableTreeNode[]) {
    for (const node of nodes) {
      switch (node.nodeType) {
        case 'datasource':
          datasourceCount++;
          break;
        case 'table':
          tableCount++;
          break;
        case 'column':
          columnCount++;
          break;
      }
      if (node.children) {
        countNodes(node.children);
      }
    }
  }

  countNodes(tableTreeData.value);

  return {
    datasourceCount,
    tableCount,
    columnCount,
    totalCount: datasourceCount + tableCount + columnCount
  };
});

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    const configData: TableCombinationData = {
      tableTree: tableTreeData.value,
      tableRelations: relationList.value,
      columnMappings: mappingList.value
    };
    emit('confirm', configData);
    emit('update:visible', false);
    message.success('表格组合配置保存成功');
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化
watch(
  () => props.visible,
  val => {
    if (val) {
      // 加载数据
      if (props.configData) {
        tableTreeData.value = JSON.parse(JSON.stringify(props.configData.tableTree));
        relationList.value = JSON.parse(JSON.stringify(props.configData.tableRelations));
        mappingList.value = JSON.parse(JSON.stringify(props.configData.columnMappings));
      } else {
        // 默认数据
        tableTreeData.value = [
          {
            id: 'ds_1',
            name: '主数据库',
            code: 'main_database',
            nodeType: 'datasource',
            datasourceId: 'ds_main',
            datasourceName: '主数据库',
            enabled: true,
            order: 1,
            children: [
              {
                id: 'table_1',
                name: '客户信息表',
                code: 'customer_table',
                nodeType: 'table',
                tableConfig: {
                  tableName: 'customer',
                  isMain: true,
                  pagination: true,
                  pageSize: 20,
                  sortable: true,
                  filterable: true
                },
                enabled: true,
                order: 1,
                children: [
                  {
                    id: 'col_1',
                    name: '客户ID',
                    fieldName: 'customer_id',
                    nodeType: 'column',
                    columnConfigs: [
                      {
                        id: 'col_1',
                        label: '客户ID',
                        fieldName: 'customer_id',
                        columnType: 'text',
                        width: 100,
                        sortable: true,
                        fixed: 'left'
                      }
                    ],
                    enabled: true,
                    order: 1
                  },
                  {
                    id: 'col_2',
                    name: '客户名称',
                    fieldName: 'customer_name',
                    nodeType: 'column',
                    columnConfigs: [
                      {
                        id: 'col_2',
                        label: '客户名称',
                        fieldName: 'customer_name',
                        columnType: 'text',
                        width: 150,
                        sortable: true
                      }
                    ],
                    enabled: true,
                    order: 2
                  }
                ]
              },
              {
                id: 'table_2',
                name: '订单信息表',
                code: 'order_table',
                nodeType: 'table',
                tableConfig: {
                  tableName: 'orders',
                  isMain: false,
                  pagination: true,
                  pageSize: 20,
                  sortable: true,
                  filterable: true
                },
                enabled: true,
                order: 2,
                children: []
              }
            ]
          }
        ];
        relationList.value = [];
        mappingList.value = [];
      }

      // 默认展开
      expandedKeys.value = tableTreeData.value.map(n => n.id);
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="表格组合配置"
    :style="{ width: '1100px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="success">表格建模</NTag>
    </template>

    <NTabs v-model:value="activeTab" type="line" animated>
      <!-- 表格树配置 -->
      <NTabPane name="tree" tab="表格结构">
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 左侧：表格树 -->
          <NGi>
            <NCard title="表格结构树" size="small" style="height: 100%; min-height: 500px">
              <template #header-extra>
                <NSpace :size="4">
                  <NButton size="tiny" type="primary" @click="addDatasourceNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                    </template>
                    数据源
                  </NButton>
                  <NButton size="tiny" :disabled="selectedKeys.length === 0" @click="addTableNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-table-outlined" /></NIcon>
                    </template>
                    表格
                  </NButton>
                  <NButton size="tiny" :disabled="selectedKeys.length === 0" @click="addColumnNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-appstore-outlined" /></NIcon>
                    </template>
                    列
                  </NButton>
                </NSpace>
              </template>

              <NSpace vertical :size="8" style="width: 100%">
                <NAlert v-if="tableTreeData.length === 0" type="info" :show-icon="false">
                  <template #header>提示</template>
                  <NText depth="3">点击"数据源"按钮创建表格数据源节点</NText>
                </NAlert>

                <NTree
                  v-if="tableTreeData.length > 0"
                  :data="treeOptions"
                  :expanded-keys="expandedKeys"
                  :selected-keys="selectedKeys"
                  block-line
                  selectable
                  @update:expanded-keys="handleExpandedKeys"
                  @update:selected-keys="handleTreeSelect"
                />

                <NEmpty v-if="tableTreeData.length === 0" description="暂无配置" />
              </NSpace>
            </NCard>
          </NGi>

          <!-- 中间：节点配置 -->
          <NGi>
            <NCard title="节点配置" size="small" style="height: 100%; min-height: 500px">
              <template #header-extra>
                <NTag v-if="selectedNode" :type="getNodeTypeTag(selectedNode?.nodeType || 'table')">
                  {{ getNodeTypeLabel(selectedNode?.nodeType || 'table') }}
                </NTag>
              </template>

              <NSpace v-if="selectedNode" vertical :size="12">
                <NText depth="3">选中了：{{ selectedNode.name }}</NText>

                <NDivider style="margin: 8px 0" />

                <!-- 数据源配置 -->
                <template v-if="selectedNode.nodeType === 'datasource'">
                  <NGrid :cols="1" :y-gap="12">
                    <NGi>
                      <NText depth="3">数据源名称</NText>
                      <NInput
                        v-model:value="selectedNode.name"
                        placeholder="请输入数据源名称"
                        style="margin-top: 4px"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">数据源标识</NText>
                      <NInput
                        v-model:value="selectedNode.code"
                        placeholder="请输入数据源标识"
                        style="margin-top: 4px"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">关联数据源</NText>
                      <NSpace style="margin-top: 4px">
                        <NInput
                          :value="selectedNode.datasourceName || ''"
                          placeholder="请选择数据源"
                          readonly
                          style="width: 180px"
                        />
                        <NButton size="small" @click="handleSelectDatasource">选择</NButton>
                      </NSpace>
                    </NGi>
                    <NGi>
                      <NText depth="3">启用状态</NText>
                      <NSwitch v-model:value="selectedNode.enabled" style="margin-top: 4px" />
                    </NGi>
                  </NGrid>
                </template>

                <!-- 表格配置 -->
                <template v-if="selectedNode.nodeType === 'table'">
                  <NGrid :cols="2" :x-gap="12" :y-gap="12">
                    <NGi>
                      <NText depth="3">表格名称</NText>
                      <NInput v-model:value="selectedNode.name" placeholder="请输入表格名称" style="margin-top: 4px" />
                    </NGi>
                    <NGi>
                      <NText depth="3">表格标识</NText>
                      <NInput v-model:value="selectedNode.code" placeholder="请输入表格标识" style="margin-top: 4px" />
                    </NGi>
                    <NGi>
                      <NText depth="3">数据库表名</NText>
                      <NInput
                        v-model:value="selectedNode.tableConfig!.tableName"
                        placeholder="请输入数据库表名"
                        style="margin-top: 4px"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">每页条数</NText>
                      <NInputNumber
                        v-model:value="selectedNode.tableConfig!.pageSize"
                        :min="10"
                        :max="100"
                        style="margin-top: 4px; width: 100%"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">是否主表</NText>
                      <NSwitch v-model:value="selectedNode.tableConfig!.isMain" style="margin-top: 4px" />
                    </NGi>
                    <NGi>
                      <NText depth="3">启用状态</NText>
                      <NSwitch v-model:value="selectedNode.enabled" style="margin-top: 4px" />
                    </NGi>
                  </NGrid>
                </template>

                <!-- 列配置 -->
                <template v-if="selectedNode.nodeType === 'column'">
                  <NGrid :cols="2" :x-gap="12" :y-gap="12">
                    <NGi>
                      <NText depth="3">列名称</NText>
                      <NInput v-model:value="selectedNode.name" placeholder="请输入列名称" style="margin-top: 4px" />
                    </NGi>
                    <NGi>
                      <NText depth="3">列字段</NText>
                      <NInput
                        v-model:value="selectedNode.fieldName"
                        placeholder="请输入列字段"
                        style="margin-top: 4px"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">列类型</NText>
                      <NSelect
                        v-model:value="selectedNode.columnConfigs![0].columnType"
                        :options="columnTypeOptions"
                        style="margin-top: 4px"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">列宽度</NText>
                      <NInputNumber
                        v-model:value="selectedNode.columnConfigs![0].width"
                        :min="50"
                        :max="500"
                        style="margin-top: 4px; width: 100%"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">对齐方式</NText>
                      <NSelect
                        v-model:value="selectedNode.columnConfigs![0].align"
                        :options="alignOptions"
                        style="margin-top: 4px"
                      />
                    </NGi>
                    <NGi>
                      <NText depth="3">可排序</NText>
                      <NSwitch v-model:value="selectedNode.columnConfigs![0].sortable" style="margin-top: 4px" />
                    </NGi>
                  </NGrid>
                </template>

                <NDivider style="margin: 8px 0" />

                <NSpace justify="center">
                  <NPopconfirm @positive-click="deleteNode(selectedKeys[0])">
                    <template #trigger>
                      <NButton type="error" size="small">删除节点</NButton>
                    </template>
                    <template #default><span>确认删除此节点及其所有子节点？</span></template>
                  </NPopconfirm>
                </NSpace>
              </NSpace>

              <NEmpty v-else description="请在左侧选择要配置的节点" />
            </NCard>
          </NGi>

          <!-- 右侧：统计预览 -->
          <NGi>
            <NCard title="配置统计" size="small" style="height: 100%; min-height: 500px">
              <NSpace vertical :size="12" style="width: 100%">
                <NGrid :cols="3" :x-gap="8" :y-gap="8">
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.datasourceCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">数据源</NText>
                    </NCard>
                  </NGi>
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.tableCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">表格</NText>
                    </NCard>
                  </NGi>
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.columnCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">列</NText>
                    </NCard>
                  </NGi>
                </NGrid>

                <NDivider style="margin: 8px 0" />

                <NText strong>总计：{{ statistics.totalCount }} 个节点</NText>

                <NDivider style="margin: 8px 0" />

                <NText depth="3">关系数量：{{ relationList.length }}</NText>

                <NDivider style="margin: 8px 0" />

                <NText depth="3">结构预览</NText>
                <div class="structure-preview">
                  <template v-for="ds in tableTreeData" :key="ds.id">
                    <div class="preview-node datasource">
                      <NIcon aria-hidden="true"><i class="i-ant-design-database-outlined" /></NIcon>
                      {{ ds.name }}
                    </div>
                    <template v-for="table in ds.children || []" :key="table.id">
                      <div class="preview-node table">
                        <NIcon aria-hidden="true"><i class="i-ant-design-table-outlined" /></NIcon>
                        {{ table.name }}
                        <NTag v-if="table.tableConfig?.isMain" size="tiny" style="margin-left: 4px">主表</NTag>
                      </div>
                      <div v-for="column in table.children || []" :key="column.id" class="preview-node column">
                        <NIcon aria-hidden="true"><i class="i-ant-design-appstore-outlined" /></NIcon>
                        {{ column.name }}
                      </div>
                    </template>
                  </template>
                </div>
              </NSpace>
            </NCard>
          </NGi>
        </NGrid>
      </NTabPane>

      <!-- 表格关系 -->
      <NTabPane name="relations" tab="表格关系">
        <NCard size="small">
          <template #header-extra>
            <NButton type="primary" size="small" @click="addRelation">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
              </template>
              添加关系
            </NButton>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert v-if="relationList.length === 0" type="info" :show-icon="false">
              <template #header>表格关系说明</template>
              <NText depth="3">配置多个表格之间的关联关系，支持连接查询、引用查询和聚合查询</NText>
            </NAlert>

            <NCollapse v-if="relationList.length > 0">
              <NCollapseItem
                v-for="relation in relationList"
                :key="relation.id"
                :title="`关系 ${relation.sourceTableId} → ${relation.targetTableId}`"
                :name="relation.id"
              >
                <template #header-extra>
                  <NSpace :size="8">
                    <NTag
                      size="small"
                      :type="
                        relation.relationType === 'join'
                          ? 'success'
                          : relation.relationType === 'reference'
                            ? 'info'
                            : 'warning'
                      "
                    >
                      {{
                        relation.relationType === 'join'
                          ? '连接'
                          : relation.relationType === 'reference'
                            ? '引用'
                            : '聚合'
                      }}
                    </NTag>
                    <NPopconfirm @positive-click="deleteRelation(relation.id)">
                      <template #trigger>
                        <NButton size="tiny" type="error" text>
                          <NIcon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                        </NButton>
                      </template>
                      <template #default><span>确认删除此关系？</span></template>
                    </NPopconfirm>
                  </NSpace>
                </template>

                <NGrid :cols="2" :x-gap="16">
                  <NGi>
                    <NText depth="3">关系类型</NText>
                    <NSelect
                      v-model:value="relation.relationType"
                      :options="relationTypeOptions"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi>
                    <NText depth="3">源表格ID</NText>
                    <NInput
                      v-model:value="relation.sourceTableId"
                      placeholder="请输入源表格ID"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi>
                    <NText depth="3">目标表格ID</NText>
                    <NInput
                      v-model:value="relation.targetTableId"
                      placeholder="请输入目标表格ID"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi v-if="relation.relationType === 'join'">
                    <NText depth="3">连接类型</NText>
                    <NSelect
                      v-model:value="relation.joinCondition!.joinType"
                      :options="joinTypeOptions"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi v-if="relation.relationType === 'join'">
                    <NText depth="3">连接条件</NText>
                    <NSpace style="margin-top: 4px">
                      <NInput
                        v-model:value="relation.joinCondition!.sourceField"
                        placeholder="源字段"
                        style="width: 120px"
                      />
                      <NText>=</NText>
                      <NInput
                        v-model:value="relation.joinCondition!.targetField"
                        placeholder="目标字段"
                        style="width: 120px"
                      />
                    </NSpace>
                  </NGi>
                </NGrid>
              </NCollapseItem>
            </NCollapse>

            <NEmpty v-if="relationList.length === 0" description="暂无表格关系">
              <template #extra>
                <NButton type="primary" @click="addRelation">添加第一个关系</NButton>
              </template>
            </NEmpty>
          </NSpace>
        </NCard>
      </NTabPane>

      <!-- 列映射 -->
      <NTabPane name="mappings" tab="列映射">
        <NCard size="small">
          <template #header-extra>
            <NTag type="info">{{ mappingList.length }} 个映射</NTag>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert type="info" :show-icon="false">
              <template #header>列映射说明</template>
              <NText depth="3">配置表格之间的列映射关系，用于数据转换和格式化显示</NText>
            </NAlert>

            <NDataTable
              v-if="mappingList.length > 0"
              :columns="[
                { title: '映射ID', key: 'id', width: 180 },
                { title: '源表格', key: 'sourceTableId', width: 150 },
                { title: '目标表格', key: 'targetTableId', width: 150 },
                { title: '映射数量', key: 'columnMappings', width: 100, render: row => row.columnMappings?.length || 0 }
              ]"
              :data="mappingList"
              :pagination="false"
              size="small"
              bordered
            />

            <NEmpty v-if="mappingList.length === 0" description="暂无列映射配置">
              <template #header>提示</template>
              <NText depth="3">可在表格关系配置中自动生成列映射</NText>
            </NEmpty>
          </NSpace>
        </NCard>
      </NTabPane>
    </NTabs>

    <!-- 节点编辑弹窗 -->
    <NModal
      v-model:show="showNodeEditor"
      preset="card"
      :title="currentNode.id && findNodeById(currentNode.id as string) ? '编辑节点' : '新建节点'"
      :style="{ width: '400px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGi>
          <NText depth="3">节点名称</NText>
          <NInput v-model:value="currentNode.name" placeholder="请输入节点名称" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">节点标识</NText>
          <NInput v-model:value="currentNode.code" placeholder="请输入节点标识" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">节点类型</NText>
          <NSelect v-model:value="currentNode.nodeType" :options="nodeTypeOptions" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">是否启用</NText>
          <NSwitch v-model:value="currentNode.enabled" style="margin-top: 4px" />
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelNodeEdit">取消</NButton>
          <NButton type="primary" @click="saveNode">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 关系编辑弹窗 -->
    <NModal
      v-model:show="showRelationEditor"
      preset="card"
      title="编辑表格关系"
      :style="{ width: '500px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGi>
          <NText depth="3">关系类型</NText>
          <NSelect
            v-model:value="currentRelation.relationType"
            :options="relationTypeOptions"
            style="margin-top: 4px"
          />
        </NGi>
        <NGi>
          <NText depth="3">源表格ID</NText>
          <NInput v-model:value="currentRelation.sourceTableId" placeholder="请输入源表格ID" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">目标表格ID</NText>
          <NInput
            v-model:value="currentRelation.targetTableId"
            placeholder="请输入目标表格ID"
            style="margin-top: 4px"
          />
        </NGi>
        <NGi v-if="currentRelation.relationType === 'join'">
          <NText depth="3">连接类型</NText>
          <NSelect
            v-model:value="currentRelation.joinCondition!.joinType"
            :options="joinTypeOptions"
            style="margin-top: 4px"
          />
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRelationEditor = false">取消</NButton>
          <NButton type="primary" @click="saveRelation">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">保存配置</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.tree-node-label {
  display: flex;
  align-items: center;
  gap: 4px;
}

.structure-preview {
  padding: 8px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  max-height: 300px;
  overflow-y: auto;
}

.preview-node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: 13px;
}

.preview-node.datasource {
  font-weight: 600;
  color: #52c41a;
}

.preview-node.table {
  padding-left: 16px;
  color: #fa8c16;
}

.preview-node.column {
  padding-left: 32px;
  color: rgb(var(--primary-color));
  font-size: 12px;
}
</style>

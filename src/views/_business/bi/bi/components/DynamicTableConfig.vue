<script setup lang="ts">
/**
 * 动态表格配置组件
 * @author chenweihua
 * 功能：需要较多关联逻辑的动态表格配置
 */
import { ref, computed, watch, h } from 'vue';
import {
  NModal,
  NCard,
  NButton,
  NIcon,
  NSpace,
  NText,
  NTag,
  NSwitch,
  NInput,
  NGrid,
  NGi,
  NDivider,
  NAlert,
  NEmpty,
  NPopconfirm,
  NInputNumber,
  NSelect,
  NTabs,
  NTabPane,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NTransfer,
  NColorPicker,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 已配置的数据 */
  configData?: DynamicTableConfigData;
}

interface DynamicTableConfigData {
  /** 表格基础配置 */
  baseConfig: TableBaseConfig;
  /** 列配置列表 */
  columns: DynamicColumn[];
  /** 数据源配置 */
  dataSource: DataSourceConfig;
  /** 事件配置 */
  events: EventConfig[];
  /** 样式配置 */
  styles: StyleConfig;
}

interface TableBaseConfig {
  /** 表格ID */
  id: string;
  /** 表格名称 */
  name: string;
  /** 表格标识 */
  code: string;
  /** 数据源类型: api-接口, static-静态, cache-缓存 */
  dataSourceType: 'api' | 'static' | 'cache';
  /** 分页配置 */
  pagination: boolean;
  /** 默认每页条数 */
  defaultPageSize?: number;
  /** 可选的每页条数 */
  pageSizeOptions?: number[];
  /** 是否显示表头 */
  showHeader?: boolean;
  /** 是否显示斑马线 */
  striped?: boolean;
  /** 是否显示边框 */
  bordered?: boolean;
  /** 行高 */
  rowHeight?: number;
}

interface DynamicColumn {
  /** 列ID */
  id: string;
  /** 列名称 */
  label: string;
  /** 列字段 */
  fieldName: string;
  /** 列类型: text-文本, number-数字, date-日期, select-选择, image-图片, action-操作, custom-自定义 */
  columnType: 'text' | 'number' | 'date' | 'select' | 'image' | 'action' | 'custom';
  /** 列宽度 */
  width?: number;
  /** 最小宽度 */
  minWidth?: number;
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
  /** 默认值 */
  defaultValue?: string;
  /** 渲染组件 */
  renderComponent?: string;
  /** 渲染参数 */
  renderParams?: Record<string, any>;
  /** 是否隐藏 */
  hidden?: boolean;
  /** 排序 */
  order?: number;
}

interface DataSourceConfig {
  /** 接口地址 */
  apiUrl?: string;
  /** 请求方法 */
  method?: 'GET' | 'POST';
  /** 请求头 */
  headers?: Record<string, string>;
  /** 请求参数 */
  params?: Record<string, any>;
  /** 数据字段映射 */
  dataPath?: string;
  /** 总数字段 */
  totalPath?: string;
  /** 静态数据 */
  staticData?: any[];
  /** 数据转换函数 */
  transformFn?: string;
}

interface EventConfig {
  /** 事件ID */
  id: string;
  /** 事件名称 */
  name: string;
  /** 事件类型: click-点击, dblclick-双击, select-选中, expand-展开, sort-排序, filter-筛选, page-分页 */
  eventType: 'click' | 'dblclick' | 'select' | 'expand' | 'sort' | 'filter' | 'page';
  /** 事件处理器 */
  handler: string;
  /** 是否启用 */
  enabled?: boolean;
}

interface StyleConfig {
  /** 表格样式 */
  tableClass?: string;
  /** 表头样式 */
  headerClass?: string;
  /** 行样式 */
  rowClass?: string;
  /** 自定义CSS */
  customCss?: string;
  /** 主题色 */
  themeColor?: string;
  /** 紧凑模式 */
  compact?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  configData: undefined
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: DynamicTableConfigData): void;
  (e: 'cancel'): void;
  (e: 'selectApi', config: DataSourceConfig): void;
}>();

const message = useMessage();
const loading = ref(false);

// 激活的Tab
const activeTab = ref('base');

// 基础配置
const baseConfig = ref<TableBaseConfig>({
  id: '',
  name: '',
  code: '',
  dataSourceType: 'api',
  pagination: true,
  defaultPageSize: 20,
  pageSizeOptions: [10, 20, 50, 100],
  showHeader: true,
  striped: true,
  bordered: true,
  rowHeight: 48
});

// 列配置列表
const columnList = ref<DynamicColumn[]>([]);

// 当前编辑的列
const currentColumn = ref<Partial<DynamicColumn>>({});
const showColumnEditor = ref(false);

// 数据源配置
const dataSource = ref<DataSourceConfig>({
  apiUrl: '',
  method: 'GET',
  headers: {},
  params: {},
  dataPath: 'data.list',
  totalPath: 'data.total'
});

// 事件配置列表
const eventList = ref<EventConfig[]>([]);
const showEventEditor = ref(false);
const currentEvent = ref<Partial<EventConfig>>({});

// 样式配置
const styleConfig = ref<StyleConfig>({
  themeColor: '#667eea',
  compact: false
});

// 数据源类型选项
const dataSourceTypeOptions = [
  { label: 'API接口', value: 'api' },
  { label: '静态数据', value: 'static' },
  { label: '缓存数据', value: 'cache' }
];

// 请求方法选项
const methodOptions = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' }
];

// 列类型选项
const columnTypeOptions = [
  { label: '文本', value: 'text' },
  { label: '数字', value: 'number' },
  { label: '日期', value: 'date' },
  { label: '下拉选择', value: 'select' },
  { label: '图片', value: 'image' },
  { label: '操作按钮', value: 'action' },
  { label: '自定义', value: 'custom' }
];

// 对齐方式选项
const alignOptions = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' }
];

// 事件类型选项
const eventTypeOptions = [
  { label: '行点击', value: 'click' },
  { label: '行双击', value: 'dblclick' },
  { label: '选中行', value: 'select' },
  { label: '展开行', value: 'expand' },
  { label: '排序', value: 'sort' },
  { label: '筛选', value: 'filter' },
  { label: '分页', value: 'page' }
];

// 列配置表格列
const columnColumns: DataTableColumns<DynamicColumn> = [
  {
    title: '排序',
    key: 'order',
    width: 70,
    render: (row) => h('span', { class: 'order-index' }, row.order || 1)
  },
  {
    title: '列名称',
    key: 'label',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '字段',
    key: 'fieldName',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'columnType',
    width: 100,
    render: (row) => {
      const typeMap: Record<string, string> = {
        text: '文本',
        number: '数字',
        date: '日期',
        select: '选择',
        image: '图片',
        action: '操作',
        custom: '自定义'
      };
      return h(NTag, { size: 'small', type: getColumnTypeTag(row.columnType) }, {
        default: () => typeMap[row.columnType] || row.columnType
      });
    }
  },
  {
    title: '宽度',
    key: 'width',
    width: 80,
    render: (row) => row.width ? `${row.width}px` : '-'
  },
  {
    title: '排序',
    key: 'sortable',
    width: 70,
    render: (row) => h(NSwitch, {
      value: row.sortable,
      disabled: true,
      size: 'small'
    })
  },
  {
    title: '筛选',
    key: 'filterable',
    width: 70,
    render: (row) => h(NSwitch, {
      value: row.filterable,
      disabled: true,
      size: 'small'
    })
  },
  {
    title: '固定',
    key: 'fixed',
    width: 80,
    render: (row) => row.fixed ? h(NTag, { size: 'small', type: 'info' }, {
      default: () => row.fixed === 'left' ? '左固定' : '右固定'
    }) : '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: (row) => h(NSpace, { size: 8 }, {
      default: () => [
        h(NButton, {
          size: 'tiny',
          type: 'primary',
          text: true,
          onClick: () => editColumn(row)
        }, { default: () => '编辑' }),
        h(NButton, {
          size: 'tiny',
          text: true,
          onClick: () => moveColumn(row.id, -1),
          disabled: columnList.value.findIndex(c => c.id === row.id) === 0
        }, { default: () => '上移' }),
        h(NButton, {
          size: 'tiny',
          text: true,
          onClick: () => moveColumn(row.id, 1),
          disabled: columnList.value.findIndex(c => c.id === row.id) === columnList.value.length - 1
        }, { default: () => '下移' }),
        h(NPopconfirm, {
          onPositiveClick: () => deleteColumn(row.id)
        }, {
          trigger: () => h(NButton, { size: 'tiny', type: 'error', text: true }, { default: () => '删除' }),
          default: () => `确认删除「${row.label}」？`
        })
      ]
    })
  }
];

// 获取列类型标签颜色
function getColumnTypeTag(columnType: string): 'success' | 'info' | 'warning' | 'error' {
  const tagMap: Record<string, 'success' | 'info' | 'warning' | 'error'> = {
    text: 'info',
    number: 'success',
    date: 'warning',
    select: 'info',
    image: 'success',
    action: 'error',
    custom: 'warning'
  };
  return tagMap[columnType] || 'info';
}

// 添加列
function addColumn() {
  currentColumn.value = {
    id: `col_${Date.now()}`,
    label: '',
    fieldName: '',
    columnType: 'text',
    width: 120,
    sortable: false,
    filterable: false,
    align: 'left',
    hidden: false,
    order: columnList.value.length + 1
  };
  showColumnEditor.value = true;
}

// 编辑列
function editColumn(column: DynamicColumn) {
  currentColumn.value = { ...column };
  showColumnEditor.value = true;
}

// 保存列
function saveColumn() {
  if (!currentColumn.value.label) {
    message.warning('请输入列名称');
    return;
  }
  if (!currentColumn.value.fieldName) {
    message.warning('请输入列字段');
    return;
  }

  const column = currentColumn.value as DynamicColumn;
  const existingIndex = columnList.value.findIndex(c => c.id === column.id);
  if (existingIndex >= 0) {
    columnList.value[existingIndex] = column;
  } else {
    columnList.value.push(column);
  }

  showColumnEditor.value = false;
  message.success('保存成功');
}

// 删除列
function deleteColumn(columnId: string) {
  columnList.value = columnList.value.filter(c => c.id !== columnId);
  // 更新排序
  columnList.value.forEach((c, i) => {
    c.order = i + 1;
  });
  message.success('删除成功');
}

// 上移/下移列
function moveColumn(columnId: string, direction: number) {
  const index = columnList.value.findIndex(c => c.id === columnId);
  const newIndex = index + direction;
  if (newIndex >= 0 && newIndex < columnList.value.length) {
    const temp = columnList.value[index];
    columnList.value[index] = columnList.value[newIndex];
    columnList.value[newIndex] = temp;
    // 更新排序
    columnList.value.forEach((c, i) => {
      c.order = i + 1;
    });
  }
}

// 添加事件
function addEvent() {
  currentEvent.value = {
    id: `event_${Date.now()}`,
    name: '',
    eventType: 'click',
    handler: '',
    enabled: true
  };
  showEventEditor.value = true;
}

// 保存事件
function saveEvent() {
  if (!currentEvent.value.name) {
    message.warning('请输入事件名称');
    return;
  }

  const event = currentEvent.value as EventConfig;
  const existingIndex = eventList.value.findIndex(e => e.id === event.id);
  if (existingIndex >= 0) {
    eventList.value[existingIndex] = event;
  } else {
    eventList.value.push(event);
  }

  showEventEditor.value = false;
  message.success('保存成功');
}

// 删除事件
function deleteEvent(eventId: string) {
  eventList.value = eventList.value.filter(e => e.id !== eventId);
  message.success('删除成功');
}

// 选择API
function handleSelectApi() {
  emit('selectApi', dataSource.value);
}

// 添加请求参数
function addParam() {
  const key = `param_${Object.keys(dataSource.value.params || {}).length + 1}`;
  dataSource.value.params = {
    ...dataSource.value.params,
    [key]: ''
  };
}

// 删除请求参数
function removeParam(key: string) {
  const params = { ...dataSource.value.params };
  delete params[key];
  dataSource.value.params = params;
}

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    const configData: DynamicTableConfigData = {
      baseConfig: { ...baseConfig.value },
      columns: [...columnList.value],
      dataSource: { ...dataSource.value },
      events: [...eventList.value],
      styles: { ...styleConfig.value }
    };
    emit('confirm', configData);
    emit('update:visible', false);
    message.success('动态表格配置保存成功');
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
watch(() => props.visible, (val) => {
  if (val) {
    // 加载数据
    if (props.configData) {
      baseConfig.value = { ...props.configData.baseConfig };
      columnList.value = [...props.configData.columns];
      dataSource.value = { ...props.configData.dataSource };
      eventList.value = [...props.configData.events];
      styleConfig.value = { ...props.configData.styles };
    } else {
      // 默认数据
      baseConfig.value = {
        id: `table_${Date.now()}`,
        name: '数据表格',
        code: 'data_table',
        dataSourceType: 'api',
        pagination: true,
        defaultPageSize: 20,
        pageSizeOptions: [10, 20, 50, 100],
        showHeader: true,
        striped: true,
        bordered: true,
        rowHeight: 48
      };

      columnList.value = [
        {
          id: 'col_1',
          label: '编号',
          fieldName: 'id',
          columnType: 'text',
          width: 80,
          sortable: true,
          filterable: false,
          align: 'center',
          fixed: 'left',
          order: 1
        },
        {
          id: 'col_2',
          label: '名称',
          fieldName: 'name',
          columnType: 'text',
          width: 150,
          sortable: true,
          filterable: true,
          align: 'left',
          order: 2
        },
        {
          id: 'col_3',
          label: '金额',
          fieldName: 'amount',
          columnType: 'number',
          width: 120,
          sortable: true,
          filterable: true,
          align: 'right',
          format: '¥{value}',
          order: 3
        },
        {
          id: 'col_4',
          label: '创建时间',
          fieldName: 'createTime',
          columnType: 'date',
          width: 160,
          sortable: true,
          filterable: true,
          align: 'center',
          format: 'YYYY-MM-DD HH:mm',
          order: 4
        },
        {
          id: 'col_5',
          label: '状态',
          fieldName: 'status',
          columnType: 'select',
          width: 100,
          sortable: false,
          filterable: true,
          align: 'center',
          order: 5
        },
        {
          id: 'col_6',
          label: '操作',
          fieldName: 'action',
          columnType: 'action',
          width: 150,
          sortable: false,
          filterable: false,
          align: 'center',
          fixed: 'right',
          order: 6
        }
      ];

      dataSource.value = {
        apiUrl: '/api/data/list',
        method: 'GET',
        headers: {},
        params: {},
        dataPath: 'data.list',
        totalPath: 'data.total'
      };

      eventList.value = [];
      styleConfig.value = {
        themeColor: '#667eea',
        compact: false
      };
    }
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="动态表格配置"
    :style="{ width: '1000px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val) => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="success">动态建模</NTag>
    </template>

    <NTabs v-model:value="activeTab" type="line" animated>
      <!-- 基础配置 -->
      <NTabPane name="base" tab="基础配置">
        <NCard title="表格基础配置" size="small">
          <NGrid :cols="3" :x-gap="16" :y-gap="16">
            <NGi>
              <NText depth="3">表格名称</NText>
              <NInput
                v-model:value="baseConfig.name"
                placeholder="请输入表格名称"
                style="margin-top: 4px"
              />
            </NGi>
            <NGi>
              <NText depth="3">表格标识</NText>
              <NInput
                v-model:value="baseConfig.code"
                placeholder="请输入表格标识"
                style="margin-top: 4px"
              />
            </NGi>
            <NGi>
              <NText depth="3">数据源类型</NText>
              <NSelect
                v-model:value="baseConfig.dataSourceType"
                :options="dataSourceTypeOptions"
                style="margin-top: 4px"
              />
            </NGi>
            <NGi>
              <NText depth="3">默认每页条数</NText>
              <NInputNumber
                v-model:value="baseConfig.defaultPageSize"
                :min="10"
                :max="100"
                style="margin-top: 4px; width: 100%"
              />
            </NGi>
            <NGi>
              <NText depth="3">行高(px)</NText>
              <NInputNumber
                v-model:value="baseConfig.rowHeight"
                :min="32"
                :max="100"
                style="margin-top: 4px; width: 100%"
              />
            </NGi>
            <NGi>
              <NSpace vertical :size="8" style="margin-top: 4px">
                <NSpace>
                  <NText depth="3">分页</NText>
                  <NSwitch v-model:value="baseConfig.pagination" />
                </NSpace>
                <NSpace>
                  <NText depth="3">斑马线</NText>
                  <NSwitch v-model:value="baseConfig.striped" />
                </NSpace>
                <NSpace>
                  <NText depth="3">边框</NText>
                  <NSwitch v-model:value="baseConfig.bordered" />
                </NSpace>
              </NSpace>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <!-- 列配置 -->
      <NTabPane name="columns" tab="列配置">
        <NCard size="small">
          <template #header-extra>
            <NButton type="primary" size="small" @click="addColumn">
              <template #icon><NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon></template>
              添加列
            </NButton>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert type="info" :show-icon="false">
              <template #header>列配置说明</template>
              <NText depth="3">配置表格的列，包括列名称、字段、类型、宽度、排序、筛选等功能</NText>
            </NAlert>

            <NDataTable
              :columns="columnColumns"
              :data="columnList"
              :pagination="false"
              :row-key="(row: DynamicColumn) => row.id"
              size="small"
              bordered
            />

            <NEmpty v-if="columnList.length === 0" description="暂无列配置">
              <template #extra>
                <NButton type="primary" @click="addColumn">添加第一列</NButton>
              </template>
            </NEmpty>
          </NSpace>
        </NCard>
      </NTabPane>

      <!-- 数据源配置 -->
      <NTabPane name="datasource" tab="数据源">
        <NCard title="数据源配置" size="small">
          <NSpace vertical :size="16" style="width: 100%">
            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NText depth="3">数据源类型</NText>
                <NSelect
                  v-model:value="baseConfig.dataSourceType"
                  :options="dataSourceTypeOptions"
                  style="margin-top: 4px"
                />
              </NGi>
              <NGi>
                <NText depth="3">请求方法</NText>
                <NSelect
                  v-model:value="dataSource.method"
                  :options="methodOptions"
                  style="margin-top: 4px"
                />
              </NGi>
            </NGrid>

            <NGi>
              <NText depth="3">接口地址</NText>
              <NSpace style="margin-top: 4px">
                <NInput
                  v-model:value="dataSource.apiUrl"
                  placeholder="请输入API接口地址"
                  style="width: 500px"
                />
                <NButton @click="handleSelectApi">选择</NButton>
              </NSpace>
            </NGi>

            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NText depth="3">数据路径</NText>
                <NInput
                  v-model:value="dataSource.dataPath"
                  placeholder="如: data.list"
                  style="margin-top: 4px"
                />
              </NGi>
              <NGi>
                <NText depth="3">总数路径</NText>
                <NInput
                  v-model:value="dataSource.totalPath"
                  placeholder="如: data.total"
                  style="margin-top: 4px"
                />
              </NGi>
            </NGrid>

            <NDivider>请求参数</NDivider>

            <NSpace vertical :size="8">
              <NButton size="small" @click="addParam">
                <template #icon><NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon></template>
                添加参数
              </NButton>

              <div v-if="Object.keys(dataSource.params || {}).length > 0" class="params-list">
                <div v-for="(value, key) in dataSource.params" :key="key" class="param-item">
                  <NInput
                    :value="String(key)"
                    placeholder="参数名"
                    style="width: 150px"
                    @update:value="(newKey) => {
                      const params = { ...dataSource.params };
                      delete params[key as string];
                      params[newKey] = value;
                      dataSource.params = params;
                    }"
                  />
                  <NText>=</NText>
                  <NInput
                    :value="String(value)"
                    placeholder="参数值"
                    style="width: 200px"
                    @update:value="(newValue) => {
                      dataSource.params = { ...dataSource.params, [key as string]: newValue };
                    }"
                  />
                  <NButton
                    size="tiny"
                    type="error"
                    text
                    @click="removeParam(String(key))"
                  >
                    <NIcon aria-hidden="true"><i class="i-ant-design-close-outlined" /></NIcon>
                  </NButton>
                </div>
              </div>
            </NSpace>
          </NSpace>
        </NCard>
      </NTabPane>

      <!-- 事件配置 -->
      <NTabPane name="events" tab="事件">
        <NCard size="small">
          <template #header-extra>
            <NButton type="primary" size="small" @click="addEvent">
              <template #icon><NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon></template>
              添加事件
            </NButton>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert type="info" :show-icon="false">
              <template #header>事件配置说明</template>
              <NText depth="3">配置表格的事件处理，如点击、双击、排序、筛选、分页等事件</NText>
            </NAlert>

            <NCollapse v-if="eventList.length > 0">
              <NCollapseItem
                v-for="event in eventList"
                :key="event.id"
                :title="event.name"
                :name="event.id"
              >
                <template #header-extra>
                  <NSpace :size="8">
                    <NTag size="small" type="info">
                      {{ eventTypeOptions.find(o => o.value === event.eventType)?.label || event.eventType }}
                    </NTag>
                    <NSwitch v-model:value="event.enabled" size="small" />
                    <NPopconfirm @positive-click="deleteEvent(event.id)">
                      <template #trigger>
                        <NButton size="tiny" type="error" text>
                          <NIcon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                        </NButton>
                      </template>
                      <template #default><span>确认删除此事件？</span></template>
                    </NPopconfirm>
                  </NSpace>
                </template>

                <NGrid :cols="2" :x-gap="16">
                  <NGi>
                    <NText depth="3">事件名称</NText>
                    <NInput
                      v-model:value="event.name"
                      placeholder="请输入事件名称"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi>
                    <NText depth="3">事件类型</NText>
                    <NSelect
                      v-model:value="event.eventType"
                      :options="eventTypeOptions"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi span="2">
                    <NText depth="3">事件处理函数</NText>
                    <NInput
                      v-model:value="event.handler"
                      type="textarea"
                      placeholder="请输入事件处理函数代码"
                      :rows="3"
                      style="margin-top: 4px"
                    />
                  </NGi>
                </NGrid>
              </NCollapseItem>
            </NCollapse>

            <NEmpty v-if="eventList.length === 0" description="暂无事件配置">
              <template #extra>
                <NButton type="primary" @click="addEvent">添加第一个事件</NButton>
              </template>
            </NEmpty>
          </NSpace>
        </NCard>
      </NTabPane>

      <!-- 样式配置 -->
      <NTabPane name="styles" tab="样式">
        <NCard title="样式配置" size="small">
          <NGrid :cols="2" :x-gap="16" :y-gap="16">
            <NGi>
              <NText depth="3">主题颜色</NText>
              <NColorPicker
                v-model:value="styleConfig.themeColor"
                style="margin-top: 4px"
                :show-alpha="false"
              />
            </NGi>
            <NGi>
              <NSpace vertical :size="8" style="margin-top: 4px">
                <NSpace>
                  <NText depth="3">紧凑模式</NText>
                  <NSwitch v-model:value="styleConfig.compact" />
                </NSpace>
              </NSpace>
            </NGi>
            <NGi span="2">
              <NText depth="3">自定义样式类</NText>
              <NInput
                v-model:value="styleConfig.tableClass"
                placeholder="请输入自定义样式类名"
                style="margin-top: 4px"
              />
            </NGi>
            <NGi span="2">
              <NText depth="3">自定义CSS</NText>
              <NInput
                v-model:value="styleConfig.customCss"
                type="textarea"
                placeholder="请输入自定义CSS样式"
                :rows="5"
                style="margin-top: 4px"
              />
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>
    </NTabs>

    <!-- 列编辑弹窗 -->
    <NModal
      v-model:show="showColumnEditor"
      preset="card"
      :title="currentColumn.id && columnList.find(c => c.id === currentColumn.id) ? '编辑列' : '新建列'"
      :style="{ width: '500px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NText depth="3">列名称</NText>
            <NInput
              v-model:value="currentColumn.label"
              placeholder="请输入列名称"
              style="margin-top: 4px"
            />
          </NGi>
          <NGi>
            <NText depth="3">列字段</NText>
            <NInput
              v-model:value="currentColumn.fieldName"
              placeholder="请输入列字段"
              style="margin-top: 4px"
            />
          </NGi>
          <NGi>
            <NText depth="3">列类型</NText>
            <NSelect
              v-model:value="currentColumn.columnType"
              :options="columnTypeOptions"
              style="margin-top: 4px"
            />
          </NGi>
          <NGi>
            <NText depth="3">对齐方式</NText>
            <NSelect
              v-model:value="currentColumn.align"
              :options="alignOptions"
              style="margin-top: 4px"
            />
          </NGi>
          <NGi>
            <NText depth="3">列宽度</NText>
            <NInputNumber
              v-model:value="currentColumn.width"
              :min="50"
              :max="500"
              placeholder="px"
              style="margin-top: 4px; width: 100%"
            />
          </NGi>
          <NGi>
            <NText depth="3">最小宽度</NText>
            <NInputNumber
              v-model:value="currentColumn.minWidth"
              :min="50"
              :max="800"
              placeholder="px"
              style="margin-top: 4px; width: 100%"
            />
          </NGi>
          <NGi>
            <NText depth="3">格式化</NText>
            <NInput
              v-model:value="currentColumn.format"
              placeholder='如: ¥{value}'
              style="margin-top: 4px"
            />
          </NGi>
          <NGi>
            <NText depth="3">固定列</NText>
            <NSelect
              v-model:value="currentColumn.fixed"
              :options="[
                { label: '不固定', value: undefined },
                { label: '左固定', value: 'left' },
                { label: '右固定', value: 'right' }
              ]"
              style="margin-top: 4px"
            />
          </NGi>
        </NGrid>

        <NSpace>
          <NText depth="3">可排序</NText>
          <NSwitch v-model:value="currentColumn.sortable" />
        </NSpace>

        <NSpace>
          <NText depth="3">可筛选</NText>
          <NSwitch v-model:value="currentColumn.filterable" />
        </NSpace>

        <NSpace>
          <NText depth="3">隐藏列</NText>
          <NSwitch v-model:value="currentColumn.hidden" />
        </NSpace>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showColumnEditor = false">取消</NButton>
          <NButton type="primary" @click="saveColumn">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 事件编辑弹窗 -->
    <NModal
      v-model:show="showEventEditor"
      preset="card"
      title="编辑事件"
      :style="{ width: '500px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGi>
          <NText depth="3">事件名称</NText>
          <NInput
            v-model:value="currentEvent.name"
            placeholder="请输入事件名称"
            style="margin-top: 4px"
          />
        </NGi>
        <NGi>
          <NText depth="3">事件类型</NText>
          <NSelect
            v-model:value="currentEvent.eventType"
            :options="eventTypeOptions"
            style="margin-top: 4px"
          />
        </NGi>
        <NGi>
          <NText depth="3">处理函数</NText>
          <NInput
            v-model:value="currentEvent.handler"
            type="textarea"
            placeholder="请输入事件处理函数"
            :rows="5"
            style="margin-top: 4px"
          />
        </NGi>
        <NGi>
          <NSpace>
            <NText depth="3">启用</NText>
            <NSwitch v-model:value="currentEvent.enabled" />
          </NSpace>
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showEventEditor = false">取消</NButton>
          <NButton type="primary" @click="saveEvent">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">
          保存配置
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.order-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  background: #667eea;
  color: #fff;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
}

.params-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
}

.param-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>

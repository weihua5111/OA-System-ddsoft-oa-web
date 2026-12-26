<script setup lang="ts">
/**
 * ColumnConfig - 表格字段管理组件
 *
 * 功能:
 * 1. 表格列配置列表
 * 2. 每列的配置项：列宽、对齐方式、是否冻结、数据类型、验证规则
 * 3. 新增/删除列
 * 4. 列顺序调整
 *
 * 集成位置: 在线表格编辑器 -> 工具栏 -> 表格配置按钮 -> 字段管理 Tab
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NPopover,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTag,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';

/**
 * 表格列配置（原 '../types/field.types' 模块在当前代码库中不存在，
 * 按本组件实际读写的字段在文件内补全本地类型，避免新增清单外文件）
 */
interface ColumnConfigType {
  prop: string;
  label: string;
  width?: number;
  minWidth?: number;
  align?: 'left' | 'center' | 'right';
  /** false 表示不冻结，字符串表示冻结方向 */
  fixed?: boolean | 'left' | 'right';
  dataType?: 'string' | 'number' | 'date' | 'boolean';
  show?: boolean;
  rules?: unknown;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', columns: ColumnConfigType[]): void;
}>();

defineOptions({ name: 'ColumnConfig' });

interface Props {
  /** 是否显示弹窗 */
  visible: boolean;
  /** 表格列配置列表 */
  columns: ColumnConfigType[];
}

const message = useMessage();

/** 表格数据源 */
const dataSource = ref<ColumnConfigType[]>([]);

/** 数据类型选项 */
const dataTypeOptions = [
  { label: '字符串', value: 'string' },
  { label: '数字', value: 'number' },
  { label: '日期', value: 'date' },
  { label: '布尔值', value: 'boolean' }
];

/** 对齐方式选项 */
const alignOptions = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' }
];

/**
 * 冻结选项：NSelect 的 value 仅支持 string|number，用 '' 表示“不冻结”，
 * 与列模型中的 false 互相转换（模型仍保持 boolean | 'left' | 'right'）。
 */
const fixedOptions = [
  { label: '不冻结', value: '' },
  { label: '左冻结', value: 'left' },
  { label: '右冻结', value: 'right' }
];

function fixedToSelectValue(fixed: ColumnConfigType['fixed']): '' | 'left' | 'right' {
  return fixed === 'left' || fixed === 'right' ? fixed : '';
}

function applyFixedValue(target: Partial<ColumnConfigType>, value: string): void {
  target.fixed = value === '' ? false : (value as 'left' | 'right');
}

/** 新增列的临时数据 */
const newColumn = ref<Partial<ColumnConfigType>>({
  prop: '',
  label: '',
  width: 100,
  minWidth: 80,
  align: 'left',
  fixed: false,
  dataType: 'string',
  show: true
});

/** 是否显示新增表单 */
const showAddForm = ref(false);

/** 正在编辑的行索引 */
const editingIndex = ref<number | null>(null);

/** 选中的行索引 */
const selectedRows = ref<number[]>([]);

/**
 * 初始化数据源
 */
function initDataSource() {
  dataSource.value = props.columns.map(col => ({ ...col }));
}

/**
 * 获取表格样式
 */
function getColumnStyle(column: ColumnConfigType) {
  const style: Record<string, string> = {
    textAlign: column.align || 'left'
  };
  if (column.width) {
    style.width = `${column.width}px`;
    style.minWidth = `${column.width}px`;
  }
  if (column.fixed) {
    if (column.fixed === 'left') {
      style.position = 'sticky';
      style.left = '0';
      style.zIndex = '1';
    } else if (column.fixed === 'right') {
      style.position = 'sticky';
      style.right = '0';
      style.zIndex = '1';
    }
  }
  return style;
}

/**
 * 添加新列
 */
function handleAddColumn() {
  if (!newColumn.value.prop || !newColumn.value.label) {
    message.warning('请填写列标识和列标题');
    return;
  }

  // 检查是否已存在
  if (dataSource.value.some(col => col.prop === newColumn.value.prop)) {
    message.error('列标识已存在');
    return;
  }

  const column: ColumnConfigType = {
    prop: newColumn.value.prop || '',
    label: newColumn.value.label || '',
    width: newColumn.value.width,
    minWidth: newColumn.value.minWidth,
    align: newColumn.value.align || 'left',
    fixed: newColumn.value.fixed || false,
    dataType: newColumn.value.dataType || 'string',
    show: newColumn.value.show !== false,
    rules: newColumn.value.rules
  };

  dataSource.value.push(column);
  message.success('添加成功');

  // 重置表单
  newColumn.value = {
    prop: '',
    label: '',
    width: 100,
    minWidth: 80,
    align: 'left',
    fixed: false,
    dataType: 'string',
    show: true
  };
  showAddForm.value = false;
}

/**
 * 删除列
 */
function handleDeleteColumn(index: number) {
  dataSource.value.splice(index, 1);
  message.success('删除成功');
}

/**
 * 批量删除选中列
 */
function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message.warning('请选择要删除的列');
    return;
  }

  // 按索引降序排序后删除
  const sortedIndexes = [...selectedRows.value].sort((a, b) => b - a);
  sortedIndexes.forEach(index => {
    dataSource.value.splice(index, 1);
  });

  selectedRows.value = [];
  message.success(`已删除 ${sortedIndexes.length} 列`);
}

/**
 * 向上移动列
 */
function handleMoveUp(index: number) {
  if (index > 0) {
    const temp = dataSource.value[index];
    dataSource.value[index] = dataSource.value[index - 1];
    dataSource.value[index - 1] = temp;
  }
}

/**
 * 向下移动列
 */
function handleMoveDown(index: number) {
  if (index < dataSource.value.length - 1) {
    const temp = dataSource.value[index];
    dataSource.value[index] = dataSource.value[index + 1];
    dataSource.value[index + 1] = temp;
  }
}

/**
 * 移动到最左侧
 */
function handleMoveToLeft(index: number) {
  if (index > 0) {
    const column = dataSource.value.splice(index, 1)[0];
    dataSource.value.unshift(column);
  }
}

/**
 * 移动到最右侧
 */
function handleMoveToRight(index: number) {
  if (index < dataSource.value.length - 1) {
    const column = dataSource.value.splice(index, 1)[0];
    dataSource.value.push(column);
  }
}

/**
 * 处理行选择
 */
function handleRowCheck(keys: number[]) {
  selectedRows.value = keys;
}

/**
 * 全选/取消全选
 */
function handleSelectAll(checked: boolean) {
  if (checked) {
    selectedRows.value = dataSource.value.map((_, index) => index);
  } else {
    selectedRows.value = [];
  }
}

/**
 * 确认配置
 */
function handleConfirm() {
  emit('confirm', dataSource.value);
  emit('update:visible', false);
  message.success('表格字段配置已保存');
}

/**
 * 取消配置
 */
function handleCancel() {
  emit('update:visible', false);
}

/**
 * 监听弹窗显示状态变化
 */
watch(
  () => props.visible,
  val => {
    if (val) {
      initDataSource();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="表格字段管理"
    style="width: 95vw; max-width: 1100px; max-height: 85vh"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NSpace>
        <NTag type="info">共 {{ dataSource.length }} 列</NTag>
        <NTag v-if="selectedRows.length > 0" type="warning">已选 {{ selectedRows.length }} 列</NTag>
      </NSpace>
    </template>

    <NSpace vertical :size="16">
      <!-- 操作按钮栏 -->
      <div class="column-toolbar">
        <NSpace>
          <NButton type="primary" size="small" @click="showAddForm = true">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            新增列
          </NButton>
          <NButton size="small" :disabled="selectedRows.length === 0" @click="handleBatchDelete">
            <template #icon>
              <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
            </template>
            批量删除
          </NButton>
          <NDivider vertical />
          <NButton size="small" :disabled="selectedRows.length !== 1" @click="handleMoveToLeft(0)">
            <template #icon>
              <Icon icon="material-symbols:keyboard-double-arrow-left" aria-hidden="true" />
            </template>
            置左
          </NButton>
          <NButton size="small" :disabled="selectedRows.length !== 1" @click="handleMoveToRight(dataSource.length - 1)">
            <template #icon>
              <Icon icon="material-symbols:keyboard-double-arrow-right" aria-hidden="true" />
            </template>
            置右
          </NButton>
        </NSpace>
      </div>

      <!-- 新增表单 -->
      <NCard v-if="showAddForm" size="small" title="添加新列" :bordered="true">
        <NForm label-placement="left" :show-feedback="false" inline>
          <NFormItem label="列标识">
            <NInput v-model:value="newColumn.prop" placeholder="如: name" style="width: 150px" size="small" />
          </NFormItem>
          <NFormItem label="列标题">
            <NInput v-model:value="newColumn.label" placeholder="如: 姓名" style="width: 150px" size="small" />
          </NFormItem>
          <NFormItem label="列宽">
            <NInputNumber v-model:value="newColumn.width" :min="50" :max="500" size="small" style="width: 100px" />
          </NFormItem>
          <NFormItem label="对齐">
            <NSelect v-model:value="newColumn.align" :options="alignOptions" size="small" style="width: 100px" />
          </NFormItem>
          <NFormItem label="冻结">
            <NSelect
              :value="fixedToSelectValue(newColumn.fixed)"
              :options="fixedOptions"
              size="small"
              style="width: 100px"
              @update:value="(value: string) => applyFixedValue(newColumn, value)"
            />
          </NFormItem>
          <NFormItem label="类型">
            <NSelect v-model:value="newColumn.dataType" :options="dataTypeOptions" size="small" style="width: 100px" />
          </NFormItem>
          <NFormItem label="显示">
            <NSwitch v-model:value="newColumn.show" />
          </NFormItem>
        </NForm>
        <template #action>
          <NSpace justify="end">
            <NButton size="small" @click="showAddForm = false">取消</NButton>
            <NButton type="primary" size="small" @click="handleAddColumn">确定添加</NButton>
          </NSpace>
        </template>
      </NCard>

      <!-- 列配置表格 -->
      <NTable
        :bordered="true"
        :single-line="false"
        size="small"
        :row-key="(row: ColumnConfigType, index: number) => index"
        :row-props="
          (row: ColumnConfigType, index: number) => ({
            style: 'cursor: pointer;',
            onClick: () => {
              if (selectedRows.includes(index)) {
                selectedRows = selectedRows.filter(i => i !== index);
              } else {
                selectedRows.push(index);
              }
            }
          })
        "
        :checked-row-keys="selectedRows"
        @update:checked-row-keys="(keys: number[]) => (selectedRows = keys)"
      >
        <thead>
          <tr>
            <th style="width: 60px; text-align: center">
              <NSwitch
                :value="selectedRows.length === dataSource.length && dataSource.length > 0"
                @update:value="handleSelectAll"
              />
            </th>
            <th style="width: 80px; text-align: center">操作</th>
            <th style="width: 80px">列标识</th>
            <th style="width: 120px">列标题</th>
            <th style="width: 100px">列宽</th>
            <th style="width: 100px">对齐方式</th>
            <th style="width: 100px">冻结</th>
            <th style="width: 100px">数据类型</th>
            <th style="width: 80px">显示</th>
            <th>样式预览</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(column, index) in dataSource" :key="column.prop">
            <td style="text-align: center">
              <NSwitch
                :value="selectedRows.includes(index)"
                @click.stop
                @update:value="
                  (val: boolean) => {
                    if (val) {
                      if (!selectedRows.includes(index)) {
                        selectedRows.push(index);
                      }
                    } else {
                      selectedRows = selectedRows.filter(i => i !== index);
                    }
                  }
                "
              />
            </td>
            <td>
              <NSpace vertical size="small" align="center">
                <NSpace :size="4">
                  <NButton
                    size="tiny"
                    quaternary
                    circle
                    :disabled="index === 0"
                    aria-label="上移"
                    @click.stop="handleMoveUp(index)"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:keyboard-arrow-up" aria-hidden="true" />
                    </template>
                  </NButton>
                  <NButton
                    size="tiny"
                    quaternary
                    circle
                    :disabled="index === dataSource.length - 1"
                    aria-label="下移"
                    @click.stop="handleMoveDown(index)"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:keyboard-arrow-down" aria-hidden="true" />
                    </template>
                  </NButton>
                </NSpace>
                <NPopconfirm positive-text="删除" negative-text="取消" @positive-click="handleDeleteColumn(index)">
                  <template #trigger>
                    <NButton size="tiny" quaternary circle type="error" aria-label="删除" @click.stop>
                      <template #icon>
                        <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </template>
                  确定要删除列「{{ column.label }}」吗？
                </NPopconfirm>
              </NSpace>
            </td>
            <td>
              <NTag size="small" type="info">{{ column.prop }}</NTag>
            </td>
            <td>
              <NInput v-model:value="column.label" size="small" @click.stop />
            </td>
            <td>
              <NInputNumber v-model:value="column.width" size="small" :min="50" :max="500" @click.stop />
            </td>
            <td>
              <NSelect v-model:value="column.align" :options="alignOptions" size="small" @click.stop />
            </td>
            <td>
              <NSelect
                :value="fixedToSelectValue(column.fixed)"
                :options="fixedOptions"
                size="small"
                @click.stop
                @update:value="(value: string) => applyFixedValue(column, value)"
              />
            </td>
            <td>
              <NSelect v-model:value="column.dataType" :options="dataTypeOptions" size="small" @click.stop />
            </td>
            <td>
              <NSwitch v-model:value="column.show" @click.stop />
            </td>
            <td>
              <div
                class="column-preview"
                :style="{
                  textAlign: column.align,
                  width: column.width ? `${column.width}px` : '100%',
                  minWidth: column.minWidth ? `${column.minWidth}px` : '80px',
                  backgroundColor: column.fixed ? '#e6f7ff' : '#f5f5f5',
                  opacity: column.show ? 1 : 0.5
                }"
              >
                <span>{{ column.label || '示例文本' }}</span>
                <NTag v-if="column.fixed" size="tiny" type="warning" style="margin-left: 4px">
                  {{ column.fixed === 'left' ? '左' : '右' }}冻结
                </NTag>
              </div>
            </td>
          </tr>
        </tbody>
      </NTable>

      <NEmpty v-if="dataSource.length === 0" description="暂无列配置，请点击「新增列」添加" />
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.column-toolbar {
  padding: 12px 16px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.column-preview {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-1);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

:deep(.n-data-table-tr:hover) {
  background-color: #f0f9ff;
}

:deep(.n-data-table-td) {
  padding: 8px 12px;
}

:deep(.n-input),
:deep(.n-select),
:deep(.n-input-number) {
  min-width: 80px;
}
</style>

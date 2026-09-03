/**
 * DataOperation - 数据操作配置页面
 * @description 工作流数据操作配置，支持数据库操作、业务实体操作等
 */
<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NSpace,
  NGrid,
  NGridItem,
  NTable,
  NIcon,
  NModal,
  NPopover,
  NCollapse,
  NCollapseItem,
  NAlert,
  NSpin,
  useMessage,
  type DataTableColumns
} from 'naive-ui';
import { Icon } from '@iconify/vue';;

defineOptions({ name: 'DataOperation' });

/** 动作类型 */
export type ActionType = 1 | 2 | 3 | 4 | 5;

/** 值类型 */
export type ValueType = 'fixedVal' | 'formComponent' | 'expression' | 'sql' | 'Interface';

/** 业务类型 */
export type BusinessType = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** 步骤项 */
interface StepItem {
  key: string;
  label: string;
}

/** 表单项 */
interface FormItem {
  key: string;
  label: string;
}

/** 数据库连接配置 */
interface DatabaseConfig {
  dataSource?: string;
  url?: string;
  user?: string;
  password?: string;
  database?: string;
}

/** 表格数据项 */
interface TableDataItem {
  stepId: string;
  stepFormId: string;
  stepFormFieldId: string;
  sqlfieldVal: string;
  fieldVal: string;
  operator: string;
  valType: ValueType;
  fixedVal: string;
  sqlVal: string;
  interfaceVal: string;
  expression: string;
  stepIdTwo: string;
  stepFormIdTwo: string;
  stepFormFieldIdTwo: string;
  fixedValTwo: string;
}

/** 条件项 */
interface ConditionItem {
  isNeed: number;
  stepId: string;
  formId: string;
  formFieldId: string;
  valType: ValueType;
  operator: string;
  fixedVal: string;
  sqlVal: string;
  interfaceVal: string;
}

/** 数据操作配置 */
interface DataOperationItem {
  /** 动作类型 */
  action?: ActionType;
  /** 指定按钮 */
  button?: string;
  /** 动作类型选项 */
  actionType?: ActionType;
  /** 运动类型 */
  movement?: ActionType;
  /** 是否显示数据库配置弹窗 */
  showConnectConfigModal?: boolean;
  /** 数据库连接配置 */
  databaseConnectionConfig?: DatabaseConfig;
  /** 选中表名 */
  sheet?: string;
  /** 表说明 */
  explain?: string;
  /** 业务类型 */
  businessType?: BusinessType;
  /** 值类型 */
  valueType?: ValueType;
  /** 条件列表 */
  conditionList: ConditionItem[];
  /** 表格数据列表 */
  tableData: TableDataItem[];
}

/** 流程节点数据 */
const props = defineProps<{
  /** 步骤列表 */
  stepList?: StepItem[];
  /** 所有流程节点数据 */
  allFlowNodeData?: Record<string, unknown>;
  /** 模型ID */
  modelId?: string;
  /** 流程ID */
  flowId?: string;
  /** 初始配置 */
  config?: DataOperationItem[];
}>();

const emit = defineEmits<{
  (e: 'save', config: DataOperationItem[]): void;
  (e: 'update:config', config: DataOperationItem[]): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);

// 数据操作配置列表
const flowSet = ref<DataOperationItem[]>([createDefaultItem()]);

// 数据库表列表
const tableList = ref<{ value: string; label: string }[]>([]);

// 动作类型选项
const actionTypeOptions = [
  { label: '指定按钮', value: 1 },
  { label: '业务被阅读时', value: 2 },
  { label: '业务到达时', value: 3 },
  { label: '业务离开时', value: 4 },
  { label: '业务超时时', value: 5 },
  { label: '本步骤首次提交意见时', value: 6 }
];

// 运动类型选项
const movementOptions = [
  { label: '新建一行数据库数据', value: 1 },
  { label: '编辑数据库数据', value: 2 },
  { label: '新建业务实体', value: 3 },
  { label: '编辑业务实体', value: 4 },
  { label: '创建数据库表', value: 5 }
];

// 业务类型选项
const businessTypeOptions = [
  { label: '新建会议', value: 1 },
  { label: '新建账号', value: 2 },
  { label: '新建项目', value: 3 },
  { label: '新建任务', value: 4 },
  { label: '新建文章', value: 5 },
  { label: '新建业务', value: 6 },
  { label: '新建表单', value: 7 },
  { label: '新建合同', value: 8 }
];

// 运算符选项
const operatorOptions = [
  { label: '等于', value: 'EQ' },
  { label: '不等于', value: 'NEQ' },
  { label: '大于', value: 'GT' },
  { label: '小于', value: 'LT' },
  { label: '大于等于', value: 'GTE' },
  { label: '小于等于', value: 'LTE' },
  { label: '包含', value: 'IN' },
  { label: '不包含', value: 'NOT_IN' }
];

// 值类型选项
const valueTypeOptions = [
  { label: '固定值', value: 'fixedVal' },
  { label: '表单字段', value: 'formComponent' },
  { label: '自动表达式', value: 'expression' },
  { label: 'SQL值', value: 'sql' },
  { label: '接口值', value: 'Interface' }
];

// 字段类型选项
const fieldTypeOptions = [
  { label: '数值类型', value: 'int' },
  { label: '小数类型', value: 'double' },
  { label: '字符串类型', value: 'varcher' },
  { label: '长字符串类型', value: 'text' },
  { label: '日期类型', value: 'datetime' }
];

// 是否需要条件选项
const needOptions = [
  { label: '需要', value: 1 },
  { label: '不需要', value: 2 }
];

// 创建默认数据操作项
function createDefaultItem(): DataOperationItem {
  return {
    action: 1,
    showConnectConfigModal: false,
    databaseConnectionConfig: {},
    movement: 1,
    businessType: 1,
    conditionList: [
      {
        isNeed: 1,
        stepId: '',
        formId: '',
        formFieldId: '',
        valType: 'fixedVal',
        operator: '',
        fixedVal: '',
        sqlVal: '',
        interfaceVal: ''
      }
    ],
    tableData: [
      {
        stepId: '',
        stepFormId: '',
        stepFormFieldId: '',
        sqlfieldVal: '',
        fieldVal: '',
        operator: '',
        valType: 'fixedVal',
        fixedVal: '',
        sqlVal: '',
        interfaceVal: '',
        expression: '',
        stepIdTwo: '',
        stepFormIdTwo: '',
        stepFormFieldIdTwo: '',
        fixedValTwo: ''
      }
    ]
  };
}

// 获取表格列配置
function getTableColumns(movement: ActionType): DataTableColumns<TableDataItem> {
  switch (movement) {
    case 1: // 新建一行数据库数据
      return [
        { title: '选择存值表单字段', key: 'formFields', width: 400 },
        { title: '选择被赋值数据库表字段', key: 'sqlField', width: 200 },
        { title: '操作', key: 'action', width: 100 }
      ];
    case 2: // 编辑数据库数据
      return [
        { title: '选择存值表单字段', key: 'formFields', width: 400 },
        { title: '选择被编辑的数据库表字段', key: 'sqlField', width: 200 },
        { title: '设置数据筛选', key: 'setDataScreen', width: 400 },
        { title: '操作', key: 'action', width: 100 }
      ];
    case 3: // 新建业务实体
      return [
        { title: '选择新建时默认值来源', key: 'formFields', width: 400 },
        { title: '选择被默认赋值的字段', key: 'assignment', width: 200 },
        { title: '操作', key: 'action', width: 100 }
      ];
    case 4: // 编辑业务实体
      return [
        { title: '选择编辑时默认值来源', key: 'formFields', width: 400 },
        { title: '选择被修改的字段', key: 'assignment', width: 200 },
        { title: '设置数据筛选', key: 'setDataScreen', width: 400 },
        { title: '操作', key: 'action', width: 100 }
      ];
    case 5: // 创建数据库表
      return [
        { title: '选择存值表单字段', key: 'formFields', width: 200 },
        { title: '设计数据库列属性', key: 'columnDesign', width: 600 },
        { title: '操作', key: 'action', width: 100 }
      ];
    default:
      return [];
  }
}

// 添加数据操作
function addDataOperation() {
  flowSet.value.push(createDefaultItem());
}

// 删除数据操作
function deleteDataOperation(index: number) {
  if (flowSet.value.length > 1) {
    flowSet.value.splice(index, 1);
  } else {
    message.warning('至少保留一个数据操作');
  }
}

// 添加条件
function addCondition(index: number) {
  flowSet.value[index].conditionList.push({
    isNeed: 1,
    stepId: '',
    formId: '',
    formFieldId: '',
    valType: 'fixedVal',
    operator: '',
    fixedVal: '',
    sqlVal: '',
    interfaceVal: ''
  });
}

// 删除条件
function deleteCondition(groupIndex: number, conditionIndex: number) {
  if (flowSet.value[groupIndex].conditionList.length > 1) {
    flowSet.value[groupIndex].conditionList.splice(conditionIndex, 1);
  } else {
    message.warning('至少保留一个条件');
  }
}

// 添加表格行
function addTableRow(index: number) {
  flowSet.value[index].tableData.push({
    stepId: '',
    stepFormId: '',
    stepFormFieldId: '',
    sqlfieldVal: '',
    fieldVal: '',
    operator: '',
    valType: 'fixedVal',
    fixedVal: '',
    sqlVal: '',
    interfaceVal: '',
    expression: '',
    stepIdTwo: '',
    stepFormIdTwo: '',
    stepFormFieldIdTwo: '',
    fixedValTwo: ''
  });
}

// 删除表格行
function deleteTableRow(groupIndex: number, rowIndex: number) {
  if (flowSet.value[groupIndex].tableData.length > 1) {
    flowSet.value[groupIndex].tableData.splice(rowIndex, 1);
  } else {
    message.warning('至少保留一行');
  }
}

// 显示数据库配置弹窗
function showConfigModal(index: number) {
  flowSet.value[index].showConnectConfigModal = true;
}

// 确认数据库配置
function confirmDatabaseConfig(data: DatabaseConfig, index: number) {
  flowSet.value[index].databaseConnectionConfig = data;
  flowSet.value[index].showConnectConfigModal = false;
}

// 保存配置
function handleSave() {
  loading.value = true;
  try {
    emit('save', flowSet.value);
    emit('update:config', flowSet.value);
    message.success('保存成功');
  } catch (error) {
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

// 监听props变化
watch(() => props.config, (val) => {
  if (val?.length) {
    flowSet.value = val;
  }
}, { immediate: true, deep: true });
</script>

<template>
  <NCard title="数据操作配置" :bordered="false" class="data-operation">
    <NSpin :show="loading">
      <NAlert type="info" class="mb-4">
        配置工作流中的数据操作，包括数据库操作和业务实体操作
      </NAlert>

      <div class="operation-list">
        <NCard
          v-for="(item, index) in flowSet"
          :key="index"
          :title="`数据操作 ${index + 1}`"
          size="small"
          class="operation-card"
        >
          <NGrid :cols="2" :x-gap="16" :y-gap="12">
            <!-- 动作类型 -->
            <NGridItem>
              <NFormItem label="动作类型">
                <NSelect
                  v-model:value="item.actionType"
                  :options="actionTypeOptions"
                  placeholder="请选择动作类型"
                  @update:value="(val) => item.movement = val"
                />
              </NFormItem>
            </NGridItem>

            <!-- 指定按钮 -->
            <NGridItem v-if="item.actionType === 1">
              <NFormItem label="指定按钮">
                <NSelect
                  v-model:value="item.button"
                  :options="[]"
                  placeholder="请选择按钮"
                  clearable
                />
              </NFormItem>
            </NGridItem>
          </NGrid>

          <!-- 条件配置 -->
          <div class="condition-section">
            <div class="section-title">条件配置</div>
            <div
              v-for="(condition, condIndex) in item.conditionList"
              :key="condIndex"
              class="condition-item"
            >
              <NGrid :cols="10" :x-gap="8" :y-gap="8">
                <NGridItem>
                  <NSelect
                    v-model:value="condition.isNeed"
                    :options="needOptions"
                    placeholder="是否需要条件"
                  />
                </NGridItem>
                <NGridItem>
                  <span>当</span>
                </NGridItem>
                <NGridItem>
                  <NSelect
                    v-model:value="condition.stepId"
                    :options="stepList"
                    placeholder="选择步骤"
                    clearable
                  />
                </NGridItem>
                <NGridItem>
                  <NSelect
                    v-model:value="condition.formId"
                    :options="[]"
                    placeholder="选择表单"
                    clearable
                  />
                </NGridItem>
                <NGridItem>
                  <NSelect
                    v-model:value="condition.formFieldId"
                    :options="[]"
                    placeholder="选择字段"
                    clearable
                  />
                </NGridItem>
                <NGridItem>
                  <span>的值</span>
                </NGridItem>
                <NGridItem>
                  <NSelect
                    v-model:value="condition.operator"
                    :options="operatorOptions"
                    placeholder="运算符"
                  />
                </NGridItem>
                <NGridItem>
                  <NSelect
                    v-model:value="condition.valType"
                    :options="valueTypeOptions"
                    placeholder="值类型"
                  />
                </NGridItem>
                <NGridItem>
                  <NInput
                    v-if="condition.valType === 'fixedVal'"
                    v-model:value="condition.fixedVal"
                    placeholder="固定值"
                  />
                  <NInput
                    v-else-if="condition.valType === 'sql'"
                    v-model:value="condition.sqlVal"
                    placeholder="SQL值"
                  />
                  <NInput
                    v-else-if="condition.valType === 'Interface'"
                    v-model:value="condition.interfaceVal"
                    placeholder="接口值"
                  />
                  <span v-else>-</span>
                </NGridItem>
                <NGridItem>
                  <NSpace>
                    <NButton size="tiny" @click="addCondition(index)">
                      <template #icon><Icon icon="ion:-plus-outlined" aria-hidden="true" /></template>
                    </NButton>
                    <NButton
                      size="tiny"
                      type="error"
                      :disabled="item.conditionList.length <= 1"
                      @click="deleteCondition(index, condIndex)"
                    >
                      <template #icon><NIcon aria-hidden="true"><MinusOutlined /></NIcon></template>
                    </NButton>
                  </NSpace>
                </NGridItem>
              </NGrid>
            </div>
          </div>

          <!-- 动作配置 -->
          <div class="action-section">
            <div class="section-title">动作配置</div>
            <NGrid :cols="2" :x-gap="16">
              <NGridItem>
                <NFormItem label="选择动作">
                  <NSelect
                    v-model:value="item.movement"
                    :options="movementOptions"
                    placeholder="请选择动作"
                  />
                </NFormItem>
              </NGridItem>

              <!-- 数据库连接配置 -->
              <NGridItem v-if="item.movement !== 3 && item.movement !== 4">
                <NFormItem label="数据库连接">
                  <NInput
                    :value="item.databaseConnectionConfig?.database || ''"
                    placeholder="点击设置"
                    readonly
                    @click="showConfigModal(index)"
                  >
                    <template #suffix>
                      <Icon icon="ion:-setting-outlined" aria-hidden="true" />
                    </template>
                  </NInput>
                </NFormItem>
              </NGridItem>

              <!-- 业务类型 -->
              <NGridItem v-if="item.movement === 3 || item.movement === 4">
                <NFormItem label="业务类型">
                  <NSelect
                    v-model:value="item.businessType"
                    :options="businessTypeOptions"
                    placeholder="请选择业务类型"
                  />
                </NFormItem>
              </NGridItem>
            </NGrid>
          </div>

          <!-- 操作按钮 -->
          <div class="item-actions">
            <NSpace>
              <NButton size="small" @click="addDataOperation">
                <template #icon><Icon icon="ion:-plus-outlined" aria-hidden="true" /></template>
                添加数据操作
              </NButton>
              <NButton
                size="small"
                type="error"
                :disabled="flowSet.length <= 1"
                @click="deleteDataOperation(index)"
              >
                <template #icon><NIcon aria-hidden="true"><MinusOutlined /></NIcon></template>
                删除
              </NButton>
            </NSpace>
          </div>
        </NCard>
      </div>

      <!-- 保存按钮 -->
      <div class="form-actions">
        <NButton type="primary" size="large" :loading="loading" @click="handleSave">
          保存配置
        </NButton>
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.data-operation {
  background: rgb(var(--container-bg-color));
}

.mb-4 {
  margin-bottom: 16px;
}

.operation-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.operation-card {
  border: 1px solid #e8e8e8;
  border-radius: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 16px 0 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.section-title::before {
  content: '';
  display: inline-block;
  width: 4px;
  height: 14px;
  background: #1890ff;
  margin-right: 8px;
  vertical-align: middle;
}

.condition-section,
.action-section {
  padding: 0 8px;
}

.condition-item {
  padding: 8px;
  margin-bottom: 8px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.item-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed #e8e8e8;
}

.form-actions {
  margin-top: 24px;
  text-align: center;
}
</style>

<script setup lang="ts">
/**
 * ExcelDataSourceConfig - Excel数据源配置组件
 *
 * 功能：
 * 1. 选择Excel文件和Sheet表
 * 2. 设置定位取值区域
 * 3. 设置筛选条件（固定值、表单字段、自动表达式、单元格数据）
 * 4. 配置结果值类型
 */
import { defineOptions } from 'vue';
import { ref, computed } from 'vue';
import {
  NCard,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSelect,
  NSpace,
  NGrid,
  NGi,
  NAlert,
  NIcon,
  NInputGroup,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { ExcelFilterParam, ExcelDataSourceConfig } from '../types';
import { excelGetSheets } from '@/service/api/filemanager';
import { fetchFormFieldList, fetchModelSteps, fetchStepFormList } from '@/service/api/workflow';

defineOptions({ name: 'ExcelDataSourceConfig' });

interface Props {
  flowId: string;
  modelId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'success', data: ExcelDataSourceConfig): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 弹窗显示 */
const modalVisible = ref(false);

/** 当前编辑索引 */
const currentEditIndex = ref(-1);

/** Excel文件ID */
const fileId = ref('');

/** Sheet列表 */
const sheetList = ref<Array<{ key: string; label: string }>>([]);

/** 选中的Sheet */
const fileSheet = ref('');

/** 起始区域 */
const fileBeginArea = ref('');

/** 结束区域 */
const fileEndArea = ref('');

/** 结果值类型 */
const resultValueType = ref<'all' | 'newStr'>('all');

/** 筛选条件列表 */
const filterParamList = ref<ExcelFilterParam[]>([
  {
    filterColumn: '',
    filterOperator: 'in',
    valueType: '1',
    fixedVal: '',
    filterStepId: '',
    filterStepFormID: '',
    filterStepFormField: '',
    filterStepIdName: '',
    filterStepFormIDName: '',
    filterStepFormFieldName: '',
    autoExpression: '',
    filterFileId: '',
    filterFileSheet: '',
    filterFileSheetCell: '',
    sheetList: []
  }
]);

/** 步骤列表 */
const stepList = ref<Array<{ key: string; label: string }>>([]);

/** 表单列表 */
const formList = ref<Array<{ key: string; label: string }>>([]);

/** 表单字段列表 */
const formFieldList = ref<Array<{ key: string; label: string }>>([]);

// ==================== 选项 ====================

/** 值类型选项 */
const valTypeList = [
  { key: 1, label: '固定值' },
  { key: 2, label: '表单字段' },
  { key: 3, label: '自动表达式' },
  { key: 4, label: '单元格数据' }
];

/** 结果值类型选项 */
const resultValueTypeList = [
  { value: 'all', label: '所有' },
  { value: 'newStr', label: '最新值' }
];

/** 筛选操作符选项 */
const filterOperatorList = [
  { value: 'eq', label: '等于' },
  { value: 'neq', label: '不等于' },
  { value: 'in', label: '包含' },
  { value: 'nin', label: '不包含' }
];

// ==================== 方法 ====================

/** 加载Excel文件信息 */
async function loadExcelInfo(filePath: string) {
  try {
    const sheets = await excelGetSheets({ filePath });
    if (!Array.isArray(sheets) || sheets.length === 0) {
      throw new Error('未读取到Excel Sheet信息');
    }
    sheetList.value = sheets.map((name: string) => ({
      key: name,
      label: name
    }));
  } catch (error) {
    // 对齐要求：这里必须显式失败，禁止静默降级为空列表导致“页面看起来可用但配置不可用”。
    sheetList.value = [];
    const msg = error instanceof Error ? error.message : '读取Excel Sheet失败';
    message.error(msg);
    throw error;
  }
}

/** Excel文件ID变更 */
async function onFileIdChange(value: string) {
  if (!value) {
    sheetList.value = [];
    fileSheet.value = '';
    return;
  }

  try {
    await loadExcelInfo(value);
  } catch {
    fileSheet.value = '';
  }
}

/** 步骤变更 */
async function onStepChange(param: ExcelFilterParam) {
  param.filterStepFormID = '';
  param.filterStepFormField = '';
  param.filterStepFormIDName = '';
  param.filterStepFormFieldName = '';
  formFieldList.value = [];

  try {
    // 调用API获取步骤对应的表单列表
    const forms = await fetchStepFormList(props.modelId, param.filterStepId);
    if (forms && Array.isArray(forms)) {
      formList.value = forms.map((f: any) => ({
        key: f.formId || f.id,
        label: f.formName || f.name
      }));
    } else {
      formList.value = [];
    }
  } catch (error) {
    formList.value = [];
    const msg = error instanceof Error ? error.message : '加载步骤表单失败';
    message.error(msg);
    throw error;
  }
}

/** 表单变更 */
async function onFormChange(param: ExcelFilterParam) {
  param.filterStepFormField = '';
  param.filterStepFormFieldName = '';

  const form = formList.value.find(f => f.key === param.filterStepFormID);
  if (form) {
    param.filterStepFormIDName = form.label;
  }

  if (!param.filterStepFormID) {
    formFieldList.value = [];
    return;
  }

  try {
    // 调用API获取表单字段列表
    const fields = await fetchFormFieldList(param.filterStepFormID);
    if (fields && Array.isArray(fields)) {
      formFieldList.value = fields.map((f: any) => ({
        key: f.fieldId || f.id || f.fieldName,
        label: f.fieldLabel || f.fieldName || f.label
      }));
    } else {
      formFieldList.value = [];
    }
  } catch (error) {
    formFieldList.value = [];
    const msg = error instanceof Error ? error.message : '加载表单字段失败';
    message.error(msg);
    throw error;
  }
}

/** 字段变更 */
function onFieldChange(param: ExcelFilterParam) {
  const field = formFieldList.value.find(f => f.key === param.filterStepFormField);
  if (field) {
    param.filterStepFormFieldName = field.label;
  }
}

/** 值类型变更 */
function onValueTypeChange(value: string, param: ExcelFilterParam) {
  param.valueType = value as ExcelFilterParam['valueType'];

  // 根据值类型重置相关字段
  if (value === '1') {
    // 固定值
    param.fixedVal = '';
    param.filterStepId = '';
    param.filterStepFormID = '';
    param.filterStepFormField = '';
    param.autoExpression = '';
    param.filterFileId = '';
    param.filterFileSheet = '';
    param.filterFileSheetCell = '';
  } else if (value === '2') {
    // 表单字段
    param.fixedVal = '';
    param.autoExpression = '';
    param.filterFileId = '';
    param.filterFileSheet = '';
    param.filterFileSheetCell = '';
  } else if (value === '3') {
    // 自动表达式
    param.fixedVal = '';
    param.filterStepId = '';
    param.filterStepFormID = '';
    param.filterStepFormField = '';
    param.filterFileId = '';
    param.filterFileSheet = '';
    param.filterFileSheetCell = '';
  } else if (value === '4') {
    // 单元格数据
    param.fixedVal = '';
    param.filterStepId = '';
    param.filterStepFormID = '';
    param.filterStepFormField = '';
    param.autoExpression = '';
  }
}

/** 添加筛选条件 */
function addFilterParam() {
  filterParamList.value.push({
    filterColumn: '',
    filterOperator: 'in',
    valueType: '1',
    fixedVal: '',
    filterStepId: '',
    filterStepFormID: '',
    filterStepFormField: '',
    filterStepIdName: '',
    filterStepFormIDName: '',
    filterStepFormFieldName: '',
    autoExpression: '',
    filterFileId: '',
    filterFileSheet: '',
    filterFileSheetCell: '',
    sheetList: []
  });
}

/** 删除筛选条件 */
function deleteFilterParam(index: number) {
  if (filterParamList.value.length > 1) {
    filterParamList.value.splice(index, 1);
  }
}

/** 自动表达式编辑说明 */
function showExpressionInputHint() {
  message.info('请输入自动表达式');
}

/** 保存配置 */
function handleSave() {
  if (!fileId.value) {
    message.warning('请输入Excel文件ID');
    return;
  }

  const config: ExcelDataSourceConfig = {
    modelId: props.modelId,
    stepId: '',
    stepFormId: '',
    stepFormVersion: '',
    stepFormField: '',
    dataSourceType: 'column',
    fileId: fileId.value,
    fileSheet: fileSheet.value,
    fileBeginArea: fileBeginArea.value,
    fileEndArea: fileEndArea.value,
    resultValueType: resultValueType.value,
    filterParam: filterParamList.value
  };

  emit('success', config);
  message.success('保存成功');
}

/** 加载配置 */
async function loadConfig() {
  try {
    const steps = await fetchModelSteps(props.modelId);
    if (!Array.isArray(steps) || steps.length === 0) {
      throw new Error('未获取到流程步骤配置');
    }

    // 对齐说明：必须使用真实步骤数据源，禁止任何本地 mock 兜底，避免“假可用”。
    stepList.value = steps.map((step: any) => ({
      key: String(step?.stepId || step?.id || ''),
      label: String(step?.stepName || step?.name || '')
    })).filter(step => step.key && step.label);

    if (stepList.value.length === 0) {
      throw new Error('流程步骤数据为空');
    }
  } catch (error) {
    stepList.value = [];
    const msg = error instanceof Error ? error.message : '加载步骤配置失败';
    message.error(msg);
    throw error;
  }
}

// 初始化
loadConfig();
</script>

<template>
  <div class="excel-data-source-config">
    <NCard title="Excel数据源配置" size="small" :bordered="false">
      <NAlert type="info" :show-icon="true" class="mb-4">
        <template #header>
          <span>说明</span>
        </template>
        <p>配置从Excel文件中获取数据的规则，包括文件选择、取值区域和筛选条件。</p>
      </NAlert>

      <!-- Excel文件选择 -->
      <div class="file-section">
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <div class="config-row">
              <span class="label">数据文件：</span>
              <NInput
                v-model:value="fileId"
                placeholder="输入文件ID"
                style="width: 200px"
                @change="onFileIdChange"
              />
            </div>
          </NGi>
          <NGi>
            <div class="config-row">
              <span class="label required">Sheet表：</span>
              <NSelect
                v-model:value="fileSheet"
                :options="sheetList"
                placeholder="选择Sheet表"
                style="width: 200px"
                clearable
              />
            </div>
          </NGi>
        </NGrid>

        <div class="config-row" style="margin-top: 16px;">
          <span class="label">定位取值区域：</span>
          <NInput
            v-model:value="fileBeginArea"
            placeholder="开始列,如:A2"
            style="width: 120px"
          />
          <span class="separator">:</span>
          <NInput
            v-model:value="fileEndArea"
            placeholder="结束列,如:B13"
            style="width: 120px"
          />
        </div>

        <div class="config-row" style="margin-top: 16px;">
          <span class="label">结果值类型：</span>
          <NSelect
            v-model:value="resultValueType"
            :options="resultValueTypeList"
            placeholder="结果值类型"
            style="width: 120px"
          />
        </div>
      </div>

      <!-- 筛选条件 -->
      <div class="filter-section">
        <div class="section-header">
          <span class="section-title">筛选条件</span>
          <NButton size="small" type="primary" @click="addFilterParam">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            添加条件
          </NButton>
        </div>

        <div class="filter-list">
          <div
            v-for="(param, index) in filterParamList"
            :key="index"
            class="filter-item"
          >
            <div class="filter-row">
              <span class="label">筛选条件：</span>
              <NInput
                v-model:value="param.filterColumn"
                placeholder="输入筛选列"
                style="width: 120px"
              />

              <NSelect
                v-model:value="param.filterOperator"
                :options="filterOperatorList"
                style="width: 100px"
              />

              <NSelect
                v-model:value="param.valueType"
                :options="valTypeList"
                style="width: 120px"
                @update:value="val => onValueTypeChange(val as string, param)"
              />

              <!-- 固定值 -->
              <NInput
                v-if="param.valueType === '1'"
                v-model:value="param.fixedVal"
                placeholder="输入固定值"
                style="width: 300px"
              />

              <!-- 表单字段 -->
              <template v-if="param.valueType === '2'">
                <NSelect
                  v-model:value="param.filterStepId"
                  :options="stepList"
                  placeholder="选择步骤"
                  style="width: 140px"
                  @update:value="() => onStepChange(param)"
                />
                <NSelect
                  v-model:value="param.filterStepFormID"
                  :options="formList"
                  placeholder="选择表单"
                  style="width: 140px"
                  @update:value="() => onFormChange(param)"
                />
                <NSelect
                  v-model:value="param.filterStepFormField"
                  :options="formFieldList"
                  placeholder="选择字段"
                  style="width: 140px"
                  @update:value="() => onFieldChange(param)"
                />
              </template>

              <!-- 自动表达式 -->
              <NInput
                v-if="param.valueType === '3'"
                v-model:value="param.autoExpression"
                placeholder="输入自动表达式"
                style="width: 300px"
                @focus="showExpressionInputHint"
              >
                <template #suffix>
                  <Icon icon="material-symbols:edit" style="cursor: pointer;" aria-hidden="true" />
                </template>
              </NInput>

              <!-- 单元格数据 -->
              <template v-if="param.valueType === '4'">
                <NInput
                  v-model:value="param.filterFileId"
                  placeholder="输入文件ID"
                  style="width: 140px"
                />
                <NSelect
                  v-model:value="param.filterFileSheet"
                  :options="param.sheetList"
                  placeholder="选择Sheet"
                  style="width: 140px"
                />
                <NInput
                  v-model:value="param.filterFileSheetCell"
                  placeholder="单元格"
                  style="width: 100px"
                />
              </template>

              <NSpace>
                <NButton size="tiny" quaternary @click="addFilterParam" :aria-label="$t('common.ariaLabel.add')">
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </NButton>
                <NButton
                  v-if="filterParamList.length > 1"
                  size="tiny"
                  quaternary
                  type="error"
                  @click="deleteFilterParam(index)"
                >
                  <Icon icon="material-symbols:delete" aria-hidden="true" />
                </NButton>
              </NSpace>
            </div>
          </div>
        </div>
      </div>

      <!-- 保存按钮 -->
      <div class="save-section">
        <NButton type="primary" @click="handleSave">
          <template #icon>
            <Icon icon="material-symbols:save" aria-hidden="true" />
          </template>
          保存配置
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.excel-data-source-config {
  padding: 8px 0;
}

.mb-4 {
  margin-bottom: 16px;
}

.file-section {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 16px;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.label {
  min-width: 100px;
  color: var(--n-text-color-2);
}

.label.required::before {
  content: '*';
  color: red;
  margin-right: 4px;
}

.separator {
  margin: 0 8px;
  color: var(--n-text-color-3);
}

.filter-section {
  margin-top: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.section-title {
  font-weight: 500;
  color: var(--n-text-color-1);
}

.filter-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.save-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
  text-align: center;
}
</style>

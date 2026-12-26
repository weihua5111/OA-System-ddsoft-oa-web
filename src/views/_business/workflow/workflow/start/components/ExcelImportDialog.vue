/** * ExcelImportDialog - Excel导入流程弹窗 * @description 通过Excel文件导入流程数据配置 * 功能： * 1.
Excel文件ID和Sheet选择 * 2. 取值区域配置 * 3. 筛选条件配置（支持固定值、表单字段、自动表达式、单元格数据） * 4.
条件表达式构建和提交 */
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';
import { getExcelId, getExcelNameAndSheetList } from '@/service/api/common';
import LinkExpression from '@/views/_business/workflow/workflow/settings/definitionConfig/components/LinkExpression.vue';

// 事件定义（配置形状在下方 config 声明后以类型别名 ExcelImportConfig 引用，类型位置可前向引用）
const emit = defineEmits<{
  (e: 'ok', conditionName: string, index: number, key: string, config: ExcelImportConfig, dataGroup: string): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'ExcelImportDialog' });

const message = useMessage();

// 弹窗显示状态
const visible = ref(false);

// 加载状态
const confirmLoading = ref(false);

// 表单加载状态
const formLoading = ref(false);

// 导入配置数据
const config = reactive({
  /** 流程定义ID */
  modelId: '',
  /** 步骤ID */
  stepId: '',
  /** 表单ID */
  stepFormId: '',
  /** 表单版本 */
  stepFormVersion: '',
  /** 表单字段 */
  stepFormField: '',
  /** 数据源类型 */
  dataSourceType: 'column',
  /** 数据文件ID */
  fileId: '',
  /** Sheet表名称 */
  fileSheet: undefined as string | undefined,
  /** 取值区域开始 */
  fileBeginArea: '',
  /** 取值区域结束 */
  fileEndArea: '',
  /** 结果值类型 */
  resultValueType: 'all',
  /** 筛选条件列表 */
  filterParam: [
    {
      filterColumn: '',
      filterOperator: 'in',
      valueType: 1,
      fixedVal: '',
      filterStepId: '',
      filterStepFormID: '',
      filterStepIdName: '',
      filterStepFormIDName: '',
      filterStepFormFieldName: '',
      filterStepFormVersion: '',
      filterStepFormField: '',
      autoExpression: '',
      filterFileId: '',
      filterFileSheet: undefined as string | undefined,
      filterFileSheetCell: '',
      filterSortNo: '',
      sheetList: [] as { label: string; value: string }[],
      // valueType === 2（表单字段）时挂载的步骤选项，仅视图态使用
      stepList: undefined as { key: string; label: string }[] | undefined
    }
  ]
});

type ExcelImportConfig = typeof config;

// 索引
const configIndex = ref(0);

// Sheet列表
const sheetList = ref<{ label: string; value: string }[]>([]);

// 业务步骤列表
const stepList = ref<{ key: string; label: string }[]>([]);

// 表单列表
const formList = ref<{ key: string; label: string }[]>([]);

// 表单字段列表
const formFieldList = ref<{ key: string; label: string }[]>([]);

// 所有流程节点数据
const allFlowNodeData = ref<Record<string, unknown>>({});

// 值类型选项
const valTypeList = [
  { key: 1, label: '固定值' },
  { key: 2, label: '表单字段' },
  { key: 3, label: '自动表达式' },
  { key: 4, label: '单元格数据' }
];

// 结果值类型选项
const resultValueTypeList = [
  { value: 'all', label: '所有' },
  { value: 'newStr', label: '最新值' }
];

// 运算符选项
const operatorOptions = [
  { value: 'eq', label: '等于' },
  { value: 'neq', label: '不等于' },
  { value: 'in', label: '包含' },
  { value: 'nin', label: '不包含' }
];

// 初始化筛选参数
function initFilterParam() {
  return {
    filterColumn: '',
    filterOperator: 'in',
    valueType: 1,
    fixedVal: '',
    filterStepId: '',
    filterStepFormID: '',
    filterStepIdName: '',
    filterStepFormIDName: '',
    filterStepFormFieldName: '',
    filterStepFormVersion: '',
    filterStepFormField: '',
    autoExpression: '',
    filterFileId: '',
    filterFileSheet: undefined as string | undefined,
    filterFileSheetCell: '',
    filterSortNo: '',
    sheetList: [] as { label: string; value: string }[],
    // 与 config.filterParam 初始元素契约保持一致（valueType===2 时挂载的步骤选项）
    stepList: undefined as { key: string; label: string }[] | undefined
  };
}

// 重置配置
function resetConfig() {
  config.modelId = '';
  config.stepId = '';
  config.stepFormId = '';
  config.stepFormVersion = '';
  config.stepFormField = '';
  config.dataSourceType = 'column';
  config.fileId = '';
  config.fileSheet = undefined;
  config.fileBeginArea = '';
  config.fileEndArea = '';
  config.resultValueType = 'all';
  config.filterParam = [initFilterParam()];
  sheetList.value = [];
  formList.value = [];
  formFieldList.value = [];
}

// 显示弹窗
function show(params: {
  modelid: string;
  index: number;
  stepList?: typeof stepList.value;
  allFlowNodeData?: typeof allFlowNodeData.value;
  fileId?: string;
  stepId?: string;
  stepFormId?: string;
  stepFormVersion?: string;
  stepFormField?: string;
  dataGroup?: string;
  dataSourceColumnParamList?: Record<string, typeof config>;
}) {
  visible.value = true;
  resetConfig();

  configIndex.value = params.index;
  config.modelId = params.modelid;

  if (params.stepList) {
    stepList.value = params.stepList;
  }

  if (params.allFlowNodeData) {
    allFlowNodeData.value = params.allFlowNodeData;
  }

  if (params.stepId) {
    config.stepId = params.stepId;
    // 加载表单数据
    loadFormDataByStepId(params.stepId);
  }

  if (params.stepFormId) {
    config.stepFormId = params.stepFormId;
  }

  if (params.stepFormVersion) {
    config.stepFormVersion = params.stepFormVersion;
  }

  if (params.stepFormField) {
    config.stepFormField = params.stepFormField;
  }

  if (params.dataGroup) {
    config.dataSourceType = params.dataGroup;
  }

  // 如果有已保存的配置，加载它
  if (params.dataSourceColumnParamList) {
    const savedConfig =
      params.dataSourceColumnParamList[
        params.modelid +
          params.stepId +
          params.stepFormId +
          params.stepFormVersion +
          params.stepFormField +
          params.dataGroup
      ];
    if (savedConfig) {
      Object.assign(config, savedConfig);
      // 恢复步骤名称
      config.filterParam.forEach((param, index) => {
        if (param.filterStepId) {
          const step = stepList.value.find(s => s.key === param.filterStepId);
          if (step) {
            param.filterStepIdName = step.label;
          }
        }
      });
    }
  }
}

// 根据步骤ID加载表单数据
function loadFormDataByStepId(stepId: string) {
  const flowNodeData = allFlowNodeData.value[stepId] as Record<string, unknown> | undefined;
  if (!flowNodeData) return;

  const formData = flowNodeData.form as Record<string, unknown> | undefined;
  if (!formData) return;

  const formArr = formData.formList as Array<{
    formId: string;
    formName: string;
    formVersion: string;
    defaultForm?: boolean;
    fields?: Array<{ fieldId: string; fieldName: string }>;
  }>;

  if (formArr && formArr.length > 0) {
    const tempFormList: { key: string; label: string }[] = [];
    const tempFormFieldList: { key: string; label: string }[] = [];

    formArr.forEach(form => {
      if (form.defaultForm) {
        tempFormList.push({ key: form.formId, label: form.formName });
        if (form.fields) {
          form.fields.forEach(field => {
            tempFormFieldList.push({ key: field.fieldId, label: field.fieldName });
          });
        }
      }
    });

    formList.value = tempFormList;
    formFieldList.value = tempFormFieldList;
  }
}

// 关闭弹窗
function handleCancel() {
  visible.value = false;
  emit('cancel');
}

// 处理文件ID变化 - 获取Excel名称和Sheet列表
async function handleFileIdChange() {
  if (!config.fileId) {
    sheetList.value = [];
    return;
  }

  formLoading.value = true;
  try {
    const excelId = getExcelId(config.fileId);
    if (excelId) {
      const res = await getExcelNameAndSheetList(excelId);
      if (res.data) {
        config.fileId = `${res.data.name}.${excelId}`;
        const sheets = res.data.sheetList || [];
        sheetList.value = sheets.map((s: string) => ({ label: s, value: s }));
      }
    }
  } catch (error) {
    message.error('获取Excel信息失败');
  } finally {
    formLoading.value = false;
  }
}

// 处理单元格文件ID变化
async function handleFilterFileIdChange(index: number) {
  const item = config.filterParam[index];
  if (!item.filterFileId) {
    item.sheetList = [];
    return;
  }

  formLoading.value = true;
  try {
    const excelId = getExcelId(item.filterFileId);
    if (excelId) {
      const res = await getExcelNameAndSheetList(excelId);
      if (res.data) {
        item.filterFileId = `${res.data.name}.${excelId}`;
        const sheets = res.data.sheetList || [];
        item.sheetList = sheets.map((s: string) => ({ label: s, value: s }));
      }
    }
  } catch (error) {
    message.error('获取Excel信息失败');
  } finally {
    formLoading.value = false;
  }
}

// 处理值类型变化
function handleValueTypeChange(valueType: number, index: number) {
  const item = config.filterParam[index];

  // 重置相关字段
  item.fixedVal = '';
  item.filterStepId = '';
  item.filterStepFormID = '';
  item.filterStepFormVersion = '';
  item.filterStepFormField = '';
  item.autoExpression = '';
  item.filterFileId = '';
  item.filterFileSheet = undefined;
  item.filterFileSheetCell = '';
  item.filterSortNo = '';
  item.filterStepIdName = '';
  item.filterStepFormIDName = '';
  item.filterStepFormFieldName = '';
  item.sheetList = [];

  // 如果是表单字段类型，加载步骤列表
  if (valueType === 2) {
    item.stepList = stepList.value;
  }
}

// 步骤选择变化
function handleStepChange(stepId: string, index: number) {
  const step = stepList.value.find(s => s.key === stepId);
  if (step) {
    config.filterParam[index].filterStepIdName = step.label;
    // 加载该步骤的表单数据
    loadFormDataByStepId(stepId);
  }
}

// 表单选择变化
function handleFormChange(formId: string, index: number) {
  const form = formList.value.find(f => f.key === formId);
  if (form) {
    config.filterParam[index].filterStepFormIDName = form.label;
  }
}

// 字段选择变化
function handleFieldChange(fieldId: string, index: number) {
  const field = formFieldList.value.find(f => f.key === fieldId);
  if (field) {
    config.filterParam[index].filterStepFormFieldName = field.label;
  }
}

// 表达式弹窗状态
const expressionVisible = ref(false);
const expressionEditingIndex = ref(0);

// 显示表达式弹窗
function showLinkExpression(index: number) {
  expressionEditingIndex.value = index;
  expressionVisible.value = true;
}

// 表达式弹窗确认回调 - LinkExpression 返回 { index, linkExpression }
function handleExpressionOk(payload: { index: number; linkExpression: string }) {
  const target = config.filterParam[payload.index];
  if (target) {
    target.autoExpression = payload.linkExpression;
  }
  expressionVisible.value = false;
}

// 表达式弹窗取消回调
function handleExpressionCancel() {
  expressionVisible.value = false;
}

// 添加筛选条件
function addFilterParam() {
  config.filterParam.push(initFilterParam());
}

// 删除筛选条件
function deleteFilterParam(index: number) {
  if (config.filterParam.length > 1) {
    config.filterParam.splice(index, 1);
  }
}

// 构建条件字符串
function buildConditionName(): { conditionName: string; key: string } {
  let conditionName = '';
  const key =
    config.modelId +
    config.stepId +
    config.stepFormId +
    config.stepFormVersion +
    config.stepFormField +
    config.dataSourceType;

  if (config.filterParam[0].filterColumn) {
    // 有筛选条件
    const name = `${config.fileId}!${config.fileSheet}!${config.fileBeginArea}:${config.fileEndArea}!`;
    const conditionObj: Record<string, string> = {};

    for (const item of config.filterParam) {
      if (!item.filterColumn) continue;

      const objKey = `${item.filterColumn}#${item.filterOperator}`;
      let value = conditionObj[objKey] || '';

      if (item.valueType === 1 && item.fixedVal) {
        // 固定值
        value = value ? `${value},${item.fixedVal}` : item.fixedVal;
      } else if (item.valueType === 2 && item.filterStepIdName) {
        // 表单字段
        const fieldValue = `${item.filterStepIdName}.${item.filterStepFormIDName}.${item.filterStepFormFieldName}`;
        value = value ? `${value},${fieldValue}` : fieldValue;
      } else if (item.valueType === 3 && item.autoExpression) {
        // 自动表达式
        value = value ? `${value},${item.autoExpression}` : item.autoExpression;
      } else if (item.valueType === 4 && item.filterFileId) {
        // 单元格数据
        const cellValue = `${item.filterFileId}!${item.filterFileSheet}!${item.filterFileSheetCell}`;
        value = value ? `${value},${cellValue}` : cellValue;
      }

      conditionObj[objKey] = value;
    }

    let conditionStr = '';
    for (const objKey in conditionObj) {
      if (conditionStr) conditionStr += ':';
      conditionStr += `${objKey}[${conditionObj[objKey]}]`;
    }

    conditionName = `${name + config.resultValueType}!${conditionStr}`;
  } else {
    // 无筛选条件
    conditionName = `${config.fileId}!${config.fileSheet}!${config.fileBeginArea}:${config.fileEndArea}!${
      config.resultValueType
    }`;
  }

  return { conditionName, key };
}

// 提交表单
async function handleSubmit() {
  if (!config.fileId) {
    message.warning('请输入数据文件ID');
    return;
  }

  if (!config.fileSheet) {
    message.warning('请选择Sheet表');
    return;
  }

  confirmLoading.value = true;
  try {
    const { conditionName, key } = buildConditionName();

    emit('ok', conditionName, configIndex.value, key, { ...config }, config.dataSourceType);
    visible.value = false;
    message.success('配置成功');
  } finally {
    confirmLoading.value = false;
  }
}

// 暴露方法
defineExpose({
  open: show
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="dialog"
    title="Excel导入流程"
    :width="900"
    :loading="confirmLoading"
    positive-text="确认"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NSpin :show="confirmLoading">
      <NForm :model="config" label-placement="left" label-width="100">
        <!-- 文件配置区域 -->
        <NFormItem label="数据文件">
          <NInput
            v-model:value="config.fileId"
            placeholder="输入文件ID"
            style="width: 200px"
            @blur="handleFileIdChange"
          />
          <span style="margin-left: 16px; color: #d03050">*</span>
          <span style="margin-left: 8px">Sheet表：</span>
          <NSelect
            v-model:value="config.fileSheet"
            :options="sheetList"
            placeholder="选择Sheet表"
            style="width: 150px; margin-left: 8px"
            clearable
          />
        </NFormItem>

        <NFormItem label="取值区域">
          <NInput v-model:value="config.fileBeginArea" placeholder="开始列,如:A2" style="width: 100px" />
          <span style="margin: 0 8px">:</span>
          <NInput v-model:value="config.fileEndArea" placeholder="结束列,如:B13" style="width: 100px" />
          <span style="margin-left: 16px">结果值类型：</span>
          <NSelect
            v-model:value="config.resultValueType"
            :options="resultValueTypeList"
            style="width: 120px; margin-left: 8px"
          />
        </NFormItem>

        <NAlert title="筛选条件配置" type="info" style="margin-bottom: 16px">请配置Excel数据的筛选条件</NAlert>

        <!-- 筛选条件列表 -->
        <div v-for="(item, index) in config.filterParam" :key="index" class="filter-item">
          <NFormItem label="筛选条件">
            <NInput v-model:value="item.filterColumn" placeholder="请输入筛选列" style="width: 100px" />
            <NSelect
              v-model:value="item.filterOperator"
              :options="operatorOptions"
              style="width: 100px; margin-left: 8px"
            />
            <NSelect
              v-model:value="item.valueType"
              :options="valTypeList"
              style="width: 120px; margin-left: 8px"
              @update:value="(val: number) => handleValueTypeChange(val, index)"
            />

            <!-- 固定值 -->
            <NInput
              v-if="item.valueType === 1"
              v-model:value="item.fixedVal"
              placeholder="输入固定值"
              style="width: 200px; margin-left: 8px"
            />

            <!-- 表单字段 -->
            <template v-if="item.valueType === 2">
              <NSelect
                v-model:value="item.filterStepId"
                :options="stepList"
                placeholder="选择步骤"
                style="width: 120px; margin-left: 8px"
                clearable
                @update:value="(val: string) => handleStepChange(val, index)"
              />
              <NSelect
                v-model:value="item.filterStepFormID"
                :options="formList"
                placeholder="选择表单"
                style="width: 120px; margin-left: 8px"
                clearable
              />
              <NSelect
                v-model:value="item.filterStepFormField"
                :options="formFieldList"
                placeholder="选择字段"
                style="width: 120px; margin-left: 8px"
                clearable
              />
            </template>

            <!-- 自动表达式 -->
            <NInput
              v-if="item.valueType === 3"
              v-model:value="item.autoExpression"
              placeholder="点击右侧【表达式】按钮配置"
              style="width: 200px; margin-left: 8px"
            />
            <NButton
              v-if="item.valueType === 3"
              size="small"
              style="margin-left: 8px"
              @click="showLinkExpression(index)"
            >
              表达式
            </NButton>

            <!-- 单元格数据 -->
            <template v-if="item.valueType === 4">
              <NInput
                v-model:value="item.filterFileId"
                placeholder="定位文件ID"
                style="width: 150px; margin-left: 8px"
              />
              <NSelect
                v-model:value="item.filterFileSheet"
                :options="sheetList"
                placeholder="Sheet表"
                style="width: 100px; margin-left: 8px"
                clearable
              />
              <NInput
                v-model:value="item.filterFileSheetCell"
                placeholder="单元格"
                style="width: 80px; margin-left: 8px"
              />
            </template>

            <!-- 操作按钮 -->
            <NSpace style="margin-left: 8px">
              <NButton size="small" @click="addFilterParam">
                <template #icon>
                  <Icon icon="ion:-plus-outlined" aria-hidden="true" />
                </template>
              </NButton>
              <NButton size="small" :disabled="config.filterParam.length <= 1" @click="deleteFilterParam(index)">
                <template #icon>
                  <NIcon aria-hidden="true"><MinusOutlined /></NIcon>
                </template>
              </NButton>
            </NSpace>
          </NFormItem>
        </div>
      </NForm>
    </NSpin>
  </NModal>

  <LinkExpression
    v-model:visible="expressionVisible"
    :index="expressionEditingIndex"
    @ok="handleExpressionOk"
    @cancel="handleExpressionCancel"
  />
</template>

<style scoped>
.filter-item {
  padding: 12px;
  margin-bottom: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}
</style>

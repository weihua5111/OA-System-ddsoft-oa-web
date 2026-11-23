<script setup lang="ts">
/**
 * ProcessSetExcel - Excel配置弹窗
 *
 * 功能：
 * 1. 数据文件选择 - 文件ID、sheet表、取值区域
 * 2. 筛选条件配置 - 筛选列、操作符、值类型
 * 3. 值类型包括：固定值、表单字段、自动表达式、单元格数据
 */
import { defineOptions } from 'vue';
import { reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NIcon, NInput, NModal, NSelect, NSpin, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', value: string, index: number, key: string, processDeSet: ProcessDeSet, dataGroup: string): void;
}>();

defineOptions({ name: 'ProcessSetExcel' });

const message = useMessage();

// ==================== Props定义 ====================

interface Props {
  visible?: boolean;
}

interface FilterParam {
  filterColumn: string;
  filterOperator: string;
  valueType: string;
  fixedVal: string;
  filterStepId: string;
  filterStepFormID: string;
  filterStepIdName: string;
  filterStepFormIDName: string;
  filterStepFormFieldName: string;
  filterStepFormVersion: string;
  filterStepFormField: string;
  autoExpression: string;
  filterFileId: string;
  filterFileSheet: string;
  filterFileSheetCell: string;
  filterSortNo: string;
  sheetList: any[];
}

interface ProcessDeSet {
  modelId: string;
  stepId: string;
  stepFormId: string;
  stepFormVersion: string;
  stepFormField: string;
  fileId: string;
  fileSheet: string;
  dataSourceType: string;
  fileBeginArea: string;
  fileEndArea: string;
  resultValueType: string;
  filterParam: FilterParam[];
}

// ==================== 状态定义 ====================

const visible = ref(false);
const confirmLoading = ref(false);

// 表单配置
const processDeSet = ref<ProcessDeSet>({
  modelId: '',
  stepId: '',
  stepFormId: '',
  stepFormVersion: '',
  stepFormField: '',
  fileId: '',
  fileSheet: '',
  dataSourceType: 'column',
  fileBeginArea: '',
  fileEndArea: '',
  resultValueType: 'all',
  filterParam: [
    {
      filterColumn: '',
      filterOperator: 'in',
      valueType: '1',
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
      filterFileSheet: '',
      filterFileSheetCell: '',
      filterSortNo: '',
      sheetList: []
    }
  ]
});

// 下拉选项
const sheetList = ref<any[]>([]);
const formList = ref<any[]>([]);
const formFieldList = ref<any[]>([]);
const stepList = ref<any[]>([]);
const allFlowNodeData = ref<Record<string, any>>({});

// 索引和数据组
const index = ref('');
const dataGroup = ref('column');
const modelid = ref('');

// 值类型列表
const valTypeList = [
  { label: '固定值', value: '1' },
  { label: '表单字段', value: '2' },
  { label: '自动表达式', value: '3' },
  { label: '单元格数据', value: '4' }
];

// 筛选操作符列表
const filterOperatorList = [
  { label: '等于', value: 'eq' },
  { label: '不等于', value: 'neq' },
  { label: '包含', value: 'in' },
  { label: '不包含', value: 'nin' }
];

// 结果值类型列表
const resultValueTypeList = [
  { label: '所有', value: 'all' },
  { label: '最新值', value: 'newStr' }
];

// ==================== 方法定义 ====================

/**
 * 打开弹窗

 */
function show(
  _modelid: string,
  _index: number,
  _stepList: any[],
  _allFlowNodeData: Record<string, any>,
  stepId: string,
  stepFormId: string,
  stepFormVersion: string,
  stepFormField: string,
  dataSourceColumnParamList: any,
  _dataGroup: string
) {
  visible.value = true;
  confirmLoading.value = false;

  allFlowNodeData.value = _allFlowNodeData;
  stepList.value = _stepList;
  modelid.value = _modelid;
  index.value = _index;
  dataGroup.value = _dataGroup;

  processDeSet.value = {
    modelId: _modelid,
    stepId,
    stepFormId,
    stepFormVersion,
    stepFormField,
    dataSourceType: _dataGroup,
    fileId: '',
    fileSheet: '',
    fileBeginArea: '',
    fileEndArea: '',
    resultValueType: 'all',
    filterParam: [
      {
        filterColumn: '',
        filterOperator: 'in',
        valueType: '1',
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
        filterFileSheet: '',
        filterFileSheetCell: '',
        filterSortNo: '',
        sheetList: []
      }
    ]
  };

  // 获取表单列表和字段列表
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData && flowNodeData.form && flowNodeData.form.formList) {
    const formArr = flowNodeData.form.formList;
    formList.value = [];
    formFieldList.value = [];

    for (const formItem of formArr) {
      if (formItem.defaultForm) {
        const fields = formItem.fields || [];
        for (const field of fields) {
          // 补 value：NSelect 取值字段是 valueField（默认 'value'），只写 key 会让
          // 所有选项取值都是 undefined、naive-ui 的 valOptMap 互相覆盖，
          // 表现为"选哪项都回显成最后一项"。保留 key 兼容既有按 key 的逻辑。
          formFieldList.value.push({ label: field.fieldName, key: field.fieldId, value: field.fieldId });
        }
        formList.value.push({ label: formItem.formName, key: formItem.formId, value: formItem.formId });
      }
    }
  }

  // 尝试加载已保存的配置
  const configKey = _modelid + stepId + stepFormId + stepFormVersion + stepFormField + _dataGroup;
  if (dataSourceColumnParamList && dataSourceColumnParamList[configKey]) {
    processDeSet.value = dataSourceColumnParamList[configKey];

    // 恢复步骤名称
    for (const param of processDeSet.value.filterParam) {
      if (param.valueType === '2' && param.filterStepId) {
        const stepItem = stepList.value.find((s: any) => s.key === param.filterStepId);
        if (stepItem) {
          param.filterStepIdName = stepItem.label;
        }
      }
    }
  }
}

/**
 * 获取目标Excel名称和sheet列表

 */
async function getTargetExcelName() {
  if (!processDeSet.value.fileId) return;

  // TODO: 调用API获取Excel名称和sheet列表
  // const excelId = getExcelId(processDeSet.value.fileId);
  // if (excelId !== '') {
  //   const rst = await getExcelNameAndSheetList(excelId);
  //   if (rst.success) {
  //     processDeSet.value.fileId = rst.data.name + '.' + excelId;
  //     const sheetListArr = rst.data.sheetList;
  //     if (sheetListArr && sheetListArr.length > 0) {
  //       sheetList.value = sheetListArr.map((name: string) => ({ key: name, label: name }));
  //     }
  //   }
  // }
}

/**
 * 获取筛选条件的Excel名称和sheet列表

 */
async function getFieldExcelName(e: any, valueType: string, val: string, idx: number) {
  if (e.keyCode == 16) return;

  // TODO: 调用API获取Excel名称和sheet列表
  // const excelId = getExcelId(val);
  // if (excelId !== '') {
  //   const rst = await getExcelNameAndSheetList(excelId);
  //   if (rst.success) {
  //     const data = rst.data;
  //     if (valueType === '4') {
  //       processDeSet.value.filterParam[idx].filterFileId = data.name + '.' + excelId;
  //     }
  //     const sheetListArr = data.sheetList;
  //     if (sheetListArr && sheetListArr.length > 0) {
  //       processDeSet.value.filterParam[idx].sheetList = sheetListArr.map((name: string) => ({ key: name, label: name }));
  //     }
  //   }
  // }
}

/**
 * 值类型变化时清空相关字段

 */
function handleChange(value: string, idx: number) {
  const dataSourceJson = processDeSet.value.filterParam[idx];
  if (!dataSourceJson) return;

  if (value === '1') {
    dataSourceJson.filterStepId = '';
    dataSourceJson.filterStepFormID = '';
    dataSourceJson.filterStepFormVersion = '';
    dataSourceJson.filterStepFormField = '';
    dataSourceJson.autoExpression = '';
    dataSourceJson.filterFileId = '';
    dataSourceJson.filterFileSheet = '';
    dataSourceJson.filterFileSheetCell = '';
    dataSourceJson.filterSortNo = '';
    dataSourceJson.filterStepIdName = '';
    dataSourceJson.filterStepFormIDName = '';
    dataSourceJson.filterStepFormFieldName = '';
  } else if (value === '2') {
    dataSourceJson.fixedVal = '';
    dataSourceJson.autoExpression = '';
    dataSourceJson.filterFileId = '';
    dataSourceJson.filterFileSheet = '';
    dataSourceJson.filterFileSheetCell = '';
    dataSourceJson.filterSortNo = '';
    dataSourceJson.filterStepIdName = '';
    dataSourceJson.filterStepFormIDName = '';
    dataSourceJson.filterStepFormFieldName = '';
  } else if (value === '3') {
    dataSourceJson.fixedVal = '';
    dataSourceJson.filterStepId = '';
    dataSourceJson.filterStepFormID = '';
    dataSourceJson.filterStepFormVersion = '';
    dataSourceJson.filterStepFormField = '';
    dataSourceJson.filterFileId = '';
    dataSourceJson.filterFileSheet = '';
    dataSourceJson.filterFileSheetCell = '';
    dataSourceJson.filterSortNo = '';
    dataSourceJson.filterStepIdName = '';
    dataSourceJson.filterStepFormIDName = '';
    dataSourceJson.filterStepFormFieldName = '';
  } else if (value === '4') {
    dataSourceJson.fixedVal = '';
    dataSourceJson.filterStepId = '';
    dataSourceJson.filterStepFormID = '';
    dataSourceJson.filterStepFormVersion = '';
    dataSourceJson.filterStepFormField = '';
    dataSourceJson.autoExpression = '';
    dataSourceJson.filterSortNo = '';
    dataSourceJson.filterStepIdName = '';
    dataSourceJson.filterStepFormIDName = '';
    dataSourceJson.filterStepFormFieldName = '';
  }
}

/**
 * 步骤变化

 */
function changeRouterStep(stepId: string, idx: number) {
  const stepItem = stepList.value.find((s: any) => s.key === stepId);
  if (stepItem) {
    processDeSet.value.filterParam[idx].filterStepIdName = stepItem.label;
  }

  const flowNodeData = allFlowNodeData.value[stepId];
  if (!flowNodeData) return;

  const formArr = flowNodeData.form?.formList;
  if (formArr && formArr.length > 0) {
    const formItem = formArr[0];
    processDeSet.value.filterParam[idx].filterStepFormID = formItem.formId;
    processDeSet.value.filterParam[idx].filterStepFormIDName = formItem.formName;
    processDeSet.value.filterParam[idx].filterStepFormVersion = formItem.formVersion;

    const fields = formItem.fields || [];
    formFieldList.value = fields.map((f: any) => ({ label: f.fieldName, key: f.fieldId, value: f.fieldId }));

    if (processDeSet.value.filterParam[idx].filterStepFormField === '') {
      if (fields.length > 0) {
        processDeSet.value.filterParam[idx].filterStepFormField = fields[0].fieldId;
        processDeSet.value.filterParam[idx].filterStepFormFieldName = fields[0].fieldName;
      }
    }
  }
}

/**
 * 表单变化

 */
function changeStepFormID(filterStepFormID: string, idx: number) {
  const formItem = formList.value.find((f: any) => f.key === filterStepFormID);
  if (formItem) {
    processDeSet.value.filterParam[idx].filterStepFormIDName = formItem.label;
  }
}

/**
 * 字段变化

 */
function changeStepFormField(filterStepFormField: string, idx: number) {
  const fieldItem = formFieldList.value.find((f: any) => f.key === filterStepFormField);
  if (fieldItem) {
    processDeSet.value.filterParam[idx].filterStepFormFieldName = fieldItem.label;
  }
}

/**
 * 复制筛选条件

 */
function copyStepRouter(idx: number) {
  const config = JSON.parse(JSON.stringify(processDeSet.value.filterParam[idx]));
  config.filterColumn = '';
  config.filterOperator = 'in';
  config.valueType = '1';
  config.fixedVal = '';
  config.filterStepId = '';
  config.filterStepFormID = '';
  config.filterStepFormVersion = '';
  config.filterStepFormField = '';
  config.autoExpression = '';
  config.filterFileId = '';
  config.filterFileSheet = '';
  config.filterFileSheetCell = '';
  config.filterSortNo = '';
  processDeSet.value.filterParam.push(config);
}

/**
 * 删除筛选条件

 */
function deleteStepRouter(idx: number) {
  processDeSet.value.filterParam.splice(idx, 1);
}

/**
 * 提交表单

 */
function handleSubmit() {
  const data = processDeSet.value;
  const arr = data.filterParam;

  const configKey =
    data.modelId + data.stepId + data.stepFormId + data.stepFormVersion + data.stepFormField + dataGroup.value;

  if (arr[0].filterColumn !== '') {
    // 构建文件名格式: fileId!sheet!beginArea:endArea!
    const name = `${data.fileId}!${data.fileSheet}!${data.fileBeginArea}:${data.fileEndArea}!`;

    // 构建条件对象
    const conditionObj: Record<string, string> = {};
    for (const item of arr) {
      const key = `${item.filterColumn}#${item.filterOperator}`;
      let value = conditionObj[key] || '';

      if (item.valueType === '1') {
        value = value ? `${value},${item.fixedVal}` : item.fixedVal;
      } else if (item.valueType === '2') {
        value = value
          ? `${value},${item.filterStepIdName}.${item.filterStepFormIDName}.${item.filterStepFormFieldName}`
          : `${item.filterStepIdName}.${item.filterStepFormIDName}.${item.filterStepFormFieldName}`;
      } else if (item.valueType === '3') {
        value = value ? `${value},${item.autoExpression}` : item.autoExpression;
      } else if (item.valueType === '4') {
        value = value
          ? `${value},${item.filterFileId}!${item.filterFileSheet}!${item.filterFileSheetCell}`
          : `${item.filterFileId}!${item.filterFileSheet}!${item.filterFileSheetCell}`;
      }

      conditionObj[key] = value;
    }

    // 构建条件字符串
    let conditionStr = '';
    for (const key in conditionObj) {
      if (conditionStr.length > 0) {
        conditionStr += ':';
      }
      conditionStr += `${key}[${conditionObj[key]}]`;
    }

    const resultValueType = `${data.resultValueType}!`;
    const conditionName = name + resultValueType + conditionStr;

    visible.value = false;
    emit('ok', conditionName, index.value, configKey, processDeSet.value, dataGroup.value);
  } else {
    const resultValueType = `!${data.resultValueType}`;
    const conditionName = `${data.fileId}!${data.fileSheet}!${data.fileBeginArea}:${data.fileEndArea}${resultValueType}`;

    visible.value = false;
    emit('ok', conditionName, index.value, configKey, processDeSet.value, dataGroup.value);
  }
}

/**
 * 取消关闭

 */
function handleCancel() {
  visible.value = false;
}

// 监听visible变化
watch(
  () => props.visible,
  val => {
    visible.value = val;
  }
);

watch(visible, val => {
  emit('update:visible', val);
});

// 暴露方法
defineExpose({
  show
});
</script>

<template>
  <NModal
    v-model:show="visible"
    title="Excel配置"
    width="75%"
    preset="card"
    :mask-closable="false"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NSpin :show="confirmLoading">
      <NForm label-placement="left" label-width="120">
        <!-- 数据文件配置 -->
        <NFormItem label="数据文件">
          <div style="flex: 1">
            <div style="margin-bottom: 12px">
              <NInput
                v-model:value="processDeSet.fileId"
                placeholder="输入文件ID"
                style="width: 235px"
                @blur="getTargetExcelName"
              />
              <span style="color: red; margin-left: 15px">*&nbsp;</span>
              sheet表：
              <NSelect
                v-model:value="processDeSet.fileSheet"
                placeholder="选择sheet表"
                style="width: 200px"
                :options="sheetList"
                filterable
                clearable
              />
              <span style="margin-left: 15px">定位取值区域:</span>
              <NInput v-model:value="processDeSet.fileBeginArea" placeholder="开始列,如:A2" style="width: 120px" />
              <span style="margin: 0 5px">:</span>
              <NInput v-model:value="processDeSet.fileEndArea" placeholder="结束列,如:B13" style="width: 120px" />
              <span style="margin-left: 15px">结果值类型:</span>
              <NSelect
                v-model:value="processDeSet.resultValueType"
                placeholder="结果值类型"
                style="width: 120px"
                :options="resultValueTypeList"
                filterable
              />
            </div>
          </div>
        </NFormItem>

        <!-- 筛选条件列表 -->
        <NFormItem v-for="(item, index) in processDeSet.filterParam" :key="index" label="筛选条件">
          <div style="flex: 1; padding: 12px; background: var(--hover-bg-color); border-radius: 4px">
            <NInput
              v-model:value="item.filterColumn"
              placeholder="请输入筛选列"
              style="width: 120px; margin-left: 15px"
            />
            <NSelect
              v-model:value="item.filterOperator"
              placeholder="选择操作符"
              style="width: 100px; margin-left: 15px"
              :options="filterOperatorList"
              filterable
            />
            <NSelect
              v-model:value="item.valueType"
              placeholder="选择值类型"
              style="width: 120px; margin-left: 15px; margin-right: 15px"
              :options="valTypeList"
              filterable
              @update:value="val => handleChange(val, index)"
            />

            <!-- 固定值 -->
            <NInput
              v-if="item.valueType === '1'"
              v-model:value="item.fixedVal"
              placeholder="输入固定值"
              style="width: 380px; margin-left: 15px"
            />

            <!-- 表单字段 -->
            <template v-if="item.valueType === '2'">
              <NSelect
                v-model:value="item.filterStepId"
                placeholder="选择业务步骤"
                style="width: 140px; margin-left: 15px"
                :options="stepList"
                filterable
                clearable
                @update:value="val => changeRouterStep(val, index)"
              />
              <NSelect
                v-model:value="item.filterStepFormID"
                placeholder="选择表单"
                style="width: 140px"
                :options="formList"
                filterable
                clearable
                @update:value="val => changeStepFormID(val, index)"
              />
              <NSelect
                v-model:value="item.filterStepFormField"
                placeholder="选择组件"
                style="width: 140px"
                :options="formFieldList"
                filterable
                clearable
                @update:value="val => changeStepFormField(val, index)"
              />
            </template>

            <!-- 自动表达式 -->
            <NInput
              v-if="item.valueType === '3'"
              v-model:value="item.autoExpression"
              placeholder="输入表达式"
              style="width: 380px; margin-left: 15px"
              readonly
            />

            <!-- 单元格数据 -->
            <template v-if="item.valueType === '4'">
              <span style="margin-left: 15px">定位文件:</span>
              <NInput
                v-model:value="item.filterFileId"
                placeholder="输入文件ID"
                style="width: 200px; margin-left: 15px"
                @blur="e => getFieldExcelName(e, '4', item.filterFileId, index)"
              />
              <span style="margin-left: 15px; color: red">*&nbsp;</span>
              sheet表：
              <NSelect
                v-model:value="item.filterFileSheet"
                placeholder="选择sheet表"
                style="width: 200px; margin-right: 15px"
                :options="item.sheetList"
                filterable
                clearable
              />
              <span style="margin-left: 15px">单元格:</span>
              <NInput
                v-model:value="item.filterFileSheetCell"
                placeholder="输入取值区域"
                style="width: 120px; margin-left: 15px"
              />
            </template>

            <!-- 添加/删除按钮 -->
            <span
              style="margin-left: 5px; cursor: pointer; color: #18a058; font-size: 18px; vertical-align: middle"
              role="button"
              tabindex="0"
              @click="copyStepRouter(index)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              +
            </span>
            <span
              v-if="processDeSet.filterParam.length > 1"
              style="margin-left: 5px; cursor: pointer; color: red; font-size: 18px; vertical-align: middle"
              @click="deleteStepRouter(index)"
            >
              -
            </span>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>

<style scoped></style>

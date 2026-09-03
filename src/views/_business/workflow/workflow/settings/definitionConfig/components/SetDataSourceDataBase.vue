<script setup lang="ts">
/**
 * SetDataSourceDataBase - 数据库连接配置弹窗
 *
 * 功能：
 * 1. 选择业务及步骤 - 业务选择器、步骤下拉
 * 2. 选择取值组件 - 多选表单字段
 * 3. 选择结果类型 - 全部/最新/最大/最小/求和
 * 4. 取值组件与子表单列对应关系
 * 5. 设置筛选条件
 */
import { defineOptions } from 'vue';
import { ref, reactive, watch } from 'vue';
import { AddCircleOutline, PlayCircleOutline } from '@vicons/ionicons5';
import {
  NModal,
  NSpin,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NRadioGroup,
  NRadio,
  NButton,
  NIcon,
  useMessage
} from 'naive-ui';
;

defineOptions({ name: 'SetDataSourceDataBase' });

const message = useMessage();

// ==================== Props定义 ====================

interface ProcessStep {
  stepId: string;
  stepName: string;
  formList: any[];
}

interface ConditionItem {
  fieldId: string;
  operator: string;
  valType: string;
  val1: string;
  val2: string;
  stepId1?: string;
  form1?: string;
  formFieldId1?: string;
  stepId2?: string;
  form2?: string;
  formFieldId2?: string;
  showBetweenFlag?: boolean;
  formList1?: any[];
  formFields1?: any[];
  formList2?: any[];
  formFields2?: any[];
}

interface Props {
  visible?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', value: any, index: number, dataGroup: string, processName: string): void;
}>();

// ==================== 状态定义 ====================

const visible = ref(false);
const confirmLoading = ref(false);
const formRef = ref<any>(null);

// 业务选择
const processId = ref('');
const processName = ref('');

// 步骤相关
const processStepId = ref<string | undefined>(undefined);
const processStepList = ref<any[]>([]);
const processStepJson = ref<Record<string, any>>({});
const curFlowStepList = ref<any[]>([]);
const curFlowStepFormList = ref<Record<string, any>>({});

// 表单字段
const processFormFields = ref<any[]>([]);
const processFormValueFields = ref<any[]>([]);

// 取值组件
const valueFormList = ref<any[]>([]);
const multipleMode = ref('');

// 结果类型
const resultType = ref('all');

// 筛选条件
const conditionList = ref<ConditionItem[]>([]);

// 子表单列对应关系
const valueFormRelationList = ref<any[]>([]);
const dynamicColumns = ref<any[]>([]);

// 字段类型
const fieldType = ref('');

// 数据组
const dataGroup = ref('');

// 当前索引
const currentIndex = ref(-1);

// 值类型列表（排除"无"）
const valueTypes = ref([
  { label: '固定值', value: 'fixedVal' },
  { label: '指定单元格', value: 'cellVal' },
  { label: '指定表单组件', value: 'formComponent' }
]);

// 运算符列表
const operators = ref([
  { label: '大于', value: 'GT' },
  { label: '大于等于', value: 'GE' },
  { label: '小于', value: 'LT' },
  { label: '小于等于', value: 'LE' },
  { label: '等于', value: 'EQ' },
  { label: '不等于', value: 'NE' },
  { label: '介于', value: 'BETWEEN' }
]);

// ==================== 方法定义 ====================

/**
 * 打开弹窗

 */
async function add(
  dataBaseJsonObj: any,
  index: number,
  dataGroupParam: string,
  curFlowStepInfoList: ProcessStep[],
  valFlowId: string,
  fieldTypeParam: string,
  dynamicColumnsParam: any[]
) {
  visible.value = true;
  confirmLoading.value = false;
  clearConfig();
  
  if (fieldTypeParam === 'dynamic') {
    multipleMode.value = 'multiple';
  }
  
  dynamicColumns.value = dynamicColumnsParam || [];
  fieldType.value = fieldTypeParam;
  dataGroup.value = dataGroupParam;
  currentIndex.value = index;
  
  // 构建步骤列表
  for (const curStep of curFlowStepInfoList) {
    curFlowStepList.value.push({ key: curStep.stepId, label: curStep.stepName });
    curFlowStepFormList.value[curStep.stepId] = curStep.formList;
  }
  
  if (dataBaseJsonObj) {
    processId.value = dataBaseJsonObj.procId || '';
    processName.value = dataBaseJsonObj.procName || '';
    processStepId.value = dataBaseJsonObj.stepId;
    valueFormList.value = dataBaseJsonObj.valueFormList || [];
    conditionList.value = dataBaseJsonObj.conditionList || [];
    resultType.value = dataBaseJsonObj.resultType || 'all';
    valueFormRelationList.value = dataBaseJsonObj.valueFormRelationList || [];
  }
}

/**
 * 清除配置

 */
function clearConfig() {
  processId.value = '';
  processName.value = '';
  processStepId.value = undefined;
  processStepList.value = [];
  processStepJson.value = {};
  processFormFields.value = [];
  formId.value = '';
  formVersion.value = '';
  valueFormList.value = [];
  conditionList.value = [];
  resultType.value = 'all';
  multipleMode.value = '';
  dynamicColumns.value = [];
}

// 表单ID和版本
const formId = ref('');
const formVersion = ref('');

/**
 * 选择业务

 */
function changeFlowModel() {
  // TODO: 打开FlowModal选择业务
  message.info('请在父组件中实现业务选择');
}

/**
 * 获取业务步骤和表单列表

 */
async function getProcStepAndFormList() {
  // TODO: 调用API获取业务步骤和表单列表
  // const rst = await getProcStepAndFormList(modelId);
  // if (rst.code == "0") {
  //   const dataList = rst.data;
  //   for (const item of dataList) {
  //     const stepId = item.stepId;
  //     processStepList.value.push({ key: stepId, label: item.stepName });
  //     processStepJson.value[stepId] = item;
  //   }
  // }
}

/**
 * 获取表单字段数据

 */
async function getFormFieldData(formIdParam: string, formVersionParam: string) {
  const formFields: any[] = [];
  // TODO: 调用API获取表单字段
  // const rst = await getFormFields(formIdParam, formVersionParam);
  // if (rst.code == "0") {
  //   for (const f of rst.data) {
  //     const fieldTypeVal = f.fieldType;
  //     const parentId = f.parentId;
  //     if (fieldTypeVal !== 'dynamic') {
  //       if (parentId !== "") {
  //         formFields.push({ key: f.fieldId + "." + fieldTypeVal + "." + parentId, label: f.fieldName });
  //       } else {
  //         formFields.push({ key: f.fieldId + "." + fieldTypeVal, label: f.fieldName });
  //       }
  //     }
  //   }
  // }
  return formFields;
}

/**
 * 获取取值组件字段列表

 */
function getProcessFormValueFields() {
  processFormValueFields.value = [];
  if (multipleMode.value === 'multiple' || fieldType.value === 'dynamicChild') {
    processFormValueFields.value = JSON.parse(JSON.stringify(processFormFields.value));
  } else {
    for (const f of processFormFields.value) {
      const keyArr = f.key.split(".");
      if (keyArr.length < 3) {
        processFormValueFields.value.push({ key: f.key, label: f.label });
      }
    }
  }
}

/**
 * 步骤变化

 */
async function changeStepId() {
  processFormFields.value = [];
  const stepObj = processStepJson.value[processStepId.value];
  if (stepObj) {
    formId.value = stepObj.formId;
    formVersion.value = stepObj.formVersion;
    processFormFields.value = await getFormFieldData(formId.value, formVersion.value);
    getProcessFormValueFields();
  }
}

/**
 * 取值组件变化

 */
function changeValueFormList() {
  if (valueFormList.value.length === 0) {
    getProcessFormValueFields();
  }
  
  if (Array.isArray(valueFormList.value)) {
    const valueFormRelationObj: Record<string, string> = {};
    valueFormRelationList.value.forEach(f => {
      valueFormRelationObj[f.key] = f.valKey;
    });
    valueFormRelationList.value = [];
    valueFormList.value.forEach(field => {
      processFormValueFields.value.forEach(f => {
        if (field === f.key) {
          const _val = valueFormRelationObj[field];
          valueFormRelationList.value.push({ key: field, label: f.label, valKey: _val });
        }
      });
    });
  }
}

/**
 * 添加筛选条件

 */
function addCondition() {
  if (!conditionList.value) {
    conditionList.value = [];
  }
  conditionList.value.push({
    fieldId: undefined,
    operator: 'EQ',
    valType: 'fixedVal',
    val1: '',
    val2: '',
    showBetweenFlag: true,
    formList1: [],
    formFields1: []
  });
}

/**
 * 删除筛选条件

 */
function deleteCondition(index: number) {
  conditionList.value.splice(index, 1);
}

/**
 * 提交表单

 */
function handleSubmit() {
  const dataBaseJson: Record<string, any> = {};
  dataBaseJson.modelId = '';
  dataBaseJson.procId = processId.value;
  dataBaseJson.procName = processName.value;
  dataBaseJson.stepId = processStepId.value;
  dataBaseJson.stepFormId = formId.value;
  dataBaseJson.stepFormVersion = formVersion.value;
  
  if (!Array.isArray(valueFormList.value)) {
    const valueForms: any[] = [];
    valueForms.push(valueFormList.value);
    dataBaseJson.valueFormList = valueForms;
  } else {
    dataBaseJson.valueFormList = valueFormList.value;
  }
  
  dataBaseJson.conditionList = conditionList.value;
  dataBaseJson.resultType = resultType.value;
  dataBaseJson.dataType = dataGroup.value;
  dataBaseJson.valueFormRelationList = valueFormRelationList.value;
  
  visible.value = false;
  emit('ok', dataBaseJson, currentIndex.value, dataGroup.value, processName.value);
}

/**
 * 取消关闭

 */
function handleCancel() {
  visible.value = false;
}

// 监听visible变化
watch(() => props.visible, (val) => {
  visible.value = val;
});

watch(visible, (val) => {
  emit('update:visible', val);
});

// 暴露方法
defineExpose({
  add
});
</script>

<template>
  <NModal
    v-model:show="visible"
    title="设置数据库"
    :width="1140"
    preset="card"
    :confirm-loading="confirmLoading"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
    positive-text="确定"
    negative-text="取消"
  >
    <NSpin :show="confirmLoading">
      <NForm label-placement="left" label-width="120">
        <!-- 选择业务及步骤 -->
        <NFormItem label="选择业务及步骤">
          <div style="flex: 1">
            <div style="margin-bottom: 12px; margin-left: 20px;">
              <span style="color: red; margin-right: 4px;">*</span>
              选择业务：
              <NInput
                v-model:value="processName"
                readonly
                placeholder="选择业务"
                style="width: 270px; margin-left: 5px"
              >
                <template #prefix>
                  <NIcon :component="PlayCircleOutline" aria-hidden="true" />
                </template>
                <template #suffix>
                  <NIcon
                    :component="AddCircleOutline"
                    style="cursor: pointer"
                    @click="changeFlowModel" aria-hidden="true"
                  />
                </template>
              </NInput>
            </div>
            <div style="margin-left: 20px;">
              <span style="color: red; margin-right: 4px;">*</span>
              选择步骤：
              <NSelect
                v-model:value="processStepId"
                placeholder="选择步骤"
                style="width: 290px"
                :options="processStepList"
                filterable
                clearable
                @update:value="changeStepId"
              />
            </div>
          </div>
        </NFormItem>

        <!-- 选择取值组件 -->
        <NFormItem label="选择取值组件">
          <div style="margin-left: 20px; width: 100%;">
            <span style="color: red; margin-right: 4px;">*</span>
            取值组件：
            <NSelect
              v-model:value="valueFormList"
              placeholder="选择取值范围"
              style="width: 650px"
              :options="processFormValueFields"
              filterable
              multiple
              clearable
              @update:value="changeValueFormList"
            />
          </div>
        </NFormItem>

        <!-- 选择结果类型 -->
        <NFormItem label="选择结果类型">
          <div style="margin-left: 20px; width: 100%;">
            <span style="color: red; margin-right: 4px;">*</span>
            结果类型：
            <NSelect
              v-model:value="resultType"
              placeholder="选择结果类型"
              style="width: 650px"
              filterable
            >
              <NSelect.Option value="all" label="全部" />
              <NSelect.Option value="new" label="最新" />
              <NSelect.Option value="max" label="最大" />
              <NSelect.Option value="min" label="最小" />
              <NSelect.Option value="sum" label="求和" />
            </NSelect>
          </div>
        </NFormItem>

        <!-- 取值组件与子表单列对应关系 -->
        <NFormItem
          label="取值组件与子表单列对应关系"
          v-if="multipleMode === 'multiple'"
        >
          <div style="margin-left: 20px; width: 100%;">
            <div
              v-for="item in valueFormRelationList"
              :key="item.key"
              style="margin-bottom: 8px;"
            >
              <span style="color: red; margin-right: 4px;">*</span>
              {{ item.label }} => 对应子表单列
              <NSelect
                v-model:value="item.valKey"
                placeholder="选择子表单列"
                style="width: 150px"
                :options="dynamicColumns"
                filterable
                clearable
              />
            </div>
          </div>
        </NFormItem>

        <!-- 设置筛选条件 -->
        <NFormItem label="设置筛选条件">
          <div style="margin-left: 20px; width: 100%;">
            <NButton
              type="primary"
              size="small"
              ghost
              @click="addCondition"
              style="margin-bottom: 8px;"
            >
              <template #icon>
                <NIcon :component="AddCircleOutline" aria-hidden="true" />
              </template>
              添加条件
            </NButton>
            
            <div
              v-for="(item, index) in conditionList"
              :key="index"
              style="margin-bottom: 12px; padding: 12px; background: var(--hover-bg-color); border-radius: 4px;"
            >
              <span style="color: red; margin-right: 4px;">*</span>
              条件{{ index + 1 }}：
              
              <NSelect
                v-model:value="item.fieldId"
                placeholder="选择组件"
                style="width: 150px"
                :options="processFormFields"
                filterable
                clearable
              />
              
              <NSelect
                v-model:value="item.operator"
                placeholder="选择运算符"
                style="width: 120px; margin-left: 8px"
                :options="operators"
                filterable
                clearable
              />
              
              <NSelect
                v-model:value="item.valType"
                placeholder="选择值类型"
                style="width: 120px; margin-left: 8px"
                :options="valueTypes"
                filterable
                clearable
              />
              
              <!-- 固定值输入 -->
              <NInput
                v-if="item.valType === 'fixedVal'"
                v-model:value="item.val1"
                placeholder="输入值"
                style="width: 200px; margin-left: 8px"
              />
              
              <!-- 介于条件 -->
              <template v-if="item.operator === 'BETWEEN' && item.showBetweenFlag">
                <span style="margin-left: 8px;">值1：</span>
                <NInput
                  v-if="item.valType === 'fixedVal'"
                  v-model:value="item.val1"
                  placeholder="输入值1"
                  style="width: 150px"
                />
                <span style="margin-left: 8px;">与 值2：</span>
                <NInput
                  v-if="item.valType === 'fixedVal'"
                  v-model:value="item.val2"
                  placeholder="输入值2"
                  style="width: 150px"
                />
                <span>之间</span>
              </template>
              
              <!-- 删除按钮 -->
              <NButton
                type="error"
                size="small"
                quaternary
                style="margin-left: 8px;"
                @click="deleteCondition(index)"
              >
                <template #icon>
                  <NIcon :component="RemoveCircleOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>

<style scoped>
</style>

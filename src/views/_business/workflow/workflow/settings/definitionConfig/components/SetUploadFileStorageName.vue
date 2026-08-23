<script setup lang="ts">
/**
 * SetUploadFileStorageName - 文件存储标签配置弹窗
 *
 * 功能：
 * 1. 选择标签类型 - 固定值标签/组件标签
 * 2. 选择步骤/表单/组件 - 当选择组件标签时
 * 3. 插入标签 - 将标签添加到列表
 * 4. 附件标签列表 - 显示已添加的标签，支持删除
 */
import { defineOptions } from 'vue';
import { ref, reactive, watch } from 'vue';
import {
  NModal,
  NSpin,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NTag,
  useMessage
} from 'naive-ui';

defineOptions({ name: 'SetUploadFileStorageName' });

const message = useMessage();

// ==================== Props定义 ====================

interface Props {
  visible?: boolean;
}

interface TagItem {
  key: string;
  value: string;
}

interface FlowStep {
  stepId: string;
  stepName: string;
  formList: any[];
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', value: { name: string; config: TagItem[] }, index: number, dataGroup: string): void;
}>();

// ==================== 状态定义 ====================

const visible = ref(false);
const confirmLoading = ref(false);

// 标题
const title = ref('');

// 标签类型
const valType = ref('fixedVal');

// 固定值
const fixedVal = ref('');

// 步骤/表单/组件选择
const step = ref<string | undefined>(undefined);
const form = ref<string | undefined>(undefined);
const field = ref<string | undefined>(undefined);

// 下拉选项
const curFlowStepList = ref<any[]>([]);
const formList = ref<any[]>([]);
const formFieldList = ref<any[]>([]);
const curFlowStepFormList = ref<Record<string, any[]>>({});

// 标签列表
const attachNameList = ref<TagItem[]>([]);

// 索引和数据组
const index = ref('');
const dataGroup = ref('');
const selectChildTableFlag = ref(false);
const stepFormKey = ref('');

// ==================== 方法定义 ====================

/**
 * 打开弹窗

 */
function add(
  curFlowStepInfoList: FlowStep[],
  dataList: TagItem[],
  idx: number,
  dataGroupParam: string,
  selectChildTableFlagParam: boolean,
  stepFormKeyParam: string
) {
  visible.value = true;
  clearConfig();
  index.value = idx;
  dataGroup.value = dataGroupParam;
  selectChildTableFlag.value = selectChildTableFlagParam;
  stepFormKey.value = stepFormKeyParam;
  
  if (dataGroupParam === 'storageTag') {
    title.value = '设置附件存储标签';
  } else {
    title.value = '设置附件默认值标签';
  }
  
  for (const curStep of curFlowStepInfoList) {
    curFlowStepList.value.push({ key: curStep.stepId, label: curStep.stepName });
    curFlowStepFormList.value[curStep.stepId] = curStep.formList;
  }
  
  if (dataList && dataList.length > 0) {
    attachNameList.value = dataList;
  }
}

/**
 * 清除配置

 */
function clearConfig() {
  valType.value = 'fixedVal';
  fixedVal.value = '';
  step.value = undefined;
  form.value = undefined;
  field.value = undefined;
  curFlowStepList.value = [];
  formList.value = [];
  formFieldList.value = [];
  curFlowStepFormList.value = {};
  attachNameList.value = [];
  index.value = '';
  dataGroup.value = '';
  selectChildTableFlag.value = false;
  stepFormKey.value = '';
}

/**
 * 步骤变化

 * 【修复】展示该步骤下所有表单（原代码仅过滤 defaultForm=true）
 */
function changeStep1() {
  formList.value = [];
  form.value = undefined;
  field.value = undefined;
  formFieldList.value = [];

  const stepFormList = curFlowStepFormList.value[step.value?.toString() || ''];
  if (Array.isArray(stepFormList)) {
    for (const f of stepFormList) {
      if (!f || f.formId == null || f.formId === '') continue;
      const formKey = f.formId + '.' + f.formVersion;
      formList.value.push({ key: formKey, label: f.formName });
    }
  }
}

/**
 * 表单变化

 */
function changeStepForm1() {
  formFieldList.value = [];
  field.value = undefined;
  
  const stepFormList = curFlowStepFormList.value[step.value?.toString() || ''];
  if (stepFormList) {
    for (const f of stepFormList) {
      const formKey = f.formId + '.' + f.formVersion;
      if (formKey === form.value) {
        const fields = f.fields || [];
        for (const fieldItem of fields) {
          const fieldType = fieldItem.fieldType;
          if (fieldType !== 'dynamic') {
            const parentId = fieldItem.parentId;
            const stepFormKeyTemp = step.value + '.' + f.formId + '.' + f.formVersion;
            
            if (selectChildTableFlag.value && stepFormKey.value === stepFormKeyTemp) {
              if (parentId === '') {
                formFieldList.value.push({ key: fieldItem.fieldId, label: fieldItem.fieldName });
              } else {
                formFieldList.value.push({ key: fieldItem.fieldId + '.' + parentId, label: fieldItem.fieldName });
              }
            } else {
              if (parentId === '') {
                formFieldList.value.push({ key: fieldItem.fieldId, label: fieldItem.fieldName });
              }
            }
          }
        }
      }
    }
  }
}

/**
 * 删除标签

 */
function deleteItem(index: number) {
  attachNameList.value.splice(index, 1);
}

/**
 * 插入标签

 */
function insertValue() {
  if (attachNameList.value.length >= 10) {
    message.error('标签最多可设置10个标签');
    return;
  }
  
  if (valType.value === 'formComponent') {
    if (!field.value) {
      message.error('请选择表单组件');
      return;
    }
    
    // 获取步骤标签
    const stepItem = curFlowStepList.value.find(s => s.key === step.value);
    const stepLabel = stepItem?.label || '';
    
    // 获取表单标签
    const formItem = formList.value.find(f => f.key === form.value);
    const formLabel = formItem?.label || '';
    
    // 获取字段标签
    const fieldItem = formFieldList.value.find(f => f.key === field.value);
    const fieldLabel = fieldItem?.label || '';
    
    const stepFieldName = stepLabel + '.' + formLabel + '.' + fieldLabel;
    const stepFieldKey = step.value + '.' + form.value + '.' + field.value;
    
    attachNameList.value.push({ key: stepFieldKey, value: stepFieldName });
    
    step.value = undefined;
    form.value = undefined;
    field.value = undefined;
    formList.value = [];
    formFieldList.value = [];
  } else {
    if (!fixedVal.value) {
      message.error('请输入固定值标签');
      return;
    }
    
    attachNameList.value.push({ key: 'fixedVal', value: fixedVal.value });
    fixedVal.value = '';
  }
}

/**
 * 提交表单

 */
function handleSubmit() {
  let tagName = '';
  attachNameList.value.forEach(f => {
    if (tagName.length > 0) {
      tagName += '、';
    }
    tagName += f.value;
  });
  
  const dataJson = {
    name: tagName,
    config: attachNameList.value
  };
  
  visible.value = false;
  emit('ok', dataJson, index.value, dataGroup.value);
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
    :title="title"
    :width="840"
    preset="card"
    :confirm-loading="confirmLoading"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
    positive-text="确定"
    negative-text="取消"
  >
    <NSpin :show="confirmLoading">
      <NForm label-placement="left" label-width="120">
        <!-- 插入标签 -->
        <NFormItem label="插入标签">
          <div style="flex: 1; margin-left: 20px;">
            <div style="margin-top: 10px;">
              <NSelect
                v-model:value="valType"
                placeholder="选择标签类型"
                style="width: 120px"
                filterable
              >
                <NSelect.Option value="fixedVal" label="固定值标签" />
                <NSelect.Option value="formComponent" label="组件标签" />
              </NSelect>
              
              <!-- 组件标签选择 -->
              <template v-if="valType === 'formComponent'">
                <NSelect
                  v-model:value="step"
                  placeholder="选择步骤"
                  style="width: 120px; margin-left: 5px"
                  label-field="label"
                  value-field="key"
                  :options="curFlowStepList"
                  filterable
                  clearable
                  @update:value="changeStep1"
                />
                <NSelect
                  v-model:value="form"
                  placeholder="选择表单"
                  style="width: 120px"
                  label-field="label"
                  value-field="key"
                  :options="formList"
                  filterable
                  clearable
                  @update:value="changeStepForm1"
                />
                <NSelect
                  v-model:value="field"
                  placeholder="选择组件"
                  style="width: 150px"
                  label-field="label"
                  value-field="key"
                  :options="formFieldList"
                  filterable
                  clearable
                />
              </template>
              
              <!-- 固定值标签输入 -->
              <template v-else>
                <NInput
                  v-model:value="fixedVal"
                  placeholder="输入固定值标签"
                  style="width: 390px; margin-left: 5px"
                />
              </template>
              
              <NButton type="primary" style="margin-left: 5px" @click="insertValue">
                插入
              </NButton>
            </div>
          </div>
        </NFormItem>

        <!-- 附件标签列表 -->
        <NFormItem label="附件标签（最多10个标签）">
          <div style="flex: 1; margin-left: 20px;">
            <div style="color: #999; margin-bottom: 10px;">
              标签分固定值标签和表单组件标签。由[]包含的表示表单组件标签，其余是固定值标签
            </div>
            <div>
              <NTag
                v-for="(item, index) in attachNameList"
                :key="item.value + index"
                closable
                style="margin-right: 8px; margin-bottom: 8px;"
                @close="deleteItem(index)"
              >
                {{ item.key === 'fixedVal' ? item.value : '[' + item.value + ']' }}
              </NTag>
            </div>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>

<style scoped>
</style>

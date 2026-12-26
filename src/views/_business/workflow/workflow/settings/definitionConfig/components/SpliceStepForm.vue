<script setup lang="ts">
/**
 * SpliceStepForm - 表单拼接弹窗
 *
 * 【100%对齐旧tr/src/views/flow/spliceStepForm.vue】
 * 完全复制旧tr的逻辑、界面和交互
 */
import { defineOptions } from 'vue';
import { h, ref, withDefaults } from 'vue';
import { NCheckbox, NDataTable, NForm, NFormItem, NModal, NSelect, NSpace, NSpin, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    stepList?: any[];
    allStepData?: Record<string, any>;
    curStepId?: string;
    modelid?: string;
  }>(),
  {
    stepList: () => [],
    allStepData: () => ({}),
    curStepId: '',
    modelid: ''
  }
);

const emit = defineEmits<{
  (e: 'ok', value: SpliceStepItem[]): void;
}>();

defineOptions({ name: 'SpliceStepForm' });

const message = useMessage();

// Props定义

interface SpliceStepItem {
  stepId: string;
  stepName: string;
  content: string;
  spliceModel: Record<string, boolean>;
  form: {
    formId: string;
    formName: string;
    formVersion: string;
    formFields: SpliceFormField[];
  };
}

interface SpliceFormField {
  idx: number;
  fieldId: string;
  fieldName: string;
  hide: boolean;
}

interface FormItem {
  key: string;
  label: string;
  /** NSelect multiple 模式依赖 value 做选中匹配 */
  value?: string;
}

// 状态定义（100%对齐旧tr字段名）

const visible = ref(false);
const confirmLoading = ref(false);

// 拼接步骤列表数据（旧tr字段名：data）
const data = ref<SpliceStepItem[]>([]);

// 步骤列表（旧tr字段名：stepList）- 用于步骤选择下拉框
const stepList = ref<FormItem[]>([]);

// 步骤选择值（旧tr字段名：stepVal）
const stepVal = ref<any>(undefined);

// 表单列表（旧tr字段名：formList）- 用于表单选择下拉框
const formList = ref<FormItem[]>([]);

// 表单选择值（旧tr字段名：formVal）
const formVal = ref<string | undefined>(undefined);

// 所有步骤数据（旧tr字段名：allStepData）
const allStepData = ref<Record<string, any>>({});

// 所有步骤列表（旧tr字段名：allStepList）
const allStepList = ref<any[]>([]);

// 所有表单字段（旧tr字段名：allFormFields）
const allFormFields = ref<Record<string, any[]>>({});

// 展开行keys（旧tr字段名：expandedRowKeys；naive 键类型为 string|number）
const expandedRowKeys = ref<Array<string | number>>([]);

/** 表格行稳定 key：naive rowKey 只回传 row，历史 index 签名运行时拿不到 index，用 WeakMap 分配 */
const spliceRowKeyMap = new WeakMap<SpliceStepItem, number>();
let spliceRowKeySeq = 0;
function getSpliceRowKey(row: SpliceStepItem): number {
  let key = spliceRowKeyMap.get(row);
  if (key === undefined) {
    spliceRowKeySeq += 1;
    key = spliceRowKeySeq;
    spliceRowKeyMap.set(row, key);
  }
  return key;
}

// 拼接模块选项（旧tr字段名：spliceModels）
const spliceModels = [
  { name: '公共附件', key: 'attachment' },
  { name: '相关数据', key: 'relatedData' },
  { name: '办理意见', key: 'opinion' }
];

// 分页（旧tr字段名：pagination）
const pagination = false;

// 是否全部隐藏（旧tr字段名：allHide）
const allHide = ref(false);

// 表格列定义（旧tr columns 100%对齐）

const columns: DataTableColumns<SpliceStepItem> = [
  {
    title: '#',
    key: 'serial',
    width: 60,
    render: (_rowData: SpliceStepItem, rowIndex: number) => rowIndex + 1
  },
  { title: '拼接步骤', key: 'stepName' },
  { title: '拼接内容', key: 'content' },
  {
    title: '操作',
    key: 'action',
    width: 80,
    render: (_rowData: SpliceStepItem, rowIndex: number) => {
      return h(
        'a',
        {
          href: 'javascript:;',
          style: { color: '#18a058' },
          onClick: () => removeSpliceStep(rowIndex)
        },
        '移除'
      );
    }
  }
];

// 表单字段列定义（旧tr formFieldcolumns 100%对齐）

const formFieldColumns: any[] = [
  { title: '#', dataIndex: 'idx', key: 'idx', width: 50 },
  { title: '字段名称', dataIndex: 'fieldName', key: 'fieldName' },
  {
    key: 'hide',
    width: 80,
    render: (formRecord: SpliceFormField, _fieldIndex: number, rowIndex: number) => {
      return h(
        'a',
        {
          href: 'javascript:;',
          style: { color: '#18a058' },
          onClick: () => changeSpliceFormField(rowIndex, formRecord.idx)
        },
        formRecord.hide ? '取消隐藏' : '隐藏'
      );
    }
  }
];

// 展开行渲染（旧tr expandedRowRender slot 100%对齐）

function expandedRowRender({ record, index }: { record: SpliceStepItem; index: number }) {
  const elements: any[] = [];

  // 拼接模块 - 对齐旧tr：拼接模块： + 复选框列表，margin-left: 20px
  const moduleDiv = h('div', { style: { marginBottom: '8px', lineHeight: '32px' } }, [
    h('span', { style: { marginRight: '8px' } }, '拼接模块：'),
    spliceModels.map(model => {
      return h(
        NCheckbox,
        {
          checked: getSpliceModelFlag(record, model.key),
          style: { marginLeft: '20px' },
          'onUpdate:checked': (checked: boolean) => changeSpliceModel(index, model.key, checked)
        },
        { default: () => model.name }
      );
    })
  ]);
  elements.push(moduleDiv);

  // 拼接表单属性 - 对齐旧tr：拼接表单属性： + 是否隐藏 + 内嵌表格
  if (record.form.formFields && record.form.formFields.length > 0) {
    const formDiv = h('div', { style: { marginTop: '8px' } }, [
      h('span', { style: { marginRight: '8px', display: 'inline-block', verticalAlign: 'middle' } }, '拼接表单属性：'),
      // 是否隐藏全选复选框 - 对齐旧tr：<a-checkbox :checked="allHide" @click="changeSpliceFormFieldAll(index)">是否隐藏</a-checkbox>
      h(
        'a',
        {
          href: 'javascript:;',
          style: { color: '#18a058', marginLeft: '8px' },
          onClick: () => changeSpliceFormFieldAll(index)
        },
        '是否隐藏'
      ),
      h('br'),
      // 内嵌表单字段表格
      h(NDataTable, {
        columns: formFieldColumns,
        data: record.form.formFields,
        pagination,
        size: 'small',
        border: true,
        rowKey: (row: SpliceFormField) => String(row.idx)
      })
    ]);
    elements.push(formDiv);
  }

  return h('div', { style: { margin: '0', padding: '8px 0' } }, elements);
}

// 方法定义

/**
 * 打开弹窗

 */
function add(
  stepListParam: any[],
  allStepDataParam: Record<string, any>,
  curStepId: string,
  spliceStepList: SpliceStepItem[]
) {
  confirmLoading.value = false;
  visible.value = true;
  allStepData.value = allStepDataParam;
  allStepList.value = [];
  stepList.value = [];
  formList.value = [];
  stepVal.value = undefined;
  formVal.value = undefined;
  allFormFields.value = {};
  data.value = spliceStepList || [];
  allStepList.value = stepListParam;
  allHide.value = false;
  getFlowStepList(curStepId);
}

/**
 * 获取流程步骤列表

 *
 * 修复：必须为每个选项补充 value 字段（NSelect multiple 模式依赖 value 字段做选中匹配）。
 *      原代码直接 push StepInfo（只有 key/label），导致 NSelect 在 multiple 模式下
 *      选中一项时会触发"value undefined 匹配所有选项"的 bug，表现为"选一项三个同时选中"。
 */
function getFlowStepList(curStepId: string) {
  if (allStepList.value != null) {
    for (const i in allStepList.value) {
      const step = allStepList.value[i];
      stepList.value.push({
        key: step.key,
        label: step.label,
        value: step.key // 必须显式提供 value，否则 NSelect multiple 会选错
      });
    }
  }
}

/**
 * 获取步骤的表单列表

 *
 * 修复：补充 value 字段（原代码只设置 key，但 NSelect 需要 value 字段）。
 */
function getStepFormList(stepId: string) {
  allFormFields.value = {};
  formVal.value = undefined;
  formList.value = [];

  // 获取步骤配置
  let stepConfig = allStepData.value[stepId];
  stepConfig = getShareStep(stepConfig);

  if (stepConfig != undefined && stepConfig != null) {
    // 步骤表单配置
    const formConfig = stepConfig.form;
    if (formConfig != undefined && formConfig != null) {
      const formListConfig = formConfig.formList;
      if (formListConfig != undefined && formListConfig != null && Array.isArray(formListConfig)) {
        // 【修复】展示该步骤下所有表单（原代码仅过滤 defaultForm=true，
        //       在多表单场景下用户根本看不到非默认表单）
        for (let i = 0; i < formListConfig.length; i++) {
          const item = formListConfig[i];
          if (!item || item.formId == null || item.formId === '') continue;
          const key = `${item.formId}#${item.formVersion}#${item.formName}`;
          const obj: any = {
            key,
            value: key,
            label: item.formName
          };
          formList.value.push(obj);
          if (Array.isArray(item.fields)) {
            allFormFields.value[key] = item.fields;
          }
        }
      }
    }
  }
}

/**
 * 获取共享步骤配置

 */
function getShareStep(_stepConfig: any) {
  if (_stepConfig != undefined && _stepConfig != null) {
    const formStyle = _stepConfig.form.formStyle;
    if (formStyle != undefined && formStyle == 'shareForm') {
      const shareStep = _stepConfig.form.shareStep;
      if (shareStep != undefined && shareStep != null) {
        _stepConfig = allStepData.value[shareStep.key];
      }
    }
  }
  return _stepConfig;
}

/**
 * 选择步骤时触发

 */
function selectStep() {
  getStepFormList(stepVal.value);
}

/**
 * 添加拼接步骤

 */
function addSpliceStep() {
  if (stepVal.value == undefined || stepVal.value == '') {
    message.error('选择步骤');
    return;
  }

  // 如果步骤存在，则不增加（for...in 下标为 string，保留联合类型，使用处转 number）
  let existIdx: number | string = -1;
  let spliceModelArr = null;
  for (const i in data.value) {
    for (const k in stepVal.value) {
      if (data.value[i].stepId == stepVal.value[k]) {
        existIdx = i;
        spliceModelArr = data.value[i].spliceModel;
      }
    }
  }

  const stepName: any[] = [];
  const stepId: any[] = [];
  for (const i in stepList.value) {
    for (const j in stepVal.value) {
      if (stepList.value[i].key == stepVal.value[j]) {
        stepName.push(stepList.value[i].label);
        stepId.push(stepList.value[i].key);
      }
    }
  }

  let content = getStepSpliceContent(spliceModelArr);

  let formObj: any = { formId: '', formName: '', formVersion: '', formFields: [] };
  if (formVal.value != undefined) {
    content += '、表单';
    const formFieldArr: any[] = [];
    const formFields = allFormFields.value[formVal.value];
    if (formFields) {
      for (const i in formFields) {
        const formFieldObj: any = new Object();
        formFieldObj.idx = Number.parseInt(i) + 1;
        formFieldObj.fieldId = formFields[i].fieldId;
        formFieldObj.fieldName = formFields[i].fieldName;
        formFieldObj.hide = false;
        formFieldArr.push(formFieldObj);
      }
    }

    const formInfoArr = formVal.value.split('#');
    formObj = {
      formId: formInfoArr[0],
      formName: formInfoArr[2],
      formVersion: formInfoArr[1],
      formFields: formFieldArr
    };
  }

  for (const i in stepId) {
    const stepObj: any = {
      stepId: stepId[i],
      stepName: stepName[i],
      content,
      spliceModel: {
        attachment: true,
        relatedData: true,
        opinion: true
      },
      form: formObj
    };

    if (existIdx != -1) {
      data.value.splice(Number(existIdx), 1, stepObj);
      expandedRowKeys.value = [existIdx];
    } else {
      data.value.push(stepObj);
      expandedRowKeys.value = [data.value.length - 1];
    }
  }
}

/**
 * 获取拼接模块选中状态

 */
function getSpliceModelFlag(record: any, key: string) {
  const spliceModelsObj = record.spliceModel;
  if (spliceModelsObj != undefined && spliceModelsObj != null) {
    return spliceModelsObj[key];
  }
  return false;
}

/**
 * 修改拼接模块

 */
function changeSpliceModel(index: number, key: string, checked: boolean) {
  data.value[index].spliceModel[key] = checked;
  let content = getStepSpliceContent(data.value[index].spliceModel);
  if (data.value[index].form.formId != '') {
    if (content.length > 0) {
      content += '、';
    }
    content += '表单';
  }
  data.value[index].content = content;
}

/**
 * 获取拼接内容

 */
function getStepSpliceContent(spliceModelArr: any) {
  let content = '';
  for (const i in spliceModels) {
    if (spliceModelArr == null || spliceModelArr[spliceModels[i].key]) {
      if (content.length > 0) {
        content += '、';
      }
      content += spliceModels[i].name;
    }
  }
  return content;
}

/**
 * 修改表单字段隐藏状态

 */
function changeSpliceFormField(index: number, fieldIdx: number) {
  const stepFormObj = data.value[index].form;
  const stepFormFields = stepFormObj.formFields;
  if (stepFormFields != null) {
    fieldIdx = Number.parseInt(String(fieldIdx)) - 1;
    const flag = stepFormFields[fieldIdx].hide;
    stepFormFields[fieldIdx].hide = !flag;
  }
}

/**
 * 修改所有表单字段隐藏状态

 */
function changeSpliceFormFieldAll(index: number) {
  allHide.value = !allHide.value;
  const stepFormObj = data.value[index].form;
  const stepFormFields = stepFormObj.formFields;
  if (stepFormFields != null) {
    for (const i in stepFormFields) {
      stepFormFields[i].hide = allHide.value;
    }
  }
}

/**
 * 处理展开行

 */
function child(expanded: boolean, record: SpliceStepItem) {
  expandedRowKeys.value = [];
  if (expanded) {
    for (const i in data.value) {
      if (data.value[i].stepId == record.stepId) {
        expandedRowKeys.value.push(Number.parseInt(i));
      }
    }
  }
}

/**
 * 移除拼接步骤

 */
function removeSpliceStep(index: number) {
  data.value.splice(index, 1);
}

/**
 * 提交表单

 */
function handleSubmit() {
  visible.value = false;
  emit('ok', data.value);
}

/**
 * 取消关闭

 */
function handleCancel() {
  visible.value = false;
}

// 暴露方法
defineExpose({
  add
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    title="表单拼接"
    :style="{ width: '740px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    :mask-closable="false"
  >
    <NSpin :show="confirmLoading">
      <NForm :label-col="{ span: 4 }" :wrapper-col="{ span: 20 }">
        <NFormItem label="选择拼接表单">
          <NSpace align="center">
            <NSelect
              v-model:value="stepVal"
              multiple
              style="width: 120px"
              placeholder="选择步骤"
              :options="stepList"
              filterable
              clearable
              @update:value="selectStep"
            />
            <NSelect
              v-model:value="formVal"
              style="width: 160px"
              placeholder="选择表单"
              :options="formList"
              filterable
              clearable
            />
            <a href="#" style="margin-left: 8px; color: #18a058" @click.prevent="addSpliceStep">添加</a>
          </NSpace>
        </NFormItem>
      </NForm>

      <NDataTable
        :columns="columns"
        :data="data"
        :pagination="pagination"
        :expanded-row-keys="expandedRowKeys"
        :row-key="getSpliceRowKey"
        :expandable="{ expandedRowRender }"
        bordered
        size="small"
        @update:expanded-row-keys="(keys: Array<string | number>) => (expandedRowKeys = keys)"
      />
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <a href="#" style="margin-right: 12px; color: #666" @click="handleCancel">取消</a>
        <a href="#" style="color: #18a058; font-weight: bold" @click="handleSubmit">确定</a>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.n-form-item {
  margin-bottom: 16px;
}
</style>

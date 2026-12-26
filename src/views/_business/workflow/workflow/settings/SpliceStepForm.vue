<script setup lang="ts">
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NForm,
  NFormItem,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import SpliceFormFields from './components/SpliceFormFields.vue';

interface Step {
  key: string;
  label: string;
}

interface FormOption {
  key: string;
  label: string;
}

interface FormField {
  idx: number;
  fieldId: string;
  fieldName: string;
  hide: boolean;
}

interface SpliceStep {
  stepId: string;
  stepName: string;
  content: string;
  spliceModel: {
    attachment: boolean;
    relatedData: boolean;
    opinion: boolean;
  };
  form: {
    formId: string;
    formName: string;
    formVersion: string;
    formFields: FormField[];
  };
}

const emit = defineEmits<{
  (e: 'ok', data: SpliceStep[]): void;
}>();

const message = useMessage();

/** 步骤配置接口 */
interface StepConfig {
  form?: {
    formStyle?: string;
    shareStep?: { key?: string };
    formList?: Array<{
      formId?: string;
      formVersion?: string;
      formName?: string;
      defaultForm?: boolean;
      fields?: FormField[];
    }>;
  };
}

/** 拼接模块接口 */
interface SpliceModule {
  attachment?: boolean;
  relatedData?: boolean;
  opinion?: boolean;
}

// 状态
const visible = ref(false);
const confirmLoading = ref(false);
const stepList = ref<Step[]>([]);
const allStepData = ref<Record<string, StepConfig>>({});
const currentStepId = ref('');
const spliceStepList = ref<SpliceStep[]>([]);
// 行键使用 stepId（字符串），与 rowKey 保持一致
const expandedRowKeys = ref<string[]>([]);
const selectedSteps = ref<string[]>([]);
const selectedForm = ref<string | null>(null);
const formOptions = ref<FormOption[]>([]);
const allFormFields = ref<Record<string, FormField[]>>({});

// 拼接模块选项（key 限定为 SpliceModule 的字段，避免字符串索引报错）
const spliceModels: Array<{ name: string; key: keyof SpliceModule }> = [
  { name: '公共附件', key: 'attachment' },
  { name: '相关数据', key: 'relatedData' },
  { name: '办理意见', key: 'opinion' }
];

// Mock步骤数据
const mockSteps: Step[] = [
  { key: 'step1', label: '步骤1-开始' },
  { key: 'step2', label: '步骤2-部门审批' },
  { key: 'step3', label: '步骤3-领导审批' }
];

// 表格列配置
const columns: DataTableColumns<SpliceStep> = [
  { type: 'selection' },
  {
    title: '#',
    key: 'index',
    width: 60,
    render: (_, index) => index + 1
  },
  { title: '拼接步骤', key: 'stepName' },
  { title: '拼接内容', key: 'content' },
  {
    title: '操作',
    key: 'action',
    width: 80,
    render: (_, index) =>
      h(NButton, { text: true, type: 'error', onClick: () => handleRemoveStep(index) }, { default: () => '移除' })
  }
];

// 行Key：naive-ui 仅以 row 调用，使用稳定的 stepId
const rowKey = (row: SpliceStep) => row.stepId;

// 可展开配置
const expandable = {
  expandedRowRender: (row: SpliceStep, index: number) => {
    const children: ReturnType<typeof h>[] = [
      // 拼接模块
      h('div', { style: { marginBottom: '8px' } }, [
        h('span', { style: { marginRight: '8px' } }, '拼接模块：'),
        ...spliceModels.map(model =>
          h(NCheckbox, {
            key: model.key,
            checked: row.spliceModel[model.key as keyof typeof row.spliceModel],
            label: model.name,
            style: { marginLeft: '20px' },
            'onUpdate:checked': (checked: boolean) => handleSpliceModelChange(index, model.key, checked)
          })
        )
      ])
    ];
    // 表单字段配置
    if (row.form.formFields.length > 0) {
      children.push(
        h('div', {}, [
          h('span', { style: { marginRight: '8px' } }, '拼接表单属性：'),
          h(SpliceFormFields, {
            formFields: row.form.formFields,
            onUpdate: (fields: FormField[]) => handleFormFieldsUpdate(index, fields)
          })
        ])
      );
    }
    return h('div', { style: { padding: '8px 0' } }, children);
  }
};

// 步骤选项
const stepOptions = computed(() =>
  stepList.value.map(s => ({
    label: s.label,
    value: s.key
  }))
);

// 打开弹窗
function add(
  _stepList: Step[],
  _allStepData: Record<string, StepConfig>,
  _currentStepId: string,
  _spliceStepList: SpliceStep[]
) {
  confirmLoading.value = false;
  visible.value = true;
  allStepData.value = _allStepData;
  spliceStepList.value = _spliceStepList || [];
  expandedRowKeys.value = [];
  selectedSteps.value = [];
  selectedForm.value = null;
  formOptions.value = [];
  allFormFields.value = {};

  // Mock加载步骤
  stepList.value = _stepList.length > 0 ? _stepList : mockSteps;
  currentStepId.value = _currentStepId;
}

// 步骤变更
function handleStepChange(values: string[]) {
  selectedForm.value = null;
  formOptions.value = [];
  allFormFields.value = {};

  if (values.length === 0 || values.length > 1) {
    return;
  }

  const stepId = values[0];
  const stepConfig = allStepData.value[stepId];
  const resolvedStep = getShareStep(stepConfig);

  if (resolvedStep && resolvedStep.form) {
    const formList = resolvedStep.form.formList || [];
    for (const form of formList) {
      if (form.defaultForm) {
        const key = `${form.formId}#${form.formVersion}#${form.formName}`;
        formOptions.value.push({
          key,
          label: form.formName ?? ''
        });
        if (form.fields) {
          allFormFields.value[key] = form.fields;
        }
      }
    }
  }
}

// 获取共享步骤
function getShareStep(stepConfig: StepConfig) {
  if (stepConfig && stepConfig.form && stepConfig.form.formStyle === 'shareForm') {
    const shareStep = stepConfig.form.shareStep;
    if (shareStep && shareStep.key) {
      return allStepData.value[shareStep.key];
    }
  }
  return stepConfig;
}

// 添加拼接步骤
function handleAddSpliceStep() {
  if (!selectedSteps.value || selectedSteps.value.length === 0) {
    message.error('请选择步骤');
    return;
  }

  // 检查步骤是否已存在
  let existIdx = -1;
  let existingSpliceModel = null;
  for (let i = 0; i < spliceStepList.value.length; i++) {
    if (spliceStepList.value[i].stepId === selectedSteps.value[0]) {
      existIdx = i;
      existingSpliceModel = spliceStepList.value[i].spliceModel;
      break;
    }
  }

  // 获取步骤信息
  const step = stepList.value.find(s => s.key === selectedSteps.value[0]);
  if (!step) return;

  let content = getSpliceContent(existingSpliceModel);

  // 构建表单对象
  const formObj = {
    formId: '',
    formName: '',
    formVersion: '',
    formFields: [] as FormField[]
  };

  if (selectedForm.value) {
    content += '、表单';
    const fields = allFormFields.value[selectedForm.value] || [];
    formObj.formFields = fields.map((f: FormField, i: number) => ({
      idx: i + 1,
      fieldId: f.fieldId,
      fieldName: f.fieldName,
      hide: false
    }));

    const formInfoArr = selectedForm.value.split('#');
    formObj.formId = formInfoArr[0];
    formObj.formName = formInfoArr[2] || '';
    formObj.formVersion = formInfoArr[1] || '';
  }

  const stepObj: SpliceStep = {
    stepId: step.key,
    stepName: step.label,
    content,
    spliceModel: {
      attachment: true,
      relatedData: true,
      opinion: true
    },
    form: formObj
  };

  if (existIdx >= 0) {
    spliceStepList.value.splice(existIdx, 1, stepObj);
  } else {
    spliceStepList.value.push(stepObj);
  }
  expandedRowKeys.value = [stepObj.stepId];
}

// 获取拼接内容
function getSpliceContent(spliceModel: SpliceModule | null) {
  if (!spliceModel) {
    return spliceModels.map(m => m.name).join('、');
  }

  return spliceModels
    .filter(m => spliceModel[m.key])
    .map(m => m.name)
    .join('、');
}

// 拼接模块变更
function handleSpliceModelChange(index: number, key: string, checked: boolean) {
  const step = spliceStepList.value[index];
  step.spliceModel[key as keyof typeof step.spliceModel] = checked;

  let content = getSpliceContent(step.spliceModel);
  if (step.form.formId) {
    if (content) content += '、';
    content += '表单';
  }
  step.content = content;
}

// 表单字段更新
function handleFormFieldsUpdate(index: number, fields: FormField[]) {
  spliceStepList.value[index].form.formFields = fields;
}

// 展开变更
function handleExpandChange(keys: Array<string | number>) {
  expandedRowKeys.value = keys.map(key => String(key));
}

// 移除步骤
function handleRemoveStep(index: number) {
  spliceStepList.value.splice(index, 1);
}

// 提交
function handleSubmit() {
  visible.value = false;
  emit('ok', spliceStepList.value);
}

// 取消
function handleCancel() {
  visible.value = false;
}

// 关闭时重置
function handleClose(show: boolean) {
  if (!show) {
    resetData();
  }
}

// 重置数据
function resetData() {
  spliceStepList.value = [];
  expandedRowKeys.value = [];
  selectedSteps.value = [];
  selectedForm.value = null;
  formOptions.value = [];
  allFormFields.value = {};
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
    :mask-closable="false"
    @update:show="handleClose"
  >
    <NSpin :show="confirmLoading">
      <NForm label-placement="left" label-width="100">
        <NFormItem label="选择拼接表单">
          <NSpace align="center">
            <NSelect
              v-model:value="selectedSteps"
              placeholder="选择步骤"
              style="width: 120px"
              :options="stepOptions"
              multiple
              clearable
              @update:value="handleStepChange"
            />
            <NSelect
              v-model:value="selectedForm"
              placeholder="选择表单"
              style="width: 160px; margin-left: 5px"
              :options="formOptions"
              clearable
            />
            <NButton type="primary" text style="margin-left: 5px" @click="handleAddSpliceStep">添加</NButton>
          </NSpace>
        </NFormItem>
      </NForm>

      <!-- 拼接步骤表格 -->
      <NDataTable
        :columns="columns"
        :data="spliceStepList"
        :pagination="false"
        :row-key="rowKey"
        :expanded-row-keys="expandedRowKeys"
        :expandable="expandable"
        @update:expanded-row-keys="handleExpandChange"
      >
        <template #empty>
          <NText depth="3">暂无数据，请先选择步骤和表单进行添加</NText>
        </template>
      </NDataTable>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
  <!-- SpliceFormFields 仅在表格 expandedRowRender 中按行渲染（见 expandable 配置），此处不再保留无 props 的孤立实例 -->
</template>

<style scoped>
.n-checkbox {
  margin-right: 8px;
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NIcon, NRadio, NRadioGroup, NSelect, NSwitch } from 'naive-ui';
import { AddCircleOutline, CloseCircleOutline } from '@vicons/ionicons5';

interface Column {
  columnName: string;
  dataSource: 'flow_property' | 'form_field';
  propertyKey: string;
  sourceStepId: string;
  sourceFormKey: string;
  sourceFormId: string;
  sourceFormVersion: number;
  sourceFieldId: string;
  searchable: boolean;
  sortOrder: number;
  formList: Array<{ key: string; label: string }>;
  formFieldList: Array<{ key: string; label: string }>;
}

interface Props {
  column: Column;
  index: number;
  flowProperties: Array<{ key: string; name: string }>;
  stepList: Array<{ key: string; label: string }>;
  allFlowNodeData: Record<string, any>;
  canDelete: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'add', index: number): void;
  (e: 'remove', index: number): void;
  (e: 'update', index: number, column: Column): void;
}>();

const localColumn = ref<Column>({ ...props.column });

watch(
  () => props.column,
  val => {
    localColumn.value = { ...val };
  },
  { deep: true }
);

watch(
  localColumn,
  val => {
    emit('update', props.index, { ...val });
  },
  { deep: true }
);

// 流程属性选项
const flowPropertyOptions = computed(() =>
  props.flowProperties.map(p => ({
    label: p.name,
    value: p.key
  }))
);

// 步骤选项
const stepOptions = computed(() =>
  props.stepList.map(s => ({
    label: s.label,
    value: s.key
  }))
);

// 数据来源变更
function onDataSourceChange(value: string) {
  if (value === 'flow_property') {
    localColumn.value.sourceStepId = '';
    localColumn.value.sourceFormKey = '';
    localColumn.value.sourceFormId = '';
    localColumn.value.sourceFieldId = '';
    localColumn.value.formList = [];
    localColumn.value.formFieldList = [];
    localColumn.value.columnName = '';
  } else {
    localColumn.value.propertyKey = '';
    localColumn.value.columnName = '';
  }
}

// 流程属性变更
function onPropertyChange(value: string) {
  const prop = props.flowProperties.find(p => p.key === value);
  if (prop) {
    localColumn.value.columnName = prop.name;
  }
}

// 步骤变更
function onStepChange(stepId: string) {
  localColumn.value.sourceFormKey = '';
  localColumn.value.sourceFormId = '';
  localColumn.value.sourceFieldId = '';
  localColumn.value.formFieldList = [];
  localColumn.value.columnName = '';

  const flowNodeData = props.allFlowNodeData[stepId];
  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    localColumn.value.formList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  const formList: Array<{ key: string; label: string }> = [];

  for (const form of formArr) {
    if (form.shareStepId) {
      // 共享表单
      const shareStepData = props.allFlowNodeData[form.shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        for (const shareForm of shareStepData.form.formList) {
          if (shareForm.formId === form.formId) {
            const key = `${form.formId}.${form.formVersion}`;
            formList.push({
              label: `${form.formName} (共享)`,
              key
            });
            break;
          }
        }
      }
    } else if (form.defaultForm) {
      const key = `${form.formId}.${form.formVersion}`;
      formList.push({ label: form.formName, key });
    }
  }

  localColumn.value.formList = formList;
}

// 表单变更
function onFormChange(formKey: string) {
  localColumn.value.sourceFieldId = '';
  localColumn.value.columnName = '';

  if (!formKey) {
    localColumn.value.formFieldList = [];
    localColumn.value.sourceFormId = '';
    localColumn.value.sourceFormVersion = 1;
    return;
  }

  const parts = formKey.split('.');
  localColumn.value.sourceFormId = parts[0];
  localColumn.value.sourceFormVersion = parts.length > 1 ? Number.parseInt(parts[1]) : 1;

  const stepId = localColumn.value.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];

  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    localColumn.value.formFieldList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  for (const form of formArr) {
    const key = `${form.formId}.${form.formVersion}`;
    if (key === formKey) {
      if (form.shareStepId) {
        const shareStepData = props.allFlowNodeData[form.shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          for (const shareForm of shareStepData.form.formList) {
            if (shareForm.formId === form.formId && shareForm.fields) {
              const fieldList = shareForm.fields.map((f: any) => ({
                label: f.fieldName,
                key: f.fieldId
              }));
              localColumn.value.formFieldList = fieldList;
              return;
            }
          }
        }
      } else if (form.fields) {
        const fieldList = form.fields.map((f: any) => ({
          label: f.fieldName,
          key: f.fieldId
        }));
        localColumn.value.formFieldList = fieldList;
        return;
      }
    }
  }

  localColumn.value.formFieldList = [];
}

// 字段变更
function onFieldChange(fieldId: string) {
  const field = localColumn.value.formFieldList.find(f => f.key === fieldId);
  if (field) {
    localColumn.value.columnName = field.label;
  }
}
</script>

<template>
  <div class="column-item">
    <!-- 可搜索开关 -->
    <NSwitch v-model:checked="localColumn.searchable" style="margin-right: 10px">
      <template #checked>可搜索</template>
      <template #unchecked>可搜索</template>
    </NSwitch>

    <!-- 设置列值来源 -->
    <span style="margin-right: 5px">设置列值来源</span>
    <NRadioGroup v-model:value="localColumn.dataSource" style="margin-right: 10px" @update:value="onDataSourceChange">
      <NRadio value="flow_property">流程属性</NRadio>
      <NRadio value="form_field">流程表单</NRadio>
    </NRadioGroup>

    <!-- 流程属性选择 -->
    <template v-if="localColumn.dataSource === 'flow_property'">
      <NSelect
        v-model:value="localColumn.propertyKey"
        placeholder="选择流程字段"
        style="width: 140px"
        :options="flowPropertyOptions"
        clearable
        filterable
        @update:value="onPropertyChange"
      />
    </template>

    <!-- 表单字段选择 -->
    <template v-if="localColumn.dataSource === 'form_field'">
      <NSelect
        v-model:value="localColumn.sourceStepId"
        placeholder="选择步骤"
        style="width: 120px; margin-left: 5px"
        :options="stepOptions"
        clearable
        filterable
        @update:value="onStepChange"
      />

      <NSelect
        v-model:value="localColumn.sourceFormKey"
        placeholder="选择表单"
        style="width: 120px; margin-left: 5px"
        :options="localColumn.formList"
        clearable
        filterable
        @update:value="onFormChange"
      />

      <NSelect
        v-model:value="localColumn.sourceFieldId"
        placeholder="选择字段"
        style="width: 120px; margin-left: 5px"
        :options="localColumn.formFieldList"
        clearable
        filterable
        @update:value="onFieldChange"
      />
    </template>

    <!-- 操作按钮 -->
    <NIcon
      style="font-size: 20px; margin-left: 15px; cursor: pointer; color: var(--primary-color)"
      aria-hidden="true"
      @click="emit('add', index)"
    >
      <AddCircleOutline />
    </NIcon>
    <NIcon
      v-if="canDelete"
      style="font-size: 20px; margin-left: 8px; cursor: pointer; color: #ff4d4f"
      aria-hidden="true"
      @click="emit('remove', index)"
    >
      <CloseCircleOutline />
    </NIcon>
  </div>
</template>

<style scoped>
.column-item {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
</style>

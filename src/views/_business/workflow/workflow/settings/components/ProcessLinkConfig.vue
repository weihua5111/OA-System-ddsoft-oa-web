<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { NDivider, NForm, NFormItem, NIcon, NInput, NPopover, NSelect, NSpace, NText } from 'naive-ui';
import { Icon } from '@iconify/vue';

interface ProcessConfig {
  processId: string;
  processName: string;
  processFormId: string;
  processFormVersion: string;
  processFormFields: Array<{ label: string; value: string }>;
  valFilters: Array<{
    valType: string;
    sourceFieldId: string | undefined;
    targetFieldId: string | undefined;
  }>;
}

interface Props {
  processConfig: ProcessConfig;
  formFields: Array<{ label: string; value: string }>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'showFlowModal'): void;
}>();

const localConfig = reactive<ProcessConfig>({
  ...props.processConfig,
  valFilters: [...props.processConfig.valFilters],
  processFormFields: [...props.processConfig.processFormFields]
});

watch(
  () => props.processConfig,
  val => {
    localConfig.processId = val.processId;
    localConfig.processName = val.processName;
    localConfig.processFormId = val.processFormId;
    localConfig.processFormVersion = val.processFormVersion;
    localConfig.processFormFields = [...val.processFormFields];
    localConfig.valFilters = [...val.valFilters];
  },
  { deep: true }
);

const processValTypeOptions = [
  { label: '值', value: 'value' },
  { label: '名称', value: 'name' }
];

function copyFilter() {
  localConfig.valFilters.push({
    valType: 'value',
    sourceFieldId: undefined,
    targetFieldId: undefined
  });
}

function removeFilter(index: number) {
  localConfig.valFilters.splice(index, 1);
}
</script>

<template>
  <NForm label-placement="left" label-width="100">
    <NFormItem label="启用业务">
      <NSpace align="center">
        <NInput
          v-model:value="localConfig.processName"
          placeholder="选择启用业务"
          style="width: 270px"
          readonly
          @click="emit('showFlowModal')"
        >
          <template #suffix>
            <NIcon style="cursor: pointer" aria-hidden="true" @click.stop="emit('showFlowModal')">
              <Icon icon="ion:-add-circle" aria-hidden="true" />
            </NIcon>
          </template>
        </NInput>
      </NSpace>
    </NFormItem>

    <NDivider>设置组件关系</NDivider>

    <NFormItem label="传值组件配置">
      <NPopover trigger="hover" placement="bottom-start">
        <template #trigger>
          <NIcon :style="{ fontSize: '15px', color: '#18a058' }" aria-hidden="true">
            <Icon icon="ion:-help-circle" aria-hidden="true" />
          </NIcon>
        </template>
        <NSpace vertical>
          <NText>传值组件：指当前步骤的表单字段，传递的值两种类型：组件值和组件名称</NText>
          <NText>接收值组件：指启动业务第一个步骤的表单字段，用于接收传值组件传递过来的值</NText>
        </NSpace>
      </NPopover>
    </NFormItem>

    <NFormItem v-for="(item, index) in localConfig.valFilters" :key="index" :label="`传值关系${index + 1}`">
      <NSpace align="center">
        <NText>传值组件：</NText>
        <NSelect
          v-model:value="item.sourceFieldId"
          placeholder="选择传值组件"
          style="width: 290px"
          :options="formFields"
          filterable
        />
        <NSelect
          v-model:value="item.valType"
          placeholder="选择值类型"
          style="width: 100px"
          :options="processValTypeOptions"
        />

        <NText>接收值组件：</NText>
        <NSelect
          v-model:value="item.targetFieldId"
          placeholder="选择接收值组件"
          style="width: 290px"
          :options="localConfig.processFormFields"
          filterable
          clearable
        />

        <NIcon style="font-size: 18px; cursor: pointer; color: #18a058" aria-hidden="true" @click="copyFilter">
          <Icon icon="ion:-add-circle" aria-hidden="true" />
        </NIcon>
        <NIcon
          v-if="localConfig.valFilters.length > 1"
          aria-hidden="true"
          style="font-size: 18px; cursor: pointer; color: #d03050"
          @click="removeFilter(index)"
        >
          <Icon icon="ion:-remove-circle" aria-hidden="true" />
        </NIcon>
      </NSpace>
    </NFormItem>
  </NForm>
</template>

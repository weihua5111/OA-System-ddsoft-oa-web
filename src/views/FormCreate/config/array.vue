<script setup lang="ts">
import { reactive, watch } from 'vue';

const props = defineProps<{ data: any }>();

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator).forEach(key => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
};

watch(
  () => props.data.required,
  val => {
    if (val) validator.required = { required: true, message: `请输入${props.data.label}` };
    else validator.required = null;
    generateRule();
  }
);
</script>

<template>
  <div>
    <ElFormItem label="占位内容">
      <ElInput v-model="data.placeholder" placeholder="占位内容"></ElInput>
    </ElFormItem>
    <ElFormItem label="默认值">
      <ElInput v-model="data.valueDefault" placeholder="默认值"></ElInput>
    </ElFormItem>
    <ElFormItem label="尺寸">
      <ElRadioGroup v-model="data.size" :size="'mini' as any">
        <ElRadioButton label="medium">正常</ElRadioButton>
        <ElRadioButton label="small">小</ElRadioButton>
        <ElRadioButton label="mini">超小</ElRadioButton>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem label="是否禁用">
      <ElSwitch v-model="data.disabled"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
  </div>
</template>

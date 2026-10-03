<script setup lang="ts">
import { reactive, watch } from 'vue';

const props = defineProps<{
  data: any;
}>();

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});

function generateRule() {
  const rules: any[] = [];
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
}

function getDateFormatList(queryString: string, cb: (data: any[]) => void) {
  cb([
    { value: 'YYYY-MM-DD HH:mm:ss' },
    { value: 'YYYY年MM月DD日 HH:mm:ss' },
    { value: 'YYYY MM DD HH:mm:ss' },
    { value: 'YYYY-MM-DD' },
    { value: 'YYYY年MM月DD日' }
  ]);
}

watch(
  () => props.data?.required,
  (val: boolean) => {
    if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.required = null;
    generateRule();
  }
);

watch(
  () => props.data?.pattern,
  (val: string) => {
    if (val) validator.pattern = { pattern: new RegExp(val), message: `${props.data.label}格式不匹配` };
    else validator.pattern = null;
    generateRule();
  }
);
</script>

<template>
  <div>
    <ElFormItem label="占位内容">
      <ElInput v-model="data.placeholder" placeholder="占位内容"></ElInput>
    </ElFormItem>
    <ElFormItem label="最大长度">
      <ElInputNumber v-model="data.maxlength" controls-position="right" placeholder="最大长度"></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="显示计数">
      <ElSwitch v-model="data.showWordLimit"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="最小行">
      <ElInputNumber v-model="data.minRows" controls-position="right" placeholder="最小行" :min="1"></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="最大行">
      <ElInputNumber v-model="data.maxRows" controls-position="right" placeholder="最大行" :min="2"></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="值逐个保存">
      <ElSwitch v-model="data.multipleValue"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="当前用户可修改">
      <ElSwitch v-model="data.currentUserModify"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="图片签名">
      <ElSwitch v-model="data.pictureSignature"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="日期格式">
      <ElAutocomplete
        v-model="data.dateFormat"
        :style="{ width: '100%' }"
        :fetch-suggestions="getDateFormatList"
        placeholder="请输入日期格式"
      ></ElAutocomplete>
    </ElFormItem>
    <ElFormItem label="选择意见替换">
      <ElSwitch v-model="data.selectReplace"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="校验">
      <br />
      是否必填：
      <ElSwitch v-model="data.required"></ElSwitch>
      <ElInput v-model.lazy="data.pattern" placeholder="正则表达式"></ElInput>
    </ElFormItem>
  </div>
</template>

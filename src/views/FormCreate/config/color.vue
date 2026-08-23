<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder"
                placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
  </div>
</template>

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

watch(() => props.data.required, (val) => {
  if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
  else validator.required = null;
  generateRule();
});
</script>

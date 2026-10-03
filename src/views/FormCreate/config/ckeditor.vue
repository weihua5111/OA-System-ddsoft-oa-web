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
    if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.required = null;
    generateRule();
  }
);
</script>

<template>
  <!-- 20260105-陈伟华-ck编辑器配置组件 -->
  <div class="ckeditor-config">
    <ElForm label-width="100px" size="small">
      <!-- 20260105-陈伟华-占位符配置 -->
      <ElFormItem label="占位符">
        <ElInput v-model="data.placeholder" placeholder="请输入占位符" />
      </ElFormItem>

      <!-- 20260105-陈伟华-是否只读 -->
      <ElFormItem label="是否只读">
        <ElSwitch v-model="data.readonly"></ElSwitch>
      </ElFormItem>

      <!-- 20260105-陈伟华-显示版本 -->
      <ElFormItem label="显示版本">
        <ElSwitch v-model="data.showVersion"></ElSwitch>
      </ElFormItem>

      <!-- 20260105-陈伟华-编辑器高度设置 -->
      <ElFormItem label="编辑器高度">
        <ElRadioGroup v-model="data.heightMode">
          <ElRadio label="auto">自动到底部</ElRadio>
          <ElRadio label="fixed">固定高度</ElRadio>
        </ElRadioGroup>
        <ElInputNumber
          v-if="data.heightMode === 'fixed'"
          v-model="data.height"
          :min="200"
          :max="2000"
          :step="50"
          placeholder="编辑器高度(px)"
          style="width: 100%; margin-top: 10px"
        ></ElInputNumber>
        <div v-if="data.heightMode === 'auto'" style="color: #909399; font-size: 12px; margin-top: 5px">
          编辑器将自动填充到页面底部
        </div>
      </ElFormItem>

      <!-- 20260105-陈伟华-是否可见 -->
      <ElFormItem label="是否可见">
        <ElSwitch v-model="data.display"></ElSwitch>
      </ElFormItem>

      <!-- 20260105-陈伟华-是否必填 -->
      <ElFormItem label="是否必填">
        <ElSwitch v-model="data.required"></ElSwitch>
      </ElFormItem>
    </ElForm>
  </div>
</template>

<style scoped>
/* 20260105-陈伟华-ck编辑器配置样式 */
.ckeditor-config {
  padding: 10px;
}
</style>

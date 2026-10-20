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
  <!--
    20261019-安全整改：原 ckeditor.vue 更名为 richText.vue（内容不变，本就与具体编辑器无关）。
    对应字段类型键 ckeditor（兼容）/ richTextEditor（新）。
  -->
  <div class="rich-text-config">
    <ElForm label-width="100px" size="small">
      <!-- 20261019-安全整改：占位符配置 -->
      <ElFormItem label="占位符">
        <ElInput v-model="data.placeholder" placeholder="请输入占位符" />
      </ElFormItem>

      <!-- 20261019-安全整改：是否只读 -->
      <ElFormItem label="是否只读">
        <ElSwitch v-model="data.readonly"></ElSwitch>
      </ElFormItem>

      <!-- 20261019-安全整改：显示版本 -->
      <ElFormItem label="显示版本">
        <ElSwitch v-model="data.showVersion"></ElSwitch>
      </ElFormItem>

      <!-- 20261019-安全整改：编辑器高度设置 -->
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

      <!-- 20261019-安全整改：是否可见 -->
      <ElFormItem label="是否可见">
        <ElSwitch v-model="data.display"></ElSwitch>
      </ElFormItem>

      <!-- 20261019-安全整改：是否必填 -->
      <ElFormItem label="是否必填">
        <ElSwitch v-model="data.required"></ElSwitch>
      </ElFormItem>
    </ElForm>
  </div>
</template>

<style scoped>
/* 20261019-安全整改：富文本编辑器配置样式 */
.rich-text-config {
  padding: 10px;
}
</style>

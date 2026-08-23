<template>
  <!-- 20260105-陈伟华-ck编辑器配置组件 -->
  <div class="ckeditor-config">
    <el-form label-width="100px" size="small">
      <!-- 20260105-陈伟华-占位符配置 -->
      <el-form-item label="占位符">
        <el-input
          v-model="data.placeholder"
          placeholder="请输入占位符"
        />
      </el-form-item>

      <!-- 20260105-陈伟华-是否只读 -->
      <el-form-item label="是否只读">
        <el-switch v-model="data.readonly"></el-switch>
      </el-form-item>

      <!-- 20260105-陈伟华-显示版本 -->
      <el-form-item label="显示版本">
        <el-switch v-model="data.showVersion"></el-switch>
      </el-form-item>

      <!-- 20260105-陈伟华-编辑器高度设置 -->
      <el-form-item label="编辑器高度">
        <el-radio-group v-model="data.heightMode">
          <el-radio label="auto">自动到底部</el-radio>
          <el-radio label="fixed">固定高度</el-radio>
        </el-radio-group>
        <el-input-number
          v-if="data.heightMode === 'fixed'"
          v-model="data.height"
          :min="200"
          :max="2000"
          :step="50"
          placeholder="编辑器高度(px)"
          style="width: 100%; margin-top: 10px;">
        </el-input-number>
        <div v-if="data.heightMode === 'auto'" style="color: #909399; font-size: 12px; margin-top: 5px;">
          编辑器将自动填充到页面底部
        </div>
      </el-form-item>

      <!-- 20260105-陈伟华-是否可见 -->
      <el-form-item label="是否可见">
        <el-switch v-model="data.display"></el-switch>
      </el-form-item>

      <!-- 20260105-陈伟华-是否必填 -->
      <el-form-item label="是否必填">
        <el-switch v-model="data.required"></el-switch>
      </el-form-item>
    </el-form>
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

<style scoped>
/* 20260105-陈伟华-ck编辑器配置样式 */
.ckeditor-config {
  padding: 10px;
}
</style>

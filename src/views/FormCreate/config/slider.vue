<script setup lang="ts">
defineProps<{
  data: any;
}>();
</script>

<template>
  <div>
    <ElFormItem label="默认值">
      <ElInput v-model="data.valueDefault" placeholder="默认值"></ElInput>
    </ElFormItem>
    <ElFormItem label="最小值">
      <ElInputNumber
        v-model="data.min"
        controls-position="right"
        placeholder="最小值"
        :max="data.max - 1"
        :min="0"
      ></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="最大值">
      <ElInputNumber
        v-model="data.max"
        controls-position="right"
        placeholder="最大值"
        :min="data.min + 1"
      ></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="步长">
      <ElInputNumber
        v-model="data.step"
        controls-position="right"
        placeholder="步长"
        :min="1"
        :max="data.max - data.min"
      ></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="显示间隔点">
      <ElSwitch v-model="data.showStops"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="显示输入框">
      <ElSwitch v-model="data.showInput"></ElSwitch>
    </ElFormItem>
    <!--    <el-form-item label="范围滑块">-->
    <!--      <el-switch v-model="data.range"></el-switch>-->
    <!--    </el-form-item>-->
    <ElFormItem label="是否禁用">
      <ElSwitch v-model="data.disabled"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
  </div>
</template>

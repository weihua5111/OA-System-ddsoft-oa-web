<script>
import config from '@/config/defaultSettings';
export default {
  name: 'ConfigFont',
  props: ['data'],
  data() {
    return {
      predefineColors: config.predefineColors
    };
  },
  watch: {},
  methods: {}
};
</script>

<template>
  <div>
    <ElFormItem label="显示内容">
      <ElInput
        v-model="data.value"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="显示内容"
      ></ElInput>
    </ElFormItem>
    <ElFormItem label="文字样式" class="flex-center-item">
      <ATag :color="data.style.color">颜色</ATag>
      <ElColorPicker v-model="data.style.color" show-alpha :predefine="predefineColors" size="mini"></ElColorPicker>
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped>
.flex-center-item ::v-deep .el-form-item__content {
  display: flex;
  align-items: center;
}
</style>

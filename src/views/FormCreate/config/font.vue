<template>
  <div>
    <el-form-item label="显示内容">
      <el-input type="textarea" :autosize="{ minRows: 2, maxRows: 6}" v-model="data.value" placeholder="显示内容"></el-input>
    </el-form-item>
    <el-form-item label="文字样式" class="flex-center-item">
      <a-tag :color="data.style.color">颜色</a-tag>
      <el-color-picker v-model="data.style.color" show-alpha :predefine="predefineColors" size="mini"></el-color-picker>
    </el-form-item>
  </div>
</template>

<script>
import config from '@/config/defaultSettings';
export default {
  name: 'config-font',
  props: ['data'],
  data() {
    return {
      predefineColors: config.predefineColors
    };
  },
  methods: {},
  watch: {}
};
</script>

<style lang="scss" scoped>
.flex-center-item ::v-deep .el-form-item__content {
  display: flex;
  align-items: center;
}
</style>
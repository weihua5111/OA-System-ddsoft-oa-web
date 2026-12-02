<script>
import { defineComponent } from 'vue';
import is from '@form-create/utils/lib/type';

export default defineComponent({
  name: 'TableFormColumnView',
  props: {
    label: String,
    align: String,
    width: [Number, String],
    color: String,
    required: Boolean
  },
  data() {
    return {};
  },
  computed: {
    colStyle() {
      const w = this.width;
      const style = { width: is.Number(w) ? `${w}px` : !w || w === 'auto' ? '180px' : w };
      if (this.color) {
        style.color = this.color;
      }
      return style;
    }
  }
});
</script>

<template>
  <div class="_fd-tf-col" :style="colStyle">
    <div class="_fd-tf-title" :style="{ textAlign: align || 'center' }">
      <span v-if="required" class="_fd-tf-required">*</span>
      {{ label || '' }}
    </div>
    <div class="_fd-tf-con">
      <slot></slot>
    </div>
  </div>
</template>

<style>
._fd-tf-col ._fd-tf-con .el-form-item {
  margin-bottom: 1px !important;
}

._fd-tf-col {
  display: flex;
  flex-wrap: wrap;
  flex-direction: column;
  width: 180px;
  flex-shrink: 0;
}

._fd-tf-con .el-form-item__label,
._fd-tf-con .van-field__label {
  display: none !important;
}

._fd-tf-con {
  display: flex;
  flex: 1;
  width: 100%;
}

._fd-tf-con .el-form-item__content {
  display: flex;
  margin-left: 0px !important;
  width: 100% !important;
  min-width: 0;
  max-width: 100%;
}

/* 20261202-chenweihua：设计器里的表格表单列与运行时 TableForm.vue 同口径——
   form-item 是 flex 子项，不显式占满就会按内容收缩，拖进来的输入框右侧留大块空白。 */
._fd-tf-con .el-form-item {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  max-width: 100%;
}

._fd-tf-con .el-form-item__content > .el-input,
._fd-tf-con .el-form-item__content > .el-textarea,
._fd-tf-con .el-form-item__content > .el-select,
._fd-tf-con .el-form-item__content > .el-input-number,
._fd-tf-con .el-form-item__content > .el-slider,
._fd-tf-con .el-form-item__content > .el-cascader,
._fd-tf-con .el-form-item__content > .el-date-editor {
  width: 100%;
  max-width: 100%;
}

._fd-tf-title {
  height: 40px;
  border-bottom: 1px solid #ebeef5;
  margin-bottom: 0px;
  padding: 0 5px;
  box-sizing: border-box;
}

._fd-tf-required {
  color: #f56c6c;
  margin-right: 4px;
}

._fd-tf-con ._fc-l-item {
  display: flex;
  width: 100%;
  margin-top: 4px;
  flex-shrink: 0;
}

._fd-tf-con ._fc-l-item > * {
  display: none !important;
}

._fd-tf-con .el-input-number,
._fd-tf-con .el-select,
._fd-tf-con .el-slider,
._fd-tf-con .el-cascader,
._fd-tf-con .el-date-editor {
  width: 100%;
}

._fd-tf-col:has(._fd-tf-col) {
  width: auto !important;
}
</style>

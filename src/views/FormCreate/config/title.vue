<template>
  <div>
    <el-form-item label="标题类型"  v-if="data.name != 'div'">
      <el-select v-model="data.name">
        <el-option v-for="(tn,i) in titleName" :key="i" :label="tn" :value="tn"></el-option>
      </el-select>
    </el-form-item>
    <el-form-item label="显示内容">
      <el-input type="textarea" :autosize="{ minRows: 2, maxRows: 6}" v-model="data.value" placeholder="显示内容"></el-input>
    </el-form-item>
    <el-form-item label="文字样式" class="flex-center-item">
      <a-tag :color="data.style.color">颜色</a-tag>
      <el-color-picker v-model="data.style.color" show-alpha :predefine="predefineColors" size="mini"></el-color-picker>
      <a-icon :class="{ 'basis-icon': true ,'black-icon': data.style.textAlign == 'left'}" type="align-left" @click="setStyleValue('textAlign','left')" />
      <a-icon :class="{ 'basis-icon': true ,'black-icon': data.style.textAlign == 'center'}" type="align-center" @click="setStyleValue('textAlign','center')" />
      <a-icon :class="{ 'basis-icon': true ,'black-icon': data.style.textAlign == 'right'}" type="align-right" @click="setStyleValue('textAlign','right')" />
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import config from '@/config/defaultSettings';

const props = defineProps<{ data: any }>();

const predefineColors = config.predefineColors;
const titleName = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const setStyleValue = (key: string, val: string) => {
  props.data.style[key] = val;
};
</script>

<style lang="scss" scoped>
.flex-center-item :deep(.el-form-item__content) {
  display: flex;
  align-items: center;
}
.basis-icon {
  margin-left: 25px;
  font-size: 25px;
  color: rgba(0, 0, 0, 0.3);
  cursor: pointer;
}
.black-icon {
  color: rgba(0, 0, 0, 1);
}
</style>

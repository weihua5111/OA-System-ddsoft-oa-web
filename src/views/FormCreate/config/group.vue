<script setup lang="ts">
import config from '@/config/defaultSettings';

defineProps<{ data: any }>();

const iconList = [
  {
    label: 'element-ui',
    list: ['el-icon-info', 'el-icon-error', 'el-icon-success', 'el-icon-warning', 'el-icon-question']
  }
];
const predefineColors = config.predefineColors;
</script>

<template>
  <div>
    <ElFormItem label="图标">
      <ElSelect v-model="data.icon" placeholder="选择图标" filterable style="width: 100%">
        <ElOption v-for="item in iconList" :key="item.label" :label="item.label" :value="item.list[0]">
          <div style="display: flex; align-items: center; gap: 8px">
            <span>{{ item.label }}</span>
            <i :class="item.list[0]" style="margin-left: auto"></i>
          </div>
        </ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="标题对齐方式">
      <ElSelect v-model="data.titlePostion" placeholder="请选择分组标题对齐方式">
        <ElOption label="居左" value="left"></ElOption>
        <ElOption label="居中" value="center"></ElOption>
        <ElOption label="居右" value="right"></ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="header背景颜色">
      <ElColorPicker v-model="data.headerBGColor" show-alpha :predefine="predefineColors"></ElColorPicker>
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped></style>

<template>
  <div>
    <el-form-item label="图标">
      <el-select v-model="data.icon" placeholder="选择图标" filterable style="width: 100%">
        <el-option
          v-for="item in iconList"
          :key="item.label"
          :label="item.label"
          :value="item.list[0]"
        >
          <div style="display: flex; align-items: center; gap: 8px;">
            <span>{{ item.label }}</span>
            <i :class="item.list[0]" style="margin-left: auto;"></i>
          </div>
        </el-option>
      </el-select>
    </el-form-item>
    <el-form-item label="标题对齐方式">
      <el-select v-model="data.titlePostion" placeholder="请选择分组标题对齐方式">
        <el-option label="居左" value="left"></el-option>
        <el-option label="居中" value="center"></el-option>
        <el-option label="居右" value="right"></el-option>
      </el-select>
    </el-form-item>
    <el-form-item label="header背景颜色">
      <el-color-picker v-model="data.headerBGColor" show-alpha :predefine="predefineColors"> </el-color-picker>
    </el-form-item>

  </div>
</template>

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

<style lang="scss" scoped>
</style>

<template>
  <div>
    <el-form-item label="分割线内容">
      <el-input type="textarea" autosize placeholder="请输入内容" v-model="data.params.html"></el-input>
    </el-form-item>
    <el-form-item label="内容位置">
      <el-select v-model="data.params.contentPosition" placeholder="请选择内容位置">
        <el-option label="居左" value="left"></el-option>
        <el-option label="居中" value="center"></el-option>
        <el-option label="居右" value="right"></el-option>
      </el-select>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
defineProps<{ data: any }>();
</script>

<style lang="scss" scoped>
</style>

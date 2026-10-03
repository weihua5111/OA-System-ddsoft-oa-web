<script setup lang="ts">
defineProps<{ data: any }>();
</script>

<template>
  <div>
    <ElFormItem label="分割线内容">
      <ElInput v-model="data.params.html" type="textarea" autosize placeholder="请输入内容"></ElInput>
    </ElFormItem>
    <ElFormItem label="内容位置">
      <ElSelect v-model="data.params.contentPosition" placeholder="请选择内容位置">
        <ElOption label="居左" value="left"></ElOption>
        <ElOption label="居中" value="center"></ElOption>
        <ElOption label="居右" value="right"></ElOption>
      </ElSelect>
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped></style>

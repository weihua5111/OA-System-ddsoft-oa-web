<script setup lang="ts">
/**
 * 流程表单实例详情页（参数路由）
 * 文件名 index_[instanceId]_[definitionId].vue 自动生成路由：
 *   path: '/workflow/workflow/form/index/:instanceId/:definitionId'
 * 由发起成功后跳转
 */
import { defineAsyncComponent } from 'vue';

const FormPage = defineAsyncComponent(() => import('./index.vue'));
</script>

<template>
  <FormPage />
</template>

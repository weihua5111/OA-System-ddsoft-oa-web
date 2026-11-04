<script setup lang="ts">
// 20261104-chenweihua：预览页由「只画列结构的空表」改为真实运行页——
// 直接复用运行时组件 avuetable/crud（数据走 /avue/data/{configId}/page 真实分页，
// 新建行为按绑定分发：crud 直存 / freeflow 选人提交 / process 发起流程，
// 流程新建沿用原有逻辑，本页面只是入口）。
// 配置 id 无需此处传参：运行时组件已兼容路由参数（route.params.id）。
import AvueTableCrud from '@/views/avuetable/crud/index.vue';

defineOptions({ name: 'AvueConfigPreview' });
</script>

<template>
  <AvueTableCrud />
</template>

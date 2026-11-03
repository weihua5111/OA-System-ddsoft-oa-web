<script setup lang="ts">
/**
 * 短信模板（结构级 1:1 对齐原型《短信模板》）
 *
 * 20261029-chenweihua：页签（群发记录 / 群发审核 / 短信模板）、筛选行
 * （搜索关键词 / 模板分类 / 创建时间 / 创建人员 / 查询 / 重置）、
 * 工具栏（新建模板 / 分类管理）、列（模板内容 / 模板分类 / 创建人员 / 创建时间 / 操作）
 * 与底栏（全选 / 反选 / 更多操作⌄ + 分页器）都在骨架组件里，
 * 本页只声明「这是短信模板那一档」。
 */
import CrmTemplatePage from './components/CrmTemplatePage.vue';

defineOptions({ name: 'CrmTemplateSmsPage' });
</script>

<template>
  <CrmTemplatePage type="sms" />
</template>

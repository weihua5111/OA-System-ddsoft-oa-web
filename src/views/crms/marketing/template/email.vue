<script setup lang="ts">
/**
 * 邮件模板（结构级 1:1 对齐原型《邮件模板》）
 *
 * 20261029-chenweihua：与《短信模板》同一套骨架，只有第一列不同 ——
 * 邮件模板的第一列是「模板标题」（短信模板是「模板内容」），
 * 骨架组件按 type 切换，本页只声明「这是邮件模板那一档」。
 */
import CrmTemplatePage from './components/CrmTemplatePage.vue';

defineOptions({ name: 'CrmTemplateEmailPage' });
</script>

<template>
  <CrmTemplatePage type="email" />
</template>

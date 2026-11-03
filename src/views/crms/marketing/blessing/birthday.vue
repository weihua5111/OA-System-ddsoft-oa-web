<script setup lang="ts">
/**
 * 生日自动祝福功能设置（结构级 1:1 对齐原型《生日自动祝福功能设置》）
 *
 * 20261029-chenweihua：段落顺序照原型截图 ——
 * 客户范围 → 客户属性 → 客户联系人 → 发送手机短信祝福 / 短信内容 → 发送邮件祝福 →
 * 发送时间 → 变量说明 → 特别说明 → 保存；骨架与节假日档共用，本页只声明自己是生日档。
 */
import CrmBlessSettingPage from './components/CrmBlessSettingPage.vue';

defineOptions({ name: 'CrmBlessBirthdaySetting' });
</script>

<template>
  <CrmBlessSettingPage kind="birthday" />
</template>

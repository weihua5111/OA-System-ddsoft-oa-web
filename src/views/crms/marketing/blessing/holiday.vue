<script setup lang="ts">
/**
 * 节假日自动祝福功能设置（结构级 1:1 对齐原型《节假日自动祝福功能设置》）
 *
 * 20261029-chenweihua：与生日档同一套骨架，多一段「节假日设置」
 * （新增节假日 + 节日表格 + 已设置节假日记录 N 条 + 分页器），变量说明里是 {节日名}；
 * 骨架与生日档共用，本页只声明自己是节假日档。
 */
import CrmBlessSettingPage from './components/CrmBlessSettingPage.vue';

defineOptions({ name: 'CrmBlessHolidaySetting' });
</script>

<template>
  <CrmBlessSettingPage kind="holiday" />
</template>

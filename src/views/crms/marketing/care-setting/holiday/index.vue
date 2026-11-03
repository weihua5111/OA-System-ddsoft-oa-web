<script setup lang="ts">
/**
 * 节假日自动祝福功能设置
 *
 * 20261029-chenweihua：与生日档同理 —— 原来有一套自己的实现，
 * 20261029 营销域按原型重做后统一收敛到 blessing 目录，本页改成薄壳，
 * 老路由（/crms/marketing/care-setting/holiday）继续可用。
 */
import CrmBlessSettingPage from '@/views/crms/marketing/blessing/components/CrmBlessSettingPage.vue';

defineOptions({ name: 'CrmCareHolidaySetting' });
</script>

<template>
  <CrmBlessSettingPage kind="holiday" />
</template>

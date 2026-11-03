<script setup lang="ts">
/**
 * 生日自动祝福功能设置
 *
 * 20261029-chenweihua：这一页原来有**自己一套**实现（care-setting/components/CrmCare*），
 * 20261029 营销域按原型重做后，同名页面出现了两份实现 ——
 * 两份各改各的，很快就会长歪（一边有「从短信模板库选择」，一边没有）。
 * 这里改成薄壳：统一渲染 blessing 目录下的实现，老路由（/crms/marketing/care-setting/birthday）继续可用。
 */
import CrmBlessSettingPage from '@/views/crms/marketing/blessing/components/CrmBlessSettingPage.vue';

defineOptions({ name: 'CrmCareBirthdaySetting' });
</script>

<template>
  <CrmBlessSettingPage kind="birthday" />
</template>

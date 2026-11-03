<script setup lang="ts">
/**
 * 公海客户
 *
 * 20261027-chenweihua：与垃圾客户共用 CrmPoolCustomerPage ——
 * 原型里这两页是同一张表，差别只有「领取客户」与「移入公海」两个动作。
 */
import CrmPoolCustomerPage from '@/views/crms/customer/components/CrmPoolCustomerPage.vue';

defineOptions({ name: 'CrmCustomerPublic' });
</script>

<template>
  <CrmPoolCustomerPage mode="public" />
</template>

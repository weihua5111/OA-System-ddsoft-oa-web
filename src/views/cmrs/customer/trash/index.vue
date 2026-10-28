<script setup lang="ts">
/**
 * 垃圾客户
 *
 * 20261027-chenweihua：与公海客户共用 CrmPoolCustomerPage ——
 * 原型里这两页是同一张表，差别只有「移入公海」与「领取客户」两个动作。
 */
import CrmPoolCustomerPage from '@/views/cmrs/customer/components/CrmPoolCustomerPage.vue';

defineOptions({ name: 'CrmCustomerTrash' });
</script>

<template>
  <CrmPoolCustomerPage mode="trash" />
</template>

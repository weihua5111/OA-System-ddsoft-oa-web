<script setup lang="ts">
// 20261227：专项审计 2.0 —— 亏损企业治理审计专题页（方法链与台账数据见 demo/ext/special-data-c.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialLoss' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/loss" />
</template>

<script setup lang="ts">
// 20261227：专项审计 2.0 —— 供应商与供应链审计专题页（方法链与台账数据见 demo/ext/special-data-b.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialSupply' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/supply" />
</template>

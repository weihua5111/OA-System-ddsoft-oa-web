<script setup lang="ts">
// 20261227：专项审计 2.0 —— 收入与应收审计专题页（方法链与台账数据见 demo/ext/special-data-a.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialReceivable' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/receivable" />
</template>

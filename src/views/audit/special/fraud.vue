<script setup lang="ts">
// 20261227：专项审计 2.0 —— 反舞弊专题页（方法链与台账数据见 demo/ext/special-data-d.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialFraud' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/fraud" />
</template>

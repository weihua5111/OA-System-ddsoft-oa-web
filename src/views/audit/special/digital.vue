<script setup lang="ts">
// 20261227：专项审计 2.0 —— 数字化转型与数据资产专题页（方法链与台账数据见 demo/ext/special-data-d.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialDigital' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/digital" />
</template>

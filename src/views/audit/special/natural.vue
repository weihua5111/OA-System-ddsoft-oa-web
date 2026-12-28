<script setup lang="ts">
// 20261227：专项审计 2.0 —— 自然资源资产离任审计专题页（方法链与台账数据见 demo/ext/special-data-e.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialNatural' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/natural" />
</template>

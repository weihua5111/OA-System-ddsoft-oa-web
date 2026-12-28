<script setup lang="ts">
// 20261227：专项审计 2.0 —— 整改回头看审计专题页（方法链与台账数据见 demo/ext/special-data-a.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialFollowup' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/followup" />
</template>

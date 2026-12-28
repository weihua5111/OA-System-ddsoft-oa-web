<script setup lang="ts">
// 20261227：专项审计 2.0 —— 网络安全与数据合规专题页（方法链与台账数据见 demo/ext/special-data-d.ts）。
import { defineOptions } from 'vue';
import SpecialDeepWorkbench from './parts/SpecialDeepWorkbench.vue';

defineOptions({ name: 'AuditSpecialCyber' });
</script>

<template>
  <SpecialDeepWorkbench type-key="special/cyber" />
</template>

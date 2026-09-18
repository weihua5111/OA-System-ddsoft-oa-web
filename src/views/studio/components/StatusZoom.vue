<script setup lang="ts">
/**
 * 底栏缩放槽：委托 ZoomControl（文档 16 附录 C SB-03 同壳）。
 *
 * 依赖：ZoomControl.vue
 * 被依赖：editor/index.vue
 * 20260918-chenweihua
 */

import ZoomControl from './ZoomControl.vue';

defineOptions({ name: 'StudioStatusZoom' });
</script>

<template>
  <ZoomControl variant="statusbar" />
</template>

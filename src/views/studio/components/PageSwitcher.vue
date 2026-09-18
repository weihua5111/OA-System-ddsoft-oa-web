<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 顶栏当前页名（只读）。切页入口已迁到左栏结构导航器页面 Tab（文档 17 Q3）。
 *
 * 依赖：usePageActions
 * 被依赖：Toolbar.vue
 */

import { usePageActions } from '../composables/usePageActions';

defineOptions({ name: 'StudioPageSwitcher' });

const { currentPageName } = usePageActions();
</script>

<template>
  <div class="studio-page-switcher studio-page-switcher--readonly" :title="`当前页面：${currentPageName}`">
    <span class="studio-page-switcher__name">{{ currentPageName }}</span>
  </div>
</template>

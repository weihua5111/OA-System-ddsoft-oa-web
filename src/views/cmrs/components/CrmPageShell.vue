<script setup lang="ts">
/**
 * CRM 页面外壳
 *
 * 20261026-chenweihua：把「页头（标题 + 说明 + 右侧操作）」与「内容卡片」收敛成一个壳，
 * 50 个页面才不会各写一遍标题栏 —— 标题栏的间距、字号一旦各页自己定，
 * 同一个模块里翻两页就像两个系统。
 */
interface Props {
  /** 页面标题 */
  title: string;
  /** 副标题/说明 */
  description?: string;
}

defineProps<Props>();
</script>

<template>
  <NCard :bordered="false" class="crm-page-shell">
    <div class="crm-page-shell__header">
      <div class="crm-page-shell__title-group">
        <h2 class="crm-page-shell__title">{{ title }}</h2>
        <p v-if="description" class="crm-page-shell__desc">{{ description }}</p>
      </div>
      <div class="crm-page-shell__extra">
        <slot name="extra" />
      </div>
    </div>
    <div class="crm-page-shell__body">
      <slot />
    </div>
  </NCard>
</template>

<style scoped>
.crm-page-shell__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.crm-page-shell__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}

.crm-page-shell__desc {
  margin: 4px 0 0;
  font-size: 13px;
  opacity: 0.65;
}

.crm-page-shell__extra {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
</style>

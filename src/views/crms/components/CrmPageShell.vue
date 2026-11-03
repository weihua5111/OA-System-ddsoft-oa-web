<script setup lang="ts">
/**
 * CRM 页面外壳
 *
 * 20261026-chenweihua：把「页头（标题 + 说明 + 右侧操作）」与「内容卡片」收敛成一个壳，
 * 50 个页面才不会各写一遍标题栏 —— 标题栏的间距、字号一旦各页自己定，
 * 同一个模块里翻两页就像两个系统。
 *
 * 20261103-chenweihua-重做视觉：
 *   原来这个壳是「平的」—— 它的根节点就是页面根，global-content 会给它挂上 bg-layout，
 *   于是卡片刷的是**页面底色**而不是卡片色，和周围背景一模一样 ⇒ 整页没有「卡片」，
 *   筛选条 / 工具栏 / 表格全糊在同一层，看着像原型不像成品。
 *   现在改成：卡片面（surface）+ 0.5px 发丝描边 + 分层阴影 + 圆角，
 *   页头与正文之间一条发丝线分开，标题用负字距的小字号层级。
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
/**
 * 卡片面。
 *
 * 注意：global-content 给页面根挂的 bg-layout 会把卡片刷成页面底色，
 * 这里必须显式盖掉 —— 卡片不浮起来，整个模块就没有层次。
 * 优先级：.crm-page-shell[data-v-x] (0,2,0) > .bg-layout (0,1,0)。
 */
.crm-page-shell {
  background: var(--crm-surface);
  border-radius: var(--crm-radius-card);
  box-shadow: var(--crm-shadow-card);
}

.crm-page-shell :deep(.n-card__content) {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-section);
  padding: var(--crm-space-page);
}

.crm-page-shell__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--crm-space-section);
  padding-bottom: var(--crm-space-gap);
  border-bottom: 1px solid var(--crm-hairline);
}

.crm-page-shell__title-group {
  min-width: 0;
}

.crm-page-shell__title {
  margin: 0;
  color: var(--crm-text);
  font-size: var(--crm-font-title-size);
  font-weight: var(--crm-font-title-weight);
  line-height: var(--crm-font-title-line);
  letter-spacing: var(--crm-title-tracking);
}

.crm-page-shell__desc {
  margin: 2px 0 0;
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-body-size);
  line-height: var(--crm-font-body-line);
}

.crm-page-shell__extra {
  display: flex;
  flex-wrap: wrap;
  gap: var(--crm-space-field);
  align-items: center;
  flex-shrink: 0;
}

.crm-page-shell__body {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-section);
  min-height: 0;
}
</style>

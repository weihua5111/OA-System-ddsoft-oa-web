<script setup lang="ts">
/**
 * 活动详情 · 关联数据说明卡（相关客户 / 销售线索 / 相关商机 / 相关附件）
 *
 * 20261030-chenweihua：这四块在原型上是列表，但库里没有任何「活动 ↔ 客户/线索/商机/附件」
 * 的关联表（27 张表里没有中间表、也没有活动维度的附件列）。
 * 按本模块一贯做法渲染说明卡并写清缺什么，不画空表格 ——
 * 空表格会被读成「这个活动确实没关联客户」，而事实是这张表还不存在。
 */
interface Props {
  /** 这块关联数据的名字（页签名） */
  title: string;
  /** 缺少什么，照实写 */
  missing: string;
  /** 将来补上后能做什么（只列业务职责，不承诺时间） */
  planned?: string[];
}

defineProps<Props>();
</script>

<template>
  <NCard :bordered="false" class="campaign-relation">
    <NAlert type="info" :bordered="false" :title="`「${title}」暂未接入`">{{ missing }}</NAlert>
    <ul v-if="planned?.length" class="campaign-relation__list">
      <li v-for="item in planned" :key="item" class="campaign-relation__item">· {{ item }}</li>
    </ul>
  </NCard>
</template>

<style scoped>
.campaign-relation__list {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.campaign-relation__item {
  font-size: 13px;
  line-height: 1.8;
  opacity: 0.75;
}
</style>

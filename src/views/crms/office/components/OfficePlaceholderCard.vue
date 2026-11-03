<script setup lang="ts">
/**
 * 办公域「暂未接入」说明卡
 *
 * 20261026-chenweihua：未接后端的页面一律渲染说明卡，不画假表格、不塞 mock 数据 ——
 * 假数据会让联调时以为接口已经通了，等到真正联调时才发现整页要重做；
 * 宁可让用户一眼看到「还没做」，也不要给一个看起来能用的假页面。
 */
interface Props {
  /** 这个模块的职责说明 */
  description: string;
  /** 计划提供的能力（只列已知的业务职责，不承诺时间） */
  planned?: string[];
}

defineProps<Props>();
</script>

<template>
  <NCard :bordered="false" class="crm-office-placeholder">
    <NAlert type="info" :bordered="false" title="本模块暂未接入后端">
      {{ description }}本轮仅交付页面入口与说明，后端接口落地后即可接入真实数据。
    </NAlert>
    <NEmpty v-if="planned?.length" class="crm-office-placeholder__empty" size="small">
      <template #extra>
        <div class="crm-office-placeholder__list">
          <p v-for="item in planned" :key="item" class="crm-office-placeholder__item">· {{ item }}</p>
        </div>
      </template>
    </NEmpty>
    <NEmpty v-else class="crm-office-placeholder__empty" description="暂无内容" size="small" />
  </NCard>
</template>

<style scoped>
.crm-office-placeholder__empty {
  margin-top: 12px;
}

.crm-office-placeholder__list {
  text-align: left;
}

.crm-office-placeholder__item {
  margin: 4px 0;
  font-size: 13px;
  opacity: 0.75;
}
</style>

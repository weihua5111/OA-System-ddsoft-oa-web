<script setup lang="ts">
/**
 * 订单详情 · 信息段（基本信息 / 回款信息 / 审批信息 / 系统信息）
 *
 * 20261029-chenweihua：
 * - 七个状态变体的段落差别只有「有没有」，字段本身一样 ——
 *   所以这里只负责渲染，字段与文案由 detailSections.ts 给；
 * - 关联客户 / 关联商机的值在原型里是链接，点开跳到对应详情页。
 */
import { NButton, NDescriptions, NDescriptionsItem } from 'naive-ui';
import type { OrderInfoSection } from '../detailTypes';

interface Props {
  /** 要渲染的段 */
  sections: OrderInfoSection[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 点了某个链接字段 */
  linkClick: [kind: 'customer' | 'opportunity'];
}>();
</script>

<template>
  <div class="crm-order-info">
    <section v-for="section in props.sections" :key="section.title" class="crm-order-info__block">
      <h4 class="crm-order-info__heading">
        <span class="crm-order-info__flag" />
        {{ section.title }}
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem v-for="item in section.items" :key="item.label" :label="item.label">
          <NButton v-if="item.link" text type="primary" size="small" @click="emit('linkClick', item.link)">
            {{ item.value }}
          </NButton>
          <template v-else>{{ item.value }}</template>
        </NDescriptionsItem>
      </NDescriptions>
      <NAlert v-if="section.tip" type="info" :bordered="false" size="small" class="crm-order-info__tip">
        {{ section.tip }}
      </NAlert>
    </section>
  </div>
</template>

<style scoped>
.crm-order-info {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.crm-order-info__heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.crm-order-info__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-order-info__tip {
  margin-top: 8px;
}
</style>

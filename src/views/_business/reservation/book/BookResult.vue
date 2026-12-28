<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约提交成功结果态：展示订单号 + 查看订单 / 继续预约 / 返回广场。
 */
import { NButton } from 'naive-ui';
import RsvIcon from '../components/RsvIcon.vue';

defineProps<{
  orderId: string;
}>();

const emit = defineEmits<{
  (e: 'order'): void;
  (e: 'plaza'): void;
  (e: 'again'): void;
}>();
</script>

<template>
  <section class="rsv-panel result">
    <div class="result__body">
      <span class="result__ico" aria-hidden="true">
        <RsvIcon name="check" :size="30" />
      </span>
      <h2 class="result__title">预约提交成功</h2>
      <p class="result__sub">预约单已生成，可在订单详情查看进度、凭证与后续操作。</p>
      <div class="result__no">
        <span>订单号</span>
        <strong>{{ orderId || '--' }}</strong>
      </div>
      <div class="result__actions">
        <NButton type="primary" @click="emit('order')">查看订单</NButton>
        <NButton secondary @click="emit('again')">继续预约</NButton>
        <NButton secondary @click="emit('plaza')">返回广场</NButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.result__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 18px;
  text-align: center;
}
.result__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  color: var(--pv-success);
  background: var(--pv-success-soft);
}
.result__title {
  margin: 6px 0 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--pv-text);
}
.result__sub {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.result__no {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding: 8px 16px;
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  font-size: 12.5px;
  color: var(--pv-muted);
}
.result__no strong {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.result__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
</style>

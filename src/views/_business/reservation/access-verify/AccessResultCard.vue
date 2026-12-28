<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 门禁核验-核验结果卡：展示放行/拒绝结论、关联订单信息与手动出场核销入口。
 * 依赖：shortTime；核验状态与出场核销调用集中在 access-verify/index.vue。
 */
import { NButton } from 'naive-ui';
import { shortTime } from '../shared/meta';

interface VerifyResult {
  allow: boolean;
  reason: string;
  orderId?: string;
}

defineProps<{
  result: VerifyResult;
  orderInfo: Api.Reservation.OrderDetail | null;
  orderLoading: boolean;
  checkedOut: boolean;
  checkoutLoading: boolean;
}>();
const emit = defineEmits<{
  (e: 'checkout'): void;
}>();
</script>

<template>
  <div class="rsv-av__result">
    <div class="rsv-av__result-head">
      <span class="rsv-av__result-badge" :class="result.allow ? 'is-ok' : 'is-no'">
        {{ result.allow ? '核验通过' : '核验未通过' }}
      </span>
      <span class="rsv-av__result-reason">{{ result.reason }}</span>
    </div>
    <div v-if="result.orderId" class="rsv-av__order">
      <div class="rsv-av__order-row">
        <span>订单</span>
        <strong>{{ orderInfo?.orderNo || result.orderId }}</strong>
      </div>
      <div class="rsv-av__order-row">
        <span>服务</span>
        <strong>{{ orderLoading ? '加载中...' : orderInfo?.serviceName || '--' }}</strong>
      </div>
      <div class="rsv-av__order-row">
        <span>时段</span>
        <strong>{{ shortTime(orderInfo?.slotTime) }}</strong>
      </div>
      <div class="rsv-av__order-row">
        <span>申请人</span>
        <strong>{{ orderInfo?.applicantName || '--' }}</strong>
      </div>
      <div class="rsv-av__order-foot">
        <span v-if="checkedOut" class="rsv-av__checked">已自动出场核销</span>
        <NButton size="small" type="primary" :loading="checkoutLoading" @click="emit('checkout')">出场核销</NButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rsv-av__result {
  border-top: 1px solid var(--av-border);
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rsv-av__result-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.rsv-av__result-badge {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}
.rsv-av__result-badge.is-ok {
  color: var(--pv-success);
  background: rgb(var(--success-color) / 0.16);
}
.rsv-av__result-badge.is-no {
  color: var(--pv-error);
  background: rgb(var(--error-color) / 0.16);
}
.rsv-av__result-reason {
  font-size: 13px;
  color: var(--av-text);
}
.rsv-av__order {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--av-order-bg, var(--pv-fill));
  border: 1px solid var(--av-border);
}
.rsv-av__order-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
  color: var(--av-muted);
  min-width: 0;
}
.rsv-av__order-row strong {
  color: var(--av-text);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rsv-av__order-foot {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 4px;
}
.rsv-av__checked {
  font-size: 12px;
  color: var(--pv-success);
}
@media (max-width: 960px) {
  .rsv-av__order {
    grid-template-columns: 1fr;
  }
}
</style>

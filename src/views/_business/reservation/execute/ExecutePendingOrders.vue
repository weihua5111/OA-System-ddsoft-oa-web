<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务执行页-待执行订单选择卡片：无 orderId 时展示当前真实可执行订单并回传选择动作。
 * 依赖：RsvIcon、StatusTag、shortTime；接口与状态集中在 execute/index.vue。
 */
import { NButton, NCard, NEmpty, NSkeleton, NText } from 'naive-ui';
import RsvIcon from '../components/RsvIcon.vue';
import StatusTag from '../components/StatusTag.vue';
import { shortTime } from '../shared/meta';

defineProps<{
  orders: Api.Reservation.Order[];
  loading: boolean;
}>();
const emit = defineEmits<{
  (e: 'pick', id: string): void;
}>();
</script>

<template>
  <NCard size="small" class="rsv-exe__pending">
    <div class="rsv-exe__pending-head">
      <strong>
        <RsvIcon name="list" :size="16" />
        选择待执行订单
      </strong>
      <NText depth="3">仅展示当前真实可执行的订单</NText>
    </div>
    <div v-if="loading" class="rsv-exe__pending-list">
      <div v-for="n in 2" :key="n" class="rsv-exe__sk">
        <NSkeleton text width="40%" :height="18" />
        <NSkeleton text />
      </div>
    </div>
    <div v-else-if="orders.length" class="rsv-exe__pending-list">
      <div v-for="o in orders" :key="o.id" class="rsv-exe__pending-row">
        <div class="rsv-exe__pending-main">
          <strong>{{ o.serviceName }}</strong>
          <span>{{ o.orderNo }} · {{ o.applicantName || '--' }} · {{ shortTime(o.slotTime) }}</span>
        </div>
        <StatusTag :status="o.status || ''" small />
        <NButton type="primary" size="small" @click="emit('pick', o.id)">开始执行</NButton>
      </div>
    </div>
    <NEmpty v-else description="暂无可执行订单，请从订单详情或调度工作台进入" />
    <p class="rsv-exe__hint">也可以从「订单详情」或「调度工作台」选择需执行的订单后进入本页。</p>
  </NCard>
</template>

<style scoped>
.rsv-exe__pending {
  margin-bottom: 14px;
}
.rsv-exe__pending-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.rsv-exe__pending-head strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--pv-text);
}
.rsv-exe__pending-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-exe__pending-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.rsv-exe__pending-main {
  flex: 1;
  min-width: 180px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-exe__pending-main strong {
  font-size: 13px;
  color: var(--pv-text);
}
.rsv-exe__pending-main span {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-exe__sk {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.rsv-exe__hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--pv-faint);
}
</style>

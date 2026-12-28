<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 我的预约订单卡片：形态图标瓦片 + 服务名/单号/状态 + 申请人与时段元信息 + 右侧操作。
 * 点击卡片或「查看详情」上抛 detail；去评价 / 去支付同样上抛，由父页负责路由。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import StatusTag from '../components/StatusTag.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { bizMeta, shortTime } from '../shared/meta';

const props = defineProps<{
  order: Api.Reservation.Order;
}>();

const emit = defineEmits<{
  (e: 'detail', id: string): void;
  (e: 'review', id: string): void;
  (e: 'pay', id: string): void;
}>();

const meta = computed(() => bizMeta(props.order.bizForm));

/** 测试 stub 不携带事件对象时 stopPropagation 失效，这里兜底忽略按钮冒泡 */
function openCard(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  if (target?.closest?.('button')) return;
  emit('detail', props.order.id);
}

function onDetail(e?: MouseEvent) {
  e?.stopPropagation?.();
  emit('detail', props.order.id);
}

function onReview(e?: MouseEvent) {
  e?.stopPropagation?.();
  emit('review', props.order.id);
}

function onPay(e?: MouseEvent) {
  e?.stopPropagation?.();
  emit('pay', props.order.id);
}
</script>

<template>
  <article class="rsv-my__row" :class="`tone-${meta.tone}`" @click="openCard">
    <span class="rsv-my__tile" aria-hidden="true">
      <RsvIcon :name="meta.icon" :size="20" />
    </span>
    <div class="rsv-my__main">
      <div class="rsv-my__titleline">
        <strong class="rsv-my__name">{{ order.serviceName }}</strong>
        <span class="rsv-my__no">{{ order.orderNo }}</span>
        <StatusTag :status="order.status" small />
      </div>
      <div v-if="order.applicantName || order.deptName || order.providerUserName" class="rsv-my__meta">
        <span v-if="order.applicantName">
          <RsvIcon name="user" :size="12" />
          {{ order.applicantName }}
        </span>
        <span v-if="order.deptName">
          <RsvIcon name="layers" :size="12" />
          {{ order.deptName }}
        </span>
        <span v-if="order.providerUserName">
          <RsvIcon name="wrench" :size="12" />
          {{ order.providerUserName }}
        </span>
      </div>
      <div class="rsv-my__times">
        <span>
          <RsvIcon name="clock" :size="12" />
          预约时段 {{ shortTime(order.slotTime) }}
        </span>
        <span>申请时间 {{ shortTime(order.createTime) }}</span>
      </div>
    </div>
    <div class="rsv-my__ops">
      <NButton size="small" secondary type="primary" @click="onDetail($event)">查看详情</NButton>
      <NButton v-if="order.status === 'result_confirmed'" size="small" type="primary" @click="onReview($event)">
        去评价
      </NButton>
      <NButton v-if="order.status === 'pending_payment'" size="small" type="warning" @click="onPay($event)">
        去支付
      </NButton>
    </div>
  </article>
</template>

<style scoped>
.rsv-my__row {
  --tile: var(--pv-primary);
  --tile-soft: var(--pv-primary-soft);
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}
.rsv-my__row:hover {
  border-color: var(--tile);
  box-shadow: var(--pv-shadow-md);
  transform: translateY(-1px);
}
.rsv-my__row.tone-info {
  --tile: var(--pv-info);
  --tile-soft: var(--pv-info-soft);
}
.rsv-my__row.tone-success {
  --tile: var(--pv-success);
  --tile-soft: var(--pv-success-soft);
}
.rsv-my__row.tone-warning {
  --tile: var(--pv-warning);
  --tile-soft: var(--pv-warning-soft);
}
.rsv-my__row.tone-danger {
  --tile: var(--pv-error);
  --tile-soft: var(--pv-error-soft);
}
.rsv-my__tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--tile);
  background: var(--tile-soft);
}
.rsv-my__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.rsv-my__titleline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.rsv-my__name {
  font-size: 14px;
  font-weight: 650;
  color: var(--pv-text);
}
.rsv-my__no {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-my__meta,
.rsv-my__times {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-my__meta span,
.rsv-my__times span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rsv-my__times {
  font-variant-numeric: tabular-nums;
}
.rsv-my__ops {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  flex: none;
}
@media (max-width: 720px) {
  .rsv-my__row {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .rsv-my__ops {
    width: 100%;
    justify-content: flex-start;
    padding-left: 58px;
  }
}
</style>

<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 调度工作台-待办行卡片：展示服务名称/状态/优先级/SLA 预警与行内操作（受理、驳回、转派、催办、详情、派单）。
 * 依赖：StatusTag、RsvIcon、shortTime；所有动作仅 emit 回 workbench/index.vue，不在子组件内调接口。
 */
import { NButton, NCard, NTag, NText } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';
import StatusTag from '../components/StatusTag.vue';
import { shortTime } from '../shared/meta';
import { prioClass, prioLabel } from './workbench-meta';

defineProps<{
  order: Api.Reservation.Order;
  actionId: string;
}>();

const emit = defineEmits<{
  (e: 'accept', order: Api.Reservation.Order): void;
  (e: 'reject', order: Api.Reservation.Order): void;
  (e: 'transfer', order: Api.Reservation.Order): void;
  (e: 'urge', order: Api.Reservation.Order): void;
  (e: 'detail', id: string): void;
  (e: 'dispatch', order: Api.Reservation.Order): void;
}>();

const { t } = usePortalText();
</script>

<template>
  <NCard size="small" class="rsv-wb__row">
    <div class="rsv-wb__row-inner">
      <div class="rsv-wb__main-info">
        <div class="rsv-wb__title-line">
          <strong>{{ order.serviceName }}</strong>
          <StatusTag :status="order.status || ''" small />
          <span class="rsv-chip" :class="prioClass(order.prio)">{{ prioLabel(order.prio) }}</span>
        </div>
        <NText depth="3" class="rsv-wb__no">
          {{ order.orderNo }} · {{ order.applicantName || '--' }} · {{ order.deptName || '--' }}
        </NText>
        <div class="rsv-wb__meta">
          <span>
            <RsvIcon name="clock" :size="12" />
            预约 {{ shortTime(order.slotTime) }}
          </span>
          <span :class="{ 'is-warn': order.slaResolveAt }">
            <RsvIcon name="warn" :size="12" />
            SLA {{ shortTime(order.slaResolveAt) }}
          </span>
        </div>
      </div>
      <div class="rsv-wb__row-acts">
        <NTag v-if="order.slaResolveAt" type="warning" size="small" :bordered="false">
          {{ shortTime(order.slaResolveAt) }}
        </NTag>
        <NButton
          v-if="order.status === 'submitted'"
          size="small"
          type="primary"
          :loading="actionId === order.id"
          @click="emit('accept', order)"
        >
          受理
        </NButton>
        <NButton
          v-if="order.status === 'submitted'"
          size="small"
          secondary
          type="error"
          :disabled="actionId === order.id"
          @click="emit('reject', order)"
        >
          驳回
        </NButton>
        <NButton
          v-if="order.providerUserName || order.status === 'assigned'"
          size="small"
          secondary
          @click="emit('transfer', order)"
        >
          {{ t('action', 'transfer') }}
        </NButton>
        <NButton v-if="order.taskId" size="small" secondary @click="emit('urge', order)">
          {{ t('action', 'urge') }}
        </NButton>
        <button type="button" class="rsv-wb__detail" @click="emit('detail', order.id)">
          {{ t('action', 'detail') }} →
        </button>
        <NButton type="primary" size="small" @click="emit('dispatch', order)">{{ t('action', 'dispatch') }}</NButton>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.rsv-wb__row {
  border-radius: calc(var(--pv-radius) + 2px);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.rsv-wb__row:hover {
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-md);
}
.rsv-wb__row-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
}
.rsv-wb__main-info {
  flex: 1 1 260px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.rsv-wb__title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.rsv-wb__title-line strong {
  font-size: 14px;
  color: var(--pv-text);
}
.rsv-wb__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-wb__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-wb__meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rsv-wb__meta .is-warn {
  color: var(--pv-warning);
  font-weight: 600;
}
.rsv-wb__row-acts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}
.rsv-wb__detail {
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.rsv-wb__detail:hover {
  text-decoration: underline;
}
</style>

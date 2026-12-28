<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约向导·确认步：订单摘要卡（服务/资源/时段/表单快照）+ 提交错误提示。
 */
import { NAlert } from 'naive-ui';
import RsvIcon from '../components/RsvIcon.vue';

interface FormEntry {
  key: string;
  value: string;
}

defineProps<{
  serviceId: string;
  resourceName: string;
  slotInfo: Api.Reservation.Slot | null;
  formEntries: FormEntry[];
  errorTip: string;
}>();
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="file" :size="16" />
        确认预约信息
      </span>
      <span class="summary-hint">核对无误后提交预约</span>
    </div>
    <div class="rsv-panel__body">
      <div class="summary-card">
        <div class="summary-row">
          <span class="summary-label">服务编号</span>
          <span class="summary-value">{{ serviceId || '--' }}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">预约资源</span>
          <span class="summary-value">{{ resourceName || '--' }}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">预约时段</span>
          <span class="summary-value">
            {{ slotInfo ? `${slotInfo.slotTime} ~ ${slotInfo.endTime}` : '--' }}
          </span>
        </div>
        <div class="summary-row">
          <span class="summary-label">表单信息</span>
          <div class="summary-value">
            <template v-if="formEntries.length">
              <span v-for="it in formEntries" :key="it.key" class="rsv-chip">{{ it.key }}：{{ it.value }}</span>
            </template>
            <span v-else>未填写表单</span>
          </div>
        </div>
      </div>
      <NAlert v-if="errorTip" type="error" :bordered="false" class="summary-error">{{ errorTip }}</NAlert>
    </div>
  </section>
</template>

<style scoped>
.summary-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.summary-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: calc(var(--pv-radius) + 2px);
  background: var(--pv-fill);
}
.summary-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 12.5px;
}
.summary-label {
  flex: none;
  width: 76px;
  color: var(--pv-muted);
}
.summary-value {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  word-break: break-all;
}
.summary-error {
  margin-top: 12px;
}
</style>

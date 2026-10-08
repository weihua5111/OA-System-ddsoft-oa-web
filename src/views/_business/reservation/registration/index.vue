<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 我的报名 / 电子票页 /reservation/registration：
 * 活动列表 + 内联二维码电子票（static_inline 模式可离线显示）。
 * UI：NaiveUI（NCard/NButton/NTag/NText/NEmpty）
 */
import { onMounted, ref } from 'vue';
import { fetchOrderPage } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import QrDisplay from '../components/QrDisplay.vue';
import StatusTag from '../components/StatusTag.vue';

const { t } = usePortalText();
const rows = ref<Api.Reservation.Order[]>([]);
const activeTicket = ref<Api.Reservation.Order | null>(null);

onMounted(async () => {
  try {
    const res = await fetchOrderPage({ pageNum: 1, pageSize: 50, bizForm: 'signup' });
    rows.value = res.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[registration] load failed:', e);
    rows.value = [];
  }
});

function showTicket(o: Api.Reservation.Order) {
  activeTicket.value = o;
}
</script>

<template>
  <div class="rsv-reg">
    <div class="rsv-reg__list">
      <NCard v-for="o in rows" :key="o.id" size="small" class="rsv-reg__row" @click="showTicket(o)">
        <div class="rsv-reg__row-inner">
          <strong class="rsv-reg__name">{{ o.serviceName }}</strong>
          <NText depth="3" class="rsv-reg__time">{{ o.slotTime }}</NText>
          <StatusTag :status="o.status" small />
          <NButton size="tiny" quaternary type="primary">{{ t('action', 'detail') }}</NButton>
        </div>
      </NCard>
      <NEmpty v-if="!rows.length" description="--" class="rsv-reg__empty" />
    </div>

    <!-- 电子票：内联二维码（static_inline），无需动态刷新 -->
    <NCard v-if="activeTicket" size="small" class="rsv-reg__ticket-panel">
      <h3>{{ activeTicket.serviceName }}</h3>
      <NText depth="3" class="rsv-reg__no">{{ activeTicket.orderNo }}</NText>
      <QrDisplay :order-id="activeTicket.id" qr-mode="static_inline" />
    </NCard>
  </div>
</template>

<style scoped>
.rsv-reg {
  display: flex;
  gap: 20px;
}
.rsv-reg__list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-reg__row {
  cursor: pointer;
}
.rsv-reg__row-inner {
  display: flex;
  align-items: center;
  gap: 14px;
}
.rsv-reg__name {
  flex: 1;
}
.rsv-reg__time {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.rsv-reg__empty {
  padding: 40px 0;
}
.rsv-reg__ticket-panel {
  width: 300px;
  align-self: flex-start;
}
.rsv-reg__ticket-panel h3 {
  margin: 0 0 4px;
  font-size: 15px;
}
.rsv-reg__no {
  display: block;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  margin-bottom: 12px;
}
</style>

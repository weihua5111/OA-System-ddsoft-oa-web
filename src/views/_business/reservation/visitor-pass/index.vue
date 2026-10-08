<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 访客通行码页 /reservation/visitor-pass?orderId=：
 * 动态二维码每 dynamicRefreshSec 秒换新码（倒计时显示），支持打印访客证。
 * window.print() 只打印凭证区（print 隐藏类隔离其余内容）。
 */
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { usePortalText, useServiceRuntime } from '@/hooks/reservation';
import QrDisplay from '../components/QrDisplay.vue';

const { t } = usePortalText();

const route = useRoute();
const orderId = (route.query.orderId as string) ?? '';
const visitorName = ref('');
const hostName = ref('');

const runtime = useServiceRuntime((route.query.serviceId as string) ?? '');

onMounted(() => {
  // 访客信息由凭证接口回填，此处仅展示 orderId 维度的凭证
  visitorName.value = (route.query.visitor as string) ?? '';
  hostName.value = (route.query.host as string) ?? '';
});

function print() {
  window.print();
}
</script>

<template>
  <div class="rsv-vp">
    <NCard class="rsv-vp__card">
      <template #header>
        <NTag type="info" size="small" :bordered="false">
          {{ runtime.config.value?.credentialType ?? 'visitor_pass' }}
        </NTag>
      </template>
      <NText v-if="visitorName" class="rsv-vp__meta">{{ visitorName }}</NText>
      <NText v-if="hostName" class="rsv-vp__meta">{{ hostName }}</NText>
      <QrDisplay
        :order-id="orderId"
        :qr-mode="runtime.config.value?.qrMode ?? 'dynamic'"
        :refresh-sec="runtime.config.value?.dynamicRefreshSec ?? 60"
      />
      <NButton class="rsv-vp__print" @click="print">{{ t('action', 'print') }}</NButton>
    </NCard>
  </div>
</template>

<style scoped>
.rsv-vp {
  display: flex;
  justify-content: center;
  padding-top: 6vh;
}
.rsv-vp__card {
  width: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.rsv-vp__meta {
  font-size: 14px;
}
.rsv-vp__print {
  margin-top: 8px;
}
@media print {
  body * {
    visibility: hidden;
  }
  .rsv-vp__card,
  .rsv-vp__card * {
    visibility: visible;
  }
  .rsv-vp__card {
    border: none;
  }
  .rsv-vp__print {
    display: none;
  }
}
</style>

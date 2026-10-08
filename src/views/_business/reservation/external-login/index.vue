<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 外部人员免登页 /reservation/external-login：手机号 + 验证码，登录后可查本人单据。
 * 三个匿名接口：send-code / login / orders。
 * UI：NaiveUI（NCard/NInput/NButton/NText）
 */
import { ref } from 'vue';
import { externalLogin, fetchExternalOrders, sendExternalCode } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';

const { t } = usePortalText();

const mobile = ref('');
const code = ref('');
const sent = ref(false);
// 20261007-chenweihua：token 必须留存——/external/orders 已改为强制校验 token，
// 只带 mobile 会被判为越权（手机号可枚举，能拉到他人单据）
const token = ref('');
const orders = ref<Api.Reservation.ExternalOrder[]>([]);

async function sendCode() {
  if (!mobile.value) return;
  try {
    await sendExternalCode(mobile.value);
    sent.value = true;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[external-login] sendCode failed:', e);
  }
}

async function login() {
  if (!mobile.value || !code.value) return;
  try {
    const loginRes = await externalLogin({ mobile: mobile.value, code: code.value });
    token.value = loginRes.data ?? '';
    const res = await fetchExternalOrders(mobile.value, token.value);
    orders.value = res.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[external-login] login failed:', e);
  }
}
</script>

<template>
  <div class="rsv-ext">
    <NCard size="small" class="rsv-ext__card">
      <NInput :value="mobile" :placeholder="t('nav', 'f_mobile')" @update:value="(v: any) => (mobile = v)" />
      <div class="rsv-ext__code-row">
        <NInput :value="code" :placeholder="t('nav', 'f_code')" @update:value="(v: any) => (code = v)" />
        <NButton secondary type="primary" :disabled="sent" @click="sendCode">{{ t('action', 'send_code') }}</NButton>
      </div>
      <NButton type="primary" block @click="login">{{ t('action', 'login') }}</NButton>
    </NCard>

    <div v-if="orders.length" class="rsv-ext__orders">
      <NCard v-for="o in orders" :key="o.id" size="small">
        <div class="rsv-ext__row">
          <strong>{{ o.serviceName }}</strong>
          <NText depth="3" class="rsv-ext__time">{{ o.slotTime }}</NText>
          <StatusTag :status="o.status" small />
        </div>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.rsv-ext {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding-top: 8vh;
}
.rsv-ext__card {
  width: 340px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rsv-ext__code-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.rsv-ext__code-row > :first-child {
  flex: 1;
}
.rsv-ext__orders {
  width: 640px;
  max-width: 92vw;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-ext__row {
  display: flex;
  align-items: center;
  gap: 14px;
}
.rsv-ext__row strong {
  flex: 1;
  font-size: 14px;
}
.rsv-ext__time {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
</style>

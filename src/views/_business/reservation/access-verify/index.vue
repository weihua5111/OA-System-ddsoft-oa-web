<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 门禁核验 /reservation/access-verify：扫码/刷证 → 核验 → 放行/拒绝反馈 + 订单信息 + 最近记录。
 * 依赖：accessVerify / accessCheckout / fetchOrderDetail、localDateTimeStr。
 * 约束：拒绝原因优先后端 reason；核验成功自动出场核销并 5 秒复位；仅回车触发，避免人工输入误核验。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { type InputInst, NButton, NInput, NText } from 'naive-ui';
import { accessCheckout, accessVerify, fetchOrderDetail } from '@/service/api/reservation';
import { localDateTimeStr, usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';
import AccessResultCard from './AccessResultCard.vue';
import AccessSidePanel from './AccessSidePanel.vue';

const { t } = usePortalText();
type Result = { allow: boolean; reason: string; orderId?: string } | null;
interface RecentRecord {
  id: number;
  time: string;
  token: string;
  allow: boolean;
  reason: string;
}

const token = ref('');
const gateId = ref('');
const verifying = ref(false);
const result = ref<Result>(null);
const orderInfo = ref<Api.Reservation.OrderDetail | null>(null);
const orderLoading = ref(false);
const checkoutLoading = ref(false);
const checkedOut = ref(false);
const records = ref<RecentRecord[]>([]);
const clock = ref(localDateTimeStr());
let seq = 0;
/** 放行后停留时长（毫秒），之后自动复位等待下一位 */
const holdMs = 5000;
let resetTimer: number | undefined;

const passCount = computed(() => records.value.filter(r => r.allow).length);
const denyCount = computed(() => records.value.filter(r => !r.allow).length);

function clearInput() {
  token.value = '';
}
function maskToken(raw: string) {
  return raw.length > 10 ? `${raw.slice(0, 4)}****${raw.slice(-4)}` : raw;
}
function pushRecord(raw: string, allow: boolean, reason: string) {
  seq += 1;
  records.value.unshift({ id: seq, time: localDateTimeStr(), token: maskToken(raw), allow, reason });
  if (records.value.length > 8) records.value = records.value.slice(0, 8);
}

async function loadOrderInfo(orderId: string) {
  orderLoading.value = true;
  try {
    const res = await fetchOrderDetail(orderId);
    if (result.value?.orderId === orderId) orderInfo.value = res?.data ?? null;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[access-verify] load order failed:', e);
  } finally {
    orderLoading.value = false;
  }
}

async function runCheckout(orderId: string, auto = false) {
  if (checkoutLoading.value) return;
  checkoutLoading.value = true;
  try {
    const res = await accessCheckout({ orderId, gateId: gateId.value || undefined });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '出场核销失败');
      return;
    }
    if (res?.data?.allow === false) {
      window.$message?.warning(res.data.reason || '出场核销未通过');
      return;
    }
    checkedOut.value = true;
    if (!auto) window.$message?.success('出场核销成功');
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[access-verify] checkout failed:', e);
    if (!auto) window.$message?.error('出场核销失败，请重试');
  } finally {
    checkoutLoading.value = false;
  }
}

function manualCheckout() {
  const orderId = result.value?.orderId;
  if (!orderId || checkoutLoading.value) return;
  runCheckout(orderId);
}

type VerifyRes = { data?: { allow: boolean; reason: string; orderId?: string } | null; error?: unknown };

/** 组装核验入参：18 位身份证走 idcard 模式，其余走 qrcode */
function buildVerifyParams(raw: string) {
  const isIdNo = /^\d{17}[\dXx]$/.test(raw);
  // gateId 空时不传（传 'default' 后端 Long 反序列化直接 400）；verifyMode 用冻结枚举 idcard
  return {
    token: isIdNo ? undefined : raw,
    idNo: isIdNo ? raw : undefined,
    gateId: gateId.value || undefined,
    verifyMode: isIdNo ? 'idcard' : 'qrcode',
    deviceIp: ''
  };
}

/** 拒绝原因优先取后端 reason；请求层错误取 message，绝不出空提示 */
function errorTextOf(error: unknown) {
  if (typeof error === 'object' && error && 'message' in error) {
    return String((error as { message?: string }).message ?? '');
  }
  return '';
}

/** 放行且有订单时：自动出场核销 + 拉订单信息 + 5 秒后自动复位 */
function afterAllow(orderId: string) {
  runCheckout(orderId, true);
  loadOrderInfo(orderId);
  window.clearTimeout(resetTimer);
  resetTimer = window.setTimeout(() => {
    result.value = null;
    orderInfo.value = null;
  }, holdMs);
}

function applyVerifyResult(raw: string, res: VerifyRes) {
  result.value = res?.data ?? { allow: false, reason: errorTextOf(res?.error) || '--' };
  pushRecord(raw, Boolean(result.value?.allow), result.value?.reason || '--');
  clearInput();
  const oid = result.value?.orderId;
  if (result.value?.allow && oid) afterAllow(oid);
}

/** 核验：token 可以是二维码内容，也可以是证件号（刷证） */
async function verify() {
  const raw = token.value.trim();
  if (!raw || verifying.value) return;
  verifying.value = true;
  result.value = null;
  orderInfo.value = null;
  checkedOut.value = false;
  let res: VerifyRes;
  try {
    res = await accessVerify(buildVerifyParams(raw));
  } catch (e) {
    res = { error: { message: String((e as { message?: string })?.message ?? '核验请求失败') } };
  }
  verifying.value = false;
  applyVerifyResult(raw, res);
}

/** 只在回车时核验——扫码枪/读卡器回传固定以回车结尾 */
function onKeyup(e: KeyboardEvent) {
  if (e.key === 'Enter') verify();
}

const tokenInput = ref<InputInst | null>(null);
onMounted(() => {
  tokenInput.value?.focus();
  clock.value = localDateTimeStr();
});
onUnmounted(() => window.clearTimeout(resetTimer));
</script>

<template>
  <div class="rsv-av" :class="{ 'is-allow': result?.allow, 'is-deny': result && !result.allow }">
    <header class="rsv-av__head">
      <div class="rsv-av__brand">
        <span class="rsv-av__logo"><RsvIcon name="shield" :size="24" /></span>
        <div>
          <span class="rsv-av__eyebrow">ACCESS VERIFY</span>
          <h1 class="rsv-av__title">门禁核验</h1>
        </div>
      </div>
      <div class="rsv-av__head-right">
        <span class="rsv-av__clock">{{ clock }}</span>
        <div class="rsv-av__gate">
          <NText depth="3" size="small">{{ t('nav', 'gate') }}</NText>
          <NInput
            :value="gateId"
            size="tiny"
            placeholder=""
            class="rsv-av__gate-input"
            @update:value="(v: string) => (gateId = v)"
          />
        </div>
      </div>
    </header>

    <div class="rsv-av__layout">
      <section class="rsv-av__main">
        <div class="rsv-av__stage">
          <!-- 待机 / 核验中 / 放行 / 拒绝 四态 -->
          <div v-if="verifying" class="rsv-av__state rsv-av__state--wait">...</div>
          <div v-else-if="result?.allow" class="rsv-av__state rsv-av__state--allow">✓</div>
          <div v-else-if="result" class="rsv-av__state rsv-av__state--deny">
            <span class="rsv-av__mark">&times;</span>
            <span class="rsv-av__reason">{{ result.reason }}</span>
          </div>
          <div v-else class="rsv-av__state rsv-av__state--idle">--</div>
        </div>

        <div class="rsv-av__scan">
          <NInput
            ref="tokenInput"
            class="rsv-av__input"
            :value="token"
            autofocus
            placeholder="扫描 / 粘贴凭证码，或输入 18 位证件号后回车核验"
            @keyup="onKeyup"
            @update:value="(v: string) => (token = v)"
          />
          <NButton
            type="primary"
            :loading="verifying"
            :disabled="verifying || !token.trim()"
            class="rsv-av__verify-btn"
            @click="verify"
          >
            开始核验
          </NButton>
        </div>

        <AccessResultCard
          v-if="result"
          :result="result"
          :order-info="orderInfo"
          :order-loading="orderLoading"
          :checked-out="checkedOut"
          :checkout-loading="checkoutLoading"
          @checkout="manualCheckout"
        />
      </section>

      <AccessSidePanel :records="records" :pass-count="passCount" :deny-count="denyCount" />
    </div>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：跟随系统明暗主题，默认浅色，html.dark 下保持核验终端深色效果 */
.rsv-av {
  --av-panel: var(--pv-surface);
  --av-border: var(--pv-border);
  --av-text: var(--pv-text);
  --av-muted: var(--pv-muted);
  --av-input-bg: var(--pv-fill);
  --av-order-bg: var(--pv-fill);
  --av-deny-text: var(--pv-error);
  --av-bg: radial-gradient(circle at 50% 0%, rgb(var(--primary-color) / 0.07), transparent 48%), var(--pv-surface);
  --av-bg-allow: radial-gradient(circle at 50% 0%, rgb(var(--success-color) / 0.14), transparent 52%), rgb(var(--success-color) / 0.05);
  --av-bg-deny: radial-gradient(circle at 50% 0%, rgb(var(--error-color) / 0.12), transparent 52%), rgb(var(--error-color) / 0.04);
  min-height: calc(100vh - 112px);
  border-radius: var(--pv-radius);
  background: var(--av-bg);
  color: var(--av-text);
  padding: 22px 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  transition: background 0.3s;
}
html.dark .rsv-av {
  --av-panel: rgb(17 26 44 / 0.92);
  --av-border: rgb(148 163 184 / 0.2);
  --av-text: rgb(226 232 240);
  --av-muted: rgb(148 163 184 / 0.78);
  --av-input-bg: rgb(15 23 42 / 0.85);
  --av-order-bg: rgb(15 23 42 / 0.6);
  --av-deny-text: rgb(254 202 202);
  --av-bg: radial-gradient(circle at 50% 0%, rgb(14 165 233 / 0.12), transparent 48%), rgb(9 16 30);
  --av-bg-allow: radial-gradient(circle at 50% 0%, rgb(74 222 128 / 0.2), transparent 52%), rgb(6 54 42);
  --av-bg-deny: radial-gradient(circle at 50% 0%, rgb(248 113 113 / 0.2), transparent 52%), rgb(69 10 10);
}
.rsv-av.is-allow {
  background: var(--av-bg-allow);
}
.rsv-av.is-deny {
  background: var(--av-bg-deny);
}
.rsv-av__head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--av-border);
}
.rsv-av__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rsv-av__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  color: var(--pv-primary);
  background: rgb(var(--primary-color) / 0.16);
}
.rsv-av__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 0.24em;
  color: var(--av-muted);
}
.rsv-av__title {
  margin: 0;
  font-size: 21px;
  letter-spacing: 0.12em;
  color: var(--av-text);
}
.rsv-av__head-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}
.rsv-av__clock {
  font-size: 15px;
  color: var(--av-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-av__gate {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rsv-av__gate-input {
  width: 120px;
}
.rsv-av__gate :deep(.n-input) {
  background: var(--av-input-bg);
  border: 1px solid var(--av-border);
  border-radius: 6px;
  color: var(--av-text);
  font-size: 12px;
  padding: 4px 8px;
}
.rsv-av__layout {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.85fr);
  gap: 18px;
  align-items: stretch;
}
.rsv-av__main {
  background: var(--av-panel);
  border: 1px solid var(--av-border);
  border-radius: 14px;
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.rsv-av__stage {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 30vh;
}
.rsv-av__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  font-variant-numeric: tabular-nums;
}
.rsv-av__state--idle,
.rsv-av__state--wait {
  font-size: 52px;
  color: var(--av-muted);
}
.rsv-av__state--allow {
  font-size: 118px;
  line-height: 1;
  color: var(--pv-success);
}
.rsv-av__state--deny {
  font-size: 24px;
  color: var(--av-deny-text);
}
.rsv-av__mark {
  font-size: 108px;
  line-height: 1;
  color: var(--pv-error);
}
.rsv-av__reason {
  max-width: 60vw;
  text-align: center;
  font-size: 24px;
  line-height: 1.5;
}
.rsv-av__scan {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.rsv-av__input {
  flex: 1 1 260px;
}
.rsv-av__input :deep(.n-input),
.rsv-av__input {
  background: var(--av-input-bg);
  border: 1px solid var(--av-border);
  border-radius: 8px;
  color: var(--av-text);
  font-size: 14px;
  /* 20261228-chenweihua：去掉外层额外 padding，固定高度与「开始核验」按钮一致 */
  box-sizing: border-box;
  height: 34px;
}
.rsv-av__verify-btn {
  flex: none;
}
@media (max-width: 960px) {
  .rsv-av__layout {
    grid-template-columns: 1fr;
  }
}
</style>

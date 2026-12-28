<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 外部人员免登页 /reservation/external-login：
 * 品牌/场景说明 + 手机号验证码登录（60s 重发倒计时、登录 loading、错误提示）+
 * 登录后外部订单卡片列表（刷新状态 / 退出重新登录）。
 *
 * 契约：三个匿名接口 sendExternalCode(mobile) / externalLogin({mobile,code}) / fetchExternalOrders(mobile,token)；
 * token 必须留存并随查单请求带上（后端已强制校验 token，只带 mobile 会被判越权）。
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import { NButton, NCard, NInput } from 'naive-ui';
import { externalLogin, fetchExternalOrders, sendExternalCode } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';
import RsvIcon from '../components/RsvIcon.vue';
import RsvEmpty from '../components/RsvEmpty.vue';
import { CREDENTIAL_LABEL, bizMeta, shortTime } from '../shared/meta';

const { t } = usePortalText();

const mobile = ref('');
const code = ref('');
const sent = ref(false);
// 20261007-chenweihua：token 必须留存——/external/orders 已改为强制校验 token，
// 只带 mobile 会被判为越权（手机号可枚举，能拉到他人单据）
const token = ref('');
const orders = ref<Api.Reservation.ExternalOrder[]>([]);
const loggingIn = ref(false);
const sendingCode = ref(false);
const loggedIn = ref(false);
const refreshing = ref(false);
const countdown = ref(0);
const formError = ref('');
let timer: ReturnType<typeof setInterval> | null = null;

const maskedMobile = computed(() => {
  const m = mobile.value.trim();
  if (m.length < 7) return m;
  return `${m.slice(0, 3)}****${m.slice(-4)}`;
});

function clearTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

/** 发码成功后的 60s 重发冷却，组件卸载时清掉定时器 */
function startCountdown() {
  clearTimer();
  countdown.value = 60;
  timer = setInterval(() => {
    countdown.value -= 1;
    if (countdown.value <= 0) {
      countdown.value = 0;
      clearTimer();
    }
  }, 1000);
}

function errMessage(e: unknown, fallback: string) {
  return (e as { message?: string })?.message || fallback;
}

function credLabel(o: Api.Reservation.ExternalOrder) {
  const c = o.credential;
  if (!c) return '';
  return CREDENTIAL_LABEL[c.credentialType] ?? c.credentialType;
}

async function sendCode() {
  if (!mobile.value || sendingCode.value || countdown.value > 0) return;
  formError.value = '';
  sendingCode.value = true;
  try {
    const res = await sendExternalCode(mobile.value);
    // 20261228-chenweihua：业务失败要提示并保持按钮可点，否则误置 sent 后无法重发
    if (res?.error) {
      const message = (res.error as Error).message || '验证码发送失败';
      formError.value = message;
      window.$message?.error(message);
      return;
    }
    sent.value = true;
    startCountdown();
    window.$message?.success('验证码已发送，请注意查收');
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[external-login] sendCode failed:', e);
    formError.value = errMessage(e, '验证码发送失败，请稍后重试');
  } finally {
    sendingCode.value = false;
  }
}

/** 查本人单据：token 必传；业务失败展示文案并返回 false */
async function loadOrders() {
  const res = await fetchExternalOrders(mobile.value, token.value);
  if (res?.error) {
    const message = (res.error as Error).message || '查询单据失败';
    formError.value = message;
    window.$message?.error(message);
    orders.value = [];
    return false;
  }
  orders.value = res?.data ?? [];
  return true;
}

async function login() {
  if (!mobile.value || !code.value || loggingIn.value) return;
  formError.value = '';
  loggingIn.value = true;
  try {
    const loginRes = await externalLogin({ mobile: mobile.value, code: code.value });
    if (loginRes?.error) {
      const message = (loginRes.error as Error).message || '登录失败';
      formError.value = message;
      window.$message?.error(message);
      return;
    }
    token.value = loginRes.data ?? '';
    await loadOrders();
    loggedIn.value = true;
    clearTimer();
    countdown.value = 0;
    window.$message?.success('登录成功');
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[external-login] login failed:', e);
    formError.value = errMessage(e, '登录失败，请稍后重试');
  } finally {
    loggingIn.value = false;
  }
}

/** 登录后刷新单据：复用既有查单接口，成功后更新列表并提示 */
async function refreshOrders() {
  if (refreshing.value || !token.value) return;
  refreshing.value = true;
  formError.value = '';
  try {
    const ok = await loadOrders();
    if (ok) window.$message?.success('单据已刷新');
  } catch (e) {
    // 20261228-chenweihua：外部用户不暴露底层异常文案，统一兜底提示并记录日志
    // eslint-disable-next-line no-console
    console.error('[external-login] refresh failed:', e);
    formError.value = '刷新失败，请稍后重试';
    window.$message?.error('刷新失败，请稍后重试');
  } finally {
    refreshing.value = false;
  }
}

function logout() {
  clearTimer();
  countdown.value = 0;
  sent.value = false;
  token.value = '';
  code.value = '';
  orders.value = [];
  formError.value = '';
  loggedIn.value = false;
  window.$message?.success('已退出登录');
}

onBeforeUnmount(clearTimer);
</script>

<template>
  <div class="rsv-page rsv-ext">
    <div class="rsv-ext__shell" :class="{ 'is-orders': loggedIn }">
      <!-- 品牌 / 场景说明区 -->
      <section class="rsv-ext__hero">
        <span class="rsv-ext__badge">
          <RsvIcon name="login" :size="14" />
          外部人员通道
        </span>
        <h1 class="rsv-ext__title">预约单查询</h1>
        <p class="rsv-ext__desc">无需内部账号，使用预约时登记的手机号验证码登录，即可查看本人预约单与凭证状态。</p>
        <ul class="rsv-ext__points">
          <li>
            <span class="rsv-ext__point-ico"><RsvIcon name="shield" :size="15" /></span>
            <span>验证码登录校验，只展示当前手机号关联的预约单</span>
          </li>
          <li>
            <span class="rsv-ext__point-ico"><RsvIcon name="file" :size="15" /></span>
            <span>可查看服务名称、订单号、预约时段与实时状态</span>
          </li>
          <li>
            <span class="rsv-ext__point-ico"><RsvIcon name="idcard" :size="15" /></span>
            <span>已签发凭证的订单会同步标注凭证类型</span>
          </li>
        </ul>
      </section>

      <!-- 登录表单 / 登录后订单区 -->
      <section class="rsv-panel rsv-ext__panel">
        <template v-if="!loggedIn">
          <header class="rsv-panel__head">
            <span class="rsv-panel__title">
              <RsvIcon name="login" :size="15" />
              手机号验证码登录
            </span>
            <span v-if="sent" class="rsv-chip rsv-chip--success">验证码已发送</span>
          </header>
          <div class="rsv-panel__body rsv-ext__form">
            <div class="rsv-ext__field">
              <span class="rsv-ext__label">{{ t('nav', 'f_mobile') }}</span>
              <NInput
                :value="mobile"
                size="large"
                :placeholder="t('nav', 'f_mobile')"
                @update:value="(v: any) => (mobile = v)"
              />
            </div>
            <div class="rsv-ext__field">
              <span class="rsv-ext__label">{{ t('nav', 'f_code') }}</span>
              <div class="rsv-ext__code-row">
                <NInput
                  :value="code"
                  size="large"
                  :placeholder="t('nav', 'f_code')"
                  @update:value="(v: any) => (code = v)"
                />
                <NButton
                  secondary
                  type="primary"
                  size="large"
                  :disabled="countdown > 0 || sendingCode"
                  :loading="sendingCode"
                  @click="sendCode"
                >
                  {{ countdown > 0 ? `${countdown}s 后重发` : t('action', 'send_code') }}
                </NButton>
              </div>
            </div>
            <p v-if="formError" class="rsv-ext__error">{{ formError }}</p>
            <NButton type="primary" size="large" block :loading="loggingIn" :disabled="loggingIn" @click="login">
              {{ t('action', 'login') }}
            </NButton>
            <p class="rsv-ext__tip">请确认手机号与预约时登记的一致；未收到验证码可稍后重试。</p>
          </div>
        </template>

        <template v-else>
          <header class="rsv-panel__head">
            <span class="rsv-panel__title">
              <RsvIcon name="file" :size="15" />
              我的预约单
            </span>
            <div class="rsv-ext__head-ops">
              <span class="rsv-ext__masked">{{ maskedMobile }}</span>
              <NButton size="tiny" secondary :loading="refreshing" @click="refreshOrders">刷新</NButton>
              <NButton size="tiny" secondary @click="logout">退出登录</NButton>
            </div>
          </header>
          <div class="rsv-panel__body rsv-ext__result">
            <p v-if="formError" class="rsv-ext__error">{{ formError }}</p>
            <div v-if="orders.length" class="rsv-ext__orders">
              <div v-for="o in orders" :key="o.id" class="rsv-ext__order">
                <NCard size="small" class="rsv-ext__order-card">
                  <div class="rsv-ext__order-row">
                    <div class="rsv-ext__order-main">
                      <div class="rsv-ext__order-title">
                        <strong>{{ o.serviceName }}</strong>
                        <span v-if="o.orderNo" class="rsv-ext__order-no">{{ o.orderNo }}</span>
                        <StatusTag :status="o.status" small />
                      </div>
                      <div class="rsv-ext__order-meta">
                        <span>
                          <RsvIcon name="clock" :size="12" />
                          {{ shortTime(o.slotTime) }}
                        </span>
                        <span class="rsv-chip">{{ bizMeta(o.bizForm).short }}</span>
                        <span v-if="o.credential" class="rsv-chip rsv-chip--info">{{ credLabel(o) }}</span>
                      </div>
                    </div>
                    <NButton size="tiny" secondary type="primary" :loading="refreshing" @click="refreshOrders">
                      刷新状态
                    </NButton>
                  </div>
                </NCard>
              </div>
            </div>
            <RsvEmpty
              v-else
              icon="search"
              title="暂无关联单据"
              description="当前手机号下没有查询到预约单，请确认手机号是否与预约时一致，或点击刷新重试。"
            />
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：外部登录页改为居中双栏认证卡，登录后自动切换为窄侧栏 + 宽单据区 */
.rsv-ext {
  align-items: center;
  justify-content: center;
}
.rsv-ext__shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 400px);
  gap: 20px;
  width: 100%;
  max-width: 880px;
  margin: 0 auto;
  align-items: stretch;
}
.rsv-ext__shell.is-orders {
  grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
  max-width: 1040px;
  align-items: start;
}
.rsv-ext__hero {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 28px 26px;
  overflow: hidden;
  border-radius: calc(var(--pv-radius) + 12px);
  color: rgb(255 255 255);
  background:
    radial-gradient(circle at 100% 0%, rgb(255 255 255 / 0.22), transparent 55%),
    linear-gradient(140deg, var(--pv-primary) 0%, var(--pv-info) 100%);
  box-shadow: var(--pv-shadow-md);
}
.rsv-ext__shell.is-orders .rsv-ext__hero {
  padding: 20px 18px;
  gap: 10px;
  position: sticky;
  top: 12px;
}
.rsv-ext__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  background: rgb(255 255 255 / 0.18);
}
.rsv-ext__title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: 0.01em;
}
.rsv-ext__shell.is-orders .rsv-ext__title {
  font-size: 20px;
}
.rsv-ext__desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: rgb(255 255 255 / 0.88);
}
.rsv-ext__points {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}
.rsv-ext__points li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.55;
  color: rgb(255 255 255 / 0.92);
  background: rgb(255 255 255 / 0.1);
}
.rsv-ext__point-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.18);
}
.rsv-ext__panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  box-shadow: var(--pv-shadow-sm);
}
.rsv-ext__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 20px 22px;
}
.rsv-ext__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rsv-ext__label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.rsv-ext__code-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rsv-ext__code-row > :first-child {
  flex: 1;
  min-width: 0;
}
.rsv-ext__error {
  margin: 0;
  padding: 8px 10px;
  border-radius: var(--pv-radius);
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--pv-error);
  background: var(--pv-error-soft);
}
.rsv-ext__tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
  text-align: center;
}
.rsv-ext__head-ops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.rsv-ext__masked {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-ext__result {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-ext__orders {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-ext__order-card {
  border-radius: 12px;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.rsv-ext__order-card:hover {
  border-color: var(--pv-primary-border, var(--pv-border));
  box-shadow: var(--pv-shadow-sm);
}
.rsv-ext__order-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.rsv-ext__order-main {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  flex: 1 1 200px;
}
.rsv-ext__order-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.rsv-ext__order-title strong {
  font-size: 14px;
  font-weight: 650;
  color: var(--pv-text);
}
.rsv-ext__order-no {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-ext__order-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-ext__order-meta > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
@media (max-width: 860px) {
  .rsv-ext__shell,
  .rsv-ext__shell.is-orders {
    grid-template-columns: minmax(0, 1fr);
    max-width: 520px;
    align-items: stretch;
  }
  .rsv-ext__hero,
  .rsv-ext__shell.is-orders .rsv-ext__hero {
    position: static;
    padding: 20px 18px;
  }
  .rsv-ext__title,
  .rsv-ext__shell.is-orders .rsv-ext__title {
    font-size: 20px;
  }
}
</style>

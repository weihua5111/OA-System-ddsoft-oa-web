<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 访客通行码页 /reservation/visitor-pass?orderId=：
 * 顶部订单选择（仅无 orderId 时加载）+ 渐变通行证卡（站点名/凭证类型/访客接待人/
 * 动态二维码/状态提示/打印）。打印样式只暴露凭证区。
 *
 * 契约：无 serviceId 时 runtime 不发请求；credentialType 未配置/未知值显示中文兜底「访客通行证」
 * （20261228-chenweihua：界面不裸露 visitor_pass 这类内部键名）；
 * QrDisplay 透传 orderId / qrMode / refreshSec；打印调用 window.print。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NSelect, NTag } from 'naive-ui';
import { fetchOrderPage } from '@/service/api/reservation';
import { usePortalConfig, usePortalText, useServiceRuntime } from '@/hooks/reservation';
import QrDisplay from '../components/QrDisplay.vue';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { CREDENTIAL_LABEL } from '../shared/meta';

const { t } = usePortalText();
const { siteName } = usePortalConfig();
const route = useRoute();
const router = useRouter();

const orderId = (route.query.orderId as string) ?? '';
const visitorName = computed(() => (route.query.visitor as string) ?? '');
const hostName = computed(() => (route.query.host as string) ?? '');

const runtime = useServiceRuntime((route.query.serviceId as string) ?? '');

/** 凭证类型枚举 → 中文展示（未配置或未知值统一回落「访客通行证」，不把内部键名露到界面） */
const credLabel = computed(() => {
  const fallback = CREDENTIAL_LABEL.visitor_pass ?? '访客通行证';
  const v = runtime.config.value?.credentialType;
  if (!v) return fallback;
  return CREDENTIAL_LABEL[v] ?? fallback;
});

const qrMode = computed<Api.Reservation.QrMode>(() => runtime.config.value?.qrMode ?? 'dynamic');
const refreshSec = computed(() => runtime.config.value?.dynamicRefreshSec ?? 60);
const modeHint = computed(() =>
  qrMode.value === 'dynamic'
    ? `动态二维码每 ${refreshSec.value} 秒自动刷新，请向工作人员出示`
    : '静态票码可离线出示，请妥善保管并在入场时核验'
);

/** 侧栏直达时的订单选择（仅未带 orderId 才加载，带参进入不额外请求） */
const orderOptions = ref<Array<{ label: string; value: string }>>([]);
const loadingOrders = ref(false);
const loadFailed = ref(false);
/** 订单 id → 所属服务 id，选中后一并带进 query 以便加载运行时配置（凭证类型/刷新周期） */
const orderService = new Map<string, string>();

async function loadVisitorOrders() {
  loadingOrders.value = true;
  loadFailed.value = false;
  try {
    // 20261228-chenweihua：真实分页接口不支持 keyword 关键字过滤，改为客户端按服务名筛访客类订单
    // （筛不到时回落全量，避免服务命名不含「访客」时下拉为空、页面无路可走）
    const res = await fetchOrderPage({ pageNum: 1, pageSize: 100 });
    const rows = res?.data?.rows ?? [];
    const visits = rows.filter(o => (o.serviceName ?? '').includes('访客'));
    const list = visits.length ? visits : rows;
    orderOptions.value = list.map(o => {
      if (o.serviceId) orderService.set(String(o.id), String(o.serviceId));
      return { label: `${o.orderNo ?? o.id} · ${o.serviceName ?? ''}`.trim(), value: String(o.id) };
    });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[visitor-pass] load orders failed:', e);
    orderOptions.value = [];
    loadFailed.value = true;
  } finally {
    loadingOrders.value = false;
  }
}

function pickOrder(id: string) {
  if (!id) return;
  const serviceId = orderService.get(id);
  router.push({
    path: '/reservation/visitor-pass',
    query: serviceId ? { orderId: id, serviceId } : { orderId: id }
  });
}

onMounted(() => {
  if (!orderId) loadVisitorOrders();
});

function print() {
  window.print();
}
</script>

<template>
  <div class="rsv-page rsv-vp">
    <RsvPageHead
      eyebrow="访客接待"
      title="访客通行证"
      subtitle="出示动态二维码完成门禁核验，支持打印纸质访客证"
      icon="idcard"
    />

    <!-- 20261228-chenweihua：通行证与订单选择左右并排，仅带 orderId 时通行证居中 -->
    <div class="rsv-vp__stage" :class="{ 'is-single': !!orderId }">
      <!-- 渐变通行证卡：打印时只保留这一块 -->
      <article class="rsv-vp__card">
        <header class="rsv-vp__card-head">
          <div class="rsv-vp__site">
            <span class="rsv-vp__site-ico" aria-hidden="true">
              <RsvIcon name="idcard" :size="22" />
            </span>
            <div class="rsv-vp__site-text">
              <strong class="rsv-vp__site-name">{{ siteName }}</strong>
              <span class="rsv-vp__site-sub">VISITOR PASS</span>
            </div>
          </div>
          <span class="rsv-vp__type">
            <NTag type="info" size="small" :bordered="false">{{ credLabel }}</NTag>
          </span>
        </header>

        <div class="rsv-vp__card-body">
          <div class="rsv-vp__qr">
            <QrDisplay :order-id="orderId" :qr-mode="qrMode" :refresh-sec="refreshSec" />
          </div>

          <div class="rsv-vp__meta-list">
            <div v-if="visitorName" class="rsv-vp__meta-row">
              <span class="rsv-vp__meta-label">访客</span>
              <span class="rsv-vp__meta">{{ visitorName }}</span>
            </div>
            <div v-if="hostName" class="rsv-vp__meta-row">
              <span class="rsv-vp__meta-label">接待人</span>
              <span class="rsv-vp__meta">{{ hostName }}</span>
            </div>
            <div v-if="!visitorName && !hostName" class="rsv-vp__meta-row">
              <span class="rsv-vp__meta-label">访客信息</span>
              <span class="rsv-vp__meta-note">
                {{ orderId ? '访客与接待人信息以订单为准' : '请先从右侧选择访客订单' }}
              </span>
            </div>
          </div>

          <p class="rsv-vp__hint">
            <RsvIcon name="info" :size="14" />
            <span>{{ modeHint }}</span>
          </p>
        </div>

        <footer class="rsv-vp__card-foot">
          <NButton class="rsv-vp__print" type="primary" block @click="print">
            <template #icon>
              <RsvIcon name="download" :size="15" />
            </template>
            {{ t('action', 'print') }}
          </NButton>
        </footer>
      </article>

      <!-- 仅未带 orderId 时展示订单选择：客户端按服务名筛「访客」类，筛不到回落全量 -->
      <section v-if="!orderId" class="rsv-panel rsv-vp__pick">
        <div class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="search" :size="15" />
            选择访客订单
          </span>
        </div>
        <div class="rsv-panel__body rsv-vp__pick-body">
          <NSelect
            :options="orderOptions"
            :loading="loadingOrders"
            filterable
            placeholder="请选择访客预约订单"
            @update:value="(v: string) => pickOrder(v)"
          />
          <p v-if="!loadingOrders && !orderOptions.length" class="rsv-vp__pick-hint">
            {{ loadFailed ? '访客订单加载失败，请稍后重试。' : '暂无可展示的访客预约订单，请先完成访客预约。' }}
          </p>
          <p v-else-if="!loadingOrders" class="rsv-vp__pick-hint">
            已优先筛选服务名称含「访客」的订单，选择后将自动加载对应凭证配置。
          </p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.rsv-vp {
  max-width: 1040px;
  margin: 0 auto;
}
/* 20261228-chenweihua：通行证与订单选择并排，窄屏自动堆叠 */
.rsv-vp__stage {
  display: grid;
  grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
  justify-content: center;
  width: 100%;
  max-width: 880px;
  margin: 0 auto;
}
.rsv-vp__stage.is-single {
  grid-template-columns: minmax(0, 420px);
  max-width: 420px;
}
.rsv-vp__pick {
  width: 100%;
  overflow: hidden;
}
.rsv-vp__pick-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-vp__pick-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.rsv-vp__card {
  width: 100%;
  max-width: 100%;
  overflow: hidden;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 10px);
  box-shadow: var(--pv-shadow-md);
}
.rsv-vp__card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 18px;
  color: rgb(255 255 255);
  background: linear-gradient(120deg, var(--pv-primary) 0%, var(--pv-info) 100%);
}
.rsv-vp__site {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.rsv-vp__site-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.18);
}
.rsv-vp__site-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.rsv-vp__site-name {
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rsv-vp__site-sub {
  font-size: 10px;
  letter-spacing: 0.12em;
  opacity: 0.78;
}
.rsv-vp__type {
  flex: none;
}
.rsv-vp__type :deep(.n-tag) {
  background: rgb(255 255 255 / 0.18);
  color: rgb(255 255 255);
}
.rsv-vp__card-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 18px 6px;
}
.rsv-vp__qr {
  display: flex;
  justify-content: center;
  padding: 14px;
  border: 1px dashed var(--pv-border);
  border-radius: calc(var(--pv-radius) + 6px);
  background: var(--pv-surface);
}
.rsv-vp__meta-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-vp__meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border-radius: var(--pv-radius);
  background: var(--pv-primary-softer);
}
.rsv-vp__meta-label {
  font-size: 12px;
  color: var(--pv-muted);
  flex: none;
}
.rsv-vp__meta {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  text-align: right;
  word-break: break-word;
}
.rsv-vp__meta-note {
  font-size: 12px;
  color: var(--pv-muted);
  text-align: right;
}
.rsv-vp__hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 8px 10px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-text-2);
  background: var(--pv-info-soft);
}
.rsv-vp__hint svg {
  flex: none;
  margin-top: 2px;
  color: var(--pv-info);
}
.rsv-vp__card-foot {
  padding: 12px 18px 18px;
}
@media (max-width: 820px) {
  .rsv-vp__stage,
  .rsv-vp__stage.is-single {
    grid-template-columns: minmax(0, 420px);
    justify-content: center;
  }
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
    box-shadow: none;
  }
  .rsv-vp__print {
    display: none;
  }
}
</style>

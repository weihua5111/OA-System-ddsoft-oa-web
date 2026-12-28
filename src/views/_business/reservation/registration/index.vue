<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 我的报名 / 电子票页 /reservation/registration：
 * 活动列表 + 内联二维码电子票（static_inline 模式可离线显示）。
 *
 * 20261228-chenweihua 重做：上半部分活动报名（ServiceCard 展示开放活动），
 * 下半部分我的报名记录（概览统计 + 富卡片 + 选中电子票面板），保留取消/驳回不可出示电子票契约。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NSkeleton } from 'naive-ui';
import { fetchOrderPage, fetchServiceCatalog } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvStat from '../components/RsvStat.vue';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import ServiceCard from '../components/ServiceCard.vue';
import StatusTag from '../components/StatusTag.vue';
import QrDisplay from '../components/QrDisplay.vue';

const router = useRouter();
const { t } = usePortalText();

/** 终态：不再计入「待参加」 */
const TERMINAL: string[] = ['completed', 'cancelled', 'rejected', 'noshow', 'expired', 'passed'];

const services = ref<Api.Reservation.ServiceCatalogItem[]>([]);
const servicesLoading = ref(false);
const servicesFailed = ref(false);
const rows = ref<Api.Reservation.Order[]>([]);
const ordersLoading = ref(false);
const ordersFailed = ref(false);
const activeTicket = ref<Api.Reservation.Order | null>(null);

const stats = computed(() => {
  const list = rows.value;
  return {
    total: list.length,
    pending: list.filter(o => !TERMINAL.includes(o.status)).length,
    done: list.filter(o => o.status === 'completed').length,
    cancelled: list.filter(o => o.status === 'cancelled').length
  };
});

async function loadServices() {
  servicesLoading.value = true;
  servicesFailed.value = false;
  try {
    const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 50, bizForm: 'signup' });
    if (res?.error) {
      servicesFailed.value = true;
      services.value = [];
      return;
    }
    services.value = res?.data?.rows ?? [];
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[registration] services load failed:', e);
    servicesFailed.value = true;
    services.value = [];
  } finally {
    servicesLoading.value = false;
  }
}

async function loadOrders() {
  ordersLoading.value = true;
  ordersFailed.value = false;
  try {
    const res = await fetchOrderPage({ pageNum: 1, pageSize: 50, bizForm: 'signup' });
    if (res?.error) {
      ordersFailed.value = true;
      rows.value = [];
      return;
    }
    rows.value = res?.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[registration] load failed:', e);
    ordersFailed.value = true;
    rows.value = [];
  } finally {
    ordersLoading.value = false;
  }
}

function reloadAll() {
  loadServices();
  loadOrders();
}

function openDetail(id: string) {
  router.push({ path: '/reservation/detail', query: { serviceId: id } });
}

function goPlaza() {
  router.push('/reservation');
}

function bookService(id: string) {
  router.push({ path: '/reservation/book', query: { serviceId: id } });
}

function ticketBlocked(o: Api.Reservation.Order) {
  return o.status === 'cancelled' || o.status === 'rejected';
}

function showTicket(o: Api.Reservation.Order) {
  // 20261228-chenweihua：已取消/已驳回的报名单不应出示有效电子票
  if (ticketBlocked(o)) {
    window.$message?.warning('该报名已取消或驳回，无法出示电子票');
    return;
  }
  activeTicket.value = o;
}

function closeTicket() {
  activeTicket.value = null;
}

/** 20261228-chenweihua：「查看详情」按钮原先没接任何事件，改为跳订单详情 */
function goDetail(id: string) {
  router.push({ path: '/reservation/order-detail', query: { id } });
}

onMounted(() => {
  loadServices();
  loadOrders();
});
</script>

<template>
  <div class="rsv-page reg">
    <RsvPageHead title="活动报名" subtitle="浏览开放中的活动并管理我的报名电子票" eyebrow="预约大厅" icon="ticket">
      <template #actions>
        <NButton secondary @click="reloadAll">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          刷新
        </NButton>
        <NButton secondary @click="goPlaza">
          <template #icon>
            <RsvIcon name="grid" :size="15" />
          </template>
          返回广场
        </NButton>
      </template>
    </RsvPageHead>

    <!-- 上半部分：报名活动 -->
    <section class="reg-section">
      <div class="reg-section__head">
        <h2 class="reg-section__title">
          <RsvIcon name="ticket" :size="17" />
          报名活动
        </h2>
        <span class="reg-section__count">共 {{ services.length }} 项开放中</span>
      </div>
      <div v-if="servicesLoading && !services.length" class="rsv-grid" aria-busy="true">
        <div v-for="n in 3" :key="n" class="rsv-panel reg-sk">
          <NSkeleton text width="55%" :height="18" />
          <NSkeleton text :repeat="2" />
          <NSkeleton text width="35%" />
        </div>
      </div>
      <section v-else-if="servicesFailed" class="rsv-panel">
        <RsvEmpty icon="warn" title="活动列表加载失败" description="请检查网络或稍后重试">
          <NButton type="primary" @click="loadServices">重新加载</NButton>
        </RsvEmpty>
      </section>
      <section v-else-if="services.length" class="rsv-grid">
        <ServiceCard v-for="s in services" :key="s.id" :service="s" @open="openDetail" @book="bookService" />
      </section>
      <section v-else class="rsv-panel">
        <RsvEmpty icon="ticket" title="暂无可报名活动" description="运营人员上架活动后会显示在这里" />
      </section>
    </section>

    <!-- 下半部分：我的报名记录 + 电子票 -->
    <section class="reg-section">
      <div class="reg-section__head">
        <h2 class="reg-section__title">
          <RsvIcon name="list" :size="17" />
          我的报名记录
        </h2>
        <span class="reg-section__count">共 {{ stats.total }} 条</span>
      </div>

      <div class="rsv-grid--stats">
        <RsvStat label="报名数" :value="stats.total" icon="ticket" tone="primary" hint="全部报名记录" />
        <RsvStat label="待参加" :value="stats.pending" icon="calplus" tone="info" hint="待审核/已通过/待参加" />
        <RsvStat label="已完成" :value="stats.done" icon="check" tone="success" hint="活动已完成" />
        <RsvStat label="已取消" :value="stats.cancelled" icon="close" tone="neutral" hint="已取消的报名" />
      </div>

      <!-- 20261228-chenweihua：未展开电子票时列表占满整行，与 reg-orders 同宽 -->
      <div class="reg-orders" :class="{ 'has-ticket': activeTicket }">
        <div class="reg-list">
          <div v-if="ordersLoading && !rows.length" class="rsv-panel" aria-busy="true">
            <div class="rsv-panel__body reg-sk">
              <NSkeleton text width="45%" :height="18" />
              <NSkeleton text :repeat="2" />
            </div>
          </div>
          <section v-else-if="ordersFailed" class="rsv-panel">
            <RsvEmpty icon="warn" title="报名记录加载失败" description="请检查网络或稍后重试">
              <NButton type="primary" @click="loadOrders">重新加载</NButton>
            </RsvEmpty>
          </section>
          <section v-else-if="!rows.length" class="rsv-panel">
            <RsvEmpty icon="list" title="暂无报名记录" description="在上方选择活动完成报名后，记录会显示在这里" />
          </section>
          <template v-else>
            <article
              v-for="o in rows"
              :key="o.id"
              class="rsv-panel rsv-reg__row reg-row"
              :class="{ 'is-active': activeTicket?.id === o.id }"
            >
              <div class="reg-row__main">
                <span class="reg-row__ico" aria-hidden="true">
                  <RsvIcon name="ticket" :size="18" />
                </span>
                <div class="reg-row__text">
                  <div class="reg-row__top">
                    <strong class="reg-row__name">{{ o.serviceName }}</strong>
                    <StatusTag :status="o.status" small />
                  </div>
                  <div class="reg-row__meta">
                    <span class="rsv-chip">
                      <RsvIcon name="tag" :size="11" />
                      {{ o.orderNo }}
                    </span>
                    <span v-if="o.slotTime" class="rsv-chip">
                      <RsvIcon name="clock" :size="11" />
                      {{ o.slotTime }}
                    </span>
                    <span v-if="o.applicantName" class="rsv-chip">
                      <RsvIcon name="user" :size="11" />
                      {{ o.applicantName }}
                    </span>
                  </div>
                </div>
              </div>
              <div class="reg-row__actions">
                <span v-if="ticketBlocked(o)" class="rsv-chip rsv-chip--danger">不可出示电子票</span>
                <NButton size="small" secondary @click="goDetail(o.id)">{{ t('action', 'detail') }}</NButton>
                <NButton size="small" type="primary" @click="showTicket(o)">出示电子票</NButton>
              </div>
            </article>
          </template>
        </div>

        <!-- 电子票面板：内联二维码（static_inline），无需动态刷新 -->
        <aside v-if="activeTicket" class="rsv-panel rsv-reg__ticket-panel ticket-panel">
          <div class="rsv-panel__head">
            <span class="rsv-panel__title">
              <RsvIcon name="ticket" :size="16" />
              电子票
            </span>
            <NButton size="tiny" secondary @click="closeTicket">关闭</NButton>
          </div>
          <div class="rsv-panel__body ticket-panel__body">
            <h3>{{ activeTicket.serviceName }}</h3>
            <span class="rsv-reg__no ticket-panel__no">{{ activeTicket.orderNo }}</span>
            <div class="ticket-panel__meta">
              <span v-if="activeTicket.applicantName" class="rsv-chip">
                <RsvIcon name="user" :size="11" />
                报名人 {{ activeTicket.applicantName }}
              </span>
              <span v-if="activeTicket.slotTime" class="rsv-chip">
                <RsvIcon name="clock" :size="11" />
                {{ activeTicket.slotTime }}
              </span>
              <StatusTag :status="activeTicket.status" small />
            </div>
            <div class="ticket-panel__qr">
              <QrDisplay :order-id="activeTicket.id" qr-mode="static_inline" />
            </div>
            <p class="ticket-panel__tip">
              <RsvIcon name="info" :size="13" />
              入场时出示此电子票，由工作人员核验。
            </p>
          </div>
        </aside>
      </div>
    </section>
  </div>
</template>

<style scoped>
.reg-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.reg-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.reg-section__title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--pv-text);
}
.reg-section__count {
  font-size: 12px;
  color: var(--pv-muted);
}
.reg-sk {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
}
.reg-orders {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.reg-orders.has-ticket {
  grid-template-columns: minmax(0, 1fr) 320px;
}
.reg-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.reg-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.reg-row.is-active {
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-md);
}
.reg-row__main {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  flex: 1 1 260px;
}
.reg-row__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: var(--pv-radius);
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.reg-row__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
.reg-row__top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.reg-row__name {
  font-size: 14px;
  font-weight: 650;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.reg-row__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.reg-row__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.ticket-panel {
  position: sticky;
  top: 0;
}
.ticket-panel__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}
.ticket-panel__body h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 650;
  color: var(--pv-text);
}
.ticket-panel__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-muted);
}
.ticket-panel__meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
}
.ticket-panel__qr {
  margin: 8px 0 4px;
}
.ticket-panel__tip {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 11.5px;
  color: var(--pv-muted);
}
@media (max-width: 960px) {
  .reg-orders,
  .reg-orders.has-ticket {
    grid-template-columns: minmax(0, 1fr);
  }
  .ticket-panel {
    position: static;
  }
}
</style>

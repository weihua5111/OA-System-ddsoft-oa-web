<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 订单详情侧栏：凭证卡（动态/静态二维码 + 有效期/状态）+ 支付信息流水 + 基础信息。
 */
import { computed } from 'vue';
import { usePortalText } from '@/hooks/reservation';
import QrDisplay from '../components/QrDisplay.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { CREDENTIAL_LABEL, QR_MODE_LABEL, shortTime } from '../shared/meta';

const props = defineProps<{
  detail: Api.Reservation.OrderDetail;
  pays: Api.Reservation.OrderPay[];
  orderId: string;
}>();

const { t } = usePortalText();

/** qrMode 决定凭证区渲染：static_inline 渲染内联票，缺省回落 dynamic */
const qrMode = computed<Api.Reservation.QrMode>(() => props.detail.credential?.qrMode ?? 'dynamic');
const credLabel = computed(() => {
  const c = props.detail.credential;
  if (!c) return '';
  return CREDENTIAL_LABEL[c.credentialType] ?? c.credentialType;
});
const qrModeLabel = computed(() => QR_MODE_LABEL[qrMode.value] ?? qrMode.value);
const validRange = computed(() => {
  const c = props.detail.credential;
  if (!c) return '--';
  return `${shortTime(c.validFrom)} ~ ${shortTime(c.validTo)}`;
});

function channelLabel(ch?: string) {
  return t('action', ch ? `ch_${ch}` : 'ch_offline');
}

function payDirectionLabel(direction?: string) {
  return direction === 'refund' ? '退费' : '收款';
}

function payStatusLabel(status?: string) {
  const map: Record<string, string> = {
    success: '支付成功',
    paid: '已支付',
    pending: '待处理',
    failed: '支付失败',
    refunded: '已退款',
    closed: '已关闭'
  };
  if (!status) return '--';
  return map[status] ?? status;
}
</script>

<template>
  <aside class="rsv-od__side">
    <!-- 凭证卡：刷新周期由后端下发，QrDisplay 内部会记住它，不该在这里写死 60 -->
    <section v-if="detail.credential" class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="idcard" :size="15" />
          {{ t('nav', 'f_credential') }}
        </span>
        <span class="rsv-chip rsv-chip--primary">{{ detail.credential.status || '--' }}</span>
      </header>
      <div class="rsv-panel__body rsv-od__cred">
        <QrDisplay :order-id="orderId" :qr-mode="qrMode" />
        <dl class="rsv-od__kv">
          <div>
            <dt>凭证类型</dt>
            <dd>{{ credLabel }}</dd>
          </div>
          <div>
            <dt>码模式</dt>
            <dd>{{ qrModeLabel }}</dd>
          </div>
          <div class="rsv-od__kv-wide">
            <dt>有效期</dt>
            <dd>{{ validRange }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- 支付信息：流水接口返回数组（不是分页外壳），失败不阻塞主流程 -->
    <section class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="wallet" :size="15" />
          支付信息
        </span>
      </header>
      <div class="rsv-panel__body">
        <div v-if="pays.length" class="rsv-od__pays">
          <div v-for="p in pays" :key="p.id" class="rsv-od__pay-item">
            <div class="rsv-od__pay-top">
              <strong class="rsv-od__pay-amount">¥{{ Number(p.amount ?? 0).toFixed(2) }}</strong>
              <span class="rsv-chip" :class="p.direction === 'refund' ? 'rsv-chip--warning' : 'rsv-chip--success'">
                {{ payDirectionLabel(p.direction) }}
              </span>
              <span class="rsv-chip">{{ channelLabel(p.payChannel) }}</span>
            </div>
            <div class="rsv-od__pay-meta">
              <span>{{ payStatusLabel(p.status) }}</span>
              <span>{{ shortTime(p.paidTime ?? p.createTime) }}</span>
            </div>
            <div v-if="p.tradeNo" class="rsv-od__pay-trade">流水号 {{ p.tradeNo }}</div>
          </div>
        </div>
        <p v-else class="rsv-od__empty-line">{{ t('action', 'pay_flow_empty') }}</p>
      </div>
    </section>

    <section class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="user" :size="15" />
          基础信息
        </span>
      </header>
      <div class="rsv-panel__body">
        <dl class="rsv-od__kv rsv-od__kv--single">
          <div>
            <dt>申请人</dt>
            <dd>{{ detail.applicantName || '--' }}</dd>
          </div>
          <div>
            <dt>部门</dt>
            <dd>{{ detail.deptName || '--' }}</dd>
          </div>
          <div>
            <dt>服务时段</dt>
            <dd>{{ shortTime(detail.slotTime) }}</dd>
          </div>
          <div>
            <dt>服务人员</dt>
            <dd>{{ detail.providerUserName || '--' }}</dd>
          </div>
          <div>
            <dt>创建时间</dt>
            <dd>{{ shortTime(detail.createTime) }}</dd>
          </div>
          <div v-if="detail.cancelReason">
            <dt>取消原因</dt>
            <dd>{{ detail.cancelReason }}</dd>
          </div>
          <div v-if="detail.rejectReason">
            <dt>驳回原因</dt>
            <dd>{{ detail.rejectReason }}</dd>
          </div>
        </dl>
      </div>
    </section>
  </aside>
</template>

<style scoped>
.rsv-od__side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.rsv-od__cred {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.rsv-od__kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
  margin: 0;
}
.rsv-od__kv--single {
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
}
.rsv-od__kv > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.rsv-od__kv-wide {
  grid-column: 1 / -1;
}
.rsv-od__kv dt {
  font-size: 11.5px;
  color: var(--pv-faint);
}
.rsv-od__kv dd {
  margin: 0;
  font-size: 13px;
  color: var(--pv-text-2);
  word-break: break-word;
  font-variant-numeric: tabular-nums;
}
.rsv-od__pays {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-od__pay-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.rsv-od__pay-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.rsv-od__pay-amount {
  font-size: 15px;
  font-weight: 650;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.rsv-od__pay-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-od__pay-trade {
  font-size: 11.5px;
  color: var(--pv-faint);
  word-break: break-all;
}
.rsv-od__empty-line {
  margin: 0;
  font-size: 12.5px;
  color: var(--pv-muted);
}
@media (max-width: 640px) {
  .rsv-od__kv {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

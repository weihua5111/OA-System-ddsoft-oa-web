<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 订单详情 /reservation/order-detail?id=：
 * 步骤条（need* 裁剪后节点）+ 时间轴 + 动作栏（动作列表由后端返回，前端不判断）
 * + 表单快照展示 + 凭证区（qrMode 决定渲染方式）。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  cancelOrder,
  confirmOrder,
  fetchOrderDetail,
  fetchOrderPayList,
  fetchServiceRuntimeConfig,
  fetchSlots,
  payConfirm,
  rescheduleOrder,
  transferOrder
} from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';
import StepBar from '../components/StepBar.vue';
import QrDisplay from '../components/QrDisplay.vue';
import DynamicForm from '../components/DynamicForm.vue';
import SlotCalendar from '../components/SlotCalendar.vue';

const route = useRoute();
const { t } = usePortalText();

const orderId = (route.query.id as string) ?? '';
/** 从工作台带过来的动作类型：reschedule 直接弹改期面板，transfer 直接弹改人面板 */
const entryAction = route.query.action as string | undefined;
const detail = ref<Api.Reservation.OrderDetail | null>(null);
const reasonVisible = ref(false);
const reason = ref('');
const pendingAction = ref('');

/** 改期面板：需要先按服务与日期范围拉时段，再选一个 */
const rescheduleVisible = ref(false);
const rescheduleSlots = ref<Api.Reservation.Slot[]>([]);
const rescheduleSlotId = ref<string | null>(null);
const rescheduleLoading = ref(false);
const rescheduleSaving = ref(false);

/** 改人面板：目标受约人 + 转派原因 */
const transferVisible = ref(false);
const transferTarget = ref('');
const transferReason = ref('');
const transferSaving = ref(false);

/**
 * 线下收款确认（P3-8 支付闭环）：
 * 后端 buildActions 在 PENDING_PAYMENT 下发 pay 动作，这里弹窗收集
 * 金额/渠道/流水号后调 /reservation/pay/confirm，状态机 PAY 推进到 SUBMITTED。
 */
const payVisible = ref(false);
const payAmount = ref<number | null>(null);
const payChannel = ref('offline');
const payTradeNo = ref('');
const paySaving = ref(false);
/** 支付流水（详情页支付区块展示） */
const pays = ref<Api.Reservation.OrderPay[]>([]);

async function loadPayList() {
  const res = await fetchOrderPayList(orderId);
  pays.value = res.data ?? [];
}

async function confirmPay() {
  if (!payAmount.value || payAmount.value <= 0) return;
  paySaving.value = true;
  try {
    const res = await payConfirm({
      orderId,
      amount: payAmount.value,
      channel: payChannel.value,
      tradeNo: payTradeNo.value || undefined
    });
    if (res.error) return;
    payVisible.value = false;
    payAmount.value = null;
    payChannel.value = 'offline';
    payTradeNo.value = '';
    const detailRes = await fetchOrderDetail(orderId);
    detail.value = detailRes.data;
    loadPayList().catch(() => {});
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[order-detail] pay confirm failed:', e);
  } finally {
    paySaving.value = false;
  }
}

onMounted(async () => {
  try {
    const res = await fetchOrderDetail(orderId);
    detail.value = res.data;
    // 待支付（或已有流水）时顺带拉流水；失败不阻塞主流程
    loadPayList().catch(() => {});
    // 工作台直达时直接展开对应面板，省掉「在动作栏里找改期按钮」这一步
    if (entryAction === 'reschedule') openReschedule().catch(() => {});
    if (entryAction === 'transfer') transferVisible.value = true;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[order-detail] load failed:', e);
  }
});

/** 时间轴里去掉秒，跨天只留日期：日期间隔查询要的是 yyyy-MM-dd，秒会直接查空 */
function dayRange() {
  const base = detail.value?.slotTime ? new Date(detail.value.slotTime) : new Date();
  const from = new Date(base);
  const to = new Date(base);
  to.setDate(to.getDate() + 13);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { dateFrom: fmt(from), dateTo: fmt(to) };
}

/** slotMode 由服务运行时配置决定，缺省 interval（滚动时段） */
const slotMode = ref<Api.Reservation.SlotMode>('interval');

/**
 * 改期：选新时段后调 rescheduleOrder 改**这一张单**。
 * 20261007-chenweihua（P4 审计修复）：原实现把 reschedule 跳到 /reservation/book 新建向导，
 * 用户在新向导提交会 submitOrder 生成**第二张单**，原单时间纹丝不动 —— 静默脏数据。
 * 接口 rescheduleOrder 早已存在却零调用，说明是漏接不是未做。
 */
async function openReschedule() {
  const serviceId = detail.value?.serviceId;
  if (!serviceId) return;
  rescheduleVisible.value = true;
  rescheduleLoading.value = true;
  rescheduleSlotId.value = null;
  const [cfg, slots] = await Promise.all([
    fetchServiceRuntimeConfig(serviceId),
    fetchSlots({ serviceId, ...dayRange() })
  ]);
  slotMode.value = cfg.data?.slotMode ?? 'interval';
  rescheduleSlots.value = slots.data ?? [];
  rescheduleLoading.value = false;
}

async function confirmReschedule() {
  if (!rescheduleSlotId.value) return;
  rescheduleSaving.value = true;
  try {
    const res = await rescheduleOrder({
      id: orderId,
      newSlotId: rescheduleSlotId.value,
      changeFields: ['slotId']
    });
    if (res.error) return;
    rescheduleVisible.value = false;
    const detailRes = await fetchOrderDetail(orderId);
    detail.value = detailRes.data;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[order-detail] reschedule failed:', e);
  } finally {
    rescheduleSaving.value = false;
  }
}

/** 改人：转派给另一个受约人，与改期是两个独立动作（原来两个按钮走同一个 handler） */
async function confirmTransfer() {
  if (!transferTarget.value) return;
  transferSaving.value = true;
  try {
    const res = await transferOrder({
      orderId,
      toUserId: transferTarget.value,
      reason: transferReason.value
    });
    if (res.error) return;
    transferVisible.value = false;
    transferTarget.value = '';
    transferReason.value = '';
    const detailRes = await fetchOrderDetail(orderId);
    detail.value = detailRes.data;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[order-detail] transfer failed:', e);
  } finally {
    transferSaving.value = false;
  }
}

function onAction(action: string) {
  // 取消/改约需要原因或二次操作，其余动作（审批/确认/支付等）直接提交
  if (action === 'cancel') {
    pendingAction.value = action;
    reasonVisible.value = true;
    return;
  }
  if (action === 'reschedule') {
    openReschedule().catch(() => {});
    return;
  }
  if (action === 'transfer') {
    transferVisible.value = true;
    return;
  }
  // P3-8 支付闭环：PENDING_PAYMENT 下发的 pay 动作走收款确认弹窗
  if (action === 'pay') {
    payAmount.value = null;
    payChannel.value = 'offline';
    payTradeNo.value = '';
    payVisible.value = true;
    return;
  }
  if (action === 'applicant_confirm' || action === 'confirm') {
    confirmOrder(orderId);
  }
}

async function confirmCancel() {
  if (!reason.value) return;
  try {
    await cancelOrder({ id: orderId, reason: reason.value });
    reasonVisible.value = false;
    const res = await fetchOrderDetail(orderId);
    detail.value = res.data;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[order-detail] cancel failed:', e);
  }
}

/** 支付流水列：方向/渠道/金额/流水号/时间 */
const payColumns = [
  {
    title: t('action', 'pay_flow'),
    key: 'direction',
    width: 80,
    render: (row: Api.Reservation.OrderPay) => (row.direction === 'refund' ? '退费' : '收款')
  },
  {
    title: t('action', 'pay_channel'),
    key: 'payChannel',
    width: 120,
    render: (row: Api.Reservation.OrderPay) => t('action', row.payChannel ? `ch_${row.payChannel}` : 'ch_offline')
  },
  {
    title: t('action', 'pay_amount'),
    key: 'amount',
    width: 110,
    render: (row: Api.Reservation.OrderPay) => `¥${Number(row.amount ?? 0).toFixed(2)}`
  },
  { title: t('action', 'pay_trade_no'), key: 'tradeNo', ellipsis: { tooltip: true } },
  {
    title: t('nav', 'f_time'),
    key: 'paidTime',
    width: 170,
    render: (row: Api.Reservation.OrderPay) => row.paidTime ?? row.createTime ?? ''
  }
];

/** 步骤条节点：后端已按 need* 裁剪，前端原样渲染 */
const steps = computed(() => detail.value?.steps ?? []);
/** qrMode 决定凭证区渲染：dynamic 走动态刷新，static_inline 渲染内联票 */
const qrMode = computed(() => detail.value?.credential?.qrMode ?? 'dynamic');
</script>

<template>
  <div v-if="detail" class="rsv-od">
    <header class="rsv-od__head">
      <div>
        <h1>{{ detail.serviceName }}</h1>
        <NText depth="3" class="rsv-od__no">{{ detail.orderNo }}</NText>
      </div>
      <StatusTag :status="detail.status" />
    </header>

    <StepBar :steps="steps" />

    <NCard size="small" class="rsv-od__section" :title="t('nav', 'f_trace')">
      <NTimeline>
        <NTimelineItem
          v-for="(tr, i) in detail.traces"
          :key="i"
          type="info"
          :title="tr.statusLabel"
          :time="`${tr.time} ${tr.operator}`"
        />
      </NTimeline>
    </NCard>

    <!-- 表单快照：只读渲染，后台改模板不影响存量单 -->
    <NCard v-if="detail.applyFormSnapshot" size="small" class="rsv-od__section" :title="t('nav', 'f_form')">
      <DynamicForm
        :rules="detail.applyFormSnapshot.rules"
        :initial-values="detail.applyFormSnapshot.values"
        read-only
        :form-id="`rsv-snap-${orderId}`"
      />
    </NCard>

    <!-- 凭证区：刷新周期由后端下发，QrDisplay 内部会记住它，不该在这里写死 60 -->
    <NCard v-if="detail.credential" size="small" class="rsv-od__section" :title="t('nav', 'f_credential')">
      <QrDisplay :order-id="orderId" :qr-mode="qrMode" />
    </NCard>

    <!-- 支付流水（P3-8 支付闭环）：待支付/已支付/退费均可查，收款与退费走同一张表 -->
    <NCard v-if="pays.length" size="small" class="rsv-od__section" :title="t('action', 'pay_flow')">
      <NDataTable
        size="small"
        :columns="payColumns"
        :data="pays"
        :bordered="false"
        :row-key="(row: Api.Reservation.OrderPay) => row.id"
      />
    </NCard>

    <!-- 动作栏：动作列表由后端返回，前端不做能力判断 -->
    <footer v-if="detail.actions.length" class="rsv-od__actions">
      <NButton
        v-for="a in detail.actions"
        :key="a.action"
        :type="a.primary ? 'primary' : 'default'"
        :secondary="!a.primary"
        @click="onAction(a.action)"
      >
        {{ a.label }}
      </NButton>
    </footer>

    <!-- 取消原因弹层：驳回/取消强制填原因 -->
    <NModal
      :show="reasonVisible"
      preset="dialog"
      :title="t('action', 'reason')"
      style="width: 420px"
      @update:show="(v: any) => (reasonVisible = v)"
    >
      <NInput :value="reason" type="textarea" :rows="4" @update:value="(v: any) => (reason = v)" />
      <template #action>
        <NButton size="small" @click="reasonVisible = false">×</NButton>
        <NButton type="primary" size="small" @click="confirmCancel">{{ t('action', 'cancel') }}</NButton>
      </template>
    </NModal>

    <!-- 改期面板：选新时段改这一张单（不再跳新建向导生成第二张单） -->
    <NModal
      :show="rescheduleVisible"
      preset="dialog"
      :title="t('action', 'reschedule')"
      style="width: 520px"
      @update:show="(v: any) => (rescheduleVisible = v)"
    >
      <NSpin :show="rescheduleLoading">
        <SlotCalendar
          v-if="!rescheduleLoading"
          v-model="rescheduleSlotId"
          :slots="rescheduleSlots"
          :slot-mode="slotMode"
        />
        <NEmpty v-else-if="!rescheduleSlots.length" />
      </NSpin>
      <template #action>
        <NButton size="small" @click="rescheduleVisible = false">×</NButton>
        <NButton
          type="primary"
          size="small"
          :disabled="!rescheduleSlotId"
          :loading="rescheduleSaving"
          @click="confirmReschedule"
        >
          {{ t('action', 'confirm') }}
        </NButton>
      </template>
    </NModal>

    <!-- 改人面板：转派给另一个受约人 -->
    <NModal
      :show="transferVisible"
      preset="dialog"
      :title="t('action', 'transfer')"
      style="width: 420px"
      @update:show="(v: any) => (transferVisible = v)"
    >
      <div class="rsv-od__transfer">
        <NInput
          :value="transferTarget"
          :placeholder="t('nav', 'f_user_id')"
          @update:value="(v: any) => (transferTarget = v)"
        />
        <NInput
          :value="transferReason"
          type="textarea"
          :rows="3"
          :placeholder="t('action', 'reason')"
          @update:value="(v: any) => (transferReason = v)"
        />
      </div>
      <template #action>
        <NButton size="small" @click="transferVisible = false">×</NButton>
        <NButton
          type="primary"
          size="small"
          :disabled="!transferTarget"
          :loading="transferSaving"
          @click="confirmTransfer"
        >
          {{ t('action', 'confirm') }}
        </NButton>
      </template>
    </NModal>

    <!-- 线下收款确认弹窗（P3-8）：渠道 offline/transfer/wechat/alipay/union，流水号可空 -->
    <NModal
      :show="payVisible"
      preset="dialog"
      :title="t('action', 'confirm_receipt')"
      style="width: 420px"
      @update:show="(v: any) => (payVisible = v)"
    >
      <div class="rsv-od__pay">
        <NInputNumber
          :value="payAmount"
          :min="0.01"
          :precision="2"
          :placeholder="t('action', 'pay_amount')"
          style="width: 100%"
          @update:value="(v: any) => (payAmount = v)"
        />
        <NSelect
          :value="payChannel"
          :options="[
            { label: t('action', 'ch_offline'), value: 'offline' },
            { label: t('action', 'ch_transfer'), value: 'transfer' },
            { label: t('action', 'ch_wechat'), value: 'wechat' },
            { label: t('action', 'ch_alipay'), value: 'alipay' },
            { label: t('action', 'ch_union'), value: 'union' }
          ]"
          style="width: 100%"
          @update:value="(v: any) => (payChannel = v)"
        />
        <NInput
          :value="payTradeNo"
          :placeholder="t('action', 'pay_trade_no')"
          @update:value="(v: any) => (payTradeNo = v)"
        />
      </div>
      <template #action>
        <NButton size="small" @click="payVisible = false">×</NButton>
        <NButton
          type="primary"
          size="small"
          :disabled="!payAmount || payAmount <= 0"
          :loading="paySaving"
          @click="confirmPay"
        >
          {{ t('action', 'confirm_receipt') }}
        </NButton>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.rsv-od__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.rsv-od__head h1 {
  font-size: 20px;
  margin: 0;
}
.rsv-od__no {
  font-size: 12px;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.rsv-od__section {
  margin-top: 20px;
}
.rsv-od__section h2 {
  font-size: 14px;
  color: #64748b;
  margin: 0 0 10px;
}
.rsv-od__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}
.rsv-od__transfer {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-od__pay {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>

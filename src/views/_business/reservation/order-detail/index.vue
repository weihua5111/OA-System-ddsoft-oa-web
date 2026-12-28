<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 订单详情 /reservation/order-detail?id=：顶部状态横幅 + 步骤条 + 主栏（快照/履约/时间轴）+
 * 侧栏（凭证/支付/基础信息）+ 四类弹层；动作编排集中在 ./use-order-actions.ts。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NInputNumber, NModal, NSelect, NSkeleton, NSpin } from 'naive-ui';
import { fetchOrderDetail } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StepBar from '../components/StepBar.vue';
import SlotCalendar from '../components/SlotCalendar.vue';
import RsvEmpty from '../components/RsvEmpty.vue';
import OrderBanner from './OrderBanner.vue';
import OrderMain from './OrderMain.vue';
import OrderSide from './OrderSide.vue';
import { useOrderActions } from './use-order-actions';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const orderId = (route.query.id as string) ?? '';
/** 从工作台/我的预约带过来的动作类型：reschedule/transfer/pay 直接展开对应面板 */
const entryAction = route.query.action as string | undefined;
const detail = ref<Api.Reservation.OrderDetail | null>(null);
const loading = ref(true);
const loadError = ref(false);

const {
  acting,
  reasonSaving,
  reasonVisible,
  reason,
  reasonTitle,
  rescheduleVisible,
  rescheduleSlots,
  rescheduleSlotId,
  rescheduleLoading,
  rescheduleSaving,
  transferVisible,
  transferTarget,
  transferReason,
  transferSaving,
  payVisible,
  payAmount,
  payChannel,
  payTradeNo,
  paySaving,
  pays,
  slotMode,
  loadPayList,
  confirmPay,
  openReschedule,
  confirmReschedule,
  confirmTransfer,
  onAction,
  confirmCancel
} = useOrderActions(orderId, detail);

async function loadDetail() {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await fetchOrderDetail(orderId);
    detail.value = res.data ?? null;
    // 待支付（或已有流水）时顺带拉流水；失败不阻塞主流程
    loadPayList().catch(() => {});
    if (detail.value) {
      // 工作台直达时直接展开对应面板，省掉「在动作栏里找按钮」这一步
      if (entryAction === 'reschedule') openReschedule().catch(() => {});
      if (entryAction === 'transfer') transferVisible.value = true;
      if (entryAction === 'pay') onAction('pay');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[order-detail] load failed:', e);
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(loadDetail);

/** 步骤条节点：后端已按 need* 裁剪，前端原样渲染 */
const steps = computed(() => detail.value?.steps ?? []);

function goMy() {
  router.push('/reservation/my');
}
</script>

<template>
  <div v-if="detail" class="rsv-page rsv-od">
    <OrderBanner :detail="detail" :acting="acting" @action="onAction" @back="goMy" />

    <section class="rsv-panel">
      <div class="rsv-panel__body">
        <StepBar :steps="steps" />
      </div>
    </section>

    <div class="rsv-grid--sidebar">
      <OrderMain :detail="detail" :order-id="orderId" />
      <OrderSide :detail="detail" :pays="pays" :order-id="orderId" />
    </div>

    <!-- 原因弹层：取消/审批驳回/受理驳回/受约人拒单共用（标题按动作切换） -->
    <NModal
      :show="reasonVisible"
      preset="dialog"
      :title="reasonTitle"
      class="rsv-od__modal--sm"
      @update:show="(v: any) => (reasonVisible = v)"
    >
      <NInput :value="reason" type="textarea" :rows="4" @update:value="(v: any) => (reason = v)" />
      <template #action>
        <NButton size="small" @click="reasonVisible = false">×</NButton>
        <NButton
          type="primary"
          size="small"
          :disabled="!reason || reasonSaving"
          :loading="reasonSaving"
          @click="confirmCancel"
        >
          {{ t('action', 'confirm') }}
        </NButton>
      </template>
    </NModal>

    <!-- 改期面板：选新时段改这一张单（不再跳新建向导生成第二张单） -->
    <NModal
      :show="rescheduleVisible"
      preset="dialog"
      :title="t('action', 'reschedule')"
      class="rsv-od__modal--md"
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
      class="rsv-od__modal--sm"
      @update:show="(v: any) => (transferVisible = v)"
    >
      <div class="rsv-od__dialog-form">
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
      class="rsv-od__modal--sm"
      @update:show="(v: any) => (payVisible = v)"
    >
      <div class="rsv-od__dialog-form">
        <NInputNumber
          :value="payAmount"
          :min="0.01"
          :precision="2"
          :placeholder="t('action', 'pay_amount')"
          class="rsv-od__field"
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
          class="rsv-od__field"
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

  <div v-else-if="loading" class="rsv-page" aria-busy="true">
    <section class="rsv-panel rsv-od__sk">
      <NSkeleton circle :width="44" :height="44" />
      <div class="rsv-od__sk-body">
        <NSkeleton text width="42%" :height="20" />
        <NSkeleton text width="65%" />
        <NSkeleton text width="30%" />
      </div>
    </section>
    <section class="rsv-panel rsv-od__sk">
      <NSkeleton text :repeat="3" />
    </section>
  </div>

  <div v-else-if="!orderId" class="rsv-page">
    <section class="rsv-panel">
      <RsvEmpty
        icon="file"
        title="请选择要查看的订单"
        description="从「我的预约」或台账选择一笔订单后进入详情，查看进度、凭证与评价入口。"
      >
        <NButton type="primary" @click="goMy">前往我的预约</NButton>
      </RsvEmpty>
    </section>
  </div>

  <div v-else class="rsv-page">
    <section class="rsv-panel">
      <RsvEmpty
        icon="warn"
        title="订单不存在或加载失败"
        :description="
          loadError ? '网络异常或服务暂不可用，请稍后重试。' : '该订单可能已被删除或无权查看，请返回重新选择。'
        "
      >
        <NButton v-if="loadError" type="primary" @click="loadDetail">重新加载</NButton>
        <NButton :secondary="loadError" @click="goMy">前往我的预约</NButton>
      </RsvEmpty>
    </section>
  </div>
</template>

<style scoped>
.rsv-od__dialog-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-od__sk {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
}
.rsv-od__sk-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>

<style>
/* 20261228-chenweihua：弹层内容被 teleport 到 body，scoped 样式作用不到，统一用唯一前缀类控制宽度 */
.rsv-od__modal--sm {
  width: 420px;
}
.rsv-od__modal--md {
  width: 520px;
}
.rsv-od__field {
  width: 100%;
}
</style>

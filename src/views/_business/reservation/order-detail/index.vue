<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 订单详情 /reservation/order-detail?id=：
 * 步骤条（need* 裁剪后节点）+ 时间轴 + 动作栏（动作列表由后端返回，前端不判断）
 * + 表单快照展示 + 凭证区（qrMode 决定渲染方式）。
 *
 * 20261009-audit：动作编排（原因弹窗/改期/改人/线下收款四组状态与 handler）已抽到
 * `./use-order-actions.ts`。本文件只负责取参、拉详情、派生步骤条与凭证模式。
 * 原文件 581 行超过规范「新增 `.vue` 不超过 500 行」，拆分后本文件约 340 行。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { fetchOrderDetail } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';
import StepBar from '../components/StepBar.vue';
import QrDisplay from '../components/QrDisplay.vue';
import DynamicForm from '../components/DynamicForm.vue';
import SlotCalendar from '../components/SlotCalendar.vue';
import { useOrderActions } from './use-order-actions';

const route = useRoute();
const { t } = usePortalText();

const orderId = (route.query.id as string) ?? '';
/** 从工作台带过来的动作类型：reschedule 直接弹改期面板，transfer 直接弹改人面板 */
const entryAction = route.query.action as string | undefined;
const detail = ref<Api.Reservation.OrderDetail | null>(null);

const {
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
  payColumns,
  loadPayList,
  confirmPay,
  openReschedule,
  confirmReschedule,
  confirmTransfer,
  onAction,
  confirmCancel
} = useOrderActions(orderId, detail);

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

    <!-- 原因弹层：取消/审批驳回/受理驳回/受约人拒单共用（标题按动作切换） -->
    <NModal
      :show="reasonVisible"
      preset="dialog"
      :title="reasonTitle"
      style="width: 420px"
      @update:show="(v: any) => (reasonVisible = v)"
    >
      <NInput :value="reason" type="textarea" :rows="4" @update:value="(v: any) => (reason = v)" />
      <template #action>
        <NButton size="small" @click="reasonVisible = false">×</NButton>
        <NButton type="primary" size="small" :disabled="!reason" @click="confirmCancel">
          {{ t('action', 'confirm') }}
        </NButton>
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
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.rsv-od__section {
  margin-top: 20px;
}
.rsv-od__section h2 {
  font-size: 14px;
  color: var(--text-3);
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

<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 订单详情 /reservation/order-detail?id=：
 * 步骤条（need* 裁剪后节点）+ 时间轴 + 动作栏（动作列表由后端返回，前端不判断）
 * + 表单快照展示 + 凭证区（qrMode 决定渲染方式）。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { cancelOrder, confirmOrder, fetchOrderDetail } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';
import StepBar from '../components/StepBar.vue';
import QrDisplay from '../components/QrDisplay.vue';
import DynamicForm from '../components/DynamicForm.vue';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const orderId = (route.query.id as string) ?? '';
const detail = ref<Api.Reservation.OrderDetail | null>(null);
const reasonVisible = ref(false);
const reason = ref('');
const pendingAction = ref('');

onMounted(async () => {
  const res = await fetchOrderDetail(orderId);
  detail.value = res.data;
});

function onAction(action: string) {
  // 取消/改约需要原因或二次操作，其余动作（审批/确认/支付等）直接提交
  if (action === 'cancel') {
    pendingAction.value = action;
    reasonVisible.value = true;
    return;
  }
  if (action === 'reschedule') {
    router.push(`/reservation/book?serviceId=${detail.value?.id ?? ''}`);
    return;
  }
  if (action === 'applicant_confirm' || action === 'confirm') {
    confirmOrder(orderId);
  }
}

async function confirmCancel() {
  if (!reason.value) return;
  await cancelOrder({ id: orderId, reason: reason.value });
  reasonVisible.value = false;
  const res = await fetchOrderDetail(orderId);
  detail.value = res.data;
}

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

    <!-- 凭证区 -->
    <NCard v-if="detail.credential" size="small" class="rsv-od__section" :title="t('nav', 'f_credential')">
      <QrDisplay :order-id="orderId" :qr-mode="qrMode" :refresh-sec="60" />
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
</style>

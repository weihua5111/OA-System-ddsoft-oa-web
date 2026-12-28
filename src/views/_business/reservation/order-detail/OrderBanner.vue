<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 订单详情顶部状态横幅：服务名/单号/状态/优先级/下一步提示 + 主操作区。
 * 这里只做展示与动作上抛，动作编排仍由父页 use-order-actions 统一处理。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import StatusTag from '../components/StatusTag.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { bizMeta, shortTime } from '../shared/meta';

const props = withDefaults(
  defineProps<{
    detail: Api.Reservation.OrderDetail;
    acting?: string;
  }>(),
  { acting: '' }
);

const emit = defineEmits<{
  (e: 'action', action: string): void;
  (e: 'back'): void;
}>();

const STATUS_HINT: Record<string, string> = {
  draft: '订单尚未提交，完成提交后进入受理流程',
  submitted: '等待受理，请留意受理结果通知',
  accepted: '已受理，等待派单分配服务人员',
  assigned: '等待受约人确认接单',
  provider_confirmed: '受约人已确认，等待预约双方最终确认',
  confirmed: '预约已成立，请按预约时段到场',
  pending_payment: '订单待支付，请完成支付后继续流程',
  pending_service_form: '请先填写服务表单',
  ready: '服务即将开始，请按时到场并签到',
  servicing: '服务进行中，请耐心等待完成',
  finished: '服务已完成，请确认服务结果',
  result_confirmed: '结果已确认，欢迎对本次服务进行评价',
  completed: '订单已完成，感谢您的使用',
  cancelled: '订单已取消',
  rejected: '申请已被驳回',
  noshow: '已记录爽约',
  expired: '订单已过期',
  passed: '已过号'
};
const PRIO_LABEL: Record<string, string> = { urgent: '紧急', high: '高', normal: '普通', low: '低' };
const DANGER_STATUS = ['cancelled', 'rejected', 'noshow', 'expired', 'passed'];
const WARN_STATUS = ['draft', 'submitted', 'pending_payment'];

function statusHint(status: string) {
  return STATUS_HINT[status] ?? '请根据可执行操作继续办理';
}

function prioLabel(prio?: string) {
  const value = prio || 'normal';
  return PRIO_LABEL[value] ?? value;
}

function bannerTone(status: string) {
  if (DANGER_STATUS.includes(status)) return 'danger';
  if (status === 'completed') return 'success';
  if (WARN_STATUS.includes(status)) return 'warning';
  return 'primary';
}

const tone = computed(() => bannerTone(props.detail.status));
const hint = computed(() => statusHint(props.detail.status));
const prio = computed(() => prioLabel(props.detail.prio));
const meta = computed(() => bizMeta(props.detail.bizForm));
</script>

<template>
  <section class="rsv-od__banner" :class="`tone-${tone}`">
    <div class="rsv-od__banner-main">
      <span class="rsv-od__banner-ico" aria-hidden="true">
        <RsvIcon :name="meta.icon" :size="24" />
      </span>
      <div class="rsv-od__banner-text">
        <div class="rsv-od__titleline">
          <h1>{{ detail.serviceName }}</h1>
          <StatusTag :status="detail.status" />
          <span class="rsv-chip rsv-od__prio">优先级 · {{ prio }}</span>
        </div>
        <div class="rsv-od__subline">
          <span class="rsv-od__no">{{ detail.orderNo }}</span>
          <span v-if="detail.slotTime">预约时段 {{ shortTime(detail.slotTime) }}</span>
          <span v-if="detail.applicantName">申请人 {{ detail.applicantName }}</span>
        </div>
        <p class="rsv-od__hint">
          <RsvIcon name="info" :size="14" />
          <span>{{ hint }}</span>
        </p>
      </div>
    </div>
    <div class="rsv-od__banner-side">
      <button type="button" class="rsv-od__link" @click="emit('back')">
        <RsvIcon name="arrowright" :size="13" />
        返回我的预约
      </button>
      <div v-if="detail.actions.length" class="rsv-od__actions">
        <NButton
          v-for="a in detail.actions"
          :key="a.action"
          :type="a.primary ? 'primary' : 'default'"
          :secondary="!a.primary"
          :loading="acting === a.action"
          :disabled="Boolean(acting) && acting !== a.action"
          @click="emit('action', a.action)"
        >
          {{ a.label }}
        </NButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rsv-od__banner {
  --tone: var(--pv-primary);
  --tone-soft: var(--pv-primary-soft);
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 18px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 6px);
  background: linear-gradient(125deg, var(--tone-soft), var(--pv-surface) 62%);
  box-shadow: var(--pv-shadow-sm);
}
.rsv-od__banner.tone-warning {
  --tone: var(--pv-warning);
  --tone-soft: var(--pv-warning-soft);
}
.rsv-od__banner.tone-success {
  --tone: var(--pv-success);
  --tone-soft: var(--pv-success-soft);
}
.rsv-od__banner.tone-danger {
  --tone: var(--pv-error);
  --tone-soft: var(--pv-error-soft);
}
.rsv-od__banner-main {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
  flex: 1 1 360px;
}
.rsv-od__banner-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--tone);
  background: var(--pv-surface);
  box-shadow: var(--pv-shadow-sm);
}
.rsv-od__banner-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rsv-od__titleline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.rsv-od__titleline h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--pv-text);
}
.rsv-od__prio {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
}
.rsv-od__subline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-od__no {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-od__hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 2px 0 0;
  padding: 6px 10px;
  border-radius: var(--pv-radius);
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--pv-text-2);
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
}
.rsv-od__hint svg {
  flex: none;
  margin-top: 2px;
  color: var(--tone);
}
.rsv-od__banner-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  flex: none;
}
.rsv-od__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-muted);
  font-size: 12px;
  cursor: pointer;
}
.rsv-od__link:hover {
  color: var(--pv-primary);
}
.rsv-od__link svg {
  transform: rotate(180deg);
}
.rsv-od__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 640px) {
  .rsv-od__banner-side {
    align-items: flex-start;
    width: 100%;
  }
  .rsv-od__actions {
    justify-content: flex-start;
  }
}
</style>

<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 调度工作台-弹窗区：催办弹窗 + 受理驳回弹窗（顺序固定：催办在前，测试按首个 NModal 定位）。
 * 依赖：NModal/NInput/NButton/NText/NSpace；提交动作与 loading 状态由 workbench/index.vue 控制。
 */
import { NButton, NInput, NModal, NSpace, NText } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';

defineProps<{
  urgeTarget: Api.Reservation.Order | null;
  urgeReason: string;
  urgeLoading: boolean;
  rejectTarget: Api.Reservation.Order | null;
  rejectReason: string;
  rejectLoading: boolean;
}>();

const emit = defineEmits<{
  (e: 'closeUrge'): void;
  (e: 'changeUrgeReason', v: string): void;
  (e: 'confirmUrge'): void;
  (e: 'closeReject'): void;
  (e: 'changeRejectReason', v: string): void;
  (e: 'confirmReject'): void;
}>();

const { t } = usePortalText();
</script>

<template>
  <!-- 催办弹窗放在最前：既有测试按首个 NModal 断言 -->
  <NModal
    :show="!!urgeTarget"
    :title="t('action', 'urge')"
    preset="card"
    class="rsv-wb__modal--sm"
    @update:show="(v: boolean) => !v && emit('closeUrge')"
  >
    <NText v-if="urgeTarget" depth="2" class="rsv-wb__urge-tip">
      {{ urgeTarget.orderNo }} · {{ urgeTarget.serviceName }}
    </NText>
    <NInput
      :value="urgeReason"
      type="textarea"
      :rows="3"
      :placeholder="t('action', 'reason')"
      class="rsv-wb__urge-input"
      @update:value="(v: string) => emit('changeUrgeReason', v)"
    />
    <template #footer>
      <NSpace justify="end" :size="8">
        <NButton size="small" quaternary @click="emit('closeUrge')">{{ t('action', 'cancel') }}</NButton>
        <NButton
          size="small"
          type="primary"
          :loading="urgeLoading"
          :disabled="urgeLoading"
          @click="emit('confirmUrge')"
        >
          {{ t('action', 'confirm') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>

  <NModal
    :show="!!rejectTarget"
    title="受理驳回"
    preset="card"
    class="rsv-wb__modal--md"
    @update:show="(v: boolean) => !v && emit('closeReject')"
  >
    <NText v-if="rejectTarget" depth="2" class="rsv-wb__reject-tip">
      {{ rejectTarget.orderNo }} · {{ rejectTarget.serviceName }}
    </NText>
    <NInput
      :value="rejectReason"
      type="textarea"
      :rows="3"
      placeholder="请填写驳回原因（必填）"
      class="rsv-wb__reject-input"
      @update:value="(v: string) => emit('changeRejectReason', v)"
    />
    <template #footer>
      <NSpace justify="end" :size="8">
        <NButton size="small" quaternary @click="emit('closeReject')">{{ t('action', 'cancel') }}</NButton>
        <NButton
          size="small"
          type="error"
          :loading="rejectLoading"
          :disabled="rejectLoading"
          @click="emit('confirmReject')"
        >
          确认驳回
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.rsv-wb__reject-tip {
  display: block;
  margin-bottom: 10px;
  font-size: 12px;
}
</style>

<style>
/* 20261228-chenweihua：弹层内容被 teleport 到 body，scoped 样式作用不到，统一用唯一前缀类控制宽度 */
.rsv-wb__modal--sm {
  width: 420px;
}
.rsv-wb__modal--md {
  width: 440px;
}
</style>

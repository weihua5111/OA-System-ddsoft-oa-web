<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 周期预约提交卡：错误提示 + 预计期数说明 + 提交按钮。
 */
import { NAlert, NButton } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';

defineProps<{
  errorTip: string;
  submitting: boolean;
  count: number;
}>();

const emit = defineEmits<{
  (e: 'submit'): void;
}>();

const { t } = usePortalText();
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__body submit">
      <NAlert v-if="errorTip" type="error" :bordered="false" class="submit__error">{{ errorTip }}</NAlert>
      <p class="submit__tip">将按当前规则生成 {{ count }} 期预约单</p>
      <NButton
        type="primary"
        block
        :loading="submitting"
        :disabled="submitting"
        class="submit__btn"
        @click="emit('submit')"
      >
        {{ t('action', 'submit') }}
      </NButton>
    </div>
  </section>
</template>

<style scoped>
.submit {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.submit__tip {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.submit__error {
  font-size: 12px;
}
</style>

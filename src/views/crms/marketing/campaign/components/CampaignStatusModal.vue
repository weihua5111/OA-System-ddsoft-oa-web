<script setup lang="ts">
/**
 * 营销活动状态流转弹窗
 *
 * 20261026-chenweihua：候选状态按后端的状态机渲染（campaignStatusFlow.ts），
 * 而不是把五个状态全列出来 —— 终态活动（已结束 / 已锁定 / 已作废）没有可流转的目标，
 * 列出来只会让人点一个必然被后端拒绝的状态。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { CRM_CAMPAIGN_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { allowedCampaignTransitions } from '@/views/crms/marketing/campaign/campaignStatusFlow';
import type { CrmCampaignStatus } from '@/types/api/crms';

interface Props {
  /** 当前活动状态：决定能流转到哪些状态 */
  currentStatus: CrmCampaignStatus | null;
  /** 活动名称（提示文案） */
  campaignName?: string | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [status: CrmCampaignStatus];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 目标状态 */
const status = ref<CrmCampaignStatus | null>(null);

/** 候选项：只列状态机允许的目标 */
const statusOptions = computed(() => {
  const allowed = props.currentStatus ? allowedCampaignTransitions(props.currentStatus) : [];
  return buildCrmOptions(CRM_CAMPAIGN_STATUS_LABEL).filter(item => allowed.includes(item.value as CrmCampaignStatus));
});

watch(
  () => show.value,
  value => {
    if (!value) return;
    status.value = null;
  }
);

function handleSubmit(): void {
  if (!status.value) {
    message.warning('请选择目标状态');
    return;
  }
  emit('submit', status.value);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="campaign-status"
    :title="campaignName ? `状态流转：${campaignName}` : '状态流转'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NAlert v-if="!statusOptions.length" type="warning" :bordered="false" size="small">
      当前状态已是终态，没有可流转的目标状态。
    </NAlert>
    <NForm v-else class="crm-form-grid" label-placement="left" label-width="72" size="small">
      <NFormItem label="目标状态">
        <NSelect
          :value="status"
          :options="statusOptions"
          placeholder="选择流转到的状态"
          class="campaign-status__field"
          @update:value="v => (status = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="!statusOptions.length" @click="handleSubmit">
          确定
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.campaign-status {
  width: 760px;
}

.campaign-status__field {
  width: 100%;
}
</style>

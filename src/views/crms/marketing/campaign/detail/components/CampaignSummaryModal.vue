<script setup lang="ts">
/**
 * 活动总结弹窗
 *
 * 20261030-chenweihua：原型「活动总结」区只收三个值 —— 实际成本、实际收入、总结描述。
 * 实际成本率与实际回报率由这两个金额算出来，不让用户手填（手填的比率和金额对不上时没人能判定谁对）。
 *
 * <p>提交的是独立的 /summary 端点：只有活动负责人能总结，越权由后端拒绝，
 * 前端不把「按钮藏起来」当校验。
 */
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmCampaign, CrmCampaignSummaryCmd } from '@/types/api/crms';
import { formatCrmPercent } from '@/views/crms/utils/format';
import { calcRatio } from '../campaignDetail';

interface Props {
  campaign: CrmCampaign | null;
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: CrmCampaignSummaryCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const form = reactive({
  actualCost: null as number | null,
  actualIncome: null as number | null,
  summary: ''
});

/** 打开时按已有总结回填；第一次总结时用活动当前的实际成本作初值 */
watch(
  () => [show.value, props.campaign] as const,
  () => {
    if (!show.value) return;
    const source = props.campaign;
    form.actualCost = source?.actualCost ?? null;
    form.actualIncome = source?.actualIncome ?? null;
    form.summary = source?.summary ?? '';
  },
  { immediate: true }
);

/** 实时预览两个比率，让用户在提交前就看到自己填的数会得出什么结论 */
const costRate = computed(() => calcRatio(form.actualCost, props.campaign?.budget));
const roiRate = computed(() => calcRatio(form.actualIncome, form.actualCost));

function handleSubmit(): void {
  if (form.actualCost === null || form.actualCost === undefined) {
    message.warning('请填写实际成本');
    return;
  }
  if (form.actualIncome === null || form.actualIncome === undefined) {
    message.warning('请填写实际收入');
    return;
  }
  if (!form.summary.trim()) {
    message.warning('请填写总结描述');
    return;
  }
  emit('submit', {
    actualCost: form.actualCost,
    actualIncome: form.actualIncome,
    summary: form.summary.trim()
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '960px', maxHeight: '85vh' }"
    class="campaign-summary-modal"
    title="活动总结"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="实际成本" required>
        <NInputNumber
          :value="form.actualCost"
          :min="0"
          :precision="2"
          class="campaign-summary-modal__field"
          @update:value="v => (form.actualCost = v)"
        />
      </NFormItem>
      <NFormItem label="实际收入" required>
        <NInputNumber
          :value="form.actualIncome"
          :min="0"
          :precision="2"
          class="campaign-summary-modal__field"
          @update:value="v => (form.actualIncome = v)"
        />
      </NFormItem>
      <NFormItem label="实际成本率">
        <span class="campaign-summary-modal__calc">{{ formatCrmPercent(costRate) }}</span>
      </NFormItem>
      <NFormItem label="实际回报率">
        <span class="campaign-summary-modal__calc">{{ formatCrmPercent(roiRate) }}</span>
      </NFormItem>
      <NFormItem label="总结描述" required>
        <NInput
          :value="form.summary"
          type="textarea"
          :rows="4"
          :maxlength="1000"
          show-count
          placeholder="这场活动的结果、问题与下次可复用的经验"
          @update:value="v => (form.summary = v)"
        />
      </NFormItem>
    </NForm>
    <p class="campaign-summary-modal__hint">
      两个比率由实际成本 / 实际收入算出：成本率 = 实际成本 ÷ 预计成本，回报率 = 实际收入 ÷
      实际成本；分母缺失时显示「—」。
    </p>
    <template #footer>
      <div class="campaign-summary-modal__footer">
        <NButton size="small" @click="show = false">取消</NButton>
        <NButton size="small" type="primary" :loading="submitting" @click="handleSubmit">提交总结</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.campaign-summary-modal__field {
  width: 180px;
}

.campaign-summary-modal__calc {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.campaign-summary-modal__hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.7;
  opacity: 0.6;
}

.campaign-summary-modal__footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>

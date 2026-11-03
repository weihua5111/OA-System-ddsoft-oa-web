<script setup lang="ts">
/**
 * 营销活动新增 / 编辑弹窗
 *
 * 20261026-chenweihua：表单里不出现状态字段 —— 活动状态是「未开始 → 进行中 → 已结束 /
 * 已锁定 / 已作废」的流转，由独立的状态流转动作推进。表单改状态等于绕过流转规则
 * 把一个还没开始的活动直接标成已结束，后面的费用与人数统计全都不作数。
 */
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmCampaign, CrmCampaignCmd } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 编辑时的原始活动；为 null 表示新增 */
  campaign: CrmCampaign | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: CrmCampaignCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const form = reactive({
  campaignName: '',
  campaignType: '',
  startTime: null as string | null,
  endTime: null as string | null,
  budget: null as number | null,
  expectedIncome: null as number | null,
  address: '',
  participants: '',
  targetCount: null as number | null,
  content: '',
  summary: '',
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.campaign !== null);

/** 基础字段回填：名称 / 类型 / 起止时间 / 预算与收入 */
function fillBasicFields(source: CrmCampaign | null): void {
  form.campaignName = source?.campaignName ?? '';
  form.campaignType = source?.campaignType ?? '';
  form.startTime = source?.startTime ?? null;
  form.endTime = source?.endTime ?? null;
  form.budget = source ? source.budget : null;
  form.expectedIncome = source?.expectedIncome ?? null;
}

/** 描述性字段回填：地址 / 参与人 / 目标人数 / 内容 */
function fillContentFields(source: CrmCampaign | null): void {
  form.address = source?.address ?? '';
  form.participants = source?.participants ?? '';
  form.targetCount = source ? source.targetCount : null;
  form.content = source?.content ?? '';
}

/** 收尾字段回填：总结 / 负责人 / 备注 */
function fillTailFields(source: CrmCampaign | null): void {
  form.summary = source?.summary ?? '';
  form.ownerId = source?.ownerId ?? null;
  form.remark = source?.remark ?? '';
}

/**
 * 打开时按原始活动回填；新增时用空表单。
 *
 * 20261030-chenweihua：拆成三个小函数是为了压住 ESLint 的复杂度上限 ——
 * 单函数里十几个带 `??` 的赋值会被算成十几个分支，直接撞 complexity ≤ 20 的红线。
 */
watch(
  () => [show.value, props.campaign] as const,
  () => {
    if (!show.value) return;
    fillBasicFields(props.campaign);
    fillContentFields(props.campaign);
    fillTailFields(props.campaign);
  },
  { immediate: true }
);

/** 提交载荷：编辑时带上活动 id，实际费用与实际人数沿用活动自身记录；ownerId 由调用方传入（已收窄成 string） */
function buildCampaignPayload(campaignName: string, ownerId: string): CrmCampaignCmd {
  const owner = props.userOptions.find(item => item.value === form.ownerId);
  const payload: CrmCampaignCmd = {
    campaignName,
    campaignType: form.campaignType.trim() || undefined,
    startTime: form.startTime,
    endTime: form.endTime,
    budget: form.budget ?? 0,
    expectedIncome: form.expectedIncome ?? 0,
    address: form.address.trim() || undefined,
    participants: form.participants.trim() || undefined,
    actualCost: props.campaign?.actualCost ?? 0,
    targetCount: form.targetCount ?? 0,
    actualCount: props.campaign?.actualCount ?? 0,
    content: form.content.trim() || undefined,
    summary: form.summary.trim() || undefined,
    ownerId,
    ownerName: owner?.name ?? owner?.label,
    deptId: owner?.deptId ?? undefined,
    remark: form.remark.trim() || undefined
  };
  if (props.campaign) payload.id = props.campaign.id;
  return payload;
}

function handleSubmit(): void {
  const campaignName = form.campaignName.trim();
  if (!campaignName) {
    message.warning('请填写活动名称');
    return;
  }
  if (form.startTime && form.endTime && form.endTime <= form.startTime) {
    // 后端要求结束时间严格晚于开始时间（isAfter），相等也会被打回
    message.warning('结束时间必须晚于开始时间');
    return;
  }
  if (!form.ownerId) {
    message.warning('请选择负责人');
    return;
  }
  emit('submit', buildCampaignPayload(campaignName, form.ownerId));
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="campaign-form"
    :title="isEdit ? '编辑营销活动' : '添加活动'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="活动标题：" required>
        <NInput
          :value="form.campaignName"
          placeholder="一句话说清这次活动是做什么"
          @update:value="v => (form.campaignName = v)"
        />
      </NFormItem>
      <NFormItem label="活动类型">
        <NInput
          :value="form.campaignType"
          placeholder="如：线下沙龙 / 线上直播 / 电话外呼"
          @update:value="v => (form.campaignType = v)"
        />
      </NFormItem>
      <NFormItem label="开始时间">
        <NDatePicker
          :formatted-value="form.startTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="campaign-form__field"
          @update:formatted-value="v => (form.startTime = v)"
        />
      </NFormItem>
      <NFormItem label="结束时间">
        <NDatePicker
          :formatted-value="form.endTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="campaign-form__field"
          @update:formatted-value="v => (form.endTime = v)"
        />
      </NFormItem>
      <NFormItem label="预算">
        <NInputNumber
          :value="form.budget"
          :min="0"
          :precision="2"
          class="campaign-form__field"
          @update:value="v => (form.budget = v)"
        />
      </NFormItem>
      <NFormItem label="预计收入">
        <NInputNumber
          :value="form.expectedIncome"
          :min="0"
          :precision="2"
          class="campaign-form__field"
          @update:value="v => (form.expectedIncome = v)"
        />
      </NFormItem>
      <NFormItem label="活动地址">
        <NInput :value="form.address" placeholder="如：广东省深圳市南山区" @update:value="v => (form.address = v)" />
      </NFormItem>
      <NFormItem label="参与人员">
        <NInput :value="form.participants" placeholder="多人用逗号分隔" @update:value="v => (form.participants = v)" />
      </NFormItem>
      <NFormItem label="目标人数">
        <NInputNumber
          :value="form.targetCount"
          :min="0"
          :precision="0"
          class="campaign-form__field"
          @update:value="v => (form.targetCount = v)"
        />
      </NFormItem>
      <NFormItem label="活动内容">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="3"
          placeholder="活动详情"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="活动总结">
        <NInput
          :value="form.summary"
          type="textarea"
          :rows="3"
          placeholder="活动结束后回填"
          @update:value="v => (form.summary = v)"
        />
      </NFormItem>
      <NFormItem label="负责人" required>
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          placeholder="选择负责人"
          class="campaign-form__field"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="2"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.campaign-form {
  width: 1120px;
}

.campaign-form__field {
  width: 100%;
}
</style>
